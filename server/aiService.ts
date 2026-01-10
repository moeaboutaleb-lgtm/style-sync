import fetch from "node-fetch";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import cron from "node-cron";
import { db } from "./db";
import { aiMetrics, verificationCache } from "@shared/schema";
import { eq, and, sql, lt } from "drizzle-orm";

// ============================================
// Configuration & Clients
// ============================================

const CF_ACCOUNT_ID = process.env.CF_ACCOUNT_ID;
const CF_API_TOKEN = process.env.CF_API_TOKEN;
const TOGETHER_API_KEY = process.env.TOGETHER_API_KEY;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
const MISTRAL_API_KEY = process.env.MISTRAL_API_KEY;
const GEMINI_API_KEY = process.env.AI_INTEGRATIONS_GEMINI_API_KEY;
// Claude 4 Sonnet (released May 2025) - Claude 3.5 is deprecated
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-4-20250514";

// Valid categories from schema
const VALID_CATEGORIES = ['Tops', 'Bottoms', 'Shoes', 'Outerwear', 'Accessories', 'Dresses'] as const;

// Validator - returns the category if valid, null if invalid or doesn't match our list
function validateCategory(category: string | undefined | null): string | null {
  if (!category) return null;
  
  // Check exact match (case-insensitive)
  const match = VALID_CATEGORIES.find(
    valid => valid.toLowerCase() === category.toLowerCase()
  );
  
  if (match) {
    return match; // Return the properly cased version
  }
  
  console.warn(`AI returned invalid category "${category}". User will need to select category manually.`);
  return null;
}

// Verification result with AI service attribution
export interface VerificationResult {
  isMatch: boolean;
  service: 'pixtral' | 'gemini' | 'cloudflare' | 'together-ai' | 'cached' | 'none';
  color: string;
  material?: string;
}

let anthropic: Anthropic | null = null;
if (ANTHROPIC_API_KEY) {
  anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });
}

let openaiDirect: OpenAI | null = null;
if (process.env.OPENAI_API_KEY) {
  openaiDirect = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

let gemini: GoogleGenAI | null = null;
if (process.env.AI_INTEGRATIONS_GEMINI_API_KEY) {
  gemini = new GoogleGenAI({
    apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
    httpOptions: {
      apiVersion: "",
      baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
    },
  });
}

// ============================================
// METRICS TRACKING
// ============================================

async function trackMetric(
  provider: string,
  task: string,
  success: boolean,
  responseTime: number,
  tokensUsed?: number,
  errorMessage?: string
) {
  try {
    await db.insert(aiMetrics).values({
      provider,
      task,
      success,
      responseTime,
      tokensUsed,
      errorMessage,
    });
  } catch (error) {
    console.error("Failed to track metric:", error);
  }
}

// ============================================
// CACHE MANAGEMENT
// ============================================

async function getCachedVerification(
  imageUrl: string,
  desiredColor: string,
  desiredMaterial: string | undefined,
  category: string
): Promise<boolean | null> {
  try {
    const cached = await db.select()
      .from(verificationCache)
      .where(
        and(
          eq(verificationCache.imageUrl, imageUrl),
          eq(verificationCache.desiredColor, desiredColor.toLowerCase()),
          eq(verificationCache.desiredMaterial, desiredMaterial?.toLowerCase() || null),
          eq(verificationCache.category, category)
        )
      )
      .limit(1);
    
    if (cached.length > 0) {
      console.log(`      ✓ DB Cache hit for verification`);
      return cached[0].isMatch;
    }
    
    return null; // Cache miss
  } catch (error) {
    console.error("Cache lookup failed:", error);
    return null;
  }
}

async function setCachedVerification(
  imageUrl: string,
  desiredColor: string,
  desiredMaterial: string | undefined,
  category: string,
  isMatch: boolean
) {
  try {
    await db.insert(verificationCache).values({
      imageUrl,
      desiredColor: desiredColor.toLowerCase(),
      desiredMaterial: desiredMaterial?.toLowerCase() || null,
      category,
      isMatch,
    }).onConflictDoNothing(); // Ignore if already exists
  } catch (error) {
    console.error("Failed to cache verification:", error);
  }
}

// Cleanup cron: Every 6 months (Jan 1 & Jul 1), delete entries older than 5 months
export function startCacheCleanupSchedule() {
  // Run on the 1st of January and July at 3 AM
  cron.schedule('0 3 1 1,7 *', async () => {
    try {
      console.log('🧹 Starting verification cache cleanup...');
      
      // Delete entries older than 5 months (150 days)
      const fiveMonthsAgo = new Date(Date.now() - 150 * 24 * 60 * 60 * 1000);
      
      const result = await db.delete(verificationCache)
        .where(lt(verificationCache.createdAt, fiveMonthsAgo));
      
      console.log(`✅ Cleaned up verification cache. Deleted ${result.count || 0} old entries.`);
    } catch (error) {
      console.error('❌ Cache cleanup failed:', error);
    }
  }, {
    scheduled: true,
    timezone: "UTC"
  });
  
  console.log('📅 Cache cleanup scheduled: Every 6 months (Jan 1 & Jul 1 at 3 AM UTC)');
}

// ============================================
// 1. OUTFIT GENERATION (Claude 3.5 Sonnet)
// ============================================

export interface OutfitPiece {
  name: string;
  category: string;
  color: string;
  material: string;
}

export interface GeneratedOutfit {
  name: string;
  description: string;
  compatibilityReason: string;
  pieces: OutfitPiece[];
}

export async function generateOutfits(
  occasion: string,
  gender: "male" | "female",
  weatherType: string,
  count: number = 3
): Promise<GeneratedOutfit[]> {
  const startTime = Date.now();
  
  if (!anthropic) {
    console.warn("⚠️ Claude not configured, falling back to OpenAI");
    return await generateOutfitsWithOpenAI(occasion, gender, weatherType, count);
  }

  const prompt = `Generate ${count} distinct, ultra-stylish ${gender} outfits for ${occasion} in ${weatherType} weather.

You're a top fashion editor creating editorial-quality outfit suggestions. Each outfit should feel premium and on-trend for 2024.

Requirements:
1. A catchy, editorial name (2-4 words like "Power Linen Edit" or "City Walker")
2. Brief description (one sentence, max 10 words)
3. Stylist's perspective on why these pieces work together
4. 3-4 clothing pieces, each with:
   - Specific item name (e.g., "Structured Linen Blazer", not just "Blazer")
   - Category (must be: Tops, Outerwear, Bottoms, Shoes, Accessories, or Dresses)
   - Specific color (Navy, Cream, Olive, etc.)
   - Specific material (Linen, Cotton, Wool, Leather, etc.)

Make outfits feel premium and varied. Reference 2024 trends when appropriate (quiet luxury, relaxed tailoring, etc.)

Respond in this exact JSON format:
{
  "outfits": [
    {
      "name": "Power Linen Edit",
      "description": "Breathable tailoring for summer heat.",
      "compatibilityReason": "Linen regulates temperature while keeping the silhouette professional.",
      "pieces": [
        { "name": "Structured Linen Blazer", "category": "Outerwear", "color": "Beige", "material": "Linen" },
        { "name": "Oxford Dress Shirt", "category": "Tops", "color": "White", "material": "Cotton" },
        { "name": "Tailored Chinos", "category": "Bottoms", "color": "Navy", "material": "Cotton" },
        { "name": "Leather Loafers", "category": "Shoes", "color": "Brown", "material": "Leather" }
      ]
    }
  ]
}`;

  try {
    console.log(`💎 Generating ${count} ${occasion} outfits with Claude (${CLAUDE_MODEL})...`);
    
    const message = await anthropic.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 2000,
      temperature: 0.8,
      messages: [{ role: "user", content: prompt }]
    });

    const responseTime = Date.now() - startTime;
    const tokensUsed = message.usage.input_tokens + message.usage.output_tokens;

    const content = message.content[0];
    if (content.type !== "text") {
      throw new Error("Unexpected response type from Claude");
    }
    
    const jsonMatch = content.text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("No JSON found in Claude response");
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    const outfits = parsed.outfits || [];
    
    console.log(`✅ Claude generated ${outfits.length} outfits in ${responseTime}ms`);
    
    await trackMetric("claude", "outfit_generation", true, responseTime, tokensUsed);
    
    return outfits;
    
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    console.error(`❌ Claude failed:`, error.message);
    
    await trackMetric("claude", "outfit_generation", false, responseTime, undefined, error.message);
    
    if (openaiDirect) {
      console.log("⚠️ Falling back to OpenAI");
      return await generateOutfitsWithOpenAI(occasion, gender, weatherType, count);
    }
    
    throw error;
  }
}

