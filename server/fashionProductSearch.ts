import fetch from "node-fetch";
import { GoogleGenAI } from "@google/genai";
import pLimit from "p-limit";
import { spawn } from "child_process";
import path from "path";

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;

// Initialize Gemini client for color verification (uses Replit AI Integrations - no API key needed)
const gemini = new GoogleGenAI({
  apiKey: process.env.AI_INTEGRATIONS_GEMINI_API_KEY,
  httpOptions: {
    apiVersion: "",
    baseUrl: process.env.AI_INTEGRATIONS_GEMINI_BASE_URL,
  },
});

// Rate limiter for Gemini Flash API calls - Replit AI Integrations has generous limits
const geminiLimiter = pLimit(3); // Allow 3 concurrent requests for speed
let lastGeminiCallTime = 0;
const GEMINI_MIN_DELAY = 100; // Minimal 100ms delay - Replit AI Integrations handles rate limiting

// Cache for Gemini verification results to avoid redundant API calls
const geminiCache = new Map<string, boolean>(); // key: `${imageUrl}|${color}`, value: isMatch

export interface FashionProduct {
  name: string;
  brand: string;
  price: string;
  imageUrl: string;
  allImages: string[];  // All available product images for color matching
  buyUrl: string;
  category: string;
  apiColor?: string;  // Color metadata from API response (ASOS Colour or Real-Time product_attributes.Color)
  apiMaterial?: string; // Material metadata from API response (Real-Time product_attributes.Material)
}

// In-memory cache for API results (6 hour TTL)
interface CacheEntry {
  product: FashionProduct | null;
  timestamp: number;
}

const productCache = new Map<string, CacheEntry>();
const CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours in milliseconds

function getCacheKey(query: string, category: string, gender: string): string {
  return `${query.toLowerCase().trim()}|${category}|${gender}`;
}

function getCachedProduct(query: string, category: string, gender: string): FashionProduct | null | undefined {
  const key = getCacheKey(query, category, gender);
  const entry = productCache.get(key);
  
  if (!entry) return undefined; // Cache miss
  
  const age = Date.now() - entry.timestamp;
  if (age > CACHE_TTL) {
    productCache.delete(key);
    return undefined; // Expired
  }
  
  return entry.product; // Cache hit (can be null for negative cache)
}

function setCachedProduct(query: string, category: string, gender: string, product: FashionProduct | null): void {
  const key = getCacheKey(query, category, gender);
  productCache.set(key, {
    product,
    timestamp: Date.now()
  });
}

// Request throttling - simple delay between API calls
let lastApiCallTime = 0;
const MIN_API_DELAY = 1000; // 1 second between API calls

