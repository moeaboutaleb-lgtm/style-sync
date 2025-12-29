# Complete AI Outfit Generation Flow

This document explains the entire process from when a user clicks "Generate Outfit Suggestions" to receiving real products with buy links.

---

## Overview

When user clicks "Generate Outfit Suggestions", the desktop app:
1. Fires 6 parallel API calls (one per style)
2. Each call goes through AI generation → Product search → Color verification
3. Returns real products with images, prices, and buy links

---

## PHASE 1: Frontend Triggers Generation

**File:** `client/src/pages/home.tsx`

```typescript
// User clicks "Generate Outfit Suggestions"
const handleGenerateOutfits = () => {
  STYLE_OPTIONS.forEach(style => {
    handleRefreshOutfit(style);  // Fire 6 calls in parallel
  });
};

// Each style triggers a mutation
const handleRefreshOutfit = (style: string) => {
  setRefreshingStyles(prev => new Set(prev).add(style));
  generateOutfitMutation.mutate({ 
    selectedItems, 
    style, 
    gender: modelGender, 
    desiredLayerCount 
  });
};

// The mutation calls the API
const generateOutfitMutation = useMutation({
  mutationFn: async ({ selectedItems, style, gender, desiredLayerCount }) => {
    const res = await apiRequest("POST", "/api/outfits/generate", { 
      selectedItems, style, gender, desiredLayerCount 
    });
    return await res.json();
  },
  onSuccess: (data, variables) => {
    setOutfitSuggestions(prev => ({ ...prev, [variables.style]: data }));
  },
});
```

---

## PHASE 2: Backend Receives Request

**File:** `server/routes.ts`

```typescript
app.post("/api/outfits/generate", isAuthenticated, async (req, res) => {
  // Validate request
  const { selectedItems, style, gender, desiredLayerCount } = outfitRequestSchema.parse(req.body);
  
  // Example request:
  // {
  //   selectedItems: [{ id: "123", name: "Blue Hoodie", category: "Tops", color: "Navy" }],
  //   style: "Streetwear",
  //   gender: "male",
  //   desiredLayerCount: 2
  // }
```

---

## PHASE 3: Style Compatibility Check

**File:** `server/routes.ts`

The first AI call checks if user's selected items clash with the requested style.

```typescript
// Check if user's items clash with requested style
const compatibility = await checkStyleCompatibility(selectedItems, style);

async function checkStyleCompatibility(selectedItems, style) {
  const itemsList = selectedItems
    .map(item => `${item.name} (${item.materials?.join(', ')}) [${item.category}]`)
    .join(", ");

  const prompt = `As a fashion expert, check if the user's selected items CLASH with ${style} style.

IMPORTANT: We will suggest missing pieces later. Only check if the items they ALREADY SELECTED clash with the style.

User's selected items: ${itemsList}

Question: Do any of these items fundamentally clash with ${style} style?

Style-specific compatibility rules:
- Formal: Requires structured, refined pieces. Hoodies, sneakers, casual denim = CLASH
- Smart Casual: Mix of casual and refined. Plain hoodies OK, athletic wear = CLASH
- Minimal: Clean, simple, understated. A single plain hoodie = OK, multiple casual tops or loud graphics = CLASH
- Casual: Very permissive. Most casual items = OK
- Streetwear: Urban, contemporary. Sneakers, hoodies, joggers = OK
- Sporty: Athletic. Hoodies, joggers, sneakers = OK, dress shoes = CLASH

Examples of CLASHES:
- Formal + ANY hoodie/sweatshirt = CLASH
- Minimal + multiple hoodies/sweatshirts = CLASH
- Minimal + loud graphic tee = CLASH

Examples of NO CLASH:
- Casual + hoodie = NO CLASH
- Minimal + ONE plain/simple hoodie = NO CLASH  
- Streetwear + sneakers/hoodie = NO CLASH
- Sporty + hoodie/joggers = NO CLASH

Be permissive unless there's a clear formality or style mismatch.

Respond with JSON only:
{
  "compatible": true/false,
  "reason": "Brief explanation if incompatible (max 80 chars)"
}`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.3,
  });
  
  return JSON.parse(completion.choices[0].message.content);
}
```

