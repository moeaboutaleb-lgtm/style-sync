import OpenAI from "openai";
import { storage } from "./storage";
import { searchFashionProduct, type FashionProduct } from "./fashionProductSearch";
import type { InsertDailyInspiration, DailyInspiration } from "@shared/schema";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const OCCASIONS = ["Work", "Casual", "Date Night", "Gym"] as const;
type Occasion = typeof OCCASIONS[number];

const WEATHER_TYPES = ["hot", "mild", "cold", "rainy"] as const;
type WeatherType = typeof WEATHER_TYPES[number];

interface GeneratedOutfit {
  name: string;
  description: string;
  compatibilityReason: string;
  pieces: Array<{
    name: string;
    category: string;
    color: string;
    material: string;
  }>;
}

interface OutfitPiece {
  name: string;
  brand?: string;
  color?: string;
  material?: string;
  imageUrl: string | null;
  buyUrl?: string;
}

const HERO_IMAGES: Record<Occasion, string[]> = {
  "Work": [
    "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1487222477894-8943e31ef7b2?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1580894908361-967195033215?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1611601322175-ef8a1de54908?q=80&w=1000&auto=format&fit=crop",
  ],
  "Casual": [
    "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1469334031218-e382a71b716b?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1485968579169-0d5d377ac5f1?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?q=80&w=1000&auto=format&fit=crop",
  ],
  "Date Night": [
    "https://images.unsplash.com/photo-1496747611176-843222e1e57c?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1502716119720-b23a93e5fe1b?q=80&w=1000&auto=format&fit=crop",
  ],
  "Gym": [
    "https://images.unsplash.com/photo-1518310383802-640c2de311b2?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1571019614242-c5c5dee9f50b?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1526506118085-60ce8714f8c5?q=80&w=1000&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1594737625785-a6cbdabd333c?q=80&w=1000&auto=format&fit=crop",
  ],
};

function getWeatherContext(weatherType: WeatherType): string {
  switch (weatherType) {
    case "hot":
      return "Hot weather (above 25°C/77°F). Use lightweight, breathable fabrics like linen, cotton, chambray. Light colors preferred.";
    case "cold":
      return "Cold weather (below 10°C/50°F). Use warm layers, wool, cashmere, down jackets, boots.";
    case "rainy":
      return "Rainy weather. Include waterproof outerwear, water-resistant shoes, dark colors.";
    case "mild":
    default:
      return "Mild weather (10-25°C/50-77°F). Light layers work well, consider a light jacket.";
  }
}

