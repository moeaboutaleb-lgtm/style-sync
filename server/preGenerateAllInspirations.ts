#!/usr/bin/env npx tsx
/**
 * Daily Inspiration Pre-Generation Script
 * 
 * This script pre-generates outfit inspirations for ALL weather/gender combinations.
 * Run this as a daily scheduled job (e.g., 4 AM) to ensure instant results for all users.
 * 
 * Generates: 2 genders × 4 weather types × 4 occasions × 3 slots = 96 inspirations/day
 * 
 * Features:
 * - Independent category processing (one failure doesn't stop others)
 * - Smart retry logic (auto-retry failed categories, skip completed ones)
 * - Upsert support (safe re-runs without duplicate errors)
 * - Progress tracking (clear visibility on what's complete vs missing)
 * 
 * Usage:
 *   npx tsx server/preGenerateAllInspirations.ts
 *   npx tsx server/preGenerateAllInspirations.ts --force
 *   npx tsx server/preGenerateAllInspirations.ts --status
 *   npx tsx server/preGenerateAllInspirations.ts --retry-failed
 */

import { generateSingleCohort, WEATHER_TYPES, OCCASIONS, type Occasion, type WeatherType } from "./inspirationService";
import { storage } from "./storage";

const GENDERS = ["male", "female"] as const;
type Gender = typeof GENDERS[number];

interface CohortResult {
  gender: Gender;
  weatherType: WeatherType;
  occasion: Occasion;
  success: boolean;
  count: number;
  error?: string;
}

/**
 * Show current status of pre-generated inspirations
 */
async function showStatus(): Promise<void> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  console.log("\n📊 Current Pre-Generation Status");
  console.log(`📅 Date: ${today.toDateString()}`);
  console.log("═══════════════════════════════════════════════════════════\n");

  const status = await storage.getCohortStatus(today);
  
  const totalExpected = GENDERS.length * WEATHER_TYPES.length * OCCASIONS.length;
  const completeCount = status.complete.length;
  const incompleteCount = totalExpected - completeCount;

  console.log(`✅ Complete cohorts: ${completeCount}/${totalExpected}`);
  console.log(`❌ Incomplete cohorts: ${incompleteCount}/${totalExpected}`);
  console.log(`📊 Total inspirations in DB: ${status.complete.reduce((s, c) => s + c.count, 0) + status.incomplete.reduce((s, c) => s + c.count, 0)}`);

  if (status.complete.length > 0) {
    console.log("\n✅ Complete cohorts:");
    const byGenderWeather = new Map<string, string[]>();
    for (const c of status.complete) {
      const key = `${c.gender}/${c.weatherType}`;
      if (!byGenderWeather.has(key)) byGenderWeather.set(key, []);
      byGenderWeather.get(key)!.push(c.occasion);
    }
    for (const [key, occasions] of byGenderWeather) {
      console.log(`   ${key}: ${occasions.join(", ")}`);
    }
  }

  // Find missing cohorts
  const missingCohorts = await storage.getIncompleteCohorts(
    today,
    [...GENDERS],
    [...WEATHER_TYPES],
    [...OCCASIONS]
  );

  if (missingCohorts.length > 0) {
    console.log("\n❌ Missing cohorts:");
    const byGenderWeather = new Map<string, string[]>();
    for (const c of missingCohorts) {
      const key = `${c.gender}/${c.weatherType}`;
      if (!byGenderWeather.has(key)) byGenderWeather.set(key, []);
      byGenderWeather.get(key)!.push(c.occasion);
    }
    for (const [key, occasions] of byGenderWeather) {
      console.log(`   ${key}: ${occasions.join(", ")}`);
    }
  }

  console.log("\n═══════════════════════════════════════════════════════════\n");
}

/**
 * Generate inspirations for all incomplete cohorts
 */
async function generateIncomplete(maxRetries: number = 2): Promise<CohortResult[]> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const missingCohorts = await storage.getIncompleteCohorts(
    today,
    [...GENDERS],
    [...WEATHER_TYPES],
    [...OCCASIONS]
  );

  if (missingCohorts.length === 0) {
    console.log("[CRON] ✅ All cohorts are already complete! Nothing to generate.");
    return [];
  }

  console.log(`\n[CRON] 🎯 Found ${missingCohorts.length} incomplete cohorts to generate\n`);

  const results: CohortResult[] = [];

  for (const cohort of missingCohorts) {
    const { gender, weatherType, occasion } = cohort;
    let lastError: string | undefined;
    let success = false;
    let count = 0;

    // Retry loop
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      if (attempt > 1) {
        console.log(`[CRON]   ↻ Retry ${attempt}/${maxRetries} for ${gender}/${weatherType}/${occasion}`);
      } else {
        console.log(`[CRON]   Processing ${gender}/${weatherType}/${occasion}...`);
      }

      const result = await generateSingleCohort(
        today,
        gender as "male" | "female",
        weatherType as WeatherType,
        occasion as Occasion
      );

      if (result.success) {
        success = true;
        count = result.count;
        console.log(`[CRON]   ✅ Success: ${gender}/${weatherType}/${occasion} (${count} inspirations)`);
        break;
      } else {
        lastError = result.error;
        console.log(`[CRON]   ❌ Failed: ${gender}/${weatherType}/${occasion} - ${lastError}`);
        // Wait a bit before retry
        if (attempt < maxRetries) {
          await new Promise(r => setTimeout(r, 2000));
        }
      }
    }

    results.push({
      gender: gender as Gender,
      weatherType: weatherType as WeatherType,
      occasion: occasion as Occasion,
      success,
      count,
      error: success ? undefined : lastError,
    });
  }

  return results;
}

