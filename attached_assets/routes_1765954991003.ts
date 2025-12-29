import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertClothingItemSchema, insertSavedOutfitSchema } from "@shared/schema";
import { setupAuth, isAuthenticated } from "./replitAuth";
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { fromZodError } from "zod-validation-error";
import { load } from "cheerio";
import fetch from "node-fetch";
import { searchFashionProduct } from "./fashionProductSearch";

// Validate OpenAI environment variables
if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
  console.error("Warning: OpenAI integration not configured. Outfit generation will not work.");
}

// Using Replit's AI Integrations service for text-based OpenAI access (outfit generation)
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
  style: z.string().min(1).max(50),
  gender: z.enum(["male", "female"]),
  desiredLayerCount: z.number().min(1).max(3).optional(),
});

// Style-specific guidelines for distinct outfit generation
const STYLE_GUIDELINES: Record<string, {
  description: string;
  silhouettes: string;
  fabrics: string[];
  colors: string[];
  keyPieces: { Tops: string[]; Bottoms: string[]; Shoes: string[] };
  avoid: string[];
  searchTerms: string[];
}> = {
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
    description: "Athletic-inspired, performance-ready, comfortable. Clean lines, technical fabrics, activewear influence.",
    silhouettes: "Fitted or relaxed athletic cuts. Streamlined, functional.",
    fabrics: ["Polyester", "Nylon", "Spandex", "Mesh", "Technical fabric"],
    colors: ["black", "white", "navy", "grey", "neon", "red"],
    keyPieces: {
      Tops: ["performance tee", "track jacket", "athletic hoodie", "zip-up jacket", "muscle tank"],
      Bottoms: ["track pants", "joggers", "athletic shorts", "leggings", "sweatpants"],
      Shoes: ["running shoes", "training sneakers", "athletic sneakers", "slip-on trainers", "sport sandals"]
    },
    avoid: ["dress shoes", "formal blazers", "leather pants", "heels", "oxford shoes"],
    searchTerms: ["athletic", "sport", "performance", "training", "active"]
  },
  "Minimal": {
    description: "Clean, understated, timeless. Focus on quality basics, neutral palette, no logos or graphics.",
    silhouettes: "Clean lines, well-fitted but not tight. Structured simplicity.",
    fabrics: ["Cotton", "Linen", "Wool", "Cashmere", "Silk"],
    colors: ["white", "black", "grey", "beige", "cream", "navy", "camel"],
    keyPieces: {
      Tops: ["plain t-shirt", "mock neck sweater", "minimalist blouse", "cashmere sweater", "linen shirt"],
      Bottoms: ["tailored trousers", "straight-leg jeans", "wide-leg pants", "pleated pants", "chinos"],
      Shoes: ["white sneakers", "leather loafers", "chelsea boots", "minimalist sandals", "oxford shoes"]
    },
    avoid: ["graphic tees", "logos", "bold patterns", "chunky sneakers", "bright colors"],
    searchTerms: ["minimal", "clean", "essential", "basic", "understated"]
  },
  "Casual": {
    description: "Relaxed everyday wear. Comfortable, approachable, effortless style for daily activities.",
    silhouettes: "Relaxed but not sloppy. Comfortable everyday fits.",
    fabrics: ["Cotton", "Denim", "Jersey", "Flannel", "Chambray"],
    colors: ["blue", "white", "grey", "navy", "khaki", "olive", "burgundy"],
    keyPieces: {
      Tops: ["henley shirt", "casual button-down", "crew neck sweater", "polo shirt", "flannel shirt"],
      Bottoms: ["classic jeans", "chinos", "khaki pants", "casual shorts", "corduroy pants"],
      Shoes: ["canvas sneakers", "boat shoes", "casual loafers", "desert boots", "slip-on shoes"]
    },
    avoid: ["formal suits", "evening wear", "stilettos", "tuxedo elements"],
    searchTerms: ["casual", "everyday", "relaxed", "weekend", "comfortable"]
  },
  "Smart Casual": {
    description: "Polished but relaxed. Bridge between casual and formal - dressed up jeans or dressed down suits.",
    silhouettes: "Tailored but comfortable. Structured pieces with casual elements.",
    fabrics: ["Cotton", "Wool", "Tweed", "Linen", "Leather"],
    colors: ["navy", "white", "grey", "brown", "burgundy", "olive", "camel"],
    keyPieces: {
      Tops: ["oxford shirt", "polo shirt", "lightweight blazer", "fine-knit sweater", "turtleneck"],
      Bottoms: ["dark jeans", "chinos", "tailored trousers", "wool pants", "dress pants"],
      Shoes: ["leather loafers", "suede boots", "brogues", "clean sneakers", "monk straps"]
    },
    avoid: ["athletic wear", "graphic tees", "flip flops", "distressed denim", "hoodies"],
    searchTerms: ["smart casual", "business casual", "polished", "refined", "dressy"]
  },
  "Formal": {
    description: "Elegant, sophisticated, event-ready. Classic tailoring, luxurious fabrics, refined accessories.",
    silhouettes: "Tailored, structured, well-fitted. Sharp lines and defined shapes.",
    fabrics: ["Wool", "Silk", "Satin", "Velvet", "Fine Cotton", "Cashmere"],
    colors: ["black", "navy", "charcoal", "white", "burgundy", "midnight blue"],
    keyPieces: {
      Tops: ["dress shirt", "silk blouse", "formal blazer", "tuxedo jacket", "evening top"],
      Bottoms: ["dress pants", "tailored trousers", "formal skirt", "suit pants", "tuxedo pants"],
      Shoes: ["oxford shoes", "pumps", "leather dress shoes", "formal heels", "patent leather shoes"]
    },
    avoid: ["sneakers", "jeans", "hoodies", "casual t-shirts", "flip flops"],
    searchTerms: ["formal", "dress", "elegant", "evening", "tailored"]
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
      messages: [
        { role: "system", content: "You are a fashion expert. Respond only with valid JSON. Be permissive - only mark as incompatible if there's a clear style clash." },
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
    return { compatible: true, reason: "Unable to verify style compatibility" };
  }
}

