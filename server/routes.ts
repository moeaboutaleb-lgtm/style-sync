import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertClothingItemSchema, insertSavedOutfitSchema, aiMetrics } from "@shared/schema";
import { setupAuth, isAuthenticated } from "./supabaseAuth";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { fromZodError } from "zod-validation-error";
import { load } from "cheerio";
import fetch from "node-fetch";
import { searchFashionProduct } from "./fashionProductSearch";
import { getUserDailyInspirations, checkAndGenerateIfNeeded, getWeatherTypeFromConditions } from "./inspirationService";
import { getWeather } from "./weatherService";
import { generateOutfits, analyzeClothingImage, verifyProduct, getAIStatus, getCacheStatistics } from "./aiService";
import { db } from "./db";
import { desc, gte } from "drizzle-orm";
import path from "path";
import { fileURLToPath } from 'url';

// Validate OpenAI environment variables
if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
  console.error("Warning: OpenAI integration not configured. Outfit generation will not work.");
}

// Initialize Claude for outfit generation (primary)
let anthropic: Anthropic | null = null;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
// Claude 4 Sonnet (released May 2025) - Claude 3.5 is deprecated
const CLAUDE_MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-4-20250514";

if (ANTHROPIC_API_KEY) {
  anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });
  console.log(`✅ Claude initialized for outfit generation (model: ${CLAUDE_MODEL})`);
} else {
  console.warn("⚠️ Claude not configured, will use OpenAI for outfit generation");
}

// Using Replit's AI Integrations service for text-based OpenAI access (outfit generation fallback)
// Note: This proxy doesn't support vision API, so we use direct OpenAI for image analysis
const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

// Direct OpenAI client for vision API capabilities (image analysis)
let openaiDirect: OpenAI | null = null;
if (process.env.OPENAI_API_KEY) {
  openaiDirect = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
} else {
  console.error("Warning: OPENAI_API_KEY not configured. Image analysis will not work.");
}

// Background removal uses Python rembg library (free, no API keys needed)

const outfitRequestSchema = z.object({
  selectedItems: z.array(z.object({
    id: z.string(),
    name: z.string(),
    category: z.string(),
    source: z.string(),
    isSelected: z.boolean(),
    color: z.string().nullable().optional(),
    materials: z.array(z.string()).optional().default([]),
  })).max(20),
  style: z.string().min(1).max(50), // Required - desktop fires 6 parallel requests, one per style
  gender: z.enum(["male", "female"]),
  desiredLayerCount: z.number().min(1).max(3).nullable().optional(),
});

// Style options (for reference only - frontend fires parallel requests)
const STYLE_OPTIONS = ["Streetwear", "Sporty", "Minimal", "Casual", "Smart Casual", "Formal"] as const;

// Helper: Compute effective layer count based on selected items
// Layers only apply to Tops category
// Auto mode (no desiredLayerCount) = 1 layer, UNLESS user selected Outerwear without a Top → then 2 layers
function computeLayerPreference(
  selectedItems: Array<{ category: string }>,
  desiredLayerCount?: number
): { effectiveLayers: number; needsUnderlayer: boolean; needsOuterlayer: boolean; hasOuterwear: boolean; hasTops: boolean } {
  const hasOuterwear = selectedItems.some(item => 
    item.category === "Outerwear" || item.category.toLowerCase().includes("jacket")
  );
  const hasTops = selectedItems.some(item => item.category === "Tops");
  
  // If user explicitly set layer count, use it
  if (desiredLayerCount !== undefined) {
    return {
      effectiveLayers: desiredLayerCount,
      needsUnderlayer: desiredLayerCount >= 2 && hasOuterwear && !hasTops,
      needsOuterlayer: desiredLayerCount >= 2 && hasTops && !hasOuterwear,
      hasOuterwear,
      hasTops,
    };
  }
  
  // Auto mode: only bump to 2 layers when Outerwear is selected WITHOUT a Top
  // This way AI knows it needs to suggest a base layer
  if (hasOuterwear && !hasTops) {
    // User has jacket but no top → need 2 layers, AI must suggest underlayer
    return { 
      effectiveLayers: 2, 
      needsUnderlayer: true,
      needsOuterlayer: false,
      hasOuterwear,
      hasTops,
    };
  }
  
  // Default: 1 layer (including when user has both Outerwear + Top)
  return { effectiveLayers: 1, needsUnderlayer: false, needsOuterlayer: false, hasOuterwear, hasTops };
}

// Style-specific inspiration briefs - open-ended to allow AI creativity
const STYLE_GUIDELINES: Record<string, {
  brief: string;
  avoid: string;
}> = {
  "Streetwear": {
    brief: `Urban culture meets self-expression. Born from skate parks, hip-hop, and city streets. 
The outfit makes a statement before you say a word.

Think oversized proportions, bold graphics, statement sneakers. Layer with attitude.
Mix high and low - luxury pieces with thrift finds. Sneakers anchor every look.`,
    avoid: "Avoid anything corporate or overly polished."
  },
  "Sporty": {
    brief: `Athletic energy for everyday life. Performance-ready but stylish enough off the field.
Functional, clean, effortlessly active.

Streamlined silhouettes that move with you. Technical meets casual.
Blend athletic staples with street-ready pieces. Comfort is king.`,
    avoid: "Avoid stiff formal pieces that restrict movement."
  },
  "Minimal": {
    brief: `Comfort-first luxury that looks effortlessly expensive. The stylishness comes from perfect coordination - colors and pieces that match together harmoniously, creating a cohesive, minimal aesthetic.

Premium basics where each piece complements the others in color, texture, and proportion. The whole outfit looks stylish because of this perfect matching - not because of individual statement pieces. Quality materials that feel expensive. Rich, muted neutrals that coordinate seamlessly.

The philosophy: Comfortable pieces that look curated and expensive without trying. The magic is in the coordination - colors that flow together, pieces that feel like they were made to be worn together.`,
    avoid: "Avoid formal pieces, loud patterns, obvious branding, stiff fabrics, uncomfortable pieces, or anything that prioritizes form over comfort. Avoid pieces that clash or don't coordinate - everything should work together harmoniously."
  },
  "Casual": {
    brief: `Effortless everyday style. Weekend-ready, approachable, comfortable without being sloppy.
The outfit you reach for when you want to look good without trying.

Relaxed fits that still look put-together. Easy layers, natural texture mixing.
Dress it up or down with footwear. Versatility is key.`,
    avoid: "Avoid anything too formal or too athletic."
  },
  "Smart Casual": {
    brief: `The sweet spot between polished and relaxed. Professional enough for dinner,
comfortable enough for all day. Elevated everyday dressing.

Refined but not rigid. Pair structured pieces with casual elements.
Quality materials and thoughtful details elevate the basics.`,
    avoid: "Avoid extremes - nothing too sporty or too formal."
  },
  "Formal": {
    brief: `Occasion dressing done right. Polished, refined, commanding presence.
For moments that matter. Confidence through impeccable presentation.

Tailored, structured, intentional. Every piece fits perfectly.
Invest in fit above all. Subtle details and quality craftsmanship matter.`,
    avoid: "Avoid casual elements that break the elegance."
  }
};

const aiSuggestionSchema = z.object({
  name: z.string(),
  category: z.string(),
});

const scrapeImageSchema = z.object({
  url: z.string().url(),
});

const updatePreferencesSchema = z.object({
  modelGender: z.enum(["male", "female"]),
});

const analyzeClothingSchema = z.object({
  image: z.string(), // Base64 encoded image
});

const removeBackgroundSchema = z.object({
  image: z.string(), // Base64 encoded image
});

const generateOutfitImageSchema = z.object({
  pieces: z.array(z.object({
    name: z.string(),
    category: z.string(),
  })).max(10),
  style: z.string().min(1).max(50),
  gender: z.enum(["male", "female"]),
});

// Helper: Check if selected items are compatible with a given style
// This is purely informational - does NOT affect outfit generation
async function checkStyleCompatibility(
  selectedItems: Array<{ name: string; category: string; materials?: string[] }>,
  style: string
): Promise<{ compatible: boolean; reason: string }> {
  try {
    const itemsList = selectedItems
      .map(item => {
        const materials = item.materials && item.materials.length > 0 
          ? ` (${item.materials.join(', ')})` 
          : '';
        return `${item.name}${materials} [${item.category}]`;
      })
      .join(", ");

    const prompt = `As a fashion expert, check if the user's selected items work well with ${style} style.

User's selected items: ${itemsList}

Question: Do these items work naturally with ${style} style, or would it be a stretch?

Be practical:
- A plain t-shirt works with most casual styles but is a stretch for Formal
- Sneakers work great for Streetwear/Sporty/Casual but less so for Formal
- A blazer can work across many styles depending on styling

Respond with JSON only:
{
  "compatible": true/false,
  "reason": "Brief 1-sentence explanation (positive if compatible, gentle note if not)"
}`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are a fashion expert. Respond only with valid JSON. Be practical and permissive - only mark as incompatible if there's a clear mismatch." },
        { role: "user", content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 150,
    });

    const content = completion.choices[0].message.content || "{}";
    const result = JSON.parse(content.trim());
    
    return {
      compatible: result.compatible ?? true,
      reason: result.reason || "Style check unavailable",
    };
  } catch (error) {
    console.error("Error checking style compatibility:", error);
    // Default to compatible if check fails
    return { compatible: true, reason: "Style works with your selection" };
  }
}