/**
 * Force regenerate all cohorts (clears existing data first)
 */
async function forceRegenerateAll(): Promise<CohortResult[]> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  console.log("\n⚠️  FORCE MODE: Regenerating all cohorts...\n");

  const results: CohortResult[] = [];

  for (const gender of GENDERS) {
    for (const weatherType of WEATHER_TYPES) {
      // Clear existing for this gender/weather combo
      console.log(`🗑️  Clearing ${gender}/${weatherType}...`);
      await storage.clearDailyInspirationsForCohort(today, gender, weatherType);

      for (const occasion of OCCASIONS) {
        const result = await generateSingleCohort(today, gender, weatherType, occasion);
        results.push({
          gender,
          weatherType,
          occasion,
          success: result.success,
          count: result.count,
          error: result.error,
        });
      }
    }
  }

  return results;
}

/**
 * Print summary of generation results
 */
function printSummary(results: CohortResult[], startTime: number): void {
  const succeeded = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);
  const totalInspirations = succeeded.reduce((s, r) => s + r.count, 0);
  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log("\n═══════════════════════════════════════════════════════════");
  console.log("                    GENERATION SUMMARY                      ");
  console.log("═══════════════════════════════════════════════════════════");
  console.log(`✅ Succeeded: ${succeeded.length} cohorts (${totalInspirations} inspirations)`);
  console.log(`❌ Failed:    ${failed.length} cohorts`);
  console.log(`⏱️  Duration:  ${durationSec} seconds`);

  if (failed.length > 0) {
    console.log("\n❌ Failed cohorts:");
    for (const f of failed) {
      console.log(`   - ${f.gender}/${f.weatherType}/${f.occasion}: ${f.error || "Unknown error"}`);
    }
    console.log("\n💡 Tip: Run with --retry-failed to retry only failed cohorts");
  }

  console.log("\n═══════════════════════════════════════════════════════════\n");
}

async function main() {
  const startTime = Date.now();
  const timestamp = new Date().toISOString();
  
  console.log("╔═══════════════════════════════════════════════════════════╗");
  console.log("║     JUJU Daily Inspiration Pre-Generator                   ║");
  console.log("║     Independent Processing + Smart Retry                   ║");
  console.log("╚═══════════════════════════════════════════════════════════╝");
  console.log(`[CRON] Started at ${timestamp}`);
  console.log(`[CRON] Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`[CRON] Process ID: ${process.pid}`);

  const args = process.argv.slice(2);
  const showStatusOnly = args.includes("--status");
  const force = args.includes("--force");
  const retryFailed = args.includes("--retry-failed");
  
  console.log(`[CRON] Mode: ${showStatusOnly ? 'status' : force ? 'force' : retryFailed ? 'retry-failed' : 'incremental'}`);

  // Status check mode
  if (showStatusOnly) {
    await showStatus();
    console.log(`[CRON] Status check completed in ${((Date.now() - startTime) / 1000).toFixed(1)}s`);
    process.exit(0);
  }

  try {
    let results: CohortResult[];

    if (force) {
      results = await forceRegenerateAll();
    } else {
      // Default: generate only incomplete cohorts with retry
      results = await generateIncomplete(retryFailed ? 3 : 2);
    }

    if (results.length > 0) {
      printSummary(results, startTime);
    } else {
      console.log("\n[CRON] No cohorts needed generation - all complete");
    }

    // Clean up old data
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    console.log(`[CRON] Cleaning up data older than ${sevenDaysAgo.toISOString().split('T')[0]}`);
    await storage.clearDailyInspirations(sevenDaysAgo);
    await storage.clearOldAssignments(sevenDaysAgo);
    console.log("[CRON] ✅ Cleaned up data older than 7 days");

    // Show final status
    await showStatus();

    const failedCount = results.filter(r => !r.success).length;
    const totalDuration = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`[CRON] Completed in ${totalDuration}s with ${failedCount} failures`);
    console.log(`[CRON] Exiting with code ${failedCount > 0 ? 1 : 0}`);
    process.exit(failedCount > 0 ? 1 : 0);
  } catch (error) {
    const errorDuration = ((Date.now() - startTime) / 1000).toFixed(1);
    console.error(`\n[CRON] ❌ Fatal error after ${errorDuration}s:`, error);
    if (error instanceof Error) {
      console.error(`[CRON] Error message: ${error.message}`);
      console.error(`[CRON] Error stack: ${error.stack}`);
    }
    process.exit(1);
  }
}

main();