async function generateOutfitsWithOpenAI(
  occasion: string,
  gender: "male" | "female",
  weatherType: string,
  count: number
): Promise<GeneratedOutfit[]> {
  const startTime = Date.now();
  
  if (!openaiDirect) throw new Error("No outfit generation service available");
  
  try {
    const prompt = `Generate ${count} stylish ${gender} outfits for ${occasion} in ${weatherType} weather. Return JSON with outfit objects containing name, description, compatibilityReason, and pieces array.`;
    
    const response = await openaiDirect.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.8,
    });

    const responseTime = Date.now() - startTime;
    const tokensUsed = response.usage?.total_tokens || 0;

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("No response from OpenAI");

    const parsed = JSON.parse(content);
    const outfits = parsed.outfits || [];
    
    await trackMetric("openai", "outfit_generation", true, responseTime, tokensUsed);
    
    return outfits;
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    await trackMetric("openai", "outfit_generation", false, responseTime, undefined, error.message);
    throw error;
  }
}

// ============================================
// 2. IMAGE ANALYSIS (Together AI → Cloudflare)
// ============================================

export interface ClothingAnalysis {
  name: string;
  category: string | null;  // Nullable - user must select if AI can't determine
  color: string | null;
  materials: string[];
  tags: string[];  // Style attributes: texture, fit, vibe, pattern details, features
}

export async function analyzeClothingImage(imageBase64: string): Promise<ClothingAnalysis> {
  const startTime = Date.now();
  
  // 1. Try Pixtral 12B first (PRIMARY - best quality/price)
  if (MISTRAL_API_KEY) {
    try {
      console.log('Analyzing with Pixtral 12B...');
      return await analyzeWithPixtral(imageBase64, startTime);
    } catch (error: any) {
      console.warn("Pixtral analysis failed:", error.message);
    }
  }
  
  // 2. Try Gemini 2.0 Flash (FALLBACK - fast, high quality)
  if (GEMINI_API_KEY) {
    try {
      console.log('Analyzing with Gemini 2.0 Flash...');
      return await analyzeWithGemini(imageBase64, startTime);
    } catch (error: any) {
      console.warn("Gemini analysis failed:", error.message);
    }
  }
  
  // 3. Try Together AI (FALLBACK 2)
  if (TOGETHER_API_KEY) {
    try {
      console.log('Analyzing with Together AI...');
      return await analyzeWithTogetherAI(imageBase64, startTime);
    } catch (error: any) {
      console.warn("Together AI analysis failed:", error.message);
    }
  }
  
  // 4. Fallback to Cloudflare
  if (CF_ACCOUNT_ID && CF_API_TOKEN) {
    try {
      console.log('Analyzing with Cloudflare...');
      const result = await analyzeWithCloudflare(imageBase64, startTime);
      if (result.name && result.category && result.color) {
        return result;
      }
    } catch (error: any) {
      console.warn("Cloudflare analysis failed:", error.message);
    }
  }
  
  // 5. Final fallback: OpenAI
  if (openaiDirect) {
    console.log('Analyzing with OpenAI...');
    return await analyzeWithOpenAI(imageBase64, startTime);
  }
  
  throw new Error("No image analysis service available");
}