// Helper: Fetch image and convert to base64 for Claude Vision
async function fetchImageAsBase64(imageUrl: string): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const response = await fetch(imageUrl);
    
    if (!response.ok) {
      console.warn(`⚠️ Image fetch failed with status ${response.status}`);
      return null;
    }
    
    const contentType = response.headers.get('content-type');
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const mimeType = contentType && allowedTypes.includes(contentType) 
      ? contentType 
      : 'image/jpeg';
    
    if (contentType && !contentType.startsWith('image/')) {
      console.warn(`⚠️ URL returned non-image content: ${contentType}`);
      return null;
    }
    
    const buffer = await response.arrayBuffer();
    const base64 = Buffer.from(buffer).toString('base64');
    
    return { base64, mimeType };
    
  } catch (error: any) {
    console.warn(`⚠️ Failed to fetch/convert image:`, error.message);
    return null;
  }
}

// Shared function: Generate outfit for a single style
// This contains the core logic used by both /api/outfits/generate and /api/outfits/refresh
async function generateOutfitForStyle(
  userId: string,
  selectedItems: Array<{ id: string; name: string; category: string; source: string; isSelected: boolean; color?: string | null; materials?: string[] }>,
  style: string,
  gender: "male" | "female",
  desiredLayerCount?: number | null,
  previousOutfit?: { name: string; pieces: Array<any> }
): Promise<{
  pieces: Array<any>;
  compatible: boolean;
  compatibilityReason: string;
  selectedItemsWithImages: Array<any>;
  outfitName?: string;
  remainingOutfits?: Array<{ name: string; pieces: Array<any> }>;
  selectedOutfitIndex?: number;
}> {
  // Check compatibility (informational only - does NOT affect generation)
  console.log(`Checking style compatibility for ${style}...`);
  const compatibility = await checkStyleCompatibility(selectedItems, style);
  console.log(`Style compatibility: ${compatibility.compatible ? 'YES' : 'NO'} - ${compatibility.reason}`);

  // Build user pieces with images - fetch from database for each selected item
  const userPiecesWithImages = await Promise.all(
    selectedItems.map(async (item) => {
      // Try to get the item's image from the database
      let imageUrl: string | null = null;
      
      // If the item has an id, fetch the image from DB
      if (item.id) {
        imageUrl = await storage.getClothingItemImage(item.id, userId);
      }
      
      return {
        name: item.name,
        category: item.category,
        color: item.color,
        materials: item.materials,
        isUserSelected: true,
        imageUrl: imageUrl,
        id: item.id,
      };
    })
  );
  
  const userPieces = userPiecesWithImages.map(item => ({
    name: item.name,
    category: item.category,
    isUserSelected: true,
    imageUrl: item.imageUrl,
    id: item.id,
  }));

  // Fetch user item images and convert to base64 for Claude Vision
  console.log(`📸 Preparing user item images for Claude Vision...`);
  const imageContents = await Promise.all(
    userPiecesWithImages
      .filter(item => item.imageUrl)
      .map(async (item) => {
        const base64Data = await fetchImageAsBase64(item.imageUrl!);
        if (base64Data) {
          return {
            type: "image" as const,
            source: {
              type: "base64" as const,
              media_type: base64Data.mimeType as "image/jpeg" | "image/png" | "image/webp",
              data: base64Data.base64
            }
          };
        }
        return null;
      })
  );

  const validImages = imageContents.filter((img): img is NonNullable<typeof img> => img !== null);
  console.log(`📸 Prepared ${validImages.length}/${selectedItems.length} user item images for Claude Vision`);

  // Compute effective layer count (auto-detects 2 layers when jacket selected)
  const layerPreference = computeLayerPreference(selectedItems, desiredLayerCount);
  console.log(`Layer preference: ${layerPreference.effectiveLayers} layers, needsUnderlayer: ${layerPreference.needsUnderlayer}, needsOuterlayer: ${layerPreference.needsOuterlayer}`);

  const userCategories = new Set(selectedItems.map(item => item.category));
  const neededCategories = ["Tops", "Bottoms", "Shoes"];
  let missingCategories = neededCategories.filter(cat => !userCategories.has(cat));
  
  // If user has outerwear but needs an underlayer (2+ layers), ensure Tops is in missing categories
  if (layerPreference.needsUnderlayer && !missingCategories.includes("Tops")) {
    missingCategories = ["Tops", ...missingCategories];
    console.log(`Added Tops to missing categories for underlayer (jacket selected, need base top)`);
  }
  
  // If user has top but needs an outerlayer (2+ layers), add Outerwear to missing categories
  if (layerPreference.needsOuterlayer && !missingCategories.includes("Outerwear")) {
    missingCategories = ["Outerwear", ...missingCategories];
    console.log(`Added Outerwear to missing categories for outerlayer (top selected, user wants 2+ layers)`);
  }

  let aiSuggestions: Array<any> = [];
  let outfitSets: Array<{ name: string; pieces: Array<any> }> = []; // Declare outside to access at return
  let selectedOutfitSetName: string | undefined = undefined;
  let selectedOutfitIndex: number | undefined = undefined;
  
  if (missingCategories.length > 0) {
    // Extract user's color palette for color coordination
    const userColors = selectedItems
      .filter(i => i.color)
      .map(i => i.color!.toLowerCase());
    const userColorPalette = [...new Set(userColors)];
    
    // Build detailed item descriptions with prominent color/material info
    const itemsWithDetails = selectedItems
      .map(i => {
        const colorInfo = i.color ? `COLOR: ${i.color.toUpperCase()}` : 'COLOR: unspecified';
        const materials = i.materials && i.materials.length > 0 ? `MATERIALS: ${i.materials.join(', ')}` : '';
        return `- ${i.name.substring(0, 100)} [${i.category}] (${colorInfo}${materials ? ', ' + materials : ''})`;
      })
      .slice(0, 10)
      .join("\n");
    
    const sanitizedStyle = style.substring(0, 50);
    const genderPrefix = gender === "male" ? "men's" : "women's";
    
    // Get current year dynamically
    const currentYear = new Date().getFullYear();
    
    // Get style-specific guidelines (fallback to Casual if unknown style)
    const styleGuide = STYLE_GUIDELINES[sanitizedStyle] || STYLE_GUIDELINES["Casual"];
    
    // Build example format for AI with NEW searchQuery field
    const styleExamples = missingCategories.map(cat => {
      return `{
          "name": "${genderPrefix} [full descriptive name 6-10 words]",
          "searchQuery": "[3-5 optimized search keywords]",
          "color": "[Specific Color]",
          "material": "[Specific Material]",
          "style": "[detailed style attributes]",
          "category": "${cat}",
          "description": "[Why this completes the outfit]"
        }`;
    }).join(",\n        ");

    // Build layer-specific instructions
    let layerInstructions = "";
    if (layerPreference.needsUnderlayer) {
      layerInstructions = `
The user has selected outerwear/jacket. Include a complementary base layer that works under the jacket.`;
    } else if (layerPreference.needsOuterlayer) {
      layerInstructions = `
The user has a top and wants ${layerPreference.effectiveLayers} layers. Include a stylish jacket or outerwear that complements their top.`;
    } else if (layerPreference.hasOuterwear && layerPreference.effectiveLayers >= 2) {
      layerInstructions = `
This is a ${layerPreference.effectiveLayers}-layer outfit with outerwear. Ensure pieces complement the layered look.`;
    } else if (layerPreference.effectiveLayers >= 2) {
      layerInstructions = `
The user wants ${layerPreference.effectiveLayers} top layers.`;
    }

    // Build color coordination section
    let colorCoordination = "";
    if (userColorPalette.length > 0) {
      colorCoordination = `
The user's items feature: ${userColorPalette.join(", ")}. Suggest pieces that complement these colors.`;
    }

    // Build previous outfit section for refresh
    let previousOutfitSection = "";
    if (previousOutfit) {
      const previousPieces = previousOutfit.pieces
        .filter((p: any) => !p.isUserSelected)
        .map((p: any) => `- ${p.name} (${p.category}, ${p.color || 'any color'}, ${p.material || 'any material'})`)
        .join("\n");
      
      previousOutfitSection = `
---
## PREVIOUS OUTFIT (for reference):
The user previously saw an outfit named "${previousOutfit.name}" with these AI-suggested pieces:
${previousPieces}

Generate a fresh, alternative outfit that feels different from the previous one while staying true to ${sanitizedStyle} style.
`;
    }

    const prompt = `You are a creative ${sanitizedStyle.toUpperCase()} fashion stylist who knows current trends.

Your expertise:
- Understanding current ${currentYear} fashion trends and creating outfits that transform people into confident, stylish versions of themselves
- Creating cohesive looks that complement a client's existing wardrobe
- Selecting pieces that are actually available and easy to find online

## ${sanitizedStyle.toUpperCase()} STYLE GUIDELINES:
${styleGuide.brief}

${styleGuide.avoid}
${colorCoordination}
${layerInstructions}

---

## USER'S SELECTED WARDROBE ITEMS:
${itemsWithDetails}

${validImages.length > 0 ? `I'm showing you ${validImages.length} photos of the user's actual wardrobe items below. Study them carefully to understand their style, colors, and how your suggestions should complement them.` : ''}
${previousOutfitSection}
---
## YOUR TASK:
Generate 3 complete ${sanitizedStyle.toUpperCase()} outfit options by suggesting items for: ${missingCategories.join(", ")}

Each outfit should complement the user's selected items and match the ${sanitizedStyle} aesthetic.

## CRITICAL - BE EXTREMELY DESCRIPTIVE FOR SEARCH SUCCESS:
Each piece MUST include:
- "name": A FULL descriptive product name (6-10 words) - e.g., "${genderPrefix} charcoal grey merino wool crewneck sweater" NOT just "sweater"
- "searchQuery": Optimized search keywords (3-5 words) - e.g., "charcoal merino sweater crewneck"
- "color": Specific color name (Navy Blue, Charcoal Grey, Olive Green, etc.)
- "material": Specific material (Merino Wool, Cotton Twill, Italian Leather, etc.)
- "style": Detailed style attributes (e.g., "slim fit, crew neck, ribbed trim")
- "description": Why this piece completes the outfit (one sentence)
- "category": Must match: ${missingCategories.join(", ")}

## EXAMPLE FORMAT:
{
  "outfits": [
    {
      "name": "Smart Casual Look",
      "pieces": [
        {
          "name": "${genderPrefix} charcoal grey merino wool crewneck sweater",
          "searchQuery": "charcoal merino wool sweater crewneck",
          "color": "Charcoal Grey",
          "material": "Merino Wool",
          "style": "slim fit, crew neck, ribbed trim",
          "category": "Tops",
          "description": "Elevates the outfit with texture while keeping it casual"
        }
      ]
    }
  ]
}

## REQUIREMENTS:
- Every "name" MUST be 6-10 words long and HIGHLY descriptive
- Every "name" MUST start with "${genderPrefix}"
- Every piece MUST include "searchQuery" with 3-5 optimized keywords
- Be SPECIFIC with colors (not "blue" but "Navy Blue" or "Sky Blue")
- Be SPECIFIC with materials (not "cotton" but "Cotton Twill" or "Organic Cotton")
- "style" should describe fit, cut, and design details
- Choose items that are commonly available (think Zara, H&M, Uniqlo, ASOS)
- Provide exactly 3 outfit sets
- Each outfit must have ${missingCategories.length} pieces`;

    let content: string | null = null;
    let aiProvider: string = "Unknown"; // Track which AI generated the response
    
    // Try Claude first (primary) - WITH VISION
    if (anthropic) {
      try {
        console.log(`💎 Generating outfit with Claude Vision (${CLAUDE_MODEL}) for ${sanitizedStyle}...`);
        console.log(`📸 Sending ${validImages.length} user item images to Claude`);
        
        // Build message content: text prompt + user item images
        const messageContent: Array<any> = [
          {
            type: "text",
            text: prompt
          },
          ...validImages
        ];
        
        const message = await anthropic.messages.create({
          model: CLAUDE_MODEL,
          max_tokens: 3000, // Increased for more detailed responses
          temperature: 0.85,
          messages: [{ role: "user", content: messageContent }]
        });

        const claudeContent = message.content[0];
        if (claudeContent.type === "text") {
          content = claudeContent.text;
          aiProvider = "CLAUDE VISION"; // Track that Claude was used
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:vision-response',message:'Claude Vision raw response',data:{responseLength:content.length,imagesSent:validImages.length,first200chars:content.substring(0,200),last200chars:content.substring(Math.max(0,content.length-200))},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'vision-upgrade'})}).catch(()=>{});
          // #endregion
          console.log(`✅ Claude Vision generated outfit successfully (${message.usage.input_tokens} input tokens, ${message.usage.output_tokens} output tokens)`);
        }
      } catch (error: any) {
        console.error(`❌ Claude failed:`, {
          status: error.status,
          message: error.message,
          type: error.type,
          fullError: JSON.stringify(error, null, 2).substring(0, 500)
        });
        console.log("⚠️ Falling back to OpenAI...");
      }
    }
    
    // Fallback to OpenAI if Claude not available or failed
    if (!content) {
      console.log(`🤖 Generating outfit with OpenAI for ${sanitizedStyle}...`);
      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: `You are a creative ${sanitizedStyle} fashion stylist who stays current with trends. Suggest stylish, on-trend pieces that work within the ${sanitizedStyle} aesthetic. Be creative with colors and materials while maintaining style cohesion. Always respond with valid JSON containing an 'outfits' array with exactly 3 outfit objects.` },
          { role: "user", content: prompt }
        ],
        temperature: 0.85,
        max_tokens: 2000,
      });
      
      content = completion.choices[0].message.content;
      aiProvider = "OPENAI (GPT-4O-MINI)"; // Track that OpenAI was used
      console.log(`✅ OpenAI generated outfit successfully`);
    }
    if (content) {
      try {
        let sanitizedContent = content.trim();
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:929',message:'Before sanitization',data:{contentLength:content.length,first300:content.substring(0,300),startsWithCodeBlock:content.trim().startsWith('```')},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'B,E'})}).catch(()=>{});
        // #endregion
        if (sanitizedContent.startsWith('```')) {
          const firstNewline = sanitizedContent.indexOf('\n');
          const lastCodeFence = sanitizedContent.lastIndexOf('```');
          if (firstNewline !== -1 && lastCodeFence > firstNewline) {
            sanitizedContent = sanitizedContent.substring(firstNewline + 1, lastCodeFence).trim();
          }
        }
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:938',message:'After sanitization',data:{sanitizedLength:sanitizedContent.length,first300:sanitizedContent.substring(0,300),last200:sanitizedContent.substring(Math.max(0,sanitizedContent.length-200))},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'B,E'})}).catch(()=>{});
        // #endregion
        
        const response = JSON.parse(sanitizedContent);
        
        // Handle new outfit sets format or fall back to old format
        outfitSets = [];
        
        if (response.outfits && Array.isArray(response.outfits)) {
          // New format: 3 complete outfit sets
          outfitSets = response.outfits.filter((outfit: any) => 
            outfit && outfit.pieces && Array.isArray(outfit.pieces) && outfit.pieces.length > 0
          );
        } else if (typeof response === 'object' && !Array.isArray(response)) {
          // Old format: alternatives by category - convert to single outfit set
          const pieces: Array<any> = [];
          for (const category of missingCategories) {
            const alternatives = response[category];
            if (Array.isArray(alternatives) && alternatives.length > 0) {
              pieces.push(alternatives[0]);
            }
          }
          if (pieces.length > 0) {
            outfitSets = [{ name: "Generated Outfit", pieces: pieces }];
          }
        }
        
        if (outfitSets.length === 0) {
          console.warn("No valid outfit sets found in AI response");
          outfitSets = [{ name: "Default Outfit", pieces: [] }];
        }
        
        // Display all AI-generated outfits first (before searching) - WITH DYNAMIC AI PROVIDER
        console.log(`\n${'='.repeat(80)}`);
        console.log(`🤖 ${aiProvider} GENERATED ${outfitSets.length} OUTFIT OPTIONS FOR ${sanitizedStyle.toUpperCase()}`);
        console.log(`${'='.repeat(80)}\n`);

        outfitSets.forEach((outfit, idx) => {
          console.log(`\n📋 OUTFIT OPTION ${idx + 1}: "${outfit.name}"`);
          console.log(`${'─'.repeat(60)}`);
          const pieces = outfit.pieces || [];
          pieces.forEach((piece: any, pieceIdx: number) => {
            console.log(`  ${pieceIdx + 1}. ${piece.name || 'Unnamed'}`);
            console.log(`     └─ Category: ${piece.category || 'N/A'}`);
            console.log(`     └─ Color: ${piece.color || 'N/A'} | Material: ${piece.material || 'N/A'}`);
            console.log(`     └─ Search Query: "${piece.searchQuery || 'N/A'}"`);
            console.log(`     └─ Reason: ${piece.description || 'N/A'}`);
          });
        });

        console.log(`\n${'='.repeat(80)}`);
        console.log(`🔍 NOW ATTEMPTING TO FIND PRODUCTS FOR EACH OUTFIT...`);
        console.log(`${'='.repeat(80)}\n`);
        
        // Create array of outfit indices and shuffle them for random selection
        const outfitIndices = Array.from({ length: outfitSets.length }, (_, i) => i);
        // Shuffle array for random order (Fisher-Yates shuffle)
        for (let i = outfitIndices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [outfitIndices[i], outfitIndices[j]] = [outfitIndices[j], outfitIndices[i]];
        }

        // selectedOutfitSetName and selectedOutfitIndex already declared above
        aiSuggestions = [];

        // Try outfits in random order
        for (const outfitIndex of outfitIndices) {
          const outfitSet = outfitSets[outfitIndex];
          
          console.log(`\n${'█'.repeat(80)}`);
          console.log(`🎯 ATTEMPTING OUTFIT SET ${outfitIndex + 1}/${outfitSets.length}: "${outfitSet.name}"`);
          console.log(`${'█'.repeat(80)}\n`);
          
          // Validate pieces in this outfit set
          let validPieces = (outfitSet.pieces || []).filter((piece: any) => {
            if (typeof piece === 'object' && piece !== null) {
              return piece.name && piece.category && (piece.color || piece.material);
            }
            return false;
          });
          
          if (validPieces.length === 0) {
            console.warn(`⚠️  Outfit set ${outfitIndex + 1} has no valid pieces, skipping...\n`);
            continue;
          }
          
          console.log(`📝 This outfit has ${validPieces.length} pieces to search for\n`);
          
          // Search for ALL pieces in this outfit set
          const outfitResults: Array<any> = [];
          let allPiecesFound = true;
          
          for (let i = 0; i < validPieces.length; i++) {
            const piece = validPieces[i];
            const itemName = piece.searchQuery || piece.name;
            const color = piece.color;
            const material = piece.material;
            const category = piece.category;
            const pieceStyle = piece.style;
            
            console.log(`\n  🔎 [${i + 1}/${validPieces.length}] SEARCHING FOR: ${category.toUpperCase()}`);
            console.log(`     Name: "${piece.name}"`);
            console.log(`     Search Query: "${itemName}"`);
            console.log(`     Specs: ${color || 'any color'} | ${material || 'any material'} | ${pieceStyle || 'any style'}`);
            
            const product = await searchProductWithRetry(itemName, category, gender, color, material, pieceStyle);
            
            if (product) {
              console.log(`     ✅ FOUND: ${product.name} (${product.brand} - ${product.price})`);
              outfitResults.push({
                name: product.name,
                category: category,
                isUserSelected: false,
                brand: product.brand,
                price: product.price,
                imageUrl: product.imageUrl,
                buyUrl: product.buyUrl,
                color: color,
                material: material,
                style: pieceStyle,
                aiDescription: piece.description,
              });
            } else {
              console.log(`     ❌ NOT FOUND - Will try next outfit set...\n`);
              allPiecesFound = false;
              break;
            }
          }
          
          // If all pieces found, use this outfit set and break
          if (allPiecesFound && outfitResults.length === validPieces.length) {
            console.log(`\n${'█'.repeat(80)}`);
            console.log(`✅ SUCCESS! OUTFIT SET "${outfitSet.name}" COMPLETE - ALL ${validPieces.length} PIECES FOUND`);
            console.log(`${'█'.repeat(80)}\n`);

            console.log(`📦 FINAL PRODUCTS SELECTED:\n`);
            outfitResults.forEach((result, idx) => {
              console.log(`  ${idx + 1}. ${result.name}`);
              console.log(`     └─ Brand: ${result.brand} | Price: ${result.price}`);
              console.log(`     └─ Category: ${result.category}`);
              console.log(`     └─ AI Reason: ${result.aiDescription || 'N/A'}`);
            });

            console.log(`\n${'='.repeat(80)}\n`);
            
            aiSuggestions = outfitResults;
            selectedOutfitSetName = outfitSet.name;
            selectedOutfitIndex = outfitIndex;
            break; // Exit loop - we found a working outfit
          }
        }
        
        // If all outfit sets failed, add placeholders
        if (aiSuggestions.length === 0) {
          console.warn(`\n⚠️  All ${outfitSets.length} outfit sets failed to find products`);
          console.warn("Adding placeholder items to ensure complete outfit");
          
          const categoryMap: Record<string, string> = {
            "Tops": "shirt",
            "Bottoms": "pants",
            "Shoes": "shoes",
            "Outerwear": "jacket",
            "Accessories": "accessory",
            "Dresses": "dress"
          };
          
          aiSuggestions = missingCategories.map(category => ({
            name: `Suggested ${style} ${categoryMap[category] || category.toLowerCase()}`,
            category: category,
            isUserSelected: false,
            brand: "Browse options",
            price: "Select to shop",
            imageUrl: "",
            buyUrl: "",
            color: undefined,
            material: undefined,
          }));
        }
      } catch (parseError) {
        console.error("Failed to parse AI response:", parseError);
        // Add placeholders for all missing categories if AI fails
        const categoryMap: Record<string, string> = {
          "Tops": "shirt",
          "Bottoms": "pants",
          "Shoes": "shoes",
          "Outerwear": "jacket",
          "Accessories": "accessory",
          "Dresses": "dress"
        };
        aiSuggestions = missingCategories.map(category => ({
          name: `Suggested ${style} ${categoryMap[category] || category.toLowerCase()}`,
          category: category,
          isUserSelected: false,
          brand: "Browse options",
          price: "Select to shop",
          imageUrl: "",
          buyUrl: "",
          color: undefined,
          material: undefined,
        }));
      }
    }
  }

  // Build remaining outfits (all except the selected one)
  const remainingOutfits = outfitSets.length > 0 && selectedOutfitIndex !== undefined
    ? outfitSets
        .map((os, idx) => ({ name: os.name, pieces: os.pieces, originalIndex: idx }))
        .filter((_, idx) => idx !== selectedOutfitIndex)
        .map(({ name, pieces }) => ({ name, pieces }))
    : [];

  const outfit = {
    pieces: [...userPieces, ...aiSuggestions],
    compatible: compatibility.compatible,
    compatibilityReason: compatibility.reason,
    selectedItemsWithImages: userPiecesWithImages,
    outfitName: selectedOutfitSetName,
    remainingOutfits: remainingOutfits.length > 0 ? remainingOutfits : undefined,
    selectedOutfitIndex: selectedOutfitIndex,
  };

  console.log(`\n=== FINAL OUTFIT ===`);
  console.log(`User pieces: ${userPieces.length}`);
  console.log(`AI suggestions: ${aiSuggestions.length}`);
  console.log(`Total pieces: ${outfit.pieces.length}`);
  console.log(`Outfit name: ${outfit.outfitName || 'N/A'}`);
  console.log(`Remaining outfits: ${remainingOutfits.length}`);
  console.log(`Piece details:`, outfit.pieces.map(p => `${p.name} (${p.category})`));
  console.log(`===================\n`);

  return outfit;
}