---

## PHASE 4: Load Style Guidelines

**File:** `server/routes.ts`

Each style has pre-defined guidelines that constrain the AI suggestions:

```typescript
const STYLE_GUIDELINES = {
  "Streetwear": {
    description: "Urban, edgy, influenced by skate/hip-hop culture. Oversized silhouettes, graphic elements, sneaker-focused.",
    silhouettes: "Oversized tops, baggy pants, relaxed fits. Layering is key.",
    fabrics: ["Cotton", "Denim", "Fleece", "Nylon", "Canvas"],
    colors: ["black", "white", "grey", "olive", "tan", "burgundy"],
    keyPieces: {
      Tops: ["oversized hoodie", "graphic tee", "bomber jacket", "varsity jacket", "oversized t-shirt"],
      Bottoms: ["cargo pants", "baggy jeans", "joggers", "wide-leg pants", "track pants"],
      Shoes: ["chunky sneakers", "high-top sneakers", "retro sneakers", "basketball shoes", "skate shoes"]
    },
    avoid: ["dress shoes", "formal blazers", "slim-fit dress pants", "heels"],
    searchTerms: ["streetwear", "urban", "oversized", "graphic", "skate"]
  },
  "Sporty": {
    description: "Athletic-inspired, performance-ready, comfortable. Clean lines, technical fabrics.",
    silhouettes: "Fitted or relaxed athletic cuts. Streamlined, functional.",
    fabrics: ["Polyester", "Nylon", "Spandex", "Mesh", "Technical fabric"],
    colors: ["black", "white", "navy", "grey", "neon", "red"],
    keyPieces: {
      Tops: ["performance tee", "track jacket", "athletic hoodie", "zip-up jacket"],
      Bottoms: ["track pants", "joggers", "athletic shorts", "leggings"],
      Shoes: ["running shoes", "training sneakers", "athletic sneakers"]
    },
    avoid: ["dress shoes", "formal blazers", "leather pants", "heels"],
    searchTerms: ["athletic", "sport", "performance", "training", "active"]
  },
  "Minimal": {
    description: "Clean, understated, timeless. Focus on quality basics, neutral palette, no logos.",
    silhouettes: "Clean lines, well-fitted but not tight. Structured simplicity.",
    fabrics: ["Cotton", "Linen", "Wool", "Cashmere", "Silk"],
    colors: ["white", "black", "grey", "beige", "cream", "navy", "camel"],
    keyPieces: {
      Tops: ["plain t-shirt", "mock neck sweater", "minimalist blouse", "cashmere sweater"],
      Bottoms: ["tailored trousers", "straight-leg jeans", "wide-leg pants", "pleated pants"],
      Shoes: ["white sneakers", "leather loafers", "chelsea boots", "minimalist sandals"]
    },
    avoid: ["graphic tees", "logos", "bold patterns", "chunky sneakers", "bright colors"],
    searchTerms: ["minimal", "clean", "essential", "basic", "understated"]
  },
  "Casual": {
    description: "Relaxed everyday wear. Comfortable, approachable, effortless style.",
    silhouettes: "Relaxed but not sloppy. Comfortable everyday fits.",
    fabrics: ["Cotton", "Denim", "Jersey", "Flannel", "Chambray"],
    colors: ["blue", "white", "grey", "navy", "khaki", "olive", "burgundy"],
    keyPieces: {
      Tops: ["henley shirt", "casual button-down", "crew neck sweater", "polo shirt"],
      Bottoms: ["classic jeans", "chinos", "khaki pants", "casual shorts"],
      Shoes: ["canvas sneakers", "boat shoes", "casual loafers", "desert boots"]
    },
    avoid: ["formal suits", "evening wear", "stilettos", "tuxedo elements"],
    searchTerms: ["casual", "everyday", "relaxed", "weekend", "comfortable"]
  },
  "Smart Casual": {
    description: "Polished but relaxed. Bridge between casual and formal.",
    silhouettes: "Tailored but comfortable. Structured pieces with casual elements.",
    fabrics: ["Cotton", "Wool", "Tweed", "Linen", "Leather"],
    colors: ["navy", "white", "grey", "brown", "burgundy", "olive", "camel"],
    keyPieces: {
      Tops: ["oxford shirt", "polo shirt", "lightweight blazer", "fine-knit sweater"],
      Bottoms: ["dark jeans", "chinos", "tailored trousers", "wool pants"],
      Shoes: ["leather loafers", "suede boots", "brogues", "clean sneakers"]
    },
    avoid: ["athletic wear", "graphic tees", "flip flops", "distressed denim"],
    searchTerms: ["smart casual", "business casual", "polished", "refined"]
  },
  "Formal": {
    description: "Professional, elegant, structured. Suits, dress shoes, refined accessories.",
    silhouettes: "Sharp, tailored, structured. Classic proportions.",
    fabrics: ["Wool", "Cotton", "Silk", "Leather", "Satin"],
    colors: ["black", "navy", "charcoal", "white", "burgundy", "silver"],
    keyPieces: {
      Tops: ["dress shirt", "blazer", "suit jacket", "formal vest"],
      Bottoms: ["dress pants", "suit trousers", "formal slacks"],
      Shoes: ["oxford shoes", "derby shoes", "dress loafers", "formal heels"]
    },
    avoid: ["sneakers", "hoodies", "jeans", "graphic tees", "casual shorts"],
    searchTerms: ["formal", "business", "dress", "professional", "elegant"]
  }
};
```