async function analyzeWithCloudflare(imageBase64: string, startTime: number): Promise<ClothingAnalysis> {
  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'aiService.ts:339',message:'Cloudflare analysis entry',data:{imageBase64Length:imageBase64?.length,hasDataUriPrefix:imageBase64?.startsWith('data:image'),startTime},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
  // #endregion
  
  // NEW APPROACH: Convert data URI to array of byte values (Uint8Array approach)
  // Cloudflare may expect raw byte array instead of base64 string
  let imageArray: number[];
  try {
    // Extract base64 from data URI
    const base64Match = imageBase64.match(/^data:image\/\w+;base64,(.+)$/);
    if (!base64Match || !base64Match[1]) {
      throw new Error('Invalid data URI format');
    }
    
    // Convert base64 to Buffer, then to array of bytes
    const buffer = Buffer.from(base64Match[1], 'base64');
    imageArray = Array.from(buffer);
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'aiService.ts:350',message:'Cloudflare image converted to byte array',data:{originalBase64Length:base64Match[1]?.length,bufferLength:buffer?.length,arrayLength:imageArray?.length,firstBytes:imageArray?.slice(0,10),lastBytes:imageArray?.slice(-10)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'N'})}).catch(()=>{});
    // #endregion
  } catch (error: any) {
    throw new Error(`Failed to process image data: ${error.message}`);
  }
  
  // Validate array
  if (!imageArray || imageArray.length < 100) {
    throw new Error('Invalid image data: too short or empty');
  }
  
  const prompt = `Analyze this clothing item in extreme detail for fashion styling purposes.

For the NAME: Be VERY specific and descriptive - include color, style, pattern, FABRIC TYPE, and distinctive features.
  * FABRIC TYPE = how it's constructed (such as Knit, Woven, Fleece, Jersey, Denim, Leather, Suede, Canvas, or any other construction method you observe)
  * This is DIFFERENT from fiber content (Cotton, Polyester, etc.)
  * Examples: "Navy Blue Woven Striped Button-Down Oxford Shirt" or "Black Leather High-Top Sneakers with White Sole" or "Light Gray Knit Full-Zip Hooded Sweatshirt"

For the CATEGORY: Choose ONLY from this exact list: Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses
- If the item doesn't clearly fit any of these categories, return null
- Use the exact spelling and capitalization from the list above

For TAGS: Describe the item's styling attributes using natural fashion language. Consider:
- Surface texture and fabric feel (e.g., chunky knit, smooth leather, ribbed, distressed)
- How it fits the body - silhouette, cut, length (e.g., oversized, cropped, tapered, high-waisted)
- Overall style and vibe (e.g., casual, formal, sporty, streetwear, minimalist, vintage)
- Pattern type and details if applicable (e.g., vertical stripes, bold print, solid color)
- Notable design features (e.g., button-down, hooded, raw hem, pockets)
- Appropriate occasions or styling context

Use descriptive terms that would help a stylist understand how this piece looks, feels, and could be styled with other garments. Include 5-10 relevant attributes.

Required fields:
- name: Very detailed description with color, style, pattern, FABRIC TYPE, and key features
  * FABRIC TYPE = construction/build (Knit, Woven, Fleece, Jersey, Denim, Leather, or any other you observe)
- category: Exactly one of [Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses] or null
- color: Primary dominant color or null
- materials: Array of FIBER CONTENT only (Cotton, Polyester, Wool, Silk, etc.)
- tags: Array of descriptive style attributes (5-10 terms that capture texture, fit, style, and features)

Return ONLY valid JSON in this exact format:
{"name": "detailed descriptive name", "category": "Tops", "color": "color", "materials": ["material1", "material2"], "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]}`;

  try {
    // Try with byte array format (Uint8Array converted to regular array)
    const requestBody = {
      prompt,
      image: imageArray,
      max_tokens: 300
    };
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'aiService.ts:375',message:'Cloudflare request body prepared',data:{imageType:typeof requestBody.image,imageIsArray:Array.isArray(requestBody.image),imageLength:requestBody.image?.length,promptLength:requestBody.prompt?.length,hasCFAccountId:!!CF_ACCOUNT_ID,hasCFToken:!!CF_API_TOKEN},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'N'})}).catch(()=>{});
    // #endregion
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/ai/run/@cf/llava-hf/llava-1.5-7b-hf`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${CF_API_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      }
    );
    
    const responseTime = Date.now() - startTime;
    
    // #region agent log
    const responseStatus = response.status;
    const responseOk = response.ok;
    const responseBodyText = await response.text();
    let responseBodyJson = null;
    try { responseBodyJson = JSON.parse(responseBodyText); } catch(e) {}
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'aiService.ts:363',message:'Cloudflare response received',data:{status:responseStatus,ok:responseOk,responseBodyKeys:responseBodyJson?Object.keys(responseBodyJson):null,responseBodyTextLength:responseBodyText?.length,responseBodyPreview:responseBodyText?.substring(0,500)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    
    if (!response.ok) {
      const errorMessage = responseBodyJson?.errors?.[0]?.message || responseBodyJson?.error || responseBodyText?.substring(0, 500) || 'Unknown error';
      console.error('Cloudflare API error details:', {
        status: responseStatus,
        statusText: response.statusText,
        errorMessage,
        responseBody: responseBodyJson,
        requestBody: { promptLength: requestBody.prompt?.length, imageLength: requestBody.image?.length, imageType: typeof requestBody.image }
      });
      throw new Error(`Cloudflare error: ${response.status} - ${errorMessage}`);
    }
    
    const result: any = responseBodyJson;
    // Cloudflare changed response structure: JSON is now in result.description instead of result.response
    const text = result.result?.description || result.result?.response || "";
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'aiService.ts:412',message:'Cloudflare response parsed',data:{hasResult:!!result,hasResultResult:!!result?.result,hasDescription:!!result?.result?.description,hasResponse:!!result?.result?.response,textLength:text?.length,textPreview:text?.substring(0,500)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'P'})}).catch(()=>{});
    // #endregion
    
    console.log('Cloudflare response text:', text);
    
    const jsonMatch = text.match(/\{[\s\S]*?\}/);
    if (!jsonMatch) {
      console.error('No JSON found in Cloudflare response. Full text:', text);
      console.error('Full result:', JSON.stringify(result, null, 2));
      throw new Error("No JSON in Cloudflare response");
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    
    const analysis = {
      name: parsed.name || "Unknown Item",
      category: validateCategory(parsed.category),
      color: parsed.color || null,
      materials: Array.isArray(parsed.materials) ? parsed.materials : [],
      tags: Array.isArray(parsed.tags) ? parsed.tags : []
    };
    
    console.log('Cloudflare analysis result:', { name: analysis.name, category: analysis.category });
    
    await trackMetric("cloudflare", "image_analysis", true, responseTime);
    
    return analysis;
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    await trackMetric("cloudflare", "image_analysis", false, responseTime, undefined, error.message);
    throw error;
  }
}

// ============================================
// NEW: Pixtral 12B Image Analysis (Primary)
// ============================================

async function analyzeWithPixtral(imageBase64: string, startTime: number): Promise<ClothingAnalysis> {
  try {
    const prompt = `Analyze this clothing item in extreme detail for fashion styling purposes.

For the NAME: Be VERY specific and descriptive - include color, style, pattern, FABRIC TYPE, and distinctive features.
  * FABRIC TYPE = how it's constructed (such as Knit, Woven, Fleece, Jersey, Denim, Leather, Suede, Canvas, or any other construction method you observe)
  * This is DIFFERENT from fiber content (Cotton, Polyester, etc.)
  * Examples: "Navy Blue Woven Striped Button-Down Oxford Shirt" or "Black Leather High-Top Sneakers with White Sole" or "Light Gray Knit Full-Zip Hooded Sweatshirt"