// Helper: Search for product with style-aware fallback
// Now includes material in search for more accurate product matching
async function searchProductWithRetry(
  itemName: string,
  category: string,
  gender: "male" | "female",
  color?: string,
  material?: string,
  style?: string
): Promise<any> {
  const genderTerm = gender === "male" ? "men's" : "women's";
  
  // Build the most specific search query first: style + material + color + item name
  // Example: "minimalist leather white sneakers" for better product matching
  const buildSearchQuery = (base: string, includeColor = true, includeMaterial = true, includeStyle = true) => {
    let query = base;
    if (includeMaterial && material) {
      query = `${material} ${query}`;
    }
    if (includeColor && color) {
      query = `${color} ${query}`;
    }
    if (includeStyle && style) {
      query = `${style} ${query}`;
    }
    return query;
  };
  
  // ATTEMPT 1: Full search with style + material + color + item name
  const fullSearch = buildSearchQuery(itemName);
  console.log(`  [1] Searching with style+material+color: "${fullSearch}"`);
  let product = await searchFashionProduct(fullSearch, category, gender, color, material);
  if (product) return product;
  
  // ATTEMPT 2: Material + color + item name (without style)
  const materialColorSearch = buildSearchQuery(itemName, true, true, false);
  console.log(`  [2] Searching with material+color: "${materialColorSearch}"`);
  product = await searchFashionProduct(materialColorSearch, category, gender, color, material);
  if (product) return product;
  
  // ATTEMPT 3: Color + item name only
  const colorSearch = buildSearchQuery(itemName, true, false, false);
  console.log(`  [3] Searching with color only: "${colorSearch}"`);
  product = await searchFashionProduct(colorSearch, category, gender, color, material);
  if (product) return product;
  
  // ATTEMPT 4: Just item name with verification
  console.log(`  [4] Searching with item name: "${itemName}"`);
  product = await searchFashionProduct(itemName, category, gender, color, material);
  if (product) return product;

  // ATTEMPT 5: Style-specific generic search
  const categoryMap: Record<string, string> = {
    "Tops": "shirt",
    "Bottoms": "pants",
    "Shoes": "shoes",
    "Outerwear": "jacket",
    "Accessories": "accessories",
    "Dresses": "dress"
  };
  
  // No style-specific fallbacks - use neutral category terms only
  const categoryTerm = categoryMap[category] || category.toLowerCase();
  
  // Include material in fallback search if available
  const genericSearch = material 
    ? `${genderTerm} ${material} ${color || ''} ${categoryTerm}`.trim()
    : `${genderTerm} ${color || ''} ${categoryTerm}`.trim();
  
  console.log(`  [5] Style-specific generic: "${genericSearch}"`);
  product = await searchFashionProduct(genericSearch, category, gender, color, material);
  if (product) return product;
  
  // ATTEMPT 6: Simple color + category (most likely to find products)
  if (color) {
    const simpleColorSearch = `${genderTerm} ${color} ${categoryMap[category] || category.toLowerCase()}`;
    console.log(`  [6] Simple color search: "${simpleColorSearch}"`);
    product = await searchFashionProduct(simpleColorSearch, category, gender, color, material);
    if (product) return product;
  }
  
  // FINAL FALLBACK: Just category
  const ultraSimpleSearch = `${genderTerm} ${categoryMap[category] || category.toLowerCase()}`;
  console.log(`  [7] Ultra-simple fallback: "${ultraSimpleSearch}"`);
  product = await searchFashionProduct(ultraSimpleSearch, category, gender, color, material);
  
  return product;
}