---

## PHASE 5: Determine Missing Categories

```typescript
const userCategories = new Set(selectedItems.map(item => item.category));
const neededCategories = ["Tops", "Bottoms", "Shoes"];
const missingCategories = neededCategories.filter(cat => !userCategories.has(cat));

// Example: User has Tops → Missing: Bottoms, Shoes
```

---

## PHASE 6: Generate AI Outfit Suggestions

**File:** `server/routes.ts`

The main AI call that generates 3 complete outfit sets:

```typescript
const styleGuide = STYLE_GUIDELINES[style];
const genderPrefix = gender === "male" ? "men's" : "women's";

// Build style-specific examples
const styleExamples = missingCategories.map(cat => {
  const pieces = styleGuide.keyPieces[cat] || [];
  const piece = pieces[0] || cat.toLowerCase();
  const color = styleGuide.colors[0] || "black";
  const fabric = styleGuide.fabrics[0] || "Cotton";
  return `{ "name": "${genderPrefix} ${piece}", "color": "${color}", "material": "${fabric}", "category": "${cat}" }`;
}).join(",\n        ");

const prompt = `You are an expert ${style.toUpperCase()} fashion stylist. Generate pieces that are DISTINCTLY ${style.toUpperCase()} - not generic!

## STYLE IDENTITY: ${style.toUpperCase()}
${styleGuide.description}

## SILHOUETTE GUIDE:
${styleGuide.silhouettes}

## REQUIRED FABRICS (use ONLY these):
${styleGuide.fabrics.join(", ")}

## COLOR PALETTE (use ONLY these):
${styleGuide.colors.join(", ")}

## SIGNATURE PIECES FOR ${style.toUpperCase()}:
${missingCategories.map(cat => {
  const pieces = styleGuide.keyPieces[cat] || [];
  return `- ${cat}: ${pieces.join(", ")}`;
}).join("\n")}

## PIECES TO AVOID (NEVER suggest these for ${style}):
${styleGuide.avoid.join(", ")}

---

The user has selected: ${itemsWithDetails}
${desiredLayerCount ? `User wants ${desiredLayerCount} top layers in their outfit.` : ''}

Generate 3 COMPLETE ${style.toUpperCase()} outfit sets with these categories: ${missingCategories.join(", ")}

CRITICAL: Each piece MUST be authentically ${style.toUpperCase()} style. Use the signature pieces and fabrics listed above!

{
  "outfits": [
    {
      "name": "Creative ${style} outfit name",
      "pieces": [
        ${styleExamples}
      ]
    }
  ]
}