For the CATEGORY: Choose ONLY from this exact list: Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses
- If the item doesn't clearly fit any of these categories, return null
- Use the exact spelling and capitalization from the list above

For TAGS: Describe the item's styling attributes using natural fashion language. Consider:
- Surface texture and fabric feel (e.g., chunky knit, smooth leather, ribbed, distressed)
- How it fits the body - silhouette, cut, length (e.g., oversized, cropped, tapered, high-waisted)
- Overall style and vibe (e.g., casual, formal, sporty, streetwear, minimalist, vintage)
- Pattern type and details if applicable (e.g., vertical stripes, bold print, solid color)
- Notable design features (e.g., button-down, hooded, raw hem, pockets)
- Appropriate occasions or styling context

Use descriptive terms that would help a stylist understand how this piece looks, feels, and could be styled with other garments. Include 5-10 relevant attributes.

Required fields:
- name: Very detailed description with color, style, pattern, FABRIC TYPE, and key features
  * FABRIC TYPE = construction/build (Knit, Woven, Fleece, Jersey, Denim, Leather, or any other you observe)
- category: Exactly one of [Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses] or null
- color: Primary dominant color or null
- materials: Array of FIBER CONTENT only (Cotton, Polyester, Wool, Silk, etc.)
- tags: Array of descriptive style attributes (5-10 terms that capture texture, fit, style, and features)

Return ONLY valid JSON:
{"name": "detailed descriptive name", "category": "Tops", "color": "color", "materials": ["material1", "material2"], "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]}`;

    const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${MISTRAL_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "pixtral-12b-2409",
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageBase64 } }
          ]
        }],
        max_tokens: 300,
        temperature: 0.1
      })
    });

    const responseTime = Date.now() - startTime;

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Pixtral API error: ${response.status} - ${errorText}`);
    }

    const result: any = await response.json();
    const text = result.choices?.[0]?.message?.content || "";
    
    const jsonMatch = text.match(/\{[\s\S]*?\}/);
    if (!jsonMatch) {
      console.error('No JSON found in Pixtral response. Full text:', text);
      throw new Error("No JSON in Pixtral response");
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    
    const analysis = {
      name: parsed.name || "Unknown Item",
      category: validateCategory(parsed.category),
      color: parsed.color || null,
      materials: Array.isArray(parsed.materials) ? parsed.materials : [],
      tags: Array.isArray(parsed.tags) ? parsed.tags : []
    };
    
    console.log('Pixtral analysis result:', { name: analysis.name, category: analysis.category });
    
    await trackMetric("pixtral", "image_analysis", true, responseTime);
    
    return analysis;
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    await trackMetric("pixtral", "image_analysis", false, responseTime, undefined, error.message);
    throw error;
  }
}

// ============================================
// NEW: Gemini 2.0 Flash Image Analysis (Fallback)
// ============================================

async function analyzeWithGemini(imageBase64: string, startTime: number): Promise<ClothingAnalysis> {
  try {
    // Extract base64 from data URI
    const base64Match = imageBase64.match(/^data:image\/\w+;base64,(.+)$/);
    if (!base64Match || !base64Match[1]) {
      throw new Error('Invalid data URI format');
    }
    
    const mimeTypeMatch = imageBase64.match(/^data:(image\/\w+);base64,/);
    const mimeType = mimeTypeMatch?.[1] || 'image/jpeg';
    
    const prompt = `Analyze this clothing item in extreme detail for fashion styling purposes.

For the NAME: Be VERY specific and descriptive - include color, style, pattern, FABRIC TYPE, and distinctive features.
  * FABRIC TYPE = how it's constructed (such as Knit, Woven, Fleece, Jersey, Denim, Leather, Suede, Canvas, or any other construction method you observe)
  * This is DIFFERENT from fiber content (Cotton, Polyester, etc.)
  * Examples: "Navy Blue Woven Striped Button-Down Oxford Shirt" or "Black Leather High-Top Sneakers with White Sole" or "Light Gray Knit Full-Zip Hooded Sweatshirt"

For the CATEGORY: Choose ONLY from this exact list: Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses
- If the item doesn't clearly fit any of these categories, return null
- Use the exact spelling and capitalization from the list above

For TAGS: Describe the item's styling attributes using natural fashion language. Consider:
- Surface texture and fabric feel (e.g., chunky knit, smooth leather, ribbed, distressed)
- How it fits the body - silhouette, cut, length (e.g., oversized, cropped, tapered, high-waisted)
- Overall style and vibe (e.g., casual, formal, sporty, streetwear, minimalist, vintage)
- Pattern type and details if applicable (e.g., vertical stripes, bold print, solid color)
- Notable design features (e.g., button-down, hooded, raw hem, pockets)
- Appropriate occasions or styling context

Use descriptive terms that would help a stylist understand how this piece looks, feels, and could be styled with other garments. Include 5-10 relevant attributes.

Required fields:
- name: Very detailed description with color, style, pattern, FABRIC TYPE, and key features
  * FABRIC TYPE = construction/build (Knit, Woven, Fleece, Jersey, Denim, Leather, or any other you observe)
- category: Exactly one of [Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses] or null
- color: Primary dominant color or null
- materials: Array of FIBER CONTENT only (Cotton, Polyester, Wool, Silk, etc.)
- tags: Array of descriptive style attributes (5-10 terms that capture texture, fit, style, and features)

Return ONLY valid JSON:
{"name": "detailed descriptive name", "category": "Tops", "color": "color", "materials": ["material1", "material2"], "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: base64Match[1]
                }
              }
            ]
          }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 300
          }
        })
      }
    );

    const responseTime = Date.now() - startTime;

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const result: any = await response.json();
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text || "";
    
    const jsonMatch = text.match(/\{[\s\S]*?\}/);
    if (!jsonMatch) {
      console.error('No JSON found in Gemini response. Full text:', text);
      throw new Error("No JSON in Gemini response");
    }
    
    const parsed = JSON.parse(jsonMatch[0]);
    
    const analysis = {
      name: parsed.name || "Unknown Item",
      category: validateCategory(parsed.category),
      color: parsed.color || null,
      materials: Array.isArray(parsed.materials) ? parsed.materials : [],
      tags: Array.isArray(parsed.tags) ? parsed.tags : []
    };
    
    console.log('Gemini analysis result:', { name: analysis.name, category: analysis.category });
    
    await trackMetric("gemini", "image_analysis", true, responseTime);
    
    return analysis;
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    await trackMetric("gemini", "image_analysis", false, responseTime, undefined, error.message);
    throw error;
  }
}