// Helper function to generate outfit for a single style (used in multi-style mode)
// This contains the EXACT logic from the desktop version
async function generateStyleOutfit(
  selectedItems: Array<{ id: string; name: string; category: string; source: string; isSelected: boolean; color?: string | null; materials?: string[] }>,
  style: string,
  gender: "male" | "female",
  missingCategories: string[],
  desiredLayerCount?: number
): Promise<Array<any>> {
  const itemsWithDetails = selectedItems
    .map(i => {
      const color = i.color ? ` in ${i.color}` : '';
      const materials = i.materials && i.materials.length > 0 ? ` (${i.materials.join(', ')})` : '';
      return `${i.name.substring(0, 100)}${color}${materials} [${i.category}]`;
    })
    .slice(0, 10)
    .join(", ");
  
  const sanitizedStyle = style.substring(0, 50);
  const genderPrefix = gender === "male" ? "men's" : "women's";
  
  // Get style-specific guidelines (fallback to Casual if unknown style)
  const styleGuide = STYLE_GUIDELINES[sanitizedStyle] || STYLE_GUIDELINES["Casual"];
  
  // Build example format for AI
  const styleExamples = missingCategories.map(cat => {
    return `{ "name": "${genderPrefix} [item name]", "color": "[color]", "material": "[material]", "style": "[1-3 word fit/silhouette]", "category": "${cat}" }`;
  }).join(",\n        ");

  const prompt = `You are a creative ${sanitizedStyle.toUpperCase()} fashion stylist who knows current trends.

## ${sanitizedStyle.toUpperCase()} STYLE:
${styleGuide.brief}

${styleGuide.avoid}

---

The user has selected: ${itemsWithDetails}
${desiredLayerCount ? `\nUser wants ${desiredLayerCount} top layer${desiredLayerCount > 1 ? 's' : ''} in their outfit.` : ''}

Generate 3 stylish ${sanitizedStyle.toUpperCase()} outfit options with these categories: ${missingCategories.join(", ")}

Use your fashion knowledge to suggest on-trend pieces with appropriate colors, materials, and fits for the ${sanitizedStyle} aesthetic.

For each piece, include a "style" field with a concise 1-3 word description of the silhouette/fit (e.g., "relaxed straight-leg", "oversized boxy", "slim tapered").

{
  "outfits": [
    {
      "name": "Creative ${sanitizedStyle} outfit name",
      "pieces": [
        ${styleExamples}
      ]
    }
  ]
}

REQUIREMENTS:
- Every "name" MUST start with "${genderPrefix}"
- Include specific "color", "material", and "style" for each piece
- "style" should be 1-3 words describing fit/silhouette only
- "category" must match: ${missingCategories.join(", ")}
- Provide exactly 3 outfit sets, each with ${missingCategories.length} pieces`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: `You are an expert ${sanitizedStyle} fashion stylist specializing in this exact aesthetic. You ONLY suggest pieces that are authentically ${sanitizedStyle} style. You never mix styles or suggest generic items. Always respond with valid JSON with an 'outfits' array containing exactly 3 outfit objects.` },
      { role: "user", content: prompt }
    ],
    temperature: 0.8,
    max_tokens: 2000,
  });

  const content = completion.choices[0].message.content;
  if (!content) {
    console.warn(`No AI response for ${sanitizedStyle}`);
    return [];
  }

  try {
    let sanitizedContent = content.trim();
    if (sanitizedContent.startsWith('```')) {
      const firstNewline = sanitizedContent.indexOf('\n');
      const lastCodeFence = sanitizedContent.lastIndexOf('```');
      if (firstNewline !== -1 && lastCodeFence > firstNewline) {
        sanitizedContent = sanitizedContent.substring(firstNewline + 1, lastCodeFence).trim();
      }
    }
    
    const response = JSON.parse(sanitizedContent);
    
    // Handle new outfit sets format or fall back to old format
    let outfitSets: Array<{ name: string; pieces: Array<any> }> = [];
    
    if (response.outfits && Array.isArray(response.outfits)) {
      outfitSets = response.outfits.filter((outfit: any) => 
        outfit && outfit.pieces && Array.isArray(outfit.pieces) && outfit.pieces.length > 0
      );
    } else if (typeof response === 'object' && !Array.isArray(response)) {
      const pieces: Array<any> = [];
      for (const category of missingCategories) {
        const alternatives = response[category];
        if (Array.isArray(alternatives) && alternatives.length > 0) {
          pieces.push(alternatives[0]);
        }
      }
      if (pieces.length > 0) {
        outfitSets = [{ name: "Generated Outfit", pieces: pieces }];
      }
    }
    
    if (outfitSets.length === 0) {
      console.warn(`No valid outfit sets for ${sanitizedStyle}`);
      return [];
    }
    
    console.log(`Got ${outfitSets.length} outfit sets from AI for ${sanitizedStyle}`);
    
    // Try each outfit set sequentially until one succeeds
    for (let outfitIndex = 0; outfitIndex < outfitSets.length; outfitIndex++) {
      const outfitSet = outfitSets[outfitIndex];
      console.log(`  Trying outfit set ${outfitIndex + 1}/${outfitSets.length}: "${outfitSet.name}"`);
      
      // Validate pieces in this outfit set
      let validPieces = (outfitSet.pieces || []).filter((piece: any) => {
        if (typeof piece === 'object' && piece !== null) {
          return piece.name && piece.category && (piece.color || piece.material);
        }
        return false;
      });
      
      if (validPieces.length === 0) {
        console.warn(`  Outfit set ${outfitIndex + 1} has no valid pieces, skipping`);
        continue;
      }
      
      // Search for ALL pieces in this outfit set
      const outfitResults: Array<any> = [];
      let allPiecesFound = true;
      
      for (let i = 0; i < validPieces.length; i++) {
        const piece = validPieces[i];
        const itemName = piece.name;
        const color = piece.color;
        const material = piece.material;
        const category = piece.category;
        const pieceStyle = piece.style; // New: piece-specific style (e.g., "minimalist low-top")
        
        console.log(`    [${i + 1}/${validPieces.length}] Searching: "${itemName}" (${color || 'no color'}, ${material || 'no material'}, ${pieceStyle || 'no style'}) [${sanitizedStyle}]`);
        const product = await searchProductWithRetry(itemName, category, gender, color, material, pieceStyle);
        
        if (product) {
          console.log(`      ✓ Found: ${product.name}`);
          outfitResults.push({
            name: product.name,
            category: category,
            isUserSelected: false,
            brand: product.brand,
            price: product.price,
            imageUrl: product.imageUrl,
            buyUrl: product.buyUrl,
            color: color,
            material: material,
            style: pieceStyle,
          });
        } else {
          console.log(`      ✗ NOT FOUND - trying next outfit set`);
          allPiecesFound = false;
          break;
        }
      }
      
      // If all pieces found, use this outfit set
      if (allPiecesFound && outfitResults.length === validPieces.length) {
        console.log(`  ✓ Outfit set ${outfitIndex + 1} complete!`);
        return outfitResults;
      }
    }
    
    // If all outfit sets failed, add placeholders
    console.warn(`  ⚠️ All outfit sets failed for ${sanitizedStyle}, using placeholders`);
    
    const categoryMap: Record<string, string> = {
      "Tops": "shirt",
      "Bottoms": "pants",
      "Shoes": "shoes",
      "Outerwear": "jacket",
      "Accessories": "accessory",
      "Dresses": "dress"
    };
    
    return missingCategories.map(category => ({
      name: `Suggested ${style} ${categoryMap[category] || category.toLowerCase()}`,
      category: category,
      isUserSelected: false,
      brand: "Browse options",
      price: "Select to shop",
      imageUrl: "",
      buyUrl: "",
      color: undefined,
      material: undefined,
    }));
    
  } catch (parseError: any) {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:553',message:'JSON parse error in generateStyleOutfit',data:{errorMessage:parseError.message,style:sanitizedStyle},timestamp:Date.now(),sessionId:'debug-session',hypothesisId:'A,B,E'})}).catch(()=>{});
    // #endregion
    console.error(`Failed to parse AI response for ${sanitizedStyle}:`, parseError);
    return [];
  }
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup Supabase Auth
  await setupAuth(app);

  // Get current authenticated user
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  // Get all clothing items (includes images for display)
  app.get("/api/wardrobe", isAuthenticated, async (req: any, res) => {
    const startTime = Date.now();
    console.log(`[WARDROBE] Request started after auth`);
    try {
      const userId = req.user.id;
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:566',message:'Wardrobe API called',data:{userId,email:req.user.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      // Return full items including imageUrl so images display in UI
      const items = await storage.getAllClothingItems(userId);
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:569',message:'Wardrobe items fetched',data:{userId,itemCount:items.length,itemIds:items.map((i:any)=>i.id)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      console.log(`[WARDROBE] DB query done in ${Date.now() - startTime}ms, sending ${items.length} items...`);
      res.json(items);
      console.log(`[WARDROBE] Response sent in ${Date.now() - startTime}ms total`);
    } catch (error) {
      console.error("Error fetching wardrobe items:", error);
      res.status(500).json({ error: "Failed to fetch wardrobe items" });
    }
  });
  
  // Get full wardrobe items including images (for outfit generation)
  app.get("/api/wardrobe/full", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const items = await storage.getAllClothingItems(userId);
      res.json(items);
    } catch (error) {
      console.error("Error fetching full wardrobe items:", error);
      res.status(500).json({ error: "Failed to fetch wardrobe items" });
    }
  });
  
  // Get image for a single clothing item (for lazy loading)
  app.get("/api/wardrobe/:id/image", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const imageUrl = await storage.getClothingItemImage(req.params.id, userId);
      if (!imageUrl) {
        return res.status(404).json({ error: "Image not found" });
      }
      res.json({ imageUrl });
    } catch (error) {
      console.error("Error fetching item image:", error);
      res.status(500).json({ error: "Failed to fetch item image" });
    }
  });

  // Add clothing item
  app.post("/api/wardrobe", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const validated = insertClothingItemSchema.parse(req.body);
      const item = await storage.createClothingItem(validated, userId);
      res.json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error adding item:", error);
      res.status(500).json({ error: "Failed to add item to wardrobe" });
    }
  });

  // Toggle item selection
  app.patch("/api/wardrobe/:id/toggle", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const item = await storage.toggleClothingItemSelection(req.params.id, userId);
      if (!item) {
        return res.status(404).json({ error: "Item not found" });
      }
      res.json(item);
    } catch (error) {
      console.error("Error toggling item:", error);
      res.status(500).json({ error: "Failed to toggle item" });
    }
  });

  // Set selection state for multiple items (used by Surprise Me feature)
  app.patch("/api/wardrobe/selection", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const selectionSchema = z.object({
        selectedIds: z.array(z.string()),
      });
      const validated = selectionSchema.parse(req.body);
      await storage.setClothingItemsSelection(userId, validated.selectedIds);
      res.json({ success: true });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error setting selection:", error);
      res.status(500).json({ error: "Failed to set selection" });
    }
  });

  // Update item tags
  app.patch("/api/wardrobe/:id/tags", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const tagsSchema = z.object({
        tags: z.array(z.string()),
      });
      const validated = tagsSchema.parse(req.body);
      const item = await storage.updateClothingItemTags(req.params.id, userId, validated.tags);
      if (!item) {
        return res.status(404).json({ error: "Item not found" });
      }
      res.json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error updating tags:", error);
      res.status(500).json({ error: "Failed to update tags" });
    }
  });

  // Clear all items
  app.delete("/api/wardrobe", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      await storage.clearAllClothingItems(userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error clearing wardrobe:", error);
      res.status(500).json({ error: "Failed to clear wardrobe" });
    }
  });

  // Generate outfit suggestions for one or all styles
  app.post("/api/outfits/generate", isAuthenticated, async (req: any, res) => {
    try {
      // Log incoming request for debugging
      console.log("Outfit generation request:");
      console.log("- Body keys:", Object.keys(req.body || {}));
      console.log("- selectedItems present:", !!req.body?.selectedItems);
      console.log("- selectedItems type:", typeof req.body?.selectedItems);
      console.log("- selectedItems length:", Array.isArray(req.body?.selectedItems) ? req.body.selectedItems.length : 'N/A');
      console.log("- style:", req.body?.style || "(multi-style mode - generating all 6 styles)");
      
      // Validate request body
      const validatedRequest = outfitRequestSchema.parse(req.body);
      const { selectedItems, style, gender, desiredLayerCount } = validatedRequest;

      // Check if OpenAI is configured
      if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        return res.status(503).json({ error: "AI service not configured" });
      }

      // Use shared generation function
      const userId = req.user.id;
      const outfit = await generateOutfitForStyle(userId, selectedItems, style, gender, desiredLayerCount);

      res.json(outfit);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        console.error("OUTFIT GENERATION VALIDATION ERROR:");
        console.error("- Full error:", JSON.stringify(error.errors, null, 2));
        console.error("- Message:", validationError.message);
        console.error("- Request body:", JSON.stringify(req.body, null, 2));
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error generating outfit:", error);
      res.status(500).json({ error: "Failed to generate outfit" });
    }
  });

  // Refresh outfit for a single style (tries remaining outfits first, then generates new ones)
  app.post("/api/outfits/refresh", isAuthenticated, async (req: any, res) => {
    try {
      console.log("Outfit refresh request:");
      console.log("- style:", req.body?.style);
      
      // Validate request body (same schema as generate)
      const validatedRequest = outfitRequestSchema.parse(req.body);
      const { selectedItems, style, gender, desiredLayerCount } = validatedRequest;
      
      // Extract previous outfit from request body (optional)
      const previousOutfit = req.body.previousOutfit as { 
        name: string; 
        pieces: Array<any>;
        remainingOutfits?: Array<{ name: string; pieces: Array<any> }>;
      } | undefined;

      // Check if OpenAI is configured
      if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        return res.status(503).json({ error: "AI service not configured" });
      }

      const userId = req.user.id;

      // NEW: Try remaining outfits first if available
      if (previousOutfit?.remainingOutfits && previousOutfit.remainingOutfits.length > 0) {
        console.log(`🔄 Trying ${previousOutfit.remainingOutfits.length} remaining outfit(s) from original generation...`);
        
        // Build user pieces with images (same as generate)
        const userPiecesWithImages = await Promise.all(
          selectedItems.map(async (item) => {
            let imageUrl: string | null = null;
            if (item.id) {
              imageUrl = await storage.getClothingItemImage(item.id, userId);
            }
            return {
              name: item.name,
              category: item.category,
              color: item.color,
              materials: item.materials,
              isUserSelected: true,
              imageUrl: imageUrl,
              id: item.id,
            };
          })
        );
        
        const userPieces = userPiecesWithImages.map(item => ({
          name: item.name,
          category: item.category,
          isUserSelected: true,
          imageUrl: item.imageUrl,
          id: item.id,
        }));

        // Check compatibility
        const compatibility = await checkStyleCompatibility(selectedItems, style);
        
        // Shuffle remaining outfits for random selection
        const remainingIndices = Array.from({ length: previousOutfit.remainingOutfits.length }, (_, i) => i);
        for (let i = remainingIndices.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [remainingIndices[i], remainingIndices[j]] = [remainingIndices[j], remainingIndices[i]];
        }
        
        // Try each remaining outfit
        for (const idx of remainingIndices) {
          const outfitSet = previousOutfit.remainingOutfits[idx];
          
          console.log(`\n🎯 Trying remaining outfit "${outfitSet.name}" (${idx + 1}/${previousOutfit.remainingOutfits.length})...`);
          
          // Try to find products for this outfit set
          const outfitResults: Array<any> = [];
          let allPiecesFound = true;
          
          for (const piece of outfitSet.pieces) {
            const product = await searchProductWithRetry(
              piece.searchQuery || piece.name,
              piece.category,
              gender,
              piece.color,
              piece.material,
              piece.style
            );
            
            if (product) {
              outfitResults.push({
                name: product.name,
                category: piece.category,
                isUserSelected: false,
                brand: product.brand,
                price: product.price,
                imageUrl: product.imageUrl,
                buyUrl: product.buyUrl,
                color: piece.color,
                material: piece.material,
                style: piece.style,
                aiDescription: piece.description,
              });
            } else {
              allPiecesFound = false;
              break;
            }
          }
          
          if (allPiecesFound && outfitResults.length === outfitSet.pieces.length) {
            // Success! Use this remaining outfit
            console.log(`✅ Successfully found products for remaining outfit "${outfitSet.name}"`);
            
            const remainingOutfits = previousOutfit.remainingOutfits.filter((_, i) => i !== idx);
            
            const outfit = {
              pieces: [...userPieces, ...outfitResults],
              compatible: compatibility.compatible,
              compatibilityReason: compatibility.reason,
              selectedItemsWithImages: userPiecesWithImages,
              outfitName: outfitSet.name,
              remainingOutfits: remainingOutfits.length > 0 ? remainingOutfits : undefined,
              selectedOutfitIndex: idx,
            };
            
            return res.json(outfit);
          }
        }
        
        console.log(`⚠️ All ${previousOutfit.remainingOutfits.length} remaining outfits failed, generating new ones...`);
      }
      
      // If no remaining outfits or all failed, generate new ones with previous outfit context
      const outfit = await generateOutfitForStyle(
        userId, 
        selectedItems, 
        style, 
        gender, 
        desiredLayerCount,
        previousOutfit // Pass previous outfit for variation
      );

      res.json(outfit);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        console.error("OUTFIT REFRESH VALIDATION ERROR:");
        console.error("- Full error:", JSON.stringify(error.errors, null, 2));
        console.error("- Message:", validationError.message);
        console.error("- Request body:", JSON.stringify(req.body, null, 2));
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error refreshing outfit:", error);
      res.status(500).json({ error: "Failed to refresh outfit" });
    }
  });

  // Remove background from image using Python rembg library
  app.post("/api/remove-background", isAuthenticated, async (req: any, res) => {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1061',message:'remove-background: Entry',data:{hasImage:!!req.body?.image,imageLength:req.body?.image?.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'1'})}).catch(()=>{});
    // #endregion
    try {
      console.log("Received background removal request");
      const { image } = removeBackgroundSchema.parse(req.body);
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1067',message:'remove-background: Schema validated',data:{imageLength:image.length,imagePrefix:image.substring(0,30)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'4'})}).catch(()=>{});
      // #endregion
      
      console.log("Starting background removal with rembg...");
      
      // Extract base64 data (remove data:image/...;base64, prefix)
      const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1071',message:'remove-background: Base64 extracted',data:{base64Length:base64Data.length,originalLength:image.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'4'})}).catch(()=>{});
      // #endregion
      
      // Spawn Python process to remove background
      const { spawn } = await import('child_process');
      const { cwd } = await import('process');
      const { access } = await import('fs/promises');
      const { join } = await import('path');
      const currentDir = cwd();
      const scriptPath = join(currentDir, 'server', 'remove_bg.py');
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1076',message:'remove-background: Before spawn',data:{currentDir,scriptPath,command:'python3'},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'2'})}).catch(()=>{});
      // #endregion
      // Check if script file exists
      try {
        await access(scriptPath);
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1082',message:'remove-background: Script file exists',data:{scriptPath},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'2'})}).catch(()=>{});
        // #endregion
      } catch (error) {
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1086',message:'remove-background: Script file NOT found',data:{scriptPath,errorMessage:error instanceof Error?error.message:String(error)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'2'})}).catch(()=>{});
        // #endregion
        throw new Error(`Python script not found at ${scriptPath}`);
      }
      // Use venv Python if available, otherwise fallback to system python3
      const venvPython = join(currentDir, '.venv', 'bin', 'python3');
      const pythonPath = (await access(venvPython).then(() => venvPython).catch(() => 'python3'));
      const python = spawn(pythonPath, [scriptPath], {
        timeout: 45000, // 45 second timeout
        cwd: currentDir,
      });
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1080',message:'remove-background: Process spawned',data:{pid:python.pid,spawned:true},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'5'})}).catch(()=>{});
      // #endregion
      
      let outputData = '';
      let errorData = '';
      let timeoutHandle: NodeJS.Timeout;
      
      // Set up promise to wait for process completion
      const processPromise = new Promise<string>((resolve, reject) => {
        // Timeout handler - kill process if it takes too long
        timeoutHandle = setTimeout(() => {
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1087',message:'remove-background: Timeout triggered',data:{timeout:45000},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'6'})}).catch(()=>{});
          // #endregion
          python.kill('SIGTERM');
          reject(new Error('Background removal timed out after 45 seconds'));
        }, 45000);
        
        python.stdout.on('data', (data) => {
          outputData += data.toString();
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1093',message:'remove-background: stdout data',data:{dataLength:data.toString().length,outputDataLength:outputData.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'7'})}).catch(()=>{});
          // #endregion
        });
        
        python.stderr.on('data', (data) => {
          errorData += data.toString();
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1098',message:'remove-background: stderr data',data:{stderrData:data.toString(),errorDataLength:errorData.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'3'})}).catch(()=>{});
          // #endregion
          console.error('Python stderr:', data.toString());
        });
        
        python.on('close', (code) => {
          clearTimeout(timeoutHandle);
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1105',message:'remove-background: Process closed',data:{exitCode:code,outputDataLength:outputData.length,errorDataLength:errorData.length,hasOutput:!!outputData.trim()},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'7'})}).catch(()=>{});
          // #endregion
          if (code !== 0) {
            console.error("Python process exited with code:", code);
            console.error("Python stderr:", errorData);
            reject(new Error(`Background removal failed (exit code ${code}): ${errorData || 'No error message'}`));
          } else {
            if (!outputData.trim()) {
              reject(new Error('No output from background removal process'));
            } else {
              resolve(outputData.trim());
            }
          }
        });
        
        python.on('error', (error: any) => {
          clearTimeout(timeoutHandle);
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1118',message:'remove-background: Process error event',data:{errorMessage:error.message,errorName:error.name,errorCode:error.code},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'5'})}).catch(()=>{});
          // #endregion
          console.error("Python process error:", error);
          // Provide more helpful error message for ENOENT (Python not found)
          if (error.code === 'ENOENT') {
            reject(new Error('Python 3 is not installed. Background removal requires Python 3.11+ and the rembg library. Please install Python and run: pip install rembg pillow onnxruntime'));
          } else {
            reject(error);
          }
        });
      });
      
      // Send base64 data to Python script via stdin
      python.stdin.write(base64Data);
      python.stdin.end();
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1126',message:'remove-background: Data sent to stdin',data:{base64Length:base64Data.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'4'})}).catch(()=>{});
      // #endregion
      
      // Wait for result
      const resultBase64 = await processPromise;
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1131',message:'remove-background: Process completed successfully',data:{resultLength:resultBase64.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'7'})}).catch(()=>{});
      // #endregion
      
      // Return image with transparent background as PNG
      const processedImage = `data:image/png;base64,${resultBase64}`;
      console.log("Successfully removed background");
      res.json({ image: processedImage });
      
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1140',message:'remove-background: Error caught',data:{errorMessage:error instanceof Error?error.message:String(error),errorName:error instanceof Error?error.name:'Unknown',isZodError:error instanceof z.ZodError},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'ALL'})}).catch(()=>{});
      // #endregion
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error removing background:", error);
      res.status(500).json({ error: "Failed to remove background" });
    }
  });

  // Generate sketch style image using OpenCV
  app.post("/api/sketch-image", isAuthenticated, async (req: any, res) => {
    try {
      console.log("Received sketch generation request");
      // Reuse removeBackgroundSchema as it just expects { image: string }
      // We allow image to be a URL or base64
      const { image } = req.body; 
      
      if (!image) return res.status(400).json({ error: "Image required" });

      let base64Data = '';
      if (image.startsWith('http')) {
        console.log("Fetching image from URL for sketch...");
        const response = await fetch(image);
        if (!response.ok) throw new Error(`Failed to fetch image: ${response.statusText}`);
        const arrayBuffer = await response.arrayBuffer();
        base64Data = Buffer.from(arrayBuffer).toString('base64');
      } else {
        // Extract base64 data
        base64Data = image.replace(/^data:image\/\w+;base64,/, '');
      }
      
      const { spawn } = await import('child_process');
      const { cwd } = await import('process');
      const { join } = await import('path');
      const { access } = await import('fs/promises');
      
      const currentDir = cwd();
      const scriptPath = join(currentDir, 'server', 'fashion_sketch.py');
      
      // Use venv Python if available, otherwise fallback to system python3
      const venvPython = join(currentDir, '.venv', 'bin', 'python3');
      const pythonPath = (await access(venvPython).then(() => venvPython).catch(() => 'python3'));
      
      console.log(`Spawning sketch generator: ${pythonPath} ${scriptPath}`);
      
      const python = spawn(pythonPath, [scriptPath], {
        timeout: 45000,
        cwd: currentDir,
      });
      
      let outputData = '';
      let errorData = '';
      
      python.stdout.on('data', (data) => {
        outputData += data.toString();
      });
      
      python.stderr.on('data', (data) => {
        errorData += data.toString();
      });
      
      const processPromise = new Promise<void>((resolve, reject) => {
        python.on('close', (code) => {
          if (code !== 0) {
            console.error("Sketch generation failed (stderr):", errorData);
            reject(new Error(`Sketch generation failed (exit code ${code})`));
          } else {
            resolve();
          }
        });
        
        python.on('error', (err) => reject(err));
      });
      
      python.stdin.write(base64Data);
      python.stdin.end();
      
      await processPromise;
      
      if (!outputData.trim()) {
        throw new Error("No output from sketch generator");
      }
      
      const processedImage = `data:image/png;base64,${outputData.trim()}`;
      res.json({ image: processedImage });
      
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error generating sketch:", error);
      res.status(500).json({ error: "Failed to generate sketch" });
    }
  });

  // Analyze clothing image with AI
  app.post("/api/analyze-clothing", isAuthenticated, async (req: any, res) => {
    try {
      console.log("Received image analysis request");
      const { image } = analyzeClothingSchema.parse(req.body);
      const analysis = await analyzeClothingImage(image);
      res.json(analysis);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        console.error("Validation error:", validationError.message);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error analyzing clothing:", error);
      res.status(500).json({ error: "Failed to analyze clothing image" });
    }
  });

  // Admin dashboard HTML
  app.get("/admin/ai-stats", isAuthenticated, (req: any, res) => {
    const __filename = fileURLToPath(import.meta.url);
    const __dirname = path.dirname(__filename);
    res.sendFile(path.join(__dirname, 'templates', 'ai-dashboard.html'));
  });

  // Admin AI status endpoint
  app.get("/api/admin/ai-status", isAuthenticated, (req: any, res) => {
    res.json(getAIStatus());
  });

  // Admin metrics endpoint
  app.get("/api/admin/ai-metrics", isAuthenticated, async (req: any, res) => {
    try {
      const timeRange = req.query.range || '24h';
      
      let hoursAgo = 24;
      if (timeRange === '1h') hoursAgo = 1;
      else if (timeRange === '7d') hoursAgo = 24 * 7;
      else if (timeRange === '30d') hoursAgo = 24 * 30;
      
      const since = new Date(Date.now() - hoursAgo * 60 * 60 * 1000);
      
      const metrics = await db.select()
        .from(aiMetrics)
        .where(gte(aiMetrics.createdAt, since))
        .orderBy(desc(aiMetrics.createdAt))
        .limit(1000);
      
      // Calculate stats by provider
      const providerStats: Record<string, any> = {};
      
      for (const metric of metrics) {
        if (!providerStats[metric.provider]) {
          providerStats[metric.provider] = {
            provider: metric.provider,
            totalCalls: 0,
            successfulCalls: 0,
            failedCalls: 0,
            avgResponseTime: 0,
            totalTokens: 0,
            estimatedCost: 0,
            byTask: {}
          };
        }
        
        const stats = providerStats[metric.provider];
        stats.totalCalls++;
        
        if (metric.success) {
          stats.successfulCalls++;
        } else {
          stats.failedCalls++;
        }
        
        if (metric.responseTime) {
          stats.avgResponseTime = (stats.avgResponseTime * (stats.totalCalls - 1) + metric.responseTime) / stats.totalCalls;
        }
        
        if (metric.tokensUsed) {
          stats.totalTokens += metric.tokensUsed;
        }
        
        if (!stats.byTask[metric.task]) {
          stats.byTask[metric.task] = { calls: 0, successes: 0 };
        }
        stats.byTask[metric.task].calls++;
        if (metric.success) stats.byTask[metric.task].successes++;
      }
      
      // Calculate estimated costs (per 1M tokens)
      const costPer1MTokens: Record<string, number> = {
        claude: 9, // Average of input + output
        cloudflare: 0.011,
        together: 0.88,
        openai: 0.15,
        gemini: 0.075
      };
      
      Object.values(providerStats).forEach((stats: any) => {
        const costPer1M = costPer1MTokens[stats.provider] || 0;
        stats.estimatedCost = (stats.totalTokens / 1000000) * costPer1M;
      });
      
      // Get cache stats
      const cacheStats = await getCacheStatistics();
      
      res.json({
        timeRange,
        totalCalls: metrics.length,
        providers: Object.values(providerStats),
        recentErrors: metrics.filter(m => !m.success).slice(0, 10),
        cache: cacheStats
      });
      
    } catch (error) {
      console.error("Error fetching metrics:", error);
      res.status(500).json({ error: "Failed to fetch metrics" });
    }
  });

  // Scrape image from URL
  app.post("/api/scrape-image", isAuthenticated, async (req: any, res) => {
    try {
      const { url } = scrapeImageSchema.parse(req.body);
      
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        signal: controller.signal,
      });
      
      clearTimeout(timeout);
      
      if (!response.ok) {
        return res.status(400).json({ error: "Failed to fetch URL" });
      }
      
      const html = await response.text();
      const $ = load(html);
      
      let imageUrl: string | null = $('meta[property="og:image"]').attr('content') ||
                     $('meta[name="twitter:image"]').attr('content') ||
                     $('img[itemprop="image"]').attr('src') ||
                     $('img.product-image').attr('src') ||
                     $('img').first().attr('src') ||
                     null;
      
      if (imageUrl) {
        if (imageUrl.toLowerCase().trim().startsWith('data:') || imageUrl.toLowerCase().trim().startsWith('blob:')) {
          imageUrl = null;
        } else if (!imageUrl.startsWith('http')) {
          try {
            imageUrl = new URL(imageUrl, url).href;
          } catch (error) {
            console.error("Error resolving image URL:", error);
            imageUrl = null;
          }
        }
      }
      
      res.json({ imageUrl });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error scraping image:", error);
      res.status(500).json({ error: "Failed to scrape image from URL" });
    }
  });

  // Get user preferences
  app.get("/api/preferences", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const prefs = await storage.getUserPreferences(userId);
      res.json(prefs);
    } catch (error) {
      console.error("Error fetching preferences:", error);
      res.status(500).json({ error: "Failed to fetch preferences" });
    }
  });

  // Update user preferences
  app.patch("/api/preferences", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const validated = updatePreferencesSchema.parse(req.body);
      const prefs = await storage.updateUserPreferences(userId, validated);
      res.json(prefs);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error updating preferences:", error);
      res.status(500).json({ error: "Failed to update preferences" });
    }
  });

  // Get all saved outfits (with optional date range)
  app.get("/api/outfits", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1320',message:'Outfits API called',data:{userId,email:req.user.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      const startDate = req.query.startDate ? new Date(req.query.startDate) : undefined;
      const endDate = req.query.endDate ? new Date(req.query.endDate) : undefined;
      
      const outfits = await storage.getSavedOutfits(userId, startDate, endDate);
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'routes.ts:1324',message:'Outfits fetched',data:{userId,outfitCount:outfits.length,outfitIds:outfits.map((o:any)=>o.id)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      res.json(outfits);
    } catch (error) {
      console.error("Error fetching saved outfits:", error);
      res.status(500).json({ error: "Failed to fetch saved outfits" });
    }
  });

  // Get outfit for a specific date
  app.get("/api/outfits/date/:date", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const date = new Date(req.params.date);
      
      const outfit = await storage.getSavedOutfitByDate(userId, date);
      if (!outfit) {
        return res.status(404).json({ error: "No outfit found for this date" });
      }
      
      res.json(outfit);
    } catch (error) {
      console.error("Error fetching outfit by date:", error);
      res.status(500).json({ error: "Failed to fetch outfit for date" });
    }
  });

  // Create a new saved outfit
  app.post("/api/outfits", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const validated = insertSavedOutfitSchema.parse(req.body);
      
      const outfit = await storage.createSavedOutfit(validated, userId);
      res.status(201).json(outfit);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      if (error instanceof Error && error.message.startsWith('DUPLICATE_OUTFIT:')) {
        return res.status(409).json({ error: error.message.replace('DUPLICATE_OUTFIT: ', '') });
      }
      console.error("Error creating saved outfit:", error);
      res.status(500).json({ error: "Failed to create saved outfit" });
    }
  });

  // Update a saved outfit
  app.patch("/api/outfits/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const validated = insertSavedOutfitSchema.partial().parse(req.body);
      
      const outfit = await storage.updateSavedOutfit(req.params.id, userId, validated);
      if (!outfit) {
        return res.status(404).json({ error: "Outfit not found" });
      }
      
      res.json(outfit);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error updating saved outfit:", error);
      res.status(500).json({ error: "Failed to update saved outfit" });
    }
  });

  // Delete a saved outfit
  app.delete("/api/outfits/:id", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      await storage.deleteSavedOutfit(req.params.id, userId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting saved outfit:", error);
      res.status(500).json({ error: "Failed to delete saved outfit" });
    }
  });

  // ==========================================
  // Daily Inspiration Endpoints
  // ==========================================

  // Get weather data for user's location
  app.get("/api/inspirations/weather", async (req, res) => {
    try {
      const lat = parseFloat(req.query.lat as string);
      const lon = parseFloat(req.query.lon as string);
      
      if (isNaN(lat) || isNaN(lon)) {
        return res.status(400).json({ error: "Invalid coordinates. Provide lat and lon query params." });
      }

      const weather = await getWeather(lat, lon);
      
      if (!weather) {
        return res.status(503).json({ error: "Weather service unavailable" });
      }

      // Format for frontend display
      const tempF = Math.round((weather.temperature * 9/5) + 32);
      const icon = weather.isRaining ? "rainy-outline" : 
                   weather.isHot ? "sunny-outline" : 
                   weather.isCold ? "snow-outline" : "partly-sunny-outline";

      // Generate fashion summary
      let summary = "";
      if (weather.isHot) {
        summary = "Perfect weather for light, breathable layers.";
      } else if (weather.isCold) {
        summary = "Bundle up with warm layers and cozy pieces.";
      } else if (weather.isRaining) {
        summary = "Grab your waterproof jacket and water-resistant shoes.";
      } else {
        summary = "Great weather for versatile layering options.";
      }

      res.json({
        temp: `${tempF}°`,
        tempC: `${Math.round(weather.temperature)}°C`,
        condition: weather.weatherDescription,
        location: "Your Location",
        summary,
        icon,
        weatherType: getWeatherTypeFromConditions(weather.temperature, weather.isRaining),
      });
    } catch (error) {
      console.error("Error fetching weather:", error);
      res.status(500).json({ error: "Failed to fetch weather data" });
    }
  });

  // Get daily inspirations for user
  app.get("/api/inspirations/daily", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      
      // Get weather type from query param (frontend passes this based on user's current weather)
      const weatherType = (req.query.weatherType as string) || "mild";
      
      // Get user's stored gender preference from profile with error handling
      let gender = "female";
      try {
        const userPrefs = await storage.getUserPreferences(userId);
        gender = userPrefs?.modelGender || "female";
      } catch (prefError) {
        console.warn(`Failed to load user preferences for ${userId}, using default:`, prefError);
      }

      const inspirations = await getUserDailyInspirations(userId, gender, weatherType);

      // Format response for frontend
      const formatted: Record<string, any[]> = {};
      for (const [occasion, items] of Object.entries(inspirations)) {
        formatted[occasion] = items.map((item: any) => ({
          id: item.id,
          name: item.name,
          style: item.occasion,
          description: item.description,
          heroImage: item.heroImage,
          compatibilityReason: item.compatibilityReason,
          pieces: item.pieces,
        }));
      }

      res.json(formatted);
    } catch (error) {
      console.error("Error fetching daily inspirations:", error);
      res.status(500).json({ error: "Failed to fetch daily inspirations" });
    }
  });

  // Admin endpoint to trigger inspiration generation (can be called by cron)
  app.post("/api/inspirations/generate", async (req, res) => {
    try {
      const { gender = "female", weatherType = "mild" } = req.body;
      
      console.log(`\n=== Manual Inspiration Generation Triggered ===`);
      console.log(`Gender: ${gender}, Weather: ${weatherType}`);
      
      const result = await checkAndGenerateIfNeeded(gender, weatherType);
      
      res.json({
        success: true,
        generated: result.generated,
        count: result.count,
        message: result.generated 
          ? `Generated ${result.count} new inspirations` 
          : `Using existing ${result.count} inspirations`,
      });
    } catch (error) {
      console.error("Error generating inspirations:", error);
      res.status(500).json({ error: "Failed to generate inspirations" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