function getOccasionStyleGuide(occasion: Occasion, gender: "male" | "female"): string {
  const guides: Record<Occasion, { male: string; female: string }> = {
    "Work": {
      male: `WORK OUTFIT REQUIREMENTS:
- MUST include: Collared shirt (oxford, dress shirt, polo) OR blazer
- MUST include: Dress pants, chinos, or tailored trousers (NO shorts, NO joggers)
- MUST include: Dress shoes, loafers, or clean leather sneakers (NO athletic shoes, NO sandals)
- Acceptable materials: Cotton, linen, wool, silk blends
- NEVER include: Tank tops, athletic wear, graphic tees, flip-flops, gym shorts
- Style: Professional, polished, office-appropriate`,
      female: `WORK OUTFIT REQUIREMENTS:
- MUST include: Blouse, structured top, blazer, or professional dress
- MUST include: Dress pants, tailored trousers, pencil skirt, or professional dress (NO athletic wear)
- MUST include: Heels, loafers, flats, or clean leather shoes (NO athletic shoes, NO flip-flops)
- Acceptable materials: Cotton, linen, wool, silk, crepe
- NEVER include: Tank tops, crop tops, athletic wear, graphic tees, casual shorts
- Style: Professional, elegant, office-appropriate`
    },
    "Casual": {
      male: `CASUAL OUTFIT STYLE:
- Relaxed tops: T-shirts, henleys, casual button-ups, sweaters, hoodies
- Relaxed bottoms: Jeans, chinos, shorts (in warm weather), joggers
- Footwear: Sneakers, loafers, boat shoes, sandals
- Style: Weekend vibes, comfortable but put-together, effortless cool`,
      female: `CASUAL OUTFIT STYLE:
- Relaxed tops: T-shirts, blouses, sweaters, cardigans, casual dresses
- Relaxed bottoms: Jeans, shorts, casual skirts, leggings
- Footwear: Sneakers, sandals, flats, casual boots
- Style: Weekend vibes, comfortable but chic, effortlessly stylish`
    },
    "Date Night": {
      male: `DATE NIGHT OUTFIT STYLE:
- Polished tops: Button-up shirts, fitted sweaters, smart polos, blazers
- Smart bottoms: Dark jeans, chinos, tailored trousers (NO athletic wear)
- Footwear: Clean sneakers, loafers, dress shoes, Chelsea boots
- Style: Romantic, put-together, confident, slightly dressed up`,
      female: `DATE NIGHT OUTFIT STYLE:
- Polished pieces: Elegant dresses, nice blouses, fitted tops, statement pieces
- Smart bottoms: Nice jeans, skirts, tailored pants
- Footwear: Heels, elegant flats, dressy sandals, ankle boots
- Style: Romantic, alluring, confident, date-ready`
    },
    "Gym": {
      male: `GYM OUTFIT REQUIREMENTS:
- MUST be athletic/performance wear only
- Tops: Tank tops, performance tees, athletic shirts, hoodies
- Bottoms: Athletic shorts, joggers, compression pants, sweatpants
- Footwear: Athletic sneakers, training shoes, running shoes
- Materials: Moisture-wicking, polyester, nylon, technical fabrics
- NEVER include: Dress shirts, blazers, jeans, dress shoes`,
      female: `GYM OUTFIT REQUIREMENTS:
- MUST be athletic/performance wear only
- Tops: Sports bras, tank tops, performance tees, athletic jackets
- Bottoms: Leggings, athletic shorts, joggers, bike shorts
- Footwear: Athletic sneakers, training shoes, running shoes
- Materials: Moisture-wicking, polyester, nylon, spandex
- NEVER include: Blouses, dresses, jeans, heels`
    }
  };
  return guides[occasion][gender];
}