async function analyzeWithTogetherAI(imageBase64: string, startTime: number): Promise<ClothingAnalysis> {
  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'aiService.ts:390',message:'Together AI analysis entry',data:{imageBase64Length:imageBase64?.length,hasDataUriPrefix:imageBase64?.startsWith('data:image'),hasTogetherKey:!!TOGETHER_API_KEY,startTime},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
  // #endregion
  try {
    const prompt = `Analyze this clothing item in extreme detail for fashion styling purposes.

For the NAME: Be VERY specific and descriptive - include color, style, pattern, FABRIC TYPE, and distinctive features.
  * FABRIC TYPE = how it's constructed (such as Knit, Woven, Fleece, Jersey, Denim, Leather, Suede, Canvas, or any other construction method you observe)
  * This is DIFFERENT from fiber content (Cotton, Polyester, etc.)
  * Examples: "Navy Blue Woven Striped Button-Down Oxford Shirt" or "Black Leather High-Top Sneakers with White Sole" or "Light Gray Knit Full-Zip Hooded Sweatshirt"

For the CATEGORY: Choose ONLY from this exact list: Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses
- If the item doesn't clearly fit any of these categories, return null
- Use the exact spelling and capitalization from the list above

For TAGS: Describe the item's styling attributes using natural fashion language. Consider:
- Surface texture and fabric feel (e.g., chunky knit, smooth leather, ribbed, distressed)
- How it fits the body - silhouette, cut, length (e.g., oversized, cropped, tapered, high-waisted)
- Overall style and vibe (e.g., casual, formal, sporty, streetwear, minimalist, vintage)
- Pattern type and details if applicable (e.g., vertical stripes, bold print, solid color)
- Notable design features (e.g., button-down, hooded, raw hem, pockets)
- Appropriate occasions or styling context

Use descriptive terms that would help a stylist understand how this piece looks, feels, and could be styled with other garments. Include 5-10 relevant attributes.

Required fields:
- name: Very detailed description with color, style, pattern, FABRIC TYPE, and key features
  * FABRIC TYPE = construction/build (Knit, Woven, Fleece, Jersey, Denim, Leather, or any other you observe)
- category: Exactly one of [Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses] or null
- color: Primary dominant color or null
- materials: Array of FIBER CONTENT only (Cotton, Polyester, Wool, Silk, etc.)
- tags: Array of descriptive style attributes (5-10 terms that capture texture, fit, style, and features)

Return ONLY valid JSON:
{"name": "detailed descriptive name", "category": "Tops", "color": "color", "materials": ["material1", "material2"], "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]}`;

    const response = await fetch("https://api.together.xyz/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${TOGETHER_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8",
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageBase64 } }
          ]
        }],
        max_tokens: 300,
        temperature: 0.3
      })
    });
    
    const responseTime = Date.now() - startTime;
    // #region agent log
    const responseStatus = response.status;
    const responseOk = response.ok;
    const responseBodyText = await response.text();
    let responseBodyJson = null;
    try { responseBodyJson = JSON.parse(responseBodyText); } catch(e) {}
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'aiService.ts:415',message:'Together AI response received',data:{status:responseStatus,ok:responseOk,hasChoices:!!responseBodyJson?.choices,choicesType:typeof responseBodyJson?.choices,choicesIsArray:Array.isArray(responseBodyJson?.choices),choicesLength:responseBodyJson?.choices?.length,responseBodyKeys:responseBodyJson?Object.keys(responseBodyJson):null,responseBodyPreview:responseBodyText?.substring(0,500)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    
    if (!response.ok) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'aiService.ts:418',message:'Together AI response not ok',data:{status:responseStatus,responseBody:responseBodyJson,responseBodyText},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
      throw new Error(`Together AI error: ${response.status} - ${responseBodyText?.substring(0,200)}`);
    }
    
    const result: any = responseBodyJson || JSON.parse(responseBodyText);
    const tokensUsed = result.usage?.total_tokens || 0;
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'aiService.ts:420',message:'Together AI accessing choices',data:{hasChoices:!!result.choices,choicesType:typeof result.choices,choicesIsArray:Array.isArray(result.choices),choicesLength:result.choices?.length,hasFirstChoice:!!result.choices?.[0],resultKeys:Object.keys(result||{})},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
    // #endregion
    
    const text = result.choices?.[0]?.message?.content || "";
    const jsonMatch = text.match(/\{[\s\S]*?\}/);
    if (!jsonMatch) throw new Error("No JSON in Together AI response");
    
    const parsed = JSON.parse(jsonMatch[0]);
    
    const analysis = {
      name: parsed.name || "Unknown Item",
      category: validateCategory(parsed.category),
      color: parsed.color || null,
      materials: Array.isArray(parsed.materials) ? parsed.materials : [],
      tags: Array.isArray(parsed.tags) ? parsed.tags : []
    };
    
    console.log('Together AI analysis result:', { name: analysis.name, category: analysis.category });
    
    await trackMetric("together", "image_analysis", true, responseTime, tokensUsed);
    
    return analysis;
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    await trackMetric("together", "image_analysis", false, responseTime, undefined, error.message);
    throw error;
  }
}

