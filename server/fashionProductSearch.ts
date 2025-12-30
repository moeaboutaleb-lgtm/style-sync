import fetch from "node-fetch";
import { GoogleGenAI } from "@google/genai";
import pLimit from "p-limit";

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

// Gemini Flash vision verification for color matching (fast model with good rate limits)
async function verifyColorWithGemini(imageUrl: string, desiredColor: string, category: string = "item"): Promise<boolean> {
  // Check cache first - include category in cache key
  const cacheKey = `${imageUrl}|${desiredColor.toLowerCase()}|${category.toLowerCase()}`;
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
      
      console.log(`      🎨 Verifying ${category} color with Gemini Flash: "${desiredColor}"`);
      
      // Fetch image with proper error handling and Content-Type detection
      const imageData = await fetchImageAsBase64(imageUrl);
      if (!imageData) {
        console.warn(`      ⚠ Failed to fetch image, skipping verification`);
        geminiCache.set(cacheKey, false); // Cache negative result
        return false;
      }
      
      // Stricter prompt that explicitly rejects accents/trim and focuses on main body color
      const prompt = `Is this ${category} PRIMARILY ${desiredColor}? 
The main body/surface of the ${category} must be ${desiredColor}, not just accents, laces, logos, or trim.
If the ${category} is mostly white, gray, brown, or any other color with just some ${desiredColor} details, answer "no".
Answer with just "yes" or "no".`;
      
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
      
      // Parse Gemini SDK response - the .text property provides direct access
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
      return false; // Fall back to filename matching only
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

// Material keywords for smart matching and conflict detection
const MATERIAL_KEYWORDS: Record<string, string[]> = {
  mesh: ['mesh', 'knit', 'synthetic', 'breathable', 'textile', 'nylon', 'polyester'],
  leather: ['leather', 'bovine', 'skin', 'suede', 'calfskin', 'lambskin', 'grain'],
  cotton: ['cotton', 'canvas', 'denim', 'jersey', 'twill'],
  wool: ['wool', 'cashmere', 'merino', 'knitwear'],
  silk: ['silk', 'satin', 'chiffon'],
  linen: ['linen', 'flax'],
  rubber: ['rubber', 'gum'],
};

/**
 * Tiered material verification logic:
 * 1. Check Metadata match
 * 2. Check Title match
 * 3. Check for Conflicts (e.g. requested mesh but found leather)
 */
function verifyMaterialMatch(
  productName: string,
  apiMaterial: string | undefined,
  desiredMaterial: string
): { isMatch: boolean; isConflict: boolean; reason: string } {
  const normalizedDesired = desiredMaterial.toLowerCase().trim();
  const normalizedName = productName.toLowerCase();
  const normalizedMeta = (apiMaterial || "").toLowerCase();
  
  const keywords = MATERIAL_KEYWORDS[normalizedDesired] || [normalizedDesired];
  
  // 1. Check Metadata for Match
  for (const kw of keywords) {
    if (normalizedMeta.includes(kw)) {
      return { isMatch: true, isConflict: false, reason: `Verified match: Found "${kw}" in metadata` };
    }
  }
  
  // 2. Check Title for Match
  for (const kw of keywords) {
    if (normalizedName.includes(kw)) {
      return { isMatch: true, isConflict: false, reason: `Verified match: Found "${kw}" in title` };
    }
  }
  
  // 3. Check for Conflicts (Requested X, found Y)
  // If user wants mesh, but metadata or title says leather, it's a conflict
  for (const [materialGroup, conflictKeywords] of Object.entries(MATERIAL_KEYWORDS)) {
    if (materialGroup === normalizedDesired) continue; // Don't conflict with yourself
    
    for (const kw of conflictKeywords) {
      if (normalizedMeta.includes(kw) || normalizedName.includes(kw)) {
        // Special case: "leather trim" might be okay, but "100% leather" is not.
        // For now, we lean toward strictness to solve the user's issue.
        return { isMatch: false, isConflict: true, reason: `Conflict: Requested "${normalizedDesired}" but found "${kw}"` };
      }
    }
  }
  
  return { isMatch: false, isConflict: false, reason: "Unknown: No explicit match or conflict found" };
}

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
 * Smart color matching using API metadata + filename keywords + Gemini Flash vision verification
 * STRICT STRATEGY - Returns null if no match found so caller can try next product:
 * 1. Check API-provided color metadata (trust it when available)
 * 2. Try filename keyword matching + Gemini verification for those matches
 * 3. Check ALL images with Gemini Flash
 * 4. Return null if no match - caller should try next product
 */
async function findColorMatchingImage(
  allImages: string[],
  desiredColor: string | undefined,
  category: string,
  apiColor?: string
): Promise<string | null> {
  if (!desiredColor || allImages.length === 0) {
    return allImages[0] || null;
  }

  const normalizedColor = desiredColor.toLowerCase().trim();
  
  // Get all possible keywords for this color
  const colorKeywords = COLOR_KEYWORDS[normalizedColor] || [normalizedColor];
  
  console.log(`    🔍 Searching for ${desiredColor} among ${allImages.length} images...`);
  
  // Step 1: Check API-provided color metadata (trust it when available)
  if (apiColor && colorsMatch(apiColor, desiredColor)) {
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
        
        // Step 3: Verify with Gemini Flash (accurate path)
        const isVerified = await verifyColorWithGemini(imageUrl, desiredColor, category);
        if (isVerified) {
          console.log(`    ✅ Gemini confirmed: Image matches "${desiredColor}"`);
          return imageUrl;
        } else {
          console.log(`    ⚠️ Gemini rejected filename match - continuing search...`);
          // Continue searching other images
        }
      }
    }
  }
  
  // Step 4: No filename match - check ALL images with Gemini Flash until we find a match
  console.log(`    No filename match for "${desiredColor}". Checking all ${allImages.length} images with Gemini...`);
  
  let geminiChecked = 0;
  let geminiRejected = 0;
  
  for (let i = 0; i < allImages.length; i++) {
    const imageUrl = allImages[i];
    console.log(`    Checking image ${i + 1}/${allImages.length}...`);
    
    try {
      geminiChecked++;
      const isMatch = await verifyColorWithGemini(imageUrl, desiredColor, category);
      if (isMatch) {
        console.log(`    ✅ Gemini confirmed: Image ${i + 1} matches "${desiredColor}"`);
        return imageUrl;
      } else {
        geminiRejected++;
        console.log(`    ❌ Gemini rejected: Image ${i + 1} does not match "${desiredColor}"`);
      }
    } catch (error) {
      console.warn(`    ⚠️ Gemini check failed for image ${i + 1}:`, error);
      // Don't count errors as rejections - treat as inconclusive
    }
  }
  
  // Step 5: All images checked, none matched
  // Return null so caller can try next product
  console.log(`    ❌ COLOR MISMATCH: Checked all ${allImages.length} images - none matched "${desiredColor}". Will try next product.`);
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
  
  // ITERATE through ALL products until we find one that passes material AND color verification
  let fallbackProduct: FashionProduct | null = null;
  let firstUnknownProduct: FashionProduct | null = null;
  
  for (let i = 0; i < allProducts.length; i++) {
    const product = allProducts[i];
    console.log(`\n  🔍 Processing product ${i + 1}/${allProducts.length}: "${product.name}"`);
    
    // 1. MATERIAL VERIFICATION (Fast)
    if (desiredMaterial) {
      const { isMatch, isConflict, reason } = verifyMaterialMatch(
        product.name, 
        product.apiMaterial, 
        desiredMaterial
      );
      
      console.log(`    🧪 Material Validation: ${reason}`);
      
      if (isConflict) {
        console.log(`    ✗ STRICT REJECT: Material conflict detected. Skipping.`);
        continue;
      }
      
      if (!isMatch) {
        if (!firstUnknownProduct) firstUnknownProduct = product;
        console.log(`    ⚠️ UNKNOWN: No explicit material match. Will keep as lower priority.`);
        // We don't skip yet, we check color, but we prefer verified matches
      }
    }

    // 2. COLOR VERIFICATION (Slow)
    const matchedImage = await findColorMatchingImage(
      product.allImages,
      desiredColor,
      category,
      product.apiColor
    );
    
    if (matchedImage !== null) {
      const verifiedProduct = cloneProduct(product);
      verifiedProduct.imageUrl = matchedImage;
      console.log(`  ✅ PASSED: Verification complete for "${desiredColor}"${desiredMaterial ? ` and "${desiredMaterial}"` : ''}`);
      return verifiedProduct;
    }
    
    console.log(`  ❌ FAILED: Color verification failed for "${desiredColor}"`);
  }
  
  // If no verified products, try the first unknown one as last resort
  if (firstUnknownProduct) {
    console.warn(`  ⚠️ No verified material matches found. Using unknown fallback.`);
    return cloneProduct(firstUnknownProduct);
  }
  
  // ALL products failed - use fallback with warning
  if (fallbackProduct) {
    console.warn(`  ⚠️ ALL ${allProducts.length} products failed verification`);
    console.warn(`  ⚠️ Using first product as fallback: ${fallbackProduct.name}`);
    const fallback = cloneProduct(fallbackProduct);
    return fallback;
  }
  
  return null;
}