RULES:
- Every "name" MUST start with "${genderPrefix}"
- Use ONLY colors from: ${styleGuide.colors.join(", ")}
- Use ONLY fabrics from: ${styleGuide.fabrics.join(", ")}
- Choose pieces from the SIGNATURE PIECES list above
- NEVER suggest items from the AVOID list
- "category" must match: ${missingCategories.join(", ")}
- Provide exactly 3 outfit sets, each with ${missingCategories.length} pieces`;

const completion = await openai.chat.completions.create({
  model: "gpt-4o-mini",
  messages: [
    { 
      role: "system", 
      content: `You are an expert ${style} fashion stylist specializing in this exact aesthetic. You ONLY suggest pieces that are authentically ${style} style. You never mix styles or suggest generic items. Always respond with valid JSON with an 'outfits' array containing exactly 3 outfit objects.` 
    },
    { role: "user", content: prompt }
  ],
  temperature: 0.8,
  max_tokens: 2000,
});

const response = JSON.parse(completion.choices[0].message.content);
// Returns 3 outfit sets, each with pieces for missing categories
```

**Example AI Response:**
```json
{
  "outfits": [
    {
      "name": "Urban Edge",
      "pieces": [
        { "name": "men's olive cargo pants", "color": "olive", "material": "Cotton", "category": "Bottoms" },
        { "name": "men's chunky white sneakers", "color": "white", "material": "Canvas", "category": "Shoes" }
      ]
    },
    {
      "name": "Street Classic",
      "pieces": [
        { "name": "men's baggy black jeans", "color": "black", "material": "Denim", "category": "Bottoms" },
        { "name": "men's retro high-top sneakers", "color": "white", "material": "Canvas", "category": "Shoes" }
      ]
    },
    {
      "name": "Skate Flow",
      "pieces": [
        { "name": "men's grey joggers", "color": "grey", "material": "Fleece", "category": "Bottoms" },
        { "name": "men's skate shoes", "color": "black", "material": "Canvas", "category": "Shoes" }
      ]
    }
  ]
}
```

---

## PHASE 7: Search Real Products

**File:** `server/routes.ts`

Try each outfit set until one succeeds (all pieces found):

```typescript
// Try each outfit set until one succeeds
for (let outfitIndex = 0; outfitIndex < outfitSets.length; outfitIndex++) {
  const outfitSet = outfitSets[outfitIndex];
  console.log(`Trying outfit set ${outfitIndex + 1}: "${outfitSet.name}"`);
  
  const outfitResults = [];
  let allPiecesFound = true;
  
  for (let i = 0; i < outfitSet.pieces.length; i++) {
    const piece = outfitSet.pieces[i];
    const { name: itemName, color, material, category } = piece;
    
    console.log(`  [${i + 1}/${outfitSet.pieces.length}] Searching: "${itemName}" (${color})`);
    
    const product = await searchProductWithRetry(itemName, category, gender, color, style);
    
    if (product) {
      console.log(`    Found: ${product.name}`);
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
      });
    } else {
      console.log(`    NOT FOUND - trying next outfit set`);
      allPiecesFound = false;
      break;  // Try next outfit set
    }
  }
  
  // If all pieces found, use this outfit set
  if (allPiecesFound && outfitResults.length === outfitSet.pieces.length) {
    console.log(`Outfit set ${outfitIndex + 1} complete! Using it.`);
    aiSuggestions = outfitResults;
    break;  // Success!
  }
}
```

---

## PHASE 8: Product Search with 5-Tier Fallback

**File:** `server/routes.ts`