async function analyzeWithOpenAI(imageBase64: string, startTime: number): Promise<ClothingAnalysis> {
  if (!openaiDirect) throw new Error("OpenAI not configured");
  
  try {
    const completion = await openaiDirect.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { 
          role: "system", 
          content: `You are a fashion expert that analyzes clothing images in extreme detail for styling purposes.

For the NAME: Be VERY specific and descriptive - include color, style, pattern, FABRIC TYPE, and distinctive features.
  * FABRIC TYPE = how it's constructed (such as Knit, Woven, Fleece, Jersey, Denim, Leather, Suede, Canvas, or any other construction method you observe)
  * This is DIFFERENT from fiber content (Cotton, Polyester, etc.)
  * Examples: "Navy Blue Woven Striped Button-Down Oxford Shirt" or "Black Leather High-Top Sneakers with White Sole" or "Light Gray Knit Full-Zip Hooded Sweatshirt"

For the CATEGORY: Choose ONLY from this exact list: Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses
- If the item doesn't clearly fit any of these categories, return null
- Use the exact spelling and capitalization from the list above

For TAGS: Describe the item's styling attributes using natural fashion language. Consider:
- Surface texture and fabric feel
- How it fits the body - silhouette, cut, length
- Overall style and vibe
- Pattern type and details
- Notable design features
- Appropriate occasions or styling context

Include 5-10 relevant descriptive attributes that would help a stylist create outfit combinations.

Required fields:
- name: Very detailed description with color, style, pattern, FABRIC TYPE, and key features
  * FABRIC TYPE = construction/build (Knit, Woven, Fleece, Jersey, Denim, Leather, or any other you observe)
- materials: Array of FIBER CONTENT only (Cotton, Polyester, Wool, Silk, etc.)
- tags: Array of descriptive style attributes

Return ONLY valid JSON:
{"name": "detailed descriptive name", "category": "Tops or Bottoms or Shoes or Outerwear or Accessories or Dresses or null", "color": "primary color or null", "materials": ["material1", "material2"], "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"]}` 
        },
        {
          role: "user",
          content: [
            { type: "image_url", image_url: { url: imageBase64 } },
            { type: "text", text: "Analyze this clothing item" }
          ]
        }
      ],
      max_tokens: 500,
      temperature: 0.3,
    });

    const responseTime = Date.now() - startTime;
    const tokensUsed = completion.usage?.total_tokens || 0;

    const text = completion.choices[0]?.message?.content || "{}";
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON in OpenAI response");
    
    const parsed = JSON.parse(jsonMatch[0]);
    
    const analysis = {
      name: parsed.name || "Unknown Item",
      category: validateCategory(parsed.category),
      color: parsed.color || null,
      materials: Array.isArray(parsed.materials) ? parsed.materials : [],
      tags: Array.isArray(parsed.tags) ? parsed.tags : []
    };
    
    console.log('OpenAI analysis result:', { name: analysis.name, category: analysis.category });
    
    await trackMetric("openai", "image_analysis", true, responseTime, tokensUsed);
    
    return analysis;
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    await trackMetric("openai", "image_analysis", false, responseTime, undefined, error.message);
    throw error;
  }
}

// ============================================
// 3. COLOR/FABRIC VERIFICATION (with DB Cache)
// ============================================
// 
// Fallback chain for product verification:
// 1. Together AI (better quality, primary)
// 2. Cloudflare Workers AI (fast, cheap, byte array format required, fallback)
// 3. Returns false (no further fallback in aiService.ts)
//
// Note: fashionProductSearch.ts calls verifyProduct() from this file
// and has its own unused verifyProductWithGemini() function for legacy purposes

export async function verifyProduct(
  imageUrl: string,
  desiredColor: string,
  desiredMaterial: string | undefined,
  productTitle: string,
  category: string = "item"
): Promise<VerificationResult> {
  // Check DB cache first
  const cached = await getCachedVerification(imageUrl, desiredColor, desiredMaterial, category);
  if (cached !== null) {
    console.log(`      ✓ [CACHED] Using cached result for ${desiredColor}${desiredMaterial ? ` + ${desiredMaterial}` : ''}`);
    return {
      isMatch: cached,
      service: 'cached',
      color: desiredColor,
      material: desiredMaterial
    };
  }
  
  const startTime = Date.now();
  let result = false;
  
  // 1. Try Pixtral 12B first (PRIMARY - cheap, high quality)
  if (MISTRAL_API_KEY) {
    try {
      console.log(`      🔍 [PIXTRAL] Verifying color: "${desiredColor}"${desiredMaterial ? `, material: "${desiredMaterial}"` : ''}`);
      result = await verifyWithPixtral(imageUrl, desiredColor, desiredMaterial, productTitle, category, startTime);
      
      // Cache the result
      await setCachedVerification(imageUrl, desiredColor, desiredMaterial, category, result);
      
      console.log(`      ${result ? '✅' : '❌'} [PIXTRAL] Result: ${result ? 'MATCH' : 'NO MATCH'}`);
      return {
        isMatch: result,
        service: 'pixtral',
        color: desiredColor,
        material: desiredMaterial
      };
    } catch (error: any) {
      console.warn(`      ⚠️ [PIXTRAL] Verification failed: ${error.message}`);
    }
  }
  
  // 2. Try Gemini 2.0 Flash (FALLBACK - higher RPM limit)
  if (GEMINI_API_KEY) {
    try {
      console.log(`      🔍 [GEMINI] Verifying color: "${desiredColor}"${desiredMaterial ? `, material: "${desiredMaterial}"` : ''}`);
      result = await verifyWithGemini(imageUrl, desiredColor, desiredMaterial, productTitle, category, startTime);
      
      // Cache the result
      await setCachedVerification(imageUrl, desiredColor, desiredMaterial, category, result);
      
      console.log(`      ${result ? '✅' : '❌'} [GEMINI] Result: ${result ? 'MATCH' : 'NO MATCH'}`);
      return {
        isMatch: result,
        service: 'gemini',
        color: desiredColor,
        material: desiredMaterial
      };
    } catch (error: any) {
      console.warn(`      ⚠️ [GEMINI] Verification failed: ${error.message}`);
    }
  }
  
  // 3. Try Together AI (FALLBACK 2)
  if (TOGETHER_API_KEY) {
    try {
      console.log(`      🔍 [TOGETHER AI] Verifying color: "${desiredColor}"${desiredMaterial ? `, material: "${desiredMaterial}"` : ''}`);
      result = await verifyWithTogetherAI(imageUrl, desiredColor, desiredMaterial, productTitle, category, startTime);
      
      // Cache the result
      await setCachedVerification(imageUrl, desiredColor, desiredMaterial, category, result);
      
      console.log(`      ${result ? '✅' : '❌'} [TOGETHER AI] Result: ${result ? 'MATCH' : 'NO MATCH'}`);
      return {
        isMatch: result,
        service: 'together-ai',
        color: desiredColor,
        material: desiredMaterial
      };
    } catch (error: any) {
      console.warn(`      ⚠️ [TOGETHER AI] Verification failed: ${error.message}`);
    }
  }
  
  // 4. Try Cloudflare (LAST RESORT)
  if (CF_ACCOUNT_ID && CF_API_TOKEN) {
    try {
      console.log(`      🔍 [CLOUDFLARE] Verifying color: "${desiredColor}"${desiredMaterial ? `, material: "${desiredMaterial}"` : ''}`);
      result = await verifyWithCloudflare(imageUrl, desiredColor, desiredMaterial, productTitle, category, startTime);
      
      // Cache the result
      await setCachedVerification(imageUrl, desiredColor, desiredMaterial, category, result);
      
      console.log(`      ${result ? '✅' : '❌'} [CLOUDFLARE] Result: ${result ? 'MATCH' : 'NO MATCH'}`);
      return {
        isMatch: result,
        service: 'cloudflare',
        color: desiredColor,
        material: desiredMaterial
      };
    } catch (error: any) {
      console.warn(`      ⚠️ [CLOUDFLARE] Verification failed: ${error.message}`);
    }
  }
  
  // Cache negative result to avoid retrying
  await setCachedVerification(imageUrl, desiredColor, desiredMaterial, category, false);
  
  console.log(`      ❌ [NONE] No AI service available for verification`);
  return {
    isMatch: false,
    service: 'none',
    color: desiredColor,
    material: desiredMaterial
  };
}

