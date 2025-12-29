#!/usr/bin/env npx tsx
/**
 * Daily Inspiration Generation Script
 * 
 * This script generates AI-powered outfit inspirations for all occasions.
 * Run it manually or schedule it as a cron job to run daily.
 * 
 * Usage:
 *   npx tsx server/generateInspirations.ts
 *   npx tsx server/generateInspirations.ts --gender=male --weather=cold
 * 
 * Options:
 *   --gender    male or female (default: female)
 *   --weather   hot, cold, mild, or rainy (default: mild)
 *   --force     Generate even if inspirations exist for today
 */

import { generateDailyInspirations, checkAndGenerateIfNeeded, WEATHER_TYPES } from "./inspirationService";
import { storage } from "./storage";

type WeatherType = "hot" | "cold" | "mild" | "rainy";

async function main() {
  console.log("===========================================");
  console.log("  JUJU Daily Inspiration Generator");
  console.log("===========================================\n");

  // Parse command line arguments
  const args = process.argv.slice(2);
  const argsMap: Record<string, string> = {};
  
  for (const arg of args) {
    if (arg.startsWith("--")) {
      const [key, value] = arg.substring(2).split("=");
      argsMap[key] = value || "true";
    }
  }

  const gender = (argsMap.gender === "male" ? "male" : "female") as "male" | "female";
  const weatherType = (WEATHER_TYPES.includes(argsMap.weather as WeatherType) 
    ? argsMap.weather 
    : "mild") as WeatherType;
  const force = argsMap.force === "true";

  console.log(`Configuration:`);
  console.log(`  Gender: ${gender}`);
  console.log(`  Weather: ${weatherType}`);
  console.log(`  Force: ${force}`);
  console.log("");

  try {
    if (force) {
      // Force generation regardless of existing data
      console.log("Force mode: Generating new inspirations...\n");
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const inspirations = await generateDailyInspirations(today, gender, weatherType, 3);
      console.log(`\n✓ Generated ${inspirations.length} inspirations`);
    } else {
      // Check and generate only if needed
      const result = await checkAndGenerateIfNeeded(gender, weatherType);
      
      if (result.generated) {
        console.log(`\n✓ Generated ${result.count} new inspirations`);
      } else {
        console.log(`\n✓ Using ${result.count} existing inspirations (no generation needed)`);
      }
    }

    // Clean up old data (older than 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    await storage.clearDailyInspirations(sevenDaysAgo);
    await storage.clearOldAssignments(sevenDaysAgo);
    console.log("✓ Cleaned up old data (7+ days)");

    console.log("\n===========================================");
    console.log("  Generation Complete!");
    console.log("===========================================");
    
    process.exit(0);
  } catch (error) {
    console.error("\n✗ Error during generation:", error);
    process.exit(1);
  }
}

main();