```typescript
async function searchProductWithRetry(itemName, category, gender, color, style) {
  const styleGuide = STYLE_GUIDELINES[style];
  const styleModifier = styleGuide?.searchTerms[0] || "";
  const genderTerm = gender === "male" ? "men's" : "women's";
  
  // Style-specific category terms
  const styleSpecificMap = {
    "Streetwear": { "Tops": "hoodie", "Bottoms": "cargo pants", "Shoes": "sneakers" },
    "Sporty": { "Tops": "track jacket", "Bottoms": "joggers", "Shoes": "running shoes" },
    "Minimal": { "Tops": "plain tee", "Bottoms": "tailored trousers", "Shoes": "white sneakers" },
    "Casual": { "Tops": "henley", "Bottoms": "jeans", "Shoes": "canvas sneakers" },
    "Smart Casual": { "Tops": "oxford shirt", "Bottoms": "chinos", "Shoes": "loafers" },
    "Formal": { "Tops": "dress shirt", "Bottoms": "dress pants", "Shoes": "oxford shoes" }
  };
  
  const categoryMap = {
    "Tops": "shirt", "Bottoms": "pants", "Shoes": "shoes",
    "Outerwear": "jacket", "Accessories": "accessories", "Dresses": "dress"
  };
  
  // TIER 1: Style-modified search
  // Example: "streetwear men's olive cargo pants"
  const styledSearchTerm = styleModifier ? `${styleModifier} ${itemName}` : itemName;
  console.log(`  Searching with style modifier: "${styledSearchTerm}"`);
  let product = await searchFashionProduct(styledSearchTerm, category, gender, color);
  if (product) return product;
  
  // TIER 2: Original search without style modifier
  // Example: "men's olive cargo pants"
  product = await searchFashionProduct(itemName, category, gender, color);
  if (product) return product;

  // TIER 3: Style-specific generic search
  // Example: "men's streetwear cargo pants"
  const styleMap = styleSpecificMap[style];
  const categoryTerm = (styleMap && styleMap[category]) || categoryMap[category] || category.toLowerCase();
  const genericSearch = styleModifier 
    ? `${genderTerm} ${styleModifier} ${categoryTerm}`
    : `${genderTerm} ${categoryTerm}`;
  
  console.log(`  Direct search failed, trying style-specific generic: "${genericSearch}"`);
  product = await searchFashionProduct(genericSearch, category, gender, color);
  if (product) return product;
  
  // TIER 4: Simple color + category search
  // Example: "men's olive pants"
  if (color) {
    const simpleColorSearch = `${genderTerm} ${color} ${categoryMap[category] || category.toLowerCase()}`;
    console.log(`  Style search failed, trying simple color search: "${simpleColorSearch}"`);
    product = await searchFashionProduct(simpleColorSearch, category, gender, color);
    if (product) return product;
  }
  
  // TIER 5: Ultra-simple fallback
  // Example: "men's pants"
  const ultraSimpleSearch = `${genderTerm} ${categoryMap[category] || category.toLowerCase()}`;
  console.log(`  All searches failed, trying ultra-simple: "${ultraSimpleSearch}"`);
  product = await searchFashionProduct(ultraSimpleSearch, category, gender, color);
  
  return product;
}
```

---

## PHASE 9: Multi-API Product Search

**File:** `server/fashionProductSearch.ts`

```typescript
export async function searchFashionProduct(query, category, gender, color) {
  // Check cache first (6-hour TTL)
  const cached = getCachedProduct(query, category, gender);
  if (cached !== undefined) {
    console.log(`Cache hit for: ${query}`);
    return cached;
  }
  
  // Randomly pick API (with automatic fallback)
  const useAsos = Math.random() > 0.5;
  
  let product = null;
  if (useAsos) {
    product = await searchASOS(query, category, gender);
    if (!product) {
      product = await searchRealTimeProducts(query, category, gender, color);
    }
  } else {
    product = await searchRealTimeProducts(query, category, gender, color);
    if (!product) {
      product = await searchASOS(query, category, gender);
    }
  }
  
  // Find color-matching image using Gemini Vision
  if (product && color) {
    product.imageUrl = await findColorMatchingImage(
      product.allImages,
      color,
      category,
      product.apiColor
    );
  }
  
  // Cache the result (including null for negative cache)
  setCachedProduct(query, category, gender, product);
  return product;
}
```

---

## PHASE 10: ASOS API Search

**File:** `server/fashionProductSearch.ts`