// ============================================
// NEW: Pixtral 12B Verification (Primary)
// ============================================

async function verifyWithPixtral(
  imageUrl: string,
  desiredColor: string,
  desiredMaterial: string | undefined,
  productTitle: string,
  category: string,
  startTime: number
): Promise<boolean> {
  const prompt = `You must answer with ONLY ONE WORD: either "yes" or "no". Nothing else.

QUESTION: Does this ${category} match the color "${desiredColor}"?

Product title: "${productTitle}"
${desiredMaterial ? `Required material: ${desiredMaterial}` : ''}

RULES:
- Answer "yes" ONLY if "${desiredColor}" is the PRIMARY/DOMINANT color (not just an accent or secondary color)
- If the item is multi-colored and "${desiredColor}" is only an accent, trim, or secondary color, answer: no
- Example: Navy shoe with white accents → answer "no" for white, answer "yes" for navy
- If the description includes accents (e.g., "Blue with Neon accent"), verify both the primary color and the accent details
- The item must match the full color description, not just part of it
${desiredMaterial ? `- If material appears to be ${desiredMaterial}, answer: yes. If clearly different material in title, answer: no` : ''}

CRITICAL: Reply with ONLY the word "yes" or ONLY the word "no". Do not explain. Do not add punctuation.`;

  try {
    const response = await fetch("https://api.mistral.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${MISTRAL_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "pixtral-12b-2409",
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageUrl } }
          ]
        }],
        max_tokens: 5,
        temperature: 0.1
      })
    });

    const responseTime = Date.now() - startTime;

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Pixtral API error: ${response.status} - ${errorText}`);
    }

    const result: any = await response.json();
    const rawAnswer = result.choices?.[0]?.message?.content || "";
    console.log(`         📝 Pixtral raw response: "${rawAnswer}"`);
    
    const answer = rawAnswer.toLowerCase().trim();
    const containsYes = answer.includes("yes");
    const containsNo = answer.includes("no");

    if ((containsYes && containsNo) || (!containsYes && !containsNo)) {
      console.log(`         ⚠️ Ambiguous response - defaulting to NO MATCH`);
      await trackMetric("pixtral", "color_verification", true, responseTime);
      return false;
    }

    const isMatch = containsYes;
    console.log(`         🎯 Parsed as: ${isMatch ? 'YES (MATCH)' : 'NO (REJECT)'}`);
    
    await trackMetric("pixtral", "color_verification", true, responseTime);
    return isMatch;
    
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    console.error(`         ❌ Pixtral error: ${error.message}`);
    await trackMetric("pixtral", "color_verification", false, responseTime, undefined, error.message);
    throw error;
  }
}

// ============================================
// NEW: Gemini 2.0 Flash Verification (Fallback)
// ============================================

async function verifyWithGemini(
  imageUrl: string,
  desiredColor: string,
  desiredMaterial: string | undefined,
  productTitle: string,
  category: string,
  startTime: number
): Promise<boolean> {
  const imageData = await fetchImageAsBase64(imageUrl);
  if (!imageData) throw new Error("Failed to fetch image");

  const prompt = `You must answer with ONLY ONE WORD: either "yes" or "no". Nothing else.

QUESTION: Does this ${category} match the color "${desiredColor}"?

Product title: "${productTitle}"
${desiredMaterial ? `Required material: ${desiredMaterial}` : ''}

RULES:
- Answer "yes" ONLY if "${desiredColor}" is the PRIMARY/DOMINANT color (not just an accent or secondary color)
- If the item is multi-colored and "${desiredColor}" is only an accent, trim, or secondary color, answer: no
- Example: Navy shoe with white accents → answer "no" for white, answer "yes" for navy
- If the description includes accents (e.g., "Blue with Neon accent"), verify both the primary color and the accent details
- The item must match the full color description, not just part of it
${desiredMaterial ? `- If material appears to be ${desiredMaterial}, answer: yes. If clearly different material in title, answer: no` : ''}

CRITICAL: Reply with ONLY the word "yes" or ONLY the word "no". Do not explain. Do not add punctuation.`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: imageData.mimeType,
                  data: imageData.base64
                }
              }
            ]
          }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 10
          }
        })
      }
    );

    const responseTime = Date.now() - startTime;

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const result: any = await response.json();
    const rawAnswer = result.candidates?.[0]?.content?.parts?.[0]?.text || "";
    console.log(`         📝 Gemini raw response: "${rawAnswer}"`);
    
    const answer = rawAnswer.toLowerCase().trim();
    const containsYes = answer.includes("yes");
    const containsNo = answer.includes("no");

    if ((containsYes && containsNo) || (!containsYes && !containsNo)) {
      console.log(`         ⚠️ Ambiguous response - defaulting to NO MATCH`);
      await trackMetric("gemini", "color_verification", true, responseTime);
      return false;
    }

    const isMatch = containsYes;
    console.log(`         🎯 Parsed as: ${isMatch ? 'YES (MATCH)' : 'NO (REJECT)'}`);
    
    await trackMetric("gemini", "color_verification", true, responseTime);
    return isMatch;
    
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    console.error(`         ❌ Gemini error: ${error.message}`);
    await trackMetric("gemini", "color_verification", false, responseTime, undefined, error.message);
    throw error;
  }
}

async function verifyWithCloudflare(
  imageUrl: string,
  desiredColor: string,
  desiredMaterial: string | undefined,
  productTitle: string,
  category: string,
  startTime: number
): Promise<boolean> {
  const imageData = await fetchImageAsBase64(imageUrl);
  if (!imageData) throw new Error("Failed to fetch image");
  
  // Convert base64 to byte array (same format as analyzeWithCloudflare)
  const buffer = Buffer.from(imageData.base64, 'base64');
  const imageArray = Array.from(buffer);
  
  let prompt = `You are verifying a product match with strict accuracy.