async function throttleApiCall(): Promise<void> {
  const now = Date.now();
  const timeSinceLastCall = now - lastApiCallTime;
  
  if (timeSinceLastCall < MIN_API_DELAY) {
    const delay = MIN_API_DELAY - timeSinceLastCall;
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  
  lastApiCallTime = Date.now();
}

// Local Fashion Engine Verification (Color CV + Material Fashion-CLIP)
export async function verifyProductLocally(
  imageUrl: string,
  desiredColor: string | undefined,
  desiredMaterial: string | undefined,
  category: string,
  productTitle: string
): Promise<boolean> {
  return new Promise((resolve) => {
    // Determine python path (production uses venv)
    const pythonPath = process.env.NODE_ENV === 'production' 
      ? '/app/.venv/bin/python3' 
      : (process.platform === 'win32' ? 'python' : 'python3');
    
    const scriptPath = path.join(process.cwd(), 'server', 'verify_fashion.py');
    
    console.log(`      🚀 Local Verification: Analyzing "${productTitle}" via Fashion Engine...`);
    
    // Pass data via stdin to avoid E2BIG errors with long URLs
    const inputData = JSON.stringify({
      imageUrl,
      color: desiredColor,
      material: desiredMaterial,
      category,
      productTitle
    });
    
    const py = spawn(pythonPath, [scriptPath], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    // Write data to stdin
    py.stdin.write(inputData);
    py.stdin.end();

    let output = '';
    let errorOutput = '';

    py.stdout.on('data', (data) => {
      output += data.toString();
    });

    py.stderr.on('data', (data) => {
      errorOutput += data.toString();
    });

    // Set a timeout for the local engine (45 seconds to account for model loading)
    const timeout = setTimeout(() => {
      console.warn(`      ⚠️ Local engine timed out for "${productTitle}" (45s limit exceeded)`);
      py.kill('SIGTERM');
      // Give it a moment to clean up, then force kill
      setTimeout(() => {
        try {
          py.kill('SIGKILL');
        } catch (e) {
          // Process already dead
        }
      }, 2000);
      resolve(false);
    }, 45000);

    py.on('error', (err) => {
      clearTimeout(timeout);
      console.error(`      ✗ Failed to spawn Python process:`, err);
      resolve(false);
    });

    py.on('close', (code, signal) => {
      clearTimeout(timeout);
      
      // Filter out transformer warnings from stderr (they're not errors)
      // But keep actual JSON error responses
      const actualErrors = errorOutput
        .split('\n')
        .filter(line => {
          const trimmed = line.trim();
          if (!trimmed) return false;
          // Filter out transformer warnings
          if (line.includes('Using a slow image processor') || line.includes('use_fast')) return false;
          // Keep JSON error responses (they start with {"error":)
          if (trimmed.startsWith('{') && trimmed.includes('"error"')) return true;
          // Keep other error-like messages
          if (trimmed.toLowerCase().includes('error') || trimmed.toLowerCase().includes('failed') || trimmed.toLowerCase().includes('traceback')) return true;
          return false;
        })
        .join('\n');
      
      if (code !== 0 && code !== null) {
        // If local engine fails, it might be due to missing dependencies in dev
        // We log it but return false so the search can continue
        console.error(`      ✗ Local engine error (code ${code}, signal ${signal || 'none'})`);
        if (actualErrors) {
          console.error(`      Error details:`, actualErrors);
        } else if (errorOutput.trim()) {
          console.error(`      Raw stderr:`, errorOutput.substring(0, 500)); // Limit output length
        }
        return resolve(false);
      }
      
      // If code is null, the process might have been killed or crashed
      if (code === null) {
        console.error(`      ✗ Local engine process terminated unexpectedly (signal: ${signal || 'none'})`);
        if (actualErrors) {
          console.error(`      Error output:`, actualErrors);
        } else if (errorOutput.trim()) {
          console.error(`      Raw stderr:`, errorOutput.substring(0, 500));
        }
        return resolve(false);
      }
      
      try {
        const trimmedOutput = output.trim();
        if (!trimmedOutput) {
          console.error(`      ✗ Local engine returned empty output`);
          if (actualErrors) {
            console.error(`      Error output:`, actualErrors);
          }
          return resolve(false);
        }

        const result = JSON.parse(trimmedOutput);
        if (result.error) {
          console.error(`      ✗ Local engine logic error:`, result.error);
          return resolve(false);
        }
        
        const isMatch = result.color_match && result.material_match;
        
        if (isMatch) {
          console.log(`      ✅ Local match confirmed! (Color Dist: ${result.details?.color_distance?.toFixed(1) || 'N/A'}, Material Conf: ${result.details?.material_confidence?.toFixed(2) || 'N/A'})`);
        } else {
          console.log(`      ✗ Local rejection: ${!result.color_match ? 'Color mismatch' : 'Material mismatch'}`);
        }
        
        resolve(isMatch);
      } catch (e) {
        console.error(`      ✗ Failed to parse local engine output:`, output);
        if (actualErrors) {
          console.error(`      Error output:`, actualErrors);
        }
        resolve(false);
      }
    });
  });
}

// Local Fashion Engine Analysis (for Auto-Detection)
export async function analyzeProductLocally(
  imageUrl: string,
  category: string = "clothing"
): Promise<{ color: string; material: string; category: string } | null> {
  return new Promise((resolve) => {
    const pythonPath = process.env.NODE_ENV === 'production' 
      ? '/app/.venv/bin/python3' 
      : (process.platform === 'win32' ? 'python' : 'python3');
    
    const scriptPath = path.join(process.cwd(), 'server', 'verify_fashion.py');
    
    console.log(`      🚀 Local Analysis: Detecting attributes for wardrobe item...`);
    
    // Pass data via stdin to avoid E2BIG errors with long URLs
    const inputData = JSON.stringify({
      imageUrl,
      category,
      mode: 'analyze'
    });
    
    const py = spawn(pythonPath, [scriptPath], {
      stdio: ['pipe', 'pipe', 'pipe']
    });
    
    // Write data to stdin
    py.stdin.write(inputData);
    py.stdin.end();

    let output = '';
    let errorOutput = '';

    py.stdout.on('data', (data) => output += data.toString());
    py.stderr.on('data', (data) => errorOutput += data.toString());

    // Set a timeout for the local analysis (30 seconds to account for model loading)
    const timeout = setTimeout(() => {
      console.warn(`      ⚠️ Local analysis timed out (30s limit exceeded)`);
      py.kill('SIGTERM');
      // Give it a moment to clean up, then force kill
      setTimeout(() => {
        try {
          py.kill('SIGKILL');
        } catch (e) {
          // Process already dead
        }
      }, 2000);
      resolve(null);
    }, 30000);

    py.on('error', (err) => {
      clearTimeout(timeout);
      console.error(`      ✗ Failed to spawn Python process:`, err);
      resolve(null);
    });

    py.on('close', (code, signal) => {
      clearTimeout(timeout);
      // Filter out transformer warnings from stderr (they're not errors)
      // But keep actual JSON error responses
      const actualErrors = errorOutput
        .split('\n')
        .filter(line => {
          const trimmed = line.trim();
          if (!trimmed) return false;
          // Filter out transformer warnings
          if (line.includes('Using a slow image processor') || line.includes('use_fast')) return false;
          // Keep JSON error responses (they start with {"error":)
          if (trimmed.startsWith('{') && trimmed.includes('"error"')) return true;
          // Keep other error-like messages
          if (trimmed.toLowerCase().includes('error') || trimmed.toLowerCase().includes('failed') || trimmed.toLowerCase().includes('traceback')) return true;
          return false;
        })
        .join('\n');
      
      if (code !== 0 && code !== null) {
        console.error(`      ✗ Local analysis error (code ${code}, signal ${signal || 'none'})`);
        if (actualErrors) {
          console.error(`      Error details:`, actualErrors);
        } else if (errorOutput.trim()) {
          console.error(`      Raw stderr:`, errorOutput.substring(0, 500)); // Limit output length
        }
        return resolve(null);
      }
      
      // If code is null, the process might have been killed or crashed
      if (code === null) {
        console.error(`      ✗ Local analysis process terminated unexpectedly (signal: ${signal || 'none'})`);
        if (actualErrors) {
          console.error(`      Error output:`, actualErrors);
        } else if (errorOutput.trim()) {
          console.error(`      Raw stderr:`, errorOutput.substring(0, 500));
        }
        return resolve(null);
      }
      
      try {
        const trimmedOutput = output.trim();
        if (!trimmedOutput) {
          console.error(`      ✗ Local analysis returned empty output`);
          if (actualErrors) {
            console.error(`      Error output:`, actualErrors);
          }
          return resolve(null);
        }
        
        const result = JSON.parse(trimmedOutput);
        if (result.error) {
          console.error(`      ✗ Local analysis error:`, result.error);
          return resolve(null);
        }
        
        console.log(`      ✅ Analysis complete: Detected ${result.detected_color} ${result.detected_material} (${result.detected_category})`);
        resolve({
          color: result.detected_color,
          material: result.detected_material,
          category: result.detected_category
        });
      } catch (e) {
        console.error(`      ✗ Failed to parse local analysis output:`, output);
        if (actualErrors) {
          console.error(`      Error output:`, actualErrors);
        }
        resolve(null);
      }
    });
  });
}

// Gemini Flash vision verification for product matching (color + material)
async function verifyProductWithGemini(
  imageUrl: string, 
  desiredColor: string, 
  desiredMaterial: string | undefined,
  productTitle: string,
  category: string = "item"
): Promise<boolean> {
  // Check cache first - include material and title in cache key
  const cacheKey = `${imageUrl}|${desiredColor.toLowerCase()}|${desiredMaterial?.toLowerCase() || 'none'}|${category.toLowerCase()}`;
  if (geminiCache.has(cacheKey)) {
    console.log(`      ✓ Cache hit for Gemini verification`);
    return geminiCache.get(cacheKey)!;
  }
  
  // Use rate limiter to respect 15 RPM free tier limit
  return geminiLimiter(async () => {
    try {
      // Enforce delay between Gemini API calls
      const now = Date.now();
      const timeSinceLastCall = now - lastGeminiCallTime;
      if (timeSinceLastCall < GEMINI_MIN_DELAY) {
        const delay = GEMINI_MIN_DELAY - timeSinceLastCall;
        console.log(`      ⏱ Rate limiting: waiting ${delay}ms before Gemini call`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
      lastGeminiCallTime = Date.now();
      
      console.log(`      🎨 Verifying ${category} with Gemini Flash: "${desiredColor}"${desiredMaterial ? ` and "${desiredMaterial}"` : ''}`);
      
      // Fetch image with proper error handling and Content-Type detection
      const imageData = await fetchImageAsBase64(imageUrl);
      if (!imageData) {
        console.warn(`      ⚠ Failed to fetch image, skipping verification`);
        geminiCache.set(cacheKey, false); // Cache negative result
        return false;
      }
      
      // Combined prompt for color AND material verification
      let prompt = `Look at this image of a ${category} and its product title: "${productTitle}".
Is this ${category} PRIMARILY ${desiredColor}? 
The main body/surface must be ${desiredColor}, not just accents or trim.`;

      if (desiredMaterial) {
        prompt += `\nALSO, is this ${category} made of ${desiredMaterial}? 
Use both the visual texture in the image and the product title to decide. 
For example, if Linen is requested, reject products that are clearly Chino, Cotton, or Leather.`;
      }

      prompt += `\nAnswer with just "yes" or "no".`;
      
      const geminiResponse = await gemini.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{
          role: "user",
          parts: [
            { text: prompt },
            { inlineData: { mimeType: imageData.mimeType, data: imageData.base64 } }
          ]
        }]
      });
      
      // Parse Gemini SDK response
      const answer = (geminiResponse.text || "").toLowerCase().trim();
      
      if (!answer) {
        console.warn(`      ⚠ Empty response from Gemini Flash`);
        geminiCache.set(cacheKey, false); // Cache negative result
        return false;
      }
      
      const isMatch = answer.includes("yes");
      
      console.log(`      ${isMatch ? '✓' : '✗'} Gemini Flash result: "${answer}" (${isMatch ? 'MATCH' : 'NO MATCH'})`);
      
      // Cache the result
      geminiCache.set(cacheKey, isMatch);
      
      return isMatch;
      
    } catch (error: any) {
      console.warn(`      ⚠ Gemini Flash verification failed:`, error.message);
      geminiCache.set(cacheKey, false); // Cache negative result
      return false; 
    }
  });
}

// Helper: Fetch image and convert to base64 for Gemini with proper Content-Type handling
async function fetchImageAsBase64(imageUrl: string): Promise<{ base64: string; mimeType: string } | null> {
  try {
    const response = await fetch(imageUrl);
    
    // Check for HTTP errors
    if (!response.ok) {
      console.warn(`      ⚠ Image fetch failed with status ${response.status}`);
      return null;
    }
    
    // Get Content-Type header to determine actual image format
    const contentType = response.headers.get('content-type');
    
    // Validate that it's actually an image
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const mimeType = contentType && allowedTypes.includes(contentType) 
      ? contentType 
      : 'image/jpeg'; // Default fallback
    
    if (contentType && !contentType.startsWith('image/')) {
      console.warn(`      ⚠ URL returned non-image content: ${contentType}`);
      return null;
    }
    
    const buffer = await response.buffer();
    const base64 = buffer.toString('base64');
    
    return { base64, mimeType };
    
  } catch (error: any) {
    console.warn(`      ⚠ Failed to fetch/convert image:`, error.message);
    return null;
  }
}
// Deep clone product to prevent cache contamination from shared object references
function cloneProduct(product: FashionProduct): FashionProduct {
  return {
    name: product.name,
    brand: product.brand,
    price: product.price,
    imageUrl: product.imageUrl,
    allImages: [...product.allImages], // Clone array
    buyUrl: product.buyUrl,
    category: product.category,
    apiColor: product.apiColor,
    apiMaterial: product.apiMaterial,
  };
}

function normalizeImageUrl(url: string | undefined): string {
  if (!url) return "";
  
  // If URL already has protocol (http/https/data/blob), return as-is
  if (url.startsWith("http://") || url.startsWith("https://") || 
      url.startsWith("data:") || url.startsWith("blob:")) {
    return url;
  }
  
  // If URL is protocol-relative (starts with //), add https:
  if (url.startsWith("//")) {
    return `https:${url}`;
  }
  
  // Add https:// prefix to bare hostnames
  return `https://${url}`;
}

// Color keywords for matching (case-insensitive)
const COLOR_KEYWORDS: Record<string, string[]> = {
  white: ['white', 'blanc', 'blanco', 'weiß', 'wit'],
  black: ['black', 'noir', 'negro', 'schwarz', 'zwart'],
  red: ['red', 'rouge', 'rojo', 'rot', 'rood'],
  blue: ['blue', 'bleu', 'azul', 'blau', 'blauw'],
  navy: ['navy', 'marine'],
  green: ['green', 'vert', 'verde', 'grün', 'groen'],
  yellow: ['yellow', 'jaune', 'amarillo', 'gelb', 'geel'],
  orange: ['orange', 'naranja'],
  pink: ['pink', 'rose', 'rosa'],
  purple: ['purple', 'violet', 'violeta', 'lila'],
  brown: ['brown', 'brun', 'marrón', 'braun', 'bruin'],
  gray: ['gray', 'grey', 'gris', 'grau', 'grijs'],
  beige: ['beige', 'tan', 'khaki'],
  cream: ['cream', 'crème', 'crema'],
};

/**
 * Helper function to check if two colors match using shared vocabulary
 */
function colorsMatch(apiColor: string | undefined, desiredColor: string): boolean {
  if (!apiColor) return false;
  
  const normalizedApiColor = apiColor.toLowerCase().trim();
  const normalizedDesiredColor = desiredColor.toLowerCase().trim();
  
  // Direct match
  if (normalizedApiColor.includes(normalizedDesiredColor) || normalizedDesiredColor.includes(normalizedApiColor)) {
    return true;
  }
  
  // Check if both colors share keywords from the same color family
  const desiredKeywords = COLOR_KEYWORDS[normalizedDesiredColor] || [normalizedDesiredColor];
  
  for (const keyword of desiredKeywords) {
    if (normalizedApiColor.includes(keyword)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Smart product matching using API metadata + filename keywords + Gemini Flash vision verification
 * STRICT STRATEGY - Returns null if no match found so caller can try next product:
 * 1. Check API-provided color metadata (trust it when available)
 * 2. Try filename keyword matching + Gemini verification for those matches
 * 3. Check ALL images with Gemini Flash
 * 4. Return null if no match - caller should try next product
 */
async function findMatchingProductImage(
  allImages: string[],
  desiredColor: string | undefined,
  desiredMaterial: string | undefined,
  productTitle: string,
  category: string,
  apiColor?: string
): Promise<string | null> {
  if (!desiredColor || allImages.length === 0) {
    return allImages[0] || null;
  }

  const normalizedColor = desiredColor.toLowerCase().trim();
  
  // Get all possible keywords for this color
  const colorKeywords = COLOR_KEYWORDS[normalizedColor] || [normalizedColor];
  
  console.log(`    🔍 Searching for ${desiredColor}${desiredMaterial ? ` and ${desiredMaterial}` : ''} among ${allImages.length} images...`);
  
  // Step 1: Check API-provided color metadata (trust it when available)
  // Note: We still call Gemini if material is specified, as metadata only covers color
  if (apiColor && colorsMatch(apiColor, desiredColor) && !desiredMaterial) {
    console.log(`    ✅ API color metadata match: "${apiColor}" matches "${desiredColor}"`);
    return allImages[0]; // API says this product is the right color, use first (usually best) image
  }
  
  // Step 2: Check filenames for color keywords (fast path)
  for (const imageUrl of allImages) {
    const urlLower = imageUrl.toLowerCase();
    
    // Check if any color keyword appears in the URL
    for (const keyword of colorKeywords) {
      if (urlLower.includes(keyword)) {
        console.log(`    ✓ Filename match: Found "${keyword}" in URL`);
        
        // Step 3: Verify with Local Fashion Engine (Color CV + Material CLIP)
        // This is faster and free compared to Gemini
        const isVerified = await verifyProductLocally(imageUrl, desiredColor, desiredMaterial, category, productTitle);
        if (isVerified) {
          console.log(`    ✅ Local engine confirmed: Image matches "${desiredColor}"${desiredMaterial ? ` and "${desiredMaterial}"` : ''}`);
          return imageUrl;
        } else {
          console.log(`    ⚠️ Local engine rejected or failed - continuing search...`);
          // Continue searching other images
        }
      }
    }
  }
  
  // Step 4: No filename match - check ALL images with Local Engine until we find a match
  console.log(`    No filename match for "${desiredColor}". Checking all ${allImages.length} images with Local Engine...`);
  
  for (let i = 0; i < allImages.length; i++) {
    const imageUrl = allImages[i];
    console.log(`    Checking image ${i + 1}/${allImages.length}...`);
    
    try {
      const isMatch = await verifyProductLocally(imageUrl, desiredColor, desiredMaterial, category, productTitle);
      if (isMatch) {
        console.log(`    ✅ Local engine confirmed: Image ${i + 1} matches "${desiredColor}"${desiredMaterial ? ` and "${desiredMaterial}"` : ''}`);
        return imageUrl;
      } else {
        console.log(`    ❌ Local engine rejected: Image ${i + 1} does not match.`);
      }
    } catch (error) {
      console.warn(`    ⚠️ Local engine check failed for image ${i + 1}:`, error);
    }
  }
  
  // Step 5: All images checked, none matched
  console.log(`    ❌ PRODUCT MISMATCH: Checked all ${allImages.length} images - no match for "${desiredColor}"${desiredMaterial ? ` and "${desiredMaterial}"` : ''}.`);
  return null;
}

// Returns ALL gender-appropriate products from ASOS (for multi-product color verification)
async function searchASOSAll(query: string, category: string, gender: "male" | "female"): Promise<FashionProduct[]> {
  if (!RAPIDAPI_KEY) {
    console.error("RAPIDAPI_KEY not configured");
    return [];
  }

  try {
    // Add gender filter to query for better results
    const genderKeyword = gender === "male" ? "men" : "women";
    const genderedQuery = `${genderKeyword} ${query}`;
    
    // Throttle API calls to avoid rate limiting
    await throttleApiCall();
    
    // ASOS API search endpoint
    const response = await fetch(
      `https://asos2.p.rapidapi.com/products/v2/list?store=US&offset=0&categoryId=&limit=10&q=${encodeURIComponent(genderedQuery)}`,
      {
        headers: {
          "X-RapidAPI-Key": RAPIDAPI_KEY,
          "X-RapidAPI-Host": "asos2.p.rapidapi.com",
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unable to read error");
      console.error(`ASOS API error: ${response.status} - ${errorText}`);
      return [];
    }

    const data = await response.json() as any;
    
    const products = data?.products || [];
    
    if (!Array.isArray(products) || products.length === 0) {
      console.log("No ASOS products found");
      return [];
    }

    // Filter products by gender - check multiple results for gender-appropriate items
    const genderAppropriateProducts = products.filter((p: any) => {
      const productName = (p.name || "").toLowerCase();
      const brandName = (p.brandName || "").toLowerCase();
      
      // Comprehensive women's-only brands to exclude for men
      const womensOnlyBrands = [
        "pieces", "jdy", "vero moda", "only", "glamorous", "missguided", 
        "asos design curve", "gina tricot", "new look", "prettylittlething",
        "boohoo", "nasty gal", "warehouse", "forever 21 plus"
      ];
      
      // Comprehensive men's-only brands to exclude for women
      const mensOnlyBrands = [
        "topman", "asos design tall", "jack & jones", "bershka man",
        "man official", "burton menswear", "faded store", "pull&bear men",
        "river island big & tall"
      ];
      
      if (gender === "male") {
        // Exclude women's brands
        if (womensOnlyBrands.some(brand => brandName.includes(brand))) return false;
        
        // Exclude products with women's keywords using word boundaries to avoid false positives
        const womenPattern = /\b(women|womens|woman'?s|ladies|dress|skirt|girls?|girl'?s|she|her|hers|feminine|maternity)\b/i;
        if (womenPattern.test(productName)) return false;
      } else {
        // Exclude men's brands
        if (mensOnlyBrands.some(brand => brandName.includes(brand))) return false;
        
        // Exclude products with men's keywords using word boundaries to avoid false positives
        const menPattern = /\b(men|mens|men'?s|menswear|boys?|boy'?s|him|his|masculine|male)\b/i;
        if (menPattern.test(productName)) return false;
      }
      
      return true;
    });

    if (genderAppropriateProducts.length === 0) {
      console.log(`No gender-appropriate products found for ${gender}`);
      return [];
    }

    console.log(`ASOS: Found ${genderAppropriateProducts.length} gender-appropriate products`);
    
    // Convert all products to FashionProduct format
    const results: FashionProduct[] = [];
    for (const product of genderAppropriateProducts) {
      // Capture all available images from ASOS product
      const allImages: string[] = [];
      
      // ASOS provides multiple image views (1-1.jpg, 2-2.jpg, 3-3.jpg, 4-4.jpg)
      if (product.id) {
        for (let i = 1; i <= 6; i++) {
          const imageUrl = normalizeImageUrl(`images.asos-media.com/products/${product.id}/${i}-${i}.jpg`);
          allImages.push(imageUrl);
        }
      }
      
      // Add the main product image if available
      if (product.imageUrl) {
        const mainImage = normalizeImageUrl(product.imageUrl);
        if (!allImages.includes(mainImage)) {
          allImages.unshift(mainImage);
        }
      }
      
      const imageUrl = allImages[0] || normalizeImageUrl(`images.asos-media.com/products/${product.id}/1-1.jpg`);
      const apiColor = product.colour || product.color || undefined;
      
      results.push({
        name: product.name || query,
        brand: product.brandName || "ASOS",
        price: product.price?.current?.text || `$${product.price?.current?.value || 0}`,
        imageUrl: imageUrl,
        allImages: allImages.length > 0 ? allImages : [imageUrl],
        buyUrl: product.url || `https://www.asos.com/us/prd/${product.id}`,
        category: category,
        apiColor: apiColor,
      });
    }
    
    return results;
  } catch (error) {
    console.error("Error searching ASOS API:", error);
    return [];
  }
}

async function searchRealTimeProducts(query: string, category: string, gender: "male" | "female", desiredColor?: string): Promise<FashionProduct | null> {
  if (!RAPIDAPI_KEY) {
    console.error("RAPIDAPI_KEY not configured");
    return null;
  }

  try {
    // Add gender filter and color to query for better results
    const genderKeyword = gender === "male" ? "men" : "women";
    const genderedQuery = desiredColor ? `${genderKeyword} ${desiredColor} ${query}` : `${genderKeyword} ${query}`;
    
    // Throttle API calls to avoid rate limiting
    await throttleApiCall();
    
    // Real-Time Product Search API (using v2 endpoint)
    const response = await fetch(
      `https://real-time-product-search.p.rapidapi.com/search-v2?q=${encodeURIComponent(genderedQuery)}&country=us&language=en&limit=10`,
      {
        headers: {
          "X-RapidAPI-Key": RAPIDAPI_KEY,
          "X-RapidAPI-Host": "real-time-product-search.p.rapidapi.com",
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unable to read error");
      console.error(`Real-Time Product Search API error: ${response.status} - ${errorText}`);
      return null;
    }

    const data = await response.json() as any;
    
    const products = data?.data?.products || [];
    
    if (!Array.isArray(products) || products.length === 0) {
      console.log(`No products found in Real-Time Search for "${query}"`);
      return null;
    }
    
    console.log(`Real-Time Search: Found ${products.length} products for "${query}"`);

    // Filter products by gender - check multiple results for gender-appropriate items
    const genderAppropriateProducts = products.filter((p: any) => {
      const productName = (p.product_title || "").toLowerCase();
      
      // Comprehensive women's-only brands to exclude for men
      const womensOnlyBrands = [
        "pieces", "jdy", "vero moda", "only", "glamorous", "missguided", 
        "asos design curve", "gina tricot", "new look", "prettylittlething",
        "boohoo", "nasty gal", "warehouse", "forever 21 plus"
      ];
      
      // Comprehensive men's-only brands to exclude for women
      const mensOnlyBrands = [
        "topman", "asos design tall", "jack & jones", "bershka man",
        "man official", "burton menswear", "faded store", "pull&bear men",
        "river island big & tall"
      ];
      
      if (gender === "male") {
        // Exclude women's brands (check title for brand name)
        if (womensOnlyBrands.some(brand => productName.includes(brand))) return false;
        
        // Exclude products with women's keywords using word boundaries to avoid false positives
        // (e.g., don't match "her" inside "leather")
        const womenPattern = /\b(women|womens|woman'?s|ladies|dress|skirt|girls?|girl'?s|she|her|hers|feminine|maternity)\b/i;
        if (womenPattern.test(productName)) return false;
      } else {
        // Exclude men's brands (check title for brand name)
        if (mensOnlyBrands.some(brand => productName.includes(brand))) return false;
        
        // Exclude products with men's keywords using word boundaries to avoid false positives
        const menPattern = /\b(men|mens|men'?s|menswear|boys?|boy'?s|him|his|masculine|male)\b/i;
        if (menPattern.test(productName)) return false;
      }
      
      return true;
    });

    if (genderAppropriateProducts.length === 0) {
      console.log(`No gender-appropriate products found for ${gender} in Real-Time Search`);
      return null;
    }

    // Iterate through ALL gender-appropriate products to find one with actual images
    for (let i = 0; i < genderAppropriateProducts.length; i++) {
      const product = genderAppropriateProducts[i];
      
      // Extract all images from product_photos array
      const allImages: string[] = [];
      if (Array.isArray(product.product_photos)) {
        product.product_photos.forEach((photo: any) => {
          const normalized = normalizeImageUrl(photo);
          if (normalized) {
            allImages.push(normalized);
          }
        });
      }
      
      // SKIP products with no images - try next one
      if (allImages.length === 0) {
        console.log(`  ⚠️ Product ${i + 1}/${genderAppropriateProducts.length} "${product.product_title}" has no images, skipping...`);
        continue;
      }
      
      // DIAGNOSTIC LOGGING: Capture actual API response structure to find color fields
      console.log(`\n🔍 DIAGNOSTIC - Product metadata for "${query}":`);
      console.log(`  - product_attributes:`, JSON.stringify(product.product_attributes || {}, null, 2));
      console.log(`  - offer:`, JSON.stringify({
        store_name: product.offer?.store_name,
        price: product.offer?.price,
      }, null, 2));
      console.log(`  - Other potential color fields:`, JSON.stringify({
        color: product.color,
        Color: product.Color,
        colours: product.colours,
        product_color: product.product_color,
      }, null, 2));
      
      const imageUrl = allImages[0];
      
      // Extract color metadata from Real-Time Product Search API
      // Try multiple possible field names based on API documentation
      const apiColor = product.product_attributes?.Color 
        || product.product_attributes?.color
        || product.color 
        || product.Color
        || undefined;
      
      const finalProduct = {
        name: product.product_title || query,
        brand: product.offer?.store_name || "Various Retailers",
        price: product.offer?.price || `$0`,
        imageUrl: imageUrl,
        allImages: allImages,
        buyUrl: product.offer?.offer_page_url || product.product_page_url || "",
        category: category,
        apiColor: apiColor,
      };
      
      console.log(`Real-Time Search found: ${finalProduct.name} with ${finalProduct.allImages.length} images${apiColor ? ` (color: ${apiColor})` : ''}`);
      return finalProduct;
    }
    
    // All products checked but none had images
    console.log(`⚠️ All ${genderAppropriateProducts.length} products had no images for "${query}"`);
    return null;
  } catch (error) {
    console.error("Error searching Real-Time Product Search API:", error);
    return null;
  }
}

// Returns ALL gender-appropriate products from Real-Time Search (for multi-product color verification)
async function searchRealTimeProductsAll(query: string, category: string, gender: "male" | "female", desiredColor?: string): Promise<FashionProduct[]> {
  if (!RAPIDAPI_KEY) {
    console.error("RAPIDAPI_KEY not configured");
    return [];
  }

  try {
    // Add gender filter and color to query for better results
    const genderKeyword = gender === "male" ? "men" : "women";
    const genderedQuery = desiredColor ? `${genderKeyword} ${desiredColor} ${query}` : `${genderKeyword} ${query}`;
    
    // Throttle API calls to avoid rate limiting
    await throttleApiCall();
    
    // Real-Time Product Search API (using v2 endpoint)
    const response = await fetch(
      `https://real-time-product-search.p.rapidapi.com/search-v2?q=${encodeURIComponent(genderedQuery)}&country=us&language=en&limit=10`,
      {
        headers: {
          "X-RapidAPI-Key": RAPIDAPI_KEY,
          "X-RapidAPI-Host": "real-time-product-search.p.rapidapi.com",
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unable to read error");
      console.error(`Real-Time Product Search API error: ${response.status} - ${errorText}`);
      return [];
    }

    const data = await response.json() as any;
    
    const products = data?.data?.products || [];
    
    if (!Array.isArray(products) || products.length === 0) {
      console.log(`No products found in Real-Time Search for "${query}"`);
      return [];
    }
    
    console.log(`Real-Time Search: Found ${products.length} products for "${query}"`);

    // Filter products by gender
    const genderAppropriateProducts = products.filter((p: any) => {
      const productName = (p.product_title || "").toLowerCase();
      
      const womensOnlyBrands = [
        "pieces", "jdy", "vero moda", "only", "glamorous", "missguided", 
        "asos design curve", "gina tricot", "new look", "prettylittlething",
        "boohoo", "nasty gal", "warehouse", "forever 21 plus"
      ];
      
      const mensOnlyBrands = [
        "topman", "asos design tall", "jack & jones", "bershka man",
        "man official", "burton menswear", "faded store", "pull&bear men",
        "river island big & tall"
      ];
      
      if (gender === "male") {
        if (womensOnlyBrands.some(brand => productName.includes(brand))) return false;
        const womenPattern = /\b(women|womens|woman'?s|ladies|dress|skirt|girls?|girl'?s|she|her|hers|feminine|maternity)\b/i;
        if (womenPattern.test(productName)) return false;
      } else {
        if (mensOnlyBrands.some(brand => productName.includes(brand))) return false;
        const menPattern = /\b(men|mens|men'?s|menswear|boys?|boy'?s|him|his|masculine|male)\b/i;
        if (menPattern.test(productName)) return false;
      }
      
      return true;
    });

    if (genderAppropriateProducts.length === 0) {
      console.log(`No gender-appropriate products found for ${gender} in Real-Time Search`);
      return [];
    }

    console.log(`Real-Time Search: ${genderAppropriateProducts.length} gender-appropriate products`);
    
    // Convert all products with images to FashionProduct format
    const results: FashionProduct[] = [];
    for (const product of genderAppropriateProducts) {
      const allImages: string[] = [];
      if (Array.isArray(product.product_photos)) {
        product.product_photos.forEach((photo: any) => {
          const normalized = normalizeImageUrl(photo);
          if (normalized) {
            allImages.push(normalized);
          }
        });
      }
      
      // Skip products with no images
      if (allImages.length === 0) {
        continue;
      }
      
      const apiColor = product.product_attributes?.Color 
        || product.product_attributes?.color
        || product.color 
        || product.Color
        || undefined;

      // Extract material with diagnostic logging
      const apiMaterial = product.product_attributes?.Material
        || product.product_attributes?.Fabric
        || product.product_attributes?.Composition
        || product.product_attributes?.['Material Composition']
        || undefined;
      
      console.log(`\n🔍 DIAGNOSTIC - Product: "${product.product_title}"`);
      console.log(`  - Attributes:`, JSON.stringify(product.product_attributes || {}, null, 2));
      console.log(`  - Extracted Material: ${apiMaterial || 'None'}`);
      
      results.push({
        name: product.product_title || query,
        brand: product.offer?.store_name || "Various Retailers",
        price: product.offer?.price || `$0`,
        imageUrl: allImages[0],
        allImages: allImages,
        buyUrl: product.offer?.offer_page_url || product.product_page_url || "",
        category: category,
        apiColor: apiColor,
        apiMaterial: apiMaterial,
      });
    }
    
    return results;
  } catch (error) {
    console.error("Error searching Real-Time Product Search API:", error);
    return [];
  }
}

export async function searchFashionProduct(
  itemName: string,
  category: string,
  gender: "male" | "female",
  desiredColor?: string,
  desiredMaterial?: string
): Promise<FashionProduct | null> {
  if (!RAPIDAPI_KEY) {
    console.warn("RAPIDAPI_KEY not configured - product search disabled");
    return null;
  }

  // When color or material is specified, we need to search fresh and try multiple products
  // Only use cache when no specifics are specified
  if (!desiredColor && !desiredMaterial) {
    const cached = getCachedProduct(itemName, category, gender);
    if (cached !== undefined) {
      if (cached === null) {
        console.log(`Cache hit (negative): "${itemName}" - previously failed`);
        return null;
      } else {
        console.log(`Cache hit: "${itemName}" - ${cached.name}`);
        return cloneProduct(cached);
      }
    }
  }

  // Use ONLY Real-Time Product Search API (ASOS disabled for now)
  // This gives us better control over product matching with the API we understand well
  console.log(`Searching for "${itemName}" (${category}, ${gender}) via Real-Time Product Search API`);
  
  // Get ALL products from Real-Time Product Search
  let allProducts = await searchRealTimeProductsAll(itemName, category, gender, desiredColor);
  
  if (allProducts.length === 0) {
    console.warn(`No product found for "${itemName}" in Real-Time Product Search API`);
    // Only cache negative result when no color is specified
    // (color-specific failures shouldn't poison the cache for other colors)
    if (!desiredColor) {
      setCachedProduct(itemName, category, gender, null);
    }
    return null;
  }
  
  console.log(`Found ${allProducts.length} products to check for color matching`);
  
  // If no color specified, just return first product
  if (!desiredColor) {
    const firstProduct = allProducts[0];
    console.log(`No color specified - using first product: ${firstProduct.name}`);
    setCachedProduct(itemName, category, gender, cloneProduct(firstProduct));
    return cloneProduct(firstProduct);
  }
  
  // 1. FAST TEXT FILTER & PRIORITIZATION
  // Pass 1: Products where the material is explicitly mentioned in the title (High Priority)
  // Pass 2: All other products (Standard Priority)
  const highPriorityProducts: FashionProduct[] = [];
  const standardPriorityProducts: FashionProduct[] = [];

  if (desiredMaterial) {
    const materialLower = desiredMaterial.toLowerCase().trim();
    allProducts.forEach(product => {
      if (product.name.toLowerCase().includes(materialLower)) {
        highPriorityProducts.push(product);
      } else {
        standardPriorityProducts.push(product);
      }
    });
    console.log(`  Prioritization: ${highPriorityProducts.length} high priority, ${standardPriorityProducts.length} standard priority`);
  } else {
    standardPriorityProducts.push(...allProducts);
  }

  const prioritizedProducts = [...highPriorityProducts, ...standardPriorityProducts];
  
  // 2. ITERATE and VERIFY
  for (let i = 0; i < prioritizedProducts.length; i++) {
    const product = prioritizedProducts[i];
    const isHighPriority = i < highPriorityProducts.length;
    
    console.log(`\n  🔍 [${isHighPriority ? 'PASS 1: VERIFIED' : 'PASS 2: FALLBACK'}] Processing product ${i + 1}/${prioritizedProducts.length}: "${product.name}"`);
    
    const matchedImage = await findMatchingProductImage(
      product.allImages,
      desiredColor,
      desiredMaterial,
      product.name,
      category,
      product.apiColor
    );
    
    if (matchedImage !== null) {
      const verifiedProduct = cloneProduct(product);
      verifiedProduct.imageUrl = matchedImage;
      console.log(`  ✅ PASSED: Combined verification complete for "${product.name}"`);
      return verifiedProduct;
    }
    
    console.log(`  ❌ FAILED: Verification failed for "${product.name}"`);
  }
  
  // 3. FINAL FALLBACK: If absolutely nothing matched color+material, 
  // we return the first product as a last resort (standard app behavior)
  console.warn(`  ⚠️ ALL ${prioritizedProducts.length} products failed verification. Returning first result as last resort.`);
  return cloneProduct(allProducts[0]);
}