async function generateOutfitsForOccasion(
  occasion: Occasion,
  gender: "male" | "female",
  weatherType: WeatherType,
  count: number = 3
): Promise<GeneratedOutfit[]> {
  const weatherContext = getWeatherContext(weatherType);
  const styleGuide = getOccasionStyleGuide(occasion, gender);
  
  const prompt = `You are an elite fashion stylist creating outfit inspirations for a ${gender} user.

OCCASION: ${occasion}
WEATHER: ${weatherContext}

${styleGuide}

CRITICAL: You MUST follow the occasion requirements above. Do not mix athletic wear into Work outfits or formal wear into Gym outfits.

Generate ${count} distinct, stylish outfit ideas. Each should have:
1. A catchy, editorial name (2-4 words like "Power Linen Edit" or "City Walker")
2. A brief description (one sentence, max 10 words)
3. A stylist's compatibility reason (why these pieces work together)
4. 3-4 clothing pieces with:
   - Specific item name (e.g., "Structured Linen Blazer", not just "Blazer")
   - Category (Tops, Outerwear, Bottoms, Shoes, Accessories)
   - Color (specific like "Navy", "Cream", "Olive")
   - Material (specific like "Linen", "Cotton", "Wool", "Leather")

Make each outfit feel premium and editorial, like something from Vogue or GQ.
Vary the styles - don't make all outfits too similar.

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
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.8,
    });

    const content = response.choices[0]?.message?.content;
    if (!content) throw new Error("No response from AI");

    const parsed = JSON.parse(content);
    return parsed.outfits || [];
  } catch (error) {
    console.error(`Failed to generate outfits for ${occasion}:`, error);
    return [];
  }
}

async function enrichWithProducts(
  outfit: GeneratedOutfit,
  gender: "male" | "female"
): Promise<OutfitPiece[]> {
  const enrichedPieces: OutfitPiece[] = [];

  for (const piece of outfit.pieces) {
    try {
      // Include material in the item name for better search results
      const searchName = piece.material 
        ? `${piece.material} ${piece.name}` 
        : piece.name;
      
      const product = await searchFashionProduct(
        searchName,
        piece.category,
        gender,
        piece.color
      );

      if (product) {
        enrichedPieces.push({
          name: piece.name,
          brand: product.brand,
          color: piece.color,
          material: piece.material,
          imageUrl: product.imageUrl,
          buyUrl: product.buyUrl,
        });
      } else {
        enrichedPieces.push({
          name: piece.name,
          color: piece.color,
          material: piece.material,
          imageUrl: null,
        });
      }
    } catch (error) {
      console.error(`Failed to find product for ${piece.name}:`, error);
      enrichedPieces.push({
        name: piece.name,
        color: piece.color,
        material: piece.material,
        imageUrl: null,
      });
    }
  }

  return enrichedPieces;
}

interface GenerationMetrics {
  startTime: number;
  endTime?: number;
  occasionStats: Record<string, { generated: number; enriched: number; productsFailed: number }>;
  totalOpenAICalls: number;
  totalProductSearches: number;
  errors: string[];
}

export async function generateDailyInspirations(
  date: Date,
  gender: "male" | "female" = "female",
  weatherType: WeatherType = "mild",
  outfitsPerOccasion: number = 3
): Promise<DailyInspiration[]> {
  const metrics: GenerationMetrics = {
    startTime: Date.now(),
    occasionStats: {},
    totalOpenAICalls: 0,
    totalProductSearches: 0,
    errors: [],
  };

  console.log(`\n=== Generating Daily Inspirations ===`);
  console.log(`Date: ${date.toISOString().split('T')[0]}`);
  console.log(`Gender: ${gender}, Weather: ${weatherType}`);
  console.log(`Outfits per occasion: ${outfitsPerOccasion}`);

  const allInspirations: InsertDailyInspiration[] = [];

  for (const occasion of OCCASIONS) {
    console.log(`\n--- Generating ${occasion} outfits ---`);
    metrics.occasionStats[occasion] = { generated: 0, enriched: 0, productsFailed: 0 };
    
    let outfits: GeneratedOutfit[] = [];
    try {
      outfits = await generateOutfitsForOccasion(
        occasion,
        gender,
        weatherType,
        outfitsPerOccasion
      );
      metrics.totalOpenAICalls++;
      metrics.occasionStats[occasion].generated = outfits.length;
    } catch (error) {
      const errorMsg = `OpenAI failed for ${occasion}: ${error instanceof Error ? error.message : String(error)}`;
      console.error(`[ERROR] ${errorMsg}`);
      metrics.errors.push(errorMsg);
      continue;
    }

    console.log(`Generated ${outfits.length} AI outfit concepts for ${occasion}`);
    
    if (outfits.length === 0) {
      console.warn(`[WARN] No outfits generated for ${occasion} - AI returned empty response`);
      metrics.errors.push(`Empty AI response for ${occasion}`);
    }

    for (let i = 0; i < outfits.length; i++) {
      const outfit = outfits[i];
      console.log(`  Enriching outfit ${i + 1}: "${outfit.name}"`);
      
      let pieces: OutfitPiece[] = [];
      let productsFailed = 0;
      
      for (const piece of outfit.pieces) {
        metrics.totalProductSearches++;
        try {
          const searchName = piece.material ? `${piece.material} ${piece.name}` : piece.name;
          const product = await searchFashionProduct(searchName, piece.category, gender, piece.color);
          
          if (product) {
            pieces.push({
              name: piece.name,
              brand: product.brand,
              color: piece.color,
              material: piece.material,
              imageUrl: product.imageUrl,
              buyUrl: product.buyUrl,
            });
          } else {
            productsFailed++;
            pieces.push({ name: piece.name, color: piece.color, material: piece.material, imageUrl: null });
          }
        } catch (error) {
          productsFailed++;
          const errorMsg = `Product search failed for "${piece.name}": ${error instanceof Error ? error.message : String(error)}`;
          console.error(`[ERROR] ${errorMsg}`);
          pieces.push({ name: piece.name, color: piece.color, material: piece.material, imageUrl: null });
        }
      }
      
      metrics.occasionStats[occasion].enriched++;
      metrics.occasionStats[occasion].productsFailed += productsFailed;
      
      const heroImages = HERO_IMAGES[occasion];
      const heroImage = heroImages[i % heroImages.length];

      allInspirations.push({
        date,
        occasion,
        gender,
        weatherType,
        slot: String(i + 1), // Deterministic slot 1, 2, or 3
        name: outfit.name,
        description: outfit.description,
        heroImage,
        compatibilityReason: outfit.compatibilityReason,
        pieces,
      });
    }
  }

  console.log(`\n=== Saving ${allInspirations.length} inspirations to database ===`);
  
  let insertedCount = 0;
  try {
    const inserted = await storage.createManyDailyInspirations(allInspirations);
    insertedCount = inserted.length;
    console.log(`Inserted ${insertedCount} new inspirations (${allInspirations.length - insertedCount} already existed)`);
  } catch (error) {
    const errorMsg = `Database save failed: ${error instanceof Error ? error.message : String(error)}`;
    console.error(`[ERROR] ${errorMsg}`);
    metrics.errors.push(errorMsg);
  }
  
  // Always return the canonical pool for this date/gender/weather, regardless of what we inserted
  // This ensures callers get the full set even if another concurrent worker won the race
  const canonicalPool = await storage.getDailyInspirations(date, gender, weatherType);
  console.log(`Returning canonical pool of ${canonicalPool.length} inspirations for ${date.toISOString().split('T')[0]} (weather: ${weatherType})`);
  
  metrics.endTime = Date.now();
  const durationSec = ((metrics.endTime - metrics.startTime) / 1000).toFixed(1);
  
  console.log(`\n=== Generation Metrics ===`);
  console.log(`Duration: ${durationSec}s`);
  console.log(`OpenAI calls: ${metrics.totalOpenAICalls}`);
  console.log(`Product searches: ${metrics.totalProductSearches}`);
  console.log(`Errors: ${metrics.errors.length}`);
  for (const [occ, stats] of Object.entries(metrics.occasionStats)) {
    console.log(`  ${occ}: ${stats.generated} generated, ${stats.enriched} enriched, ${stats.productsFailed} products failed`);
  }
  if (metrics.errors.length > 0) {
    console.log(`\nError Summary:`);
    metrics.errors.forEach((e, i) => console.log(`  ${i + 1}. ${e}`));
  }
  
  return canonicalPool;
}

export async function getUserDailyInspirations(
  userId: string,
  gender: string = "female",
  weatherType: string = "mild"
): Promise<Record<string, DailyInspiration[]>> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  console.log(`Getting daily inspirations for user ${userId}, gender: ${gender}, weather: ${weatherType}`);

  // Note: We don't use cached assignments anymore because weather changes throughout the day
  // Each request fetches fresh inspirations based on current weather

  let allInspirations = await storage.getDailyInspirations(today, gender, weatherType);
  
  // Check if pool is complete: ALL occasions need at least 2 inspirations for this weather type
  const occasionCounts: Record<string, number> = {};
  for (const insp of allInspirations) {
    occasionCounts[insp.occasion] = (occasionCounts[insp.occasion] || 0) + 1;
  }
  const isPoolComplete = OCCASIONS.every(occ => (occasionCounts[occ] || 0) >= 2);
  
  // Fallback: if pool is empty OR incomplete for this weather, use latest complete day with same weather
  if (allInspirations.length === 0 || !isPoolComplete) {
    const missingOccasions = OCCASIONS.filter(occ => (occasionCounts[occ] || 0) < 2);
    console.log(`Incomplete ${weatherType} pool for today (missing: ${missingOccasions.join(', ')}), using fallback...`);
    allInspirations = await storage.getLatestAvailableInspirations(gender, weatherType);
    
    if (allInspirations.length === 0) {
      console.log(`No ${weatherType} inspirations found, returning empty`);
      return {};
    }
  }

  const inspirationsByOccasion: Record<string, DailyInspiration[]> = {};

  for (const occasion of OCCASIONS) {
    const occasionInspirations = allInspirations.filter(i => i.occasion === occasion);
    
    const shuffled = occasionInspirations.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, 2);
    
    inspirationsByOccasion[occasion] = selected;
  }

  return inspirationsByOccasion;
}

export async function checkAndGenerateIfNeeded(
  gender: "male" | "female" = "female",
  weatherType: WeatherType = "mild"
): Promise<{ generated: boolean; count: number }> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Check for existing inspirations with same weather type
  const existing = await storage.getDailyInspirations(today, gender, weatherType);
  
  // Validate per-occasion slot integrity: each occasion should have exactly 3 slots
  const byOccasion: Record<string, Set<string>> = {};
  for (const insp of existing) {
    if (!byOccasion[insp.occasion]) byOccasion[insp.occasion] = new Set();
    byOccasion[insp.occasion].add(insp.slot);
  }
  
  const isComplete = OCCASIONS.every(occ => byOccasion[occ]?.size === 3);
  
  if (isComplete && existing.length >= OCCASIONS.length * 3) {
    console.log(`Found complete set of ${existing.length} inspirations for today (weather: ${weatherType}), skipping generation`);
    return { generated: false, count: existing.length };
  }

  console.log(`Incomplete or missing inspirations for today (weather: ${weatherType}), generating...`);
  const generated = await generateDailyInspirations(today, gender, weatherType, 3);
  
  return { generated: true, count: generated.length };
}

export function getWeatherTypeFromConditions(
  temperature: number,
  isRaining: boolean
): WeatherType {
  if (isRaining) return "rainy";
  if (temperature > 25) return "hot";
  if (temperature < 10) return "cold";
  return "mild";
}

/**
 * Generate outfits for a single cohort (gender + weather + occasion).
 * This function is independent - failures don't affect other cohorts.
 * Uses upsert to safely handle re-runs without duplicate errors.
 */
export async function generateSingleCohort(
  date: Date,
  gender: "male" | "female",
  weatherType: WeatherType,
  occasion: Occasion,
  slotsPerOccasion: number = 3
): Promise<{ success: boolean; count: number; error?: string }> {
  const cohortLabel = `${gender}/${weatherType}/${occasion}`;
  console.log(`\n🎯 Generating cohort: ${cohortLabel}`);

  try {
    // Check if already complete - use exact match (no fallback)
    const occasionExisting = await storage.getDailyInspirationsExact(date, gender, weatherType, occasion);
    if (occasionExisting.length >= slotsPerOccasion) {
      console.log(`⏭️  ${cohortLabel}: Already has ${occasionExisting.length} inspirations (skipped)`);
      return { success: true, count: occasionExisting.length };
    }

    // Generate AI outfit concepts
    const outfits = await generateOutfitsForOccasion(occasion, gender, weatherType, slotsPerOccasion);
    if (outfits.length === 0) {
      return { success: false, count: 0, error: "AI returned empty response" };
    }
    console.log(`  Generated ${outfits.length} AI concepts`);

    // Enrich with products and save each one
    const heroImages = HERO_IMAGES[occasion];
    let savedCount = 0;

    for (let i = 0; i < outfits.length; i++) {
      const outfit = outfits[i];
      console.log(`  Enriching slot ${i + 1}: "${outfit.name}"`);

      const pieces: OutfitPiece[] = [];
      for (const piece of outfit.pieces) {
        try {
          const searchName = piece.material ? `${piece.material} ${piece.name}` : piece.name;
          const product = await searchFashionProduct(searchName, piece.category, gender, piece.color);
          if (product) {
            pieces.push({
              name: piece.name,
              brand: product.brand,
              color: piece.color,
              material: piece.material,
              imageUrl: product.imageUrl,
              buyUrl: product.buyUrl,
            });
          } else {
            pieces.push({ name: piece.name, color: piece.color, material: piece.material, imageUrl: null });
          }
        } catch (error) {
          pieces.push({ name: piece.name, color: piece.color, material: piece.material, imageUrl: null });
        }
      }

      // Use upsert - safe for re-runs
      await storage.upsertDailyInspiration({
        date,
        occasion,
        gender,
        weatherType,
        slot: String(i + 1),
        name: outfit.name,
        description: outfit.description,
        heroImage: heroImages[i % heroImages.length],
        compatibilityReason: outfit.compatibilityReason,
        pieces,
      });
      savedCount++;
    }

    console.log(`✅ ${cohortLabel}: Saved ${savedCount} inspirations`);
    return { success: true, count: savedCount };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`❌ ${cohortLabel}: ${errorMsg}`);
    return { success: false, count: 0, error: errorMsg };
  }
}

export { OCCASIONS, WEATHER_TYPES, type Occasion, type WeatherType };