Product title: "${productTitle}"
Required color: ${desiredColor}
${desiredMaterial ? `Required material: ${desiredMaterial}` : ''}

VERIFICATION:
1. COLOR: Does this ${category} match the color description "${desiredColor}"?
   - Verify the exact color specification provided
   - The specified color must be the PRIMARY/DOMINANT color (not just an accent or secondary color)
   - If the item is multi-colored and "${desiredColor}" is only an accent, trim, or secondary color, REJECT it
   - Example: Navy shoe with white accents → REJECT for "white", ACCEPT for "navy"
   - If the description includes accents or secondary colors (e.g., "Blue with Neon accent"), verify both the primary color and the accent details
   - The item must match the full color description, not just part of it
${desiredMaterial ? `2. MATERIAL: Does this ${category} appear to be made of ${desiredMaterial}? Check the visual texture and product title. If the title mentions a different material, reject it.` : ''}

This is strict verification - only confirm if the item matches the exact color specification.
Answer: yes or no`;
  
  try {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/ai/run/@cf/llava-hf/llava-1.5-7b-hf`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${CF_API_TOKEN}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt,
          image: imageArray,  // Use byte array instead of base64 string
          max_tokens: 10
        })
      }
    );
    
    const responseTime = Date.now() - startTime;
    
    if (!response.ok) throw new Error(`Cloudflare error: ${response.status}`);
    
    const result: any = await response.json();
    // Check both description and response fields (Cloudflare changed response structure)
    const answer = (result.result?.description || result.result?.response || "").toLowerCase();
    const isMatch = answer.includes("yes");
    
    await trackMetric("cloudflare", "color_verification", true, responseTime);
    
    return isMatch;
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    await trackMetric("cloudflare", "color_verification", false, responseTime, undefined, error.message);
    throw error;
  }
}

async function verifyWithTogetherAI(
  imageUrl: string,
  desiredColor: string,
  desiredMaterial: string | undefined,
  productTitle: string,
  category: string,
  startTime: number
): Promise<boolean> {
  let prompt = `You must answer with ONLY ONE WORD: either "yes" or "no". Nothing else.

QUESTION: Does this ${category} match the color "${desiredColor}"?

Product title: "${productTitle}"
${desiredMaterial ? `Required material: ${desiredMaterial}` : ''}

RULES:
- Answer "yes" ONLY if "${desiredColor}" is the PRIMARY/DOMINANT color (not just an accent or secondary color)
- If the item is multi-colored and "${desiredColor}" is only an accent, trim, or secondary color, answer: no
- Example: Navy shoe with white accents → answer "no" for white, answer "yes" for navy
- If the description includes accents (e.g., "Blue with Neon accent"), verify both the primary color and the accent details
- The item must match the full color description, not just part of it
${desiredMaterial ? `- If material appears to be ${desiredMaterial}, answer: yes. If clearly different material in title, answer: no` : ''}

CRITICAL: Reply with ONLY the word "yes" or ONLY the word "no". Do not explain. Do not add punctuation.`;
  
  try {
    const response = await fetch("https://api.together.xyz/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${TOGETHER_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8",
        messages: [{
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageUrl } }
          ]
        }],
        max_tokens: 5,
        temperature: 0.1
      })
    });
    
    const responseTime = Date.now() - startTime;
    
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Together AI API error: ${response.status} - ${errorText}`);
    }
    
    const result: any = await response.json();
    
    // Debug: Log the raw response
    const rawAnswer = result.choices?.[0]?.message?.content || "";
    console.log(`         📝 Together AI raw response: "${rawAnswer}"`);
    
    const tokensUsed = result.usage?.total_tokens || 0;
    const answer = rawAnswer.toLowerCase().trim();
    
    // Check if response contains "yes" or "no"
    const containsYes = answer.includes("yes");
    const containsNo = answer.includes("no");
    
    // If both or neither, log warning and default to no match
    if ((containsYes && containsNo) || (!containsYes && !containsNo)) {
      console.log(`         ⚠️ Ambiguous response - defaulting to NO MATCH`);
      await trackMetric("together", "color_verification", true, responseTime, tokensUsed);
      return false;
    }
    
    const isMatch = containsYes;
    console.log(`         🎯 Parsed as: ${isMatch ? 'YES (MATCH)' : 'NO (REJECT)'}`);
    
    await trackMetric("together", "color_verification", true, responseTime, tokensUsed);
    
    return isMatch;
  } catch (error: any) {
    const responseTime = Date.now() - startTime;
    console.error(`         ❌ Together AI error: ${error.message}`);
    await trackMetric("together", "color_verification", false, responseTime, undefined, error.message);
    throw error;
  }
}

// ============================================
// HELPER FUNCTIONS
// ============================================

async function fetchImageAsBase64(imageUrl: string): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const response = await fetch(imageUrl);
    if (!response.ok) return null;
    
    const contentType = response.headers.get('content-type') || '';
    let mimeType = 'image/jpeg';
    if (contentType.includes('png')) mimeType = 'image/png';
    else if (contentType.includes('webp')) mimeType = 'image/webp';
    
    const buffer = await response.buffer();
    const base64 = buffer.toString('base64');
    
    return { base64, mimeType };
  } catch (error) {
    return null;
  }
}

export function getAIStatus() {
  return {
    claude: !!anthropic,
    cloudflare: !!(CF_ACCOUNT_ID && CF_API_TOKEN),
    together: !!TOGETHER_API_KEY,
    openai: !!openaiDirect,
    gemini: !!gemini
  };
}

// ============================================
// CACHE STATISTICS (for dashboard)
// ============================================

export async function getCacheStatistics() {
  try {
    const totalEntries = await db.select({ count: sql<number>`count(*)` })
      .from(verificationCache);
    
    const oldestEntry = await db.select({ createdAt: verificationCache.createdAt })
      .from(verificationCache)
      .orderBy(verificationCache.createdAt)
      .limit(1);
    
    const newestEntry = await db.select({ createdAt: verificationCache.createdAt })
      .from(verificationCache)
      .orderBy(sql`${verificationCache.createdAt} DESC`)
      .limit(1);
    
    return {
      totalEntries: totalEntries[0]?.count || 0,
      oldestEntry: oldestEntry[0]?.createdAt || null,
      newestEntry: newestEntry[0]?.createdAt || null,
    };
  } catch (error) {
    console.error("Failed to get cache stats:", error);
    return { totalEntries: 0, oldestEntry: null, newestEntry: null };
  }
}