// Helper: Search for product with style-aware fallback
async function searchProductWithRetry(
  itemName: string,
  category: string,
  gender: "male" | "female",
  color?: string,
  style?: string
): Promise<any> {
  // Get style-specific search terms
  const styleGuide = style ? STYLE_GUIDELINES[style] : null;
  const styleSearchTerms = styleGuide?.searchTerms || [];
  
  // Try the original search term with style modifier
  const styleModifier = styleSearchTerms[0] || "";
  const styledSearchTerm = styleModifier ? `${styleModifier} ${itemName}` : itemName;
  
  console.log(`  Searching with style modifier: "${styledSearchTerm}"`);
  let product = await searchFashionProduct(styledSearchTerm, category, gender, color);
  if (product) return product;
  
  // Try without style modifier
  product = await searchFashionProduct(itemName, category, gender, color);
  if (product) return product;

  // Fallback: construct a style-specific generic search
  const genderTerm = gender === "male" ? "men's" : "women's";
  
  // Use style-specific category terms
  const styleSpecificMap: Record<string, Record<string, string>> = {
    "Streetwear": { "Tops": "hoodie", "Bottoms": "cargo pants", "Shoes": "sneakers" },
    "Sporty": { "Tops": "track jacket", "Bottoms": "joggers", "Shoes": "running shoes" },
    "Minimal": { "Tops": "plain tee", "Bottoms": "tailored trousers", "Shoes": "white sneakers" },
    "Casual": { "Tops": "henley", "Bottoms": "jeans", "Shoes": "canvas sneakers" },
    "Smart Casual": { "Tops": "oxford shirt", "Bottoms": "chinos", "Shoes": "loafers" },
    "Formal": { "Tops": "dress shirt", "Bottoms": "dress pants", "Shoes": "oxford shoes" }
  };
  
  const categoryMap: Record<string, string> = {
    "Tops": "shirt",
    "Bottoms": "pants",
    "Shoes": "shoes",
    "Outerwear": "jacket",
    "Accessories": "accessories",
    "Dresses": "dress"
  };
  
  // Prefer style-specific term, fall back to generic
  const styleMap = style ? styleSpecificMap[style] : null;
  const categoryTerm = (styleMap && styleMap[category]) || categoryMap[category] || category.toLowerCase();
  const genericSearch = styleModifier 
    ? `${genderTerm} ${styleModifier} ${categoryTerm}`
    : `${genderTerm} ${categoryTerm}`;
  
  console.log(`  Direct search failed, trying style-specific generic: "${genericSearch}"`);
  product = await searchFashionProduct(genericSearch, category, gender, color);
  if (product) return product;
  
  // FINAL FALLBACK: Simple color + category search (most likely to find products with images)
  // This ensures we always get a real product image, even if style-specific searches fail
  if (color) {
    const simpleColorSearch = `${genderTerm} ${color} ${categoryMap[category] || category.toLowerCase()}`;
    console.log(`  Style search failed, trying simple color search: "${simpleColorSearch}"`);
    product = await searchFashionProduct(simpleColorSearch, category, gender, color);
    if (product) return product;
  }
  
  // ULTRA FALLBACK: Just category (for when everything else fails)
  const ultraSimpleSearch = `${genderTerm} ${categoryMap[category] || category.toLowerCase()}`;
  console.log(`  All searches failed, trying ultra-simple: "${ultraSimpleSearch}"`);
  product = await searchFashionProduct(ultraSimpleSearch, category, gender, color);
  
  return product;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup Replit Auth
  await setupAuth(app);

  // Get current authenticated user
  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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

  // Get all clothing items (lite version without images for fast loading)
  app.get("/api/wardrobe", isAuthenticated, async (req: any, res) => {
    const startTime = Date.now();
    console.log(`[WARDROBE] Request started after auth`);
    try {
      const userId = req.user.claims.sub;
      // Use lite query that excludes large base64 image data
      const items = await storage.getAllClothingItemsLite(userId);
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
      await storage.clearAllClothingItems(userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error clearing wardrobe:", error);
      res.status(500).json({ error: "Failed to clear wardrobe" });
    }
  });

  // Generate outfit suggestions
  app.post("/api/outfits/generate", isAuthenticated, async (req: any, res) => {
    try {
      // Log incoming request for debugging
      console.log("Outfit generation request:");
      console.log("- Body keys:", Object.keys(req.body || {}));
      console.log("- selectedItems present:", !!req.body?.selectedItems);
      console.log("- selectedItems type:", typeof req.body?.selectedItems);
      console.log("- selectedItems length:", Array.isArray(req.body?.selectedItems) ? req.body.selectedItems.length : 'N/A');
      console.log("- style:", req.body?.style);
      
      // Validate request body
      const validatedRequest = outfitRequestSchema.parse(req.body);
      const { selectedItems, style, gender, desiredLayerCount } = validatedRequest;

      // Check if OpenAI is configured
      if (!process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || !process.env.AI_INTEGRATIONS_OPENAI_API_KEY) {
        return res.status(503).json({ error: "AI service not configured" });
      }

      // Check style compatibility
      console.log(`Checking style compatibility for ${style}...`);
      const compatibility = await checkStyleCompatibility(selectedItems, style);
      console.log(`Style compatibility: ${compatibility.compatible ? 'YES' : 'NO'} - ${compatibility.reason}`);

      // Build user pieces with images - fetch from database for each selected item
      const userId = req.user.claims.sub;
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
      }));

      const userCategories = new Set(selectedItems.map(item => item.category));
      const neededCategories = ["Tops", "Bottoms", "Shoes"];
      const missingCategories = neededCategories.filter(cat => !userCategories.has(cat));

      let aiSuggestions: Array<any> = [];
      if (missingCategories.length > 0) {
        // Build material-aware prompt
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
        
        // Build style-specific examples based on missing categories
        const styleExamples = missingCategories.map(cat => {
          const catKey = cat as keyof typeof styleGuide.keyPieces;
          const pieces = styleGuide.keyPieces[catKey] || [];
          const piece = pieces[0] || cat.toLowerCase();
          const color = styleGuide.colors[0] || "black";
          const fabric = styleGuide.fabrics[0] || "Cotton";
          return `{ "name": "${genderPrefix} ${piece}", "color": "${color}", "material": "${fabric}", "category": "${cat}" }`;
        }).join(",\n        ");

        const prompt = `You are an expert ${sanitizedStyle.toUpperCase()} fashion stylist. Generate pieces that are DISTINCTLY ${sanitizedStyle.toUpperCase()} - not generic!

## STYLE IDENTITY: ${sanitizedStyle.toUpperCase()}
${styleGuide.description}

## SILHOUETTE GUIDE:
${styleGuide.silhouettes}

## REQUIRED FABRICS (use ONLY these):
${styleGuide.fabrics.join(", ")}

## COLOR PALETTE (use ONLY these):
${styleGuide.colors.join(", ")}

## SIGNATURE PIECES FOR ${sanitizedStyle.toUpperCase()}:
${missingCategories.map(cat => {
  const catKey = cat as keyof typeof styleGuide.keyPieces;
  const pieces = styleGuide.keyPieces[catKey] || [];
  return `- ${cat}: ${pieces.join(", ")}`;
}).join("\n")}

## PIECES TO AVOID (NEVER suggest these for ${sanitizedStyle}):
${styleGuide.avoid.join(", ")}

---

The user has selected: ${itemsWithDetails}
${desiredLayerCount ? `\nUser wants ${desiredLayerCount} top layer${desiredLayerCount > 1 ? 's' : ''} in their outfit.` : ''}

Generate 3 COMPLETE ${sanitizedStyle.toUpperCase()} outfit sets with these categories: ${missingCategories.join(", ")}

CRITICAL: Each piece MUST be authentically ${sanitizedStyle.toUpperCase()} style. Use the signature pieces and fabrics listed above!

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
            { role: "system", content: `You are an expert ${sanitizedStyle} fashion stylist specializing in this exact aesthetic. You ONLY suggest pieces that are authentically ${sanitizedStyle} style. You never mix styles or suggest generic items. Always respond with valid JSON with an 'outfits' array containing exactly 3 outfit objects.` },
            { role: "user", content: prompt }
          ],
          temperature: 0.8,
          max_tokens: 2000,
        });

        const content = completion.choices[0].message.content;
        if (content) {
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
            
            console.log(`Got ${outfitSets.length} outfit sets from AI`);
            
            // Try each outfit set sequentially until one succeeds
            for (let outfitIndex = 0; outfitIndex < outfitSets.length; outfitIndex++) {
              const outfitSet = outfitSets[outfitIndex];
              console.log(`\n=== Trying outfit set ${outfitIndex + 1}/${outfitSets.length}: "${outfitSet.name}" ===`);
              
              // Validate pieces in this outfit set
              let validPieces = (outfitSet.pieces || []).filter((piece: any) => {
                if (typeof piece === 'object' && piece !== null) {
                  return piece.name && piece.category && (piece.color || piece.material);
                }
                return false;
              });
              
              if (validPieces.length === 0) {
                console.warn(`Outfit set ${outfitIndex + 1} has no valid pieces, skipping`);
                continue;
              }
              
              console.log(`Outfit has ${validPieces.length} pieces to search for`);
              
              // Search for ALL pieces in this outfit set
              const outfitResults: Array<any> = [];
              let allPiecesFound = true;
              
              for (let i = 0; i < validPieces.length; i++) {
                const piece = validPieces[i];
                const itemName = piece.name;
                const color = piece.color;
                const material = piece.material;
                const category = piece.category;
                
                console.log(`  [${i + 1}/${validPieces.length}] Searching: "${itemName}" (${color || 'no color'}) [${sanitizedStyle}]`);
                const product = await searchProductWithRetry(itemName, category, gender, color, sanitizedStyle);
                
                if (product) {
                  console.log(`    ✓ Found: ${product.name}`);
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
                  console.log(`    ✗ NOT FOUND - trying next outfit set`);
                  allPiecesFound = false;
                  break;
                }
              }
              
              // If all pieces found, use this outfit set
              if (allPiecesFound && outfitResults.length === validPieces.length) {
                console.log(`✓ Outfit set ${outfitIndex + 1} complete! Using it.`);
                aiSuggestions = outfitResults;
                break;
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

      const outfit = {
        pieces: [...userPieces, ...aiSuggestions],
        compatible: compatibility.compatible,
        compatibilityReason: compatibility.reason,
        selectedItemsWithImages: userPiecesWithImages,
      };

      console.log(`\n=== FINAL OUTFIT ===`);
      console.log(`User pieces: ${userPieces.length}`);
      console.log(`AI suggestions: ${aiSuggestions.length}`);
      console.log(`Total pieces: ${outfit.pieces.length}`);
      console.log(`Piece details:`, outfit.pieces.map(p => `${p.name} (${p.category})`));
      console.log(`===================\n`);

      res.json(outfit);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error generating outfit:", error);
      res.status(500).json({ error: "Failed to generate outfit" });
    }
  });

  // Remove background from image using Python rembg library
  app.post("/api/remove-background", isAuthenticated, async (req: any, res) => {
    try {
      console.log("Received background removal request");
      const { image } = removeBackgroundSchema.parse(req.body);
      
      console.log("Starting background removal with rembg...");
      
      // Extract base64 data (remove data:image/...;base64, prefix)
      const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
      
      // Spawn Python process to remove background
      const { spawn } = await import('child_process');
      const python = spawn('python3', ['server/remove_bg.py'], {
        timeout: 45000, // 45 second timeout
      });
      
      let outputData = '';
      let errorData = '';
      let timeoutHandle: NodeJS.Timeout;
      
      // Set up promise to wait for process completion
      const processPromise = new Promise<string>((resolve, reject) => {
        // Timeout handler - kill process if it takes too long
        timeoutHandle = setTimeout(() => {
          python.kill('SIGTERM');
          reject(new Error('Background removal timed out after 45 seconds'));
        }, 45000);
        
        python.stdout.on('data', (data) => {
          outputData += data.toString();
        });
        
        python.stderr.on('data', (data) => {
          errorData += data.toString();
          console.error('Python stderr:', data.toString());
        });
        
        python.on('close', (code) => {
          clearTimeout(timeoutHandle);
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
        
        python.on('error', (error) => {
          clearTimeout(timeoutHandle);
          console.error("Python process error:", error);
          reject(error);
        });
      });
      
      // Send base64 data to Python script via stdin
      python.stdin.write(base64Data);
      python.stdin.end();
      
      // Wait for result
      const resultBase64 = await processPromise;
      
      // Return image with transparent background as PNG
      const processedImage = `data:image/png;base64,${resultBase64}`;
      console.log("Successfully removed background");
      res.json({ image: processedImage });
      
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error removing background:", error);
      res.status(500).json({ error: "Failed to remove background" });
    }
  });

  // Analyze clothing image with AI
  app.post("/api/analyze-clothing", isAuthenticated, async (req: any, res) => {
    try {
      console.log("Received image analysis request");
      console.log("Request body keys:", Object.keys(req.body || {}));
      console.log("Image data length:", req.body?.image?.length || 0);
      
      const { image } = analyzeClothingSchema.parse(req.body);
      
      if (!openaiDirect) {
        console.error("Direct OpenAI API not configured");
        return res.status(503).json({ error: "Image analysis service not configured. Please add OPENAI_API_KEY." });
      }

      console.log("Starting AI clothing analysis with direct OpenAI API...");
      const systemPrompt = `You are a fashion expert assistant that analyzes clothing images. 
      
Analyze the clothing item in the image and extract:
1. Item name (be specific, e.g., "Black leather jacket", "Blue denim jeans", "White canvas sneakers")
2. Category (must be one of: Tops, Bottoms, Shoes, Outerwear, Accessories, Dresses)
3. Materials (list all visible materials, e.g., ["Cotton", "Denim", "Leather", "Wool"])

Respond ONLY with valid JSON in this exact format:
{
  "name": "descriptive item name",
  "category": "category from the list",
  "materials": ["material1", "material2"]
}`;

      const completion = await openaiDirect.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: systemPrompt
          },
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: { url: image }
              },
              {
                type: "text",
                text: "Analyze this clothing item and provide the name, category, and materials."
              }
            ]
          }
        ],
        max_tokens: 500,
        temperature: 0.3,
      });

      const responseText = completion.choices[0]?.message?.content || "{}";
      console.log("AI clothing analysis response:", responseText);
      
      let analysisResult;
      try {
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          analysisResult = JSON.parse(jsonMatch[0]);
        } else {
          console.error("No JSON found in AI response");
          throw new Error("No JSON found in response");
        }
      } catch (parseError) {
        console.error("Failed to parse AI response:", parseError);
        console.error("Raw response was:", responseText);
        return res.status(500).json({ 
          error: "Failed to parse AI analysis"
        });
      }

      console.log("Successfully analyzed clothing:", analysisResult);
      res.json({
        name: analysisResult.name || "Unknown Item",
        category: analysisResult.category || "Tops",
        materials: Array.isArray(analysisResult.materials) ? analysisResult.materials : [],
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        const validationError = fromZodError(error);
        console.error("Validation error:", validationError.message);
        return res.status(422).json({ error: validationError.message });
      }
      console.error("Error analyzing clothing:", error);
      console.error("Error stack:", error instanceof Error ? error.stack : "No stack trace");
      res.status(500).json({ error: "Failed to analyze clothing image" });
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
      const startDate = req.query.startDate ? new Date(req.query.startDate) : undefined;
      const endDate = req.query.endDate ? new Date(req.query.endDate) : undefined;
      
      const outfits = await storage.getSavedOutfits(userId, startDate, endDate);
      res.json(outfits);
    } catch (error) {
      console.error("Error fetching saved outfits:", error);
      res.status(500).json({ error: "Failed to fetch saved outfits" });
    }
  });

  // Get outfit for a specific date
  app.get("/api/outfits/date/:date", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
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
      const userId = req.user.claims.sub;
      await storage.deleteSavedOutfit(req.params.id, userId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting saved outfit:", error);
      res.status(500).json({ error: "Failed to delete saved outfit" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