```typescript
async function searchASOS(query, category, gender) {
  if (!RAPIDAPI_KEY) return null;
  
  const genderKeyword = gender === "male" ? "men" : "women";
  const genderedQuery = `${genderKeyword} ${query}`;
  
  // Throttle API calls (1 second between requests)
  await throttleApiCall();
  
  const response = await fetch(
    `https://asos2.p.rapidapi.com/products/v2/list?store=US&offset=0&limit=10&q=${encodeURIComponent(genderedQuery)}`,
    {
      headers: {
        "X-RapidAPI-Key": RAPIDAPI_KEY,
        "X-RapidAPI-Host": "asos2.p.rapidapi.com",
      },
    }
  );

  const data = await response.json();
  const products = data?.products || [];
  
  if (products.length === 0) return null;

  // Filter by gender - exclude wrong-gender brands and keywords
  const genderAppropriateProducts = products.filter((p) => {
    const productName = (p.name || "").toLowerCase();
    const brandName = (p.brandName || "").toLowerCase();
    
    // Women's-only brands to exclude for men
    const womensOnlyBrands = [
      "pieces", "jdy", "vero moda", "only", "glamorous", "missguided", 
      "prettylittlething", "boohoo", "nasty gal"
    ];
    
    // Men's-only brands to exclude for women
    const mensOnlyBrands = [
      "topman", "jack & jones", "burton menswear"
    ];
    
    if (gender === "male") {
      if (womensOnlyBrands.some(brand => brandName.includes(brand))) return false;
      if (/\b(women|womens|dress|skirt|girls)\b/i.test(productName)) return false;
    } else {
      if (mensOnlyBrands.some(brand => brandName.includes(brand))) return false;
      if (/\b(men|mens|menswear|boys)\b/i.test(productName)) return false;
    }
    
    return true;
  });

  if (genderAppropriateProducts.length === 0) return null;

  const product = genderAppropriateProducts[0];
  
  // Capture all available images (ASOS provides up to 6 views)
  const allImages = [];
  for (let i = 1; i <= 6; i++) {
    allImages.push(`https://images.asos-media.com/products/${product.id}/${i}-${i}.jpg`);
  }
  
  return {
    name: product.name || query,
    brand: product.brandName || "ASOS",
    price: product.price?.current?.text || `$${product.price?.current?.value || 0}`,
    imageUrl: allImages[0],
    allImages: allImages,
    buyUrl: `https://www.asos.com/us/prd/${product.id}`,
    category: category,
    apiColor: product.colour || product.color,
  };
}
```

---

## PHASE 11: Real-Time Product Search API

**File:** `server/fashionProductSearch.ts`

```typescript
async function searchRealTimeProducts(query, category, gender, desiredColor) {
  if (!RAPIDAPI_KEY) return null;
  
  const genderKeyword = gender === "male" ? "men" : "women";
  const genderedQuery = desiredColor 
    ? `${genderKeyword} ${desiredColor} ${query}` 
    : `${genderKeyword} ${query}`;
  
  await throttleApiCall();
  
  const response = await fetch(
    `https://real-time-product-search.p.rapidapi.com/search?q=${encodeURIComponent(genderedQuery)}&country=us&language=en`,
    {
      headers: {
        "X-RapidAPI-Key": RAPIDAPI_KEY,
        "X-RapidAPI-Host": "real-time-product-search.p.rapidapi.com",
      },
    }
  );

  const data = await response.json();
  const products = data?.data || [];
  
  if (products.length === 0) return null;

  // Filter by gender
  const filtered = products.filter((p) => {
    const title = (p.product_title || "").toLowerCase();
    if (gender === "male") {
      return !/\b(women|womens|dress|skirt)\b/i.test(title);
    } else {
      return !/\b(men|mens|menswear)\b/i.test(title);
    }
  });

  if (filtered.length === 0) return null;

  const product = filtered[0];
  
  // Collect all product images
  const allImages = [];
  if (product.product_photos && Array.isArray(product.product_photos)) {
    allImages.push(...product.product_photos);
  }
  if (product.product_photo && !allImages.includes(product.product_photo)) {
    allImages.unshift(product.product_photo);
  }
  
  // Extract color from product attributes
  const apiColor = product.product_attributes?.Color || 
                   product.product_attributes?.color || 
                   undefined;
  
  return {
    name: product.product_title || query,
    brand: product.offer?.store_name || "Shop",
    price: product.offer?.price || product.typical_price_range?.[0] || "See price",
    imageUrl: allImages[0] || "",
    allImages: allImages,
    buyUrl: product.product_page_url || "",
    category: category,
    apiColor: apiColor,
  };
}
```

---

## PHASE 12: Color Verification with Gemini Vision

**File:** `server/fashionProductSearch.ts`

Multi-tier approach to find the best color-matching image:

```typescript
// Color keywords in multiple languages for filename matching
const COLOR_KEYWORDS = {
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

async function findColorMatchingImage(allImages, desiredColor, category, apiColor) {
  if (!desiredColor || allImages.length === 0) {
    return allImages[0] || "";
  }

  const normalizedColor = desiredColor.toLowerCase().trim();
  const colorKeywords = COLOR_KEYWORDS[normalizedColor] || [normalizedColor];
  
  console.log(`Searching for ${desiredColor} among ${allImages.length} images...`);
  
  // STEP 1: Check API-provided color metadata (trust it when available)
  if (apiColor && colorsMatch(apiColor, desiredColor)) {
    console.log(`API color metadata match: "${apiColor}" matches "${desiredColor}"`);
    return allImages[0];
  }
  
  // STEP 2: Check filenames for color keywords (fast path)
  for (const imageUrl of allImages) {
    const urlLower = imageUrl.toLowerCase();
    
    for (const keyword of colorKeywords) {
      if (urlLower.includes(keyword)) {
        console.log(`Filename match: Found "${keyword}" in URL`);
        
        // Verify with Gemini Vision
        const isVerified = await verifyColorWithGemini(imageUrl, desiredColor, category);
        if (isVerified) {
          console.log(`Gemini confirmed: Image matches "${desiredColor}"`);
          return imageUrl;
        } else {
          console.log(`Gemini rejected filename match - continuing search...`);
        }
      }
    }
  }
  
  // STEP 3: No filename match - check ALL images with Gemini Vision
  console.log(`No filename match. Checking all ${allImages.length} images with Gemini...`);
  
  for (let i = 0; i < allImages.length; i++) {
    const imageUrl = allImages[i];
    console.log(`Checking image ${i + 1}/${allImages.length}...`);
    
    const isMatch = await verifyColorWithGemini(imageUrl, desiredColor, category);
    if (isMatch) {
      console.log(`Gemini confirmed: Image ${i + 1} matches "${desiredColor}"`);
      return imageUrl;
    }
  }
  
  // STEP 4: Fallback to first image
  console.log(`No color match found. Using first image as fallback.`);
  return allImages[0];
}
```

---

## PHASE 13: Gemini Vision Color Verification

**File:** `server/fashionProductSearch.ts`

```typescript
async function verifyColorWithGemini(imageUrl, desiredColor, category) {
  // Check cache first
  const cacheKey = `${imageUrl}|${desiredColor.toLowerCase()}|${category.toLowerCase()}`;
  if (geminiCache.has(cacheKey)) {
    console.log(`Cache hit for Gemini verification`);
    return geminiCache.get(cacheKey);
  }
  
  // Rate limiting (100ms between calls)
  const now = Date.now();
  const timeSinceLastCall = now - lastGeminiCallTime;
  if (timeSinceLastCall < 100) {
    await new Promise(resolve => setTimeout(resolve, 100 - timeSinceLastCall));
  }
  lastGeminiCallTime = Date.now();
  
  console.log(`Verifying ${category} color with Gemini Flash: "${desiredColor}"`);
  
  // Fetch image and convert to base64
  const imageData = await fetchImageAsBase64(imageUrl);
  if (!imageData) {
    geminiCache.set(cacheKey, false);
    return false;
  }
  
  // Strict prompt that focuses on main body color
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
  
  const answer = (geminiResponse.text || "").toLowerCase().trim();
  const isMatch = answer.includes("yes");
  
  console.log(`Gemini result: "${answer}" (${isMatch ? 'MATCH' : 'NO MATCH'})`);
  
  // Cache the result
  geminiCache.set(cacheKey, isMatch);
  
  return isMatch;
}
```

---

## PHASE 14: Return Final Response

**File:** `server/routes.ts`

```typescript
// Combine user's pieces with AI suggestions
const outfit = {
  pieces: [...userPieces, ...aiSuggestions],
  compatible: compatibility.compatible,
  compatibilityReason: compatibility.reason,
  selectedItemsWithImages: userPiecesWithImages,
};

console.log(`FINAL OUTFIT:`);
console.log(`User pieces: ${userPieces.length}`);
console.log(`AI suggestions: ${aiSuggestions.length}`);
console.log(`Total pieces: ${outfit.pieces.length}`);

res.json(outfit);
```

**Example Final Response:**
```json
{
  "pieces": [
    {
      "name": "Blue Hoodie",
      "category": "Tops",
      "isUserSelected": true,
      "imageUrl": "data:image/png;base64,..."
    },
    {
      "name": "ASOS DESIGN Men's Olive Cargo Pants",
      "category": "Bottoms",
      "isUserSelected": false,
      "brand": "ASOS Design",
      "price": "$45.00",
      "imageUrl": "https://images.asos-media.com/products/12345/1-1.jpg",
      "buyUrl": "https://www.asos.com/us/prd/12345",
      "color": "olive",
      "material": "Cotton"
    },
    {
      "name": "Nike Air Force 1 '07 White",
      "category": "Shoes",
      "isUserSelected": false,
      "brand": "Nike",
      "price": "$110.00",
      "imageUrl": "https://images.asos-media.com/products/67890/1-1.jpg",
      "buyUrl": "https://www.asos.com/us/prd/67890",
      "color": "white",
      "material": "Canvas"
    }
  ],
  "compatible": true,
  "compatibilityReason": "",
  "selectedItemsWithImages": [
    {
      "name": "Blue Hoodie",
      "category": "Tops",
      "isUserSelected": true,
      "imageUrl": "data:image/png;base64,...",
      "id": "123"
    }
  ]
}
```

---

## Summary Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER CLICKS "GENERATE"                        │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
        ┌─────────────────────────────────────────┐
        │  6 PARALLEL API CALLS (one per style)   │
        │  Streetwear │ Sporty │ Minimal │ etc.   │
        └─────────────────────────────────────────┘
                              │
                              ▼ (each call follows this flow)
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 3: Style Compatibility Check (GPT-4o-mini)                │
│          "Does user's hoodie clash with Formal style?"          │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 5: Identify Missing Categories                            │
│          User has: Tops → Missing: Bottoms, Shoes               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 6: Generate 3 Outfit Sets (GPT-4o-mini)                   │
│          Using style-specific guidelines (colors, fabrics)      │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 7-8: For Each Outfit Set → Search Products                │
│            5-tier fallback: styled → original → generic         │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 9-11: Product APIs (ASOS / Real-Time Product Search)     │
│             Random selection with automatic fallback             │
│             Gender filtering to exclude wrong items              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 12-13: Color Verification (Gemini 2.5 Flash Vision)      │
│              API metadata → Filename keywords → Vision AI       │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ PHASE 14: Return Complete Outfit                                │
│           User items + AI suggestions with real product data    │
│           { name, brand, price, imageUrl, buyUrl }              │
└─────────────────────────────────────────────────────────────────┘
```

---

## Key Files Reference

| File | Purpose |
|------|---------|
| `client/src/pages/home.tsx` | Frontend - triggers 6 parallel generations |
| `server/routes.ts` | Backend API - outfit generation endpoint |
| `server/fashionProductSearch.ts` | Multi-API product search + color verification |

---

## AI Models Used

| Model | Purpose | Cost |
|-------|---------|------|
| **GPT-4o-mini** | Style compatibility check | ~$0.005 |
| **GPT-4o-mini** | Outfit suggestion generation | ~$0.01-0.02 |
| **Gemini 2.5 Flash** | Color verification (vision) | Free tier: 60 RPM |

---

## Caching Strategy

| Cache | TTL | Purpose |
|-------|-----|---------|
| Product cache | 6 hours | Avoid redundant API calls |
| Gemini cache | Session | Avoid re-verifying same image/color |

---

*Last updated: December 2024*
