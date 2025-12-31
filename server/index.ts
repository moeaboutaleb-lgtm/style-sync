// Load environment variables from .env file
import "dotenv/config";

import express from "express";
import type { Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupAuth } from "./supabaseAuth";
import * as fs from "fs";
import * as path from "path";
import cron from "node-cron";
import { generateSingleCohort, WEATHER_TYPES, OCCASIONS, type Occasion, type WeatherType } from "./inspirationService";
import { storage } from "./storage";
import { startCacheCleanupSchedule } from "./aiService";

const app = express();
const log = console.log;

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

function setupCors(app: express.Application) {
  app.use((req, res, next) => {
    const origins = new Set<string>();

    if (process.env.REPLIT_DEV_DOMAIN) {
      origins.add(`https://${process.env.REPLIT_DEV_DOMAIN}`);
    }

    if (process.env.REPLIT_DOMAINS) {
      process.env.REPLIT_DOMAINS.split(",").forEach((d) => {
        origins.add(`https://${d.trim()}`);
      });
    }

    // Allow local development origins
    origins.add("http://localhost:8081");
    origins.add("http://localhost:5000");
    if (process.env.LOCAL_IP) {
      origins.add(`http://${process.env.LOCAL_IP}:8081`);
      origins.add(`http://${process.env.LOCAL_IP}:5000`);
    }

    const origin = req.header("origin");

    if (origin && (origins.has(origin) || process.env.NODE_ENV === "development")) {
      res.header("Access-Control-Allow-Origin", origin);
      res.header(
        "Access-Control-Allow-Methods",
        "GET, POST, PUT, DELETE, OPTIONS",
      );
      res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.header("Access-Control-Allow-Credentials", "true");
    }

    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }

    next();
  });
}

function setupBodyParsing(app: express.Application) {
  app.use(
    express.json({
      limit: '50mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    }),
  );

  app.use(express.urlencoded({ extended: false, limit: '50mb' }));
}

function setupRequestLogging(app: express.Application) {
  app.use((req, res, next) => {
    const start = Date.now();
    const path = req.path;
    let capturedJsonResponse: Record<string, unknown> | undefined = undefined;

    const originalResJson = res.json;
    res.json = function (bodyJson, ...args) {
      capturedJsonResponse = bodyJson;
      return originalResJson.apply(res, [bodyJson, ...args]);
    };

    res.on("finish", () => {
      if (!path.startsWith("/api")) return;

      const duration = Date.now() - start;

      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    });

    next();
  });
}

function getAppName(): string {
  try {
    const appJsonPath = path.resolve(process.cwd(), "app.json");
    const appJsonContent = fs.readFileSync(appJsonPath, "utf-8");
    const appJson = JSON.parse(appJsonContent);
    return appJson.expo?.name || "App Landing Page";
  } catch {
    return "App Landing Page";
  }
}

function serveExpoManifest(platform: string, req: Request, res: Response) {
  const manifestPath = path.resolve(
    process.cwd(),
    "static-build",
    platform,
    "manifest.json",
  );

  if (!fs.existsSync(manifestPath)) {
    return res
      .status(404)
      .json({ error: `Manifest not found for platform: ${platform}` });
  }

  res.setHeader("expo-protocol-version", "1");
  res.setHeader("expo-sfv-version", "0");
  res.setHeader("content-type", "application/json");

  // Read and parse manifest
  const manifestContent = fs.readFileSync(manifestPath, "utf-8");
  const manifest = JSON.parse(manifestContent);

  // Get the actual domain from the request
  // Railway uses X-Forwarded-Proto and X-Forwarded-Host headers
  const protocol = req.get("x-forwarded-proto") || req.protocol || "https";
  const host = req.get("x-forwarded-host") || req.get("host") || req.hostname || "localhost";
  const baseUrl = `${protocol}://${host}`;

  // Replace URLs in manifest with actual domain
  if (manifest.launchAsset?.url) {
    // Extract the path from the existing URL and rebuild with actual domain
    const urlMatch = manifest.launchAsset.url.match(/\/(\d+-\d+)\/_expo\/static\/js\/(ios|android)\/bundle\.js/);
    if (urlMatch) {
      const [, timestamp, platform] = urlMatch;
      manifest.launchAsset.url = `${baseUrl}/${timestamp}/_expo/static/js/${platform}/bundle.js`;
    } else {
      // Fallback: replace localhost or any domain with actual domain
      manifest.launchAsset.url = manifest.launchAsset.url.replace(/https?:\/\/[^\/]+/, baseUrl);
    }
  }

  // Update hostUri and debuggerHost
  if (manifest.extra?.expoClient?.hostUri) {
    manifest.extra.expoClient.hostUri = host + "/" + platform;
  }
  if (manifest.extra?.expoGo?.debuggerHost) {
    manifest.extra.expoGo.debuggerHost = host + "/" + platform;
  }

  // Update asset URLs
  if (manifest.assets && Array.isArray(manifest.assets)) {
    manifest.assets.forEach((asset: any) => {
      if (asset.url) {
        // Replace domain in asset URLs
        asset.url = asset.url.replace(/https?:\/\/[^\/]+/, baseUrl);
      }
    });
  }

  res.send(JSON.stringify(manifest));
}

function serveLandingPage({
  req,
  res,
  landingPageTemplate,
  appName,
}: {
  req: Request;
  res: Response;
  landingPageTemplate: string;
  appName: string;
}) {
  const forwardedProto = req.header("x-forwarded-proto");
  const protocol = forwardedProto || req.protocol || "https";
  const forwardedHost = req.header("x-forwarded-host");
  const host = forwardedHost || req.get("host");
  const baseUrl = `${protocol}://${host}`;
  const expsUrl = `${host}`;

  log(`baseUrl`, baseUrl);
  log(`expsUrl`, expsUrl);

  const html = landingPageTemplate
    .replace(/BASE_URL_PLACEHOLDER/g, baseUrl)
    .replace(/EXPS_URL_PLACEHOLDER/g, expsUrl)
    .replace(/APP_NAME_PLACEHOLDER/g, appName);

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.status(200).send(html);
}

function configureExpoAndLanding(app: express.Application) {
  const templatePath = path.resolve(
    process.cwd(),
    "server",
    "templates",
    "landing-page.html",
  );
  const landingPageTemplate = fs.readFileSync(templatePath, "utf-8");
  const appName = getAppName();

  log("Serving static Expo files with dynamic manifest routing");

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api")) {
      return next();
    }

    if (req.path !== "/" && req.path !== "/manifest") {
      return next();
    }

    const platform = req.header("expo-platform");
    if (platform && (platform === "ios" || platform === "android")) {
      return serveExpoManifest(platform, req, res);
    }

    if (req.path === "/") {
      return serveLandingPage({
        req,
        res,
        landingPageTemplate,
        appName,
      });
    }

    next();
  });

  app.use("/assets", express.static(path.resolve(process.cwd(), "assets")));
  app.use(express.static(path.resolve(process.cwd(), "static-build")));

  log("Expo routing: Checking expo-platform header on / and /manifest");
}

function setupErrorHandler(app: express.Application) {
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const error = err as {
      status?: number;
      statusCode?: number;
      message?: string;
    };

    const status = error.status || error.statusCode || 500;
    const message = error.message || "Internal Server Error";

    res.status(status).json({ message });

    throw err;
  });
}

(async () => {
  setupCors(app);
  setupBodyParsing(app);
  setupRequestLogging(app);

  await setupAuth(app);

  configureExpoAndLanding(app);

  const server = await registerRoutes(app);

  // Start cache cleanup schedule
  startCacheCleanupSchedule();

  setupErrorHandler(app);

  // ==========================================
  // Scheduled Daily Inspiration Generation
  // ==========================================
  const GENDERS = ["male", "female"] as const;
  
  // Function to generate all inspirations
  async function generateAllInspirations(reason: string = "scheduled") {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const startTime = Date.now();
    const timestamp = new Date().toISOString();
    console.log(`\n[CRON] ========================================`);
    console.log(`[CRON] Starting inspiration generation`);
    console.log(`[CRON] Reason: ${reason}`);
    console.log(`[CRON] Date: ${today.toISOString().split('T')[0]}`);
    console.log(`[CRON] Timestamp: ${timestamp}`);
    console.log(`[CRON] ========================================`);
    
    try {
      // Get incomplete cohorts
      const missingCohorts = await storage.getIncompleteCohorts(
        today,
        [...GENDERS],
        [...WEATHER_TYPES],
        [...OCCASIONS]
      );
      
      if (missingCohorts.length === 0) {
        console.log("[CRON] ✅ All cohorts complete, skipping generation");
        console.log(`[CRON] Completed at ${new Date().toISOString()}\n`);
        return { success: true, skipped: true };
      }
      
      const totalCohorts = missingCohorts.length;
      console.log(`[CRON] 📊 Total cohorts to generate: ${totalCohorts}`);
      console.log(`[CRON] 📊 Progress: 0% (0/${totalCohorts})`);
      console.log(`[CRON] Starting generation...\n`);
      
      let successCount = 0;
      let failCount = 0;
      let processedCount = 0;
      
      // Generate each cohort with progress tracking
      for (let i = 0; i < missingCohorts.length; i++) {
        const cohort = missingCohorts[i];
        const cohortNumber = i + 1;
        const progressPercent = Math.round((processedCount / totalCohorts) * 100);
        
        console.log(`[CRON] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
        console.log(`[CRON] Processing cohort ${cohortNumber}/${totalCohorts}`);
        console.log(`[CRON] Cohort: ${cohort.gender}/${cohort.weatherType}/${cohort.occasion}`);
        console.log(`[CRON] Progress: ${progressPercent}% (${processedCount}/${totalCohorts} completed)`);
        console.log(`[CRON] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
        
        const cohortStartTime = Date.now();
        const result = await generateSingleCohort(
          today,
          cohort.gender as "male" | "female",
          cohort.weatherType as WeatherType,
          cohort.occasion as Occasion
        );
        const cohortDuration = ((Date.now() - cohortStartTime) / 1000).toFixed(1);
        
        processedCount++;
        const newProgressPercent = Math.round((processedCount / totalCohorts) * 100);
        const estimatedRemaining = totalCohorts - processedCount;
        const avgTimePerCohort = (Date.now() - startTime) / processedCount;
        const estimatedTimeRemaining = Math.round((estimatedRemaining * avgTimePerCohort) / 1000 / 60); // in minutes
        
        if (result.success) {
          successCount++;
          console.log(`[CRON] ✅ Cohort ${cohortNumber}/${totalCohorts} completed successfully`);
          console.log(`[CRON]    Generated: ${result.count} inspirations`);
          console.log(`[CRON]    Duration: ${cohortDuration}s`);
          console.log(`[CRON]    Progress: ${newProgressPercent}% (${processedCount}/${totalCohorts})`);
          console.log(`[CRON]    Estimated time remaining: ~${estimatedTimeRemaining} minutes`);
        } else {
          failCount++;
          console.log(`[CRON] ❌ Cohort ${cohortNumber}/${totalCohorts} failed`);
          console.log(`[CRON]    Error: ${result.error}`);
          console.log(`[CRON]    Duration: ${cohortDuration}s`);
          console.log(`[CRON]    Progress: ${newProgressPercent}% (${processedCount}/${totalCohorts})`);
          console.log(`[CRON]    Estimated time remaining: ~${estimatedTimeRemaining} minutes`);
        }
        
        // Log progress every 25%, 50%, 75%
        if (newProgressPercent === 25 || newProgressPercent === 50 || newProgressPercent === 75) {
          const elapsedMinutes = ((Date.now() - startTime) / 1000 / 60).toFixed(1);
          console.log(`\n[CRON] 📊 ===== MILESTONE: ${newProgressPercent}% Complete =====`);
          console.log(`[CRON] 📊 Elapsed time: ${elapsedMinutes} minutes`);
          console.log(`[CRON] 📊 Succeeded: ${successCount}, Failed: ${failCount}`);
          console.log(`[CRON] 📊 Estimated completion: ~${estimatedTimeRemaining} minutes\n`);
        }
        
        console.log(""); // Empty line for readability
      }
      
      // Clean up old data
      console.log(`[CRON] 🧹 Cleaning up old data (7+ days)...`);
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      await storage.clearDailyInspirations(sevenDaysAgo);
      await storage.clearOldAssignments(sevenDaysAgo);
      console.log("[CRON] ✅ Cleaned up data older than 7 days");
      
      const totalDuration = ((Date.now() - startTime) / 1000 / 60).toFixed(1);
      console.log(`[CRON] ========================================`);
      console.log(`[CRON] 🎉 Generation Complete!`);
      console.log(`[CRON] ========================================`);
      console.log(`[CRON] Summary:`);
      console.log(`[CRON]   Total cohorts: ${totalCohorts}`);
      console.log(`[CRON]   ✅ Succeeded: ${successCount}`);
      console.log(`[CRON]   ❌ Failed: ${failCount}`);
      console.log(`[CRON]   ⏱️  Total duration: ${totalDuration} minutes`);
      console.log(`[CRON]   📊 Success rate: ${Math.round((successCount / totalCohorts) * 100)}%`);
      console.log(`[CRON] Completed at ${new Date().toISOString()}`);
      console.log(`[CRON] ========================================\n`);
      
      return { success: true, successCount, failCount, totalDuration };
    } catch (error) {
      const errorDuration = ((Date.now() - startTime) / 1000 / 60).toFixed(1);
      console.error(`[CRON] ========================================`);
      console.error(`[CRON] ❌ Fatal Error After ${errorDuration} minutes`);
      console.error(`[CRON] ========================================`);
      console.error(`[CRON] Error:`, error);
      if (error instanceof Error) {
        console.error(`[CRON] Message: ${error.message}`);
        console.error(`[CRON] Stack: ${error.stack}`);
      }
      console.error(`[CRON] ========================================\n`);
      return { success: false, error };
    }
  }
  
  // Function to check if we should run missed generation
  async function shouldRunMissedGeneration(): Promise<boolean> {
    const now = new Date();
    const utcNow = new Date(now.toISOString());
    
    // Get today's 4 AM UTC
    const today4AM = new Date(utcNow);
    today4AM.setUTCHours(4, 0, 0, 0);
    
    // Get next 4 AM UTC
    const next4AM = new Date(today4AM);
    if (utcNow >= today4AM) {
      // Already past today's 4 AM, next is tomorrow
      next4AM.setUTCDate(next4AM.getUTCDate() + 1);
    }
    
    // Calculate hours until next 4 AM
    const hoursUntilNext = (next4AM.getTime() - utcNow.getTime()) / (1000 * 60 * 60);
    
    // Calculate hours since today's 4 AM
    const hoursSinceToday4AM = (utcNow.getTime() - today4AM.getTime()) / (1000 * 60 * 60);
    
    console.log(`[CRON] Checking missed generation:`);
    console.log(`[CRON]   Current UTC: ${utcNow.toISOString()}`);
    console.log(`[CRON]   Today's 4 AM UTC: ${today4AM.toISOString()}`);
    console.log(`[CRON]   Next 4 AM UTC: ${next4AM.toISOString()}`);
    console.log(`[CRON]   Hours since today's 4 AM: ${hoursSinceToday4AM.toFixed(1)}`);
    console.log(`[CRON]   Hours until next 4 AM: ${hoursUntilNext.toFixed(1)}`);
    
    // Only run if:
    // 1. More than 4 hours have passed since today's 4 AM (we're past 8 AM)
    // 2. More than 4 hours until next 4 AM (we're not too close to next run)
    // 3. Today's inspirations are missing or incomplete
    if (hoursSinceToday4AM < 4) {
      console.log(`[CRON]   ⏭️  Too close to today's 4 AM (${hoursSinceToday4AM.toFixed(1)}h ago), skipping`);
      return false;
    }
    
    if (hoursUntilNext < 4) {
      console.log(`[CRON]   ⏭️  Too close to next 4 AM (${hoursUntilNext.toFixed(1)}h away), skipping`);
      return false;
    }
    
    // Check if today's inspirations exist and are complete
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const status = await storage.getCohortStatus(today);
    const totalExpected = GENDERS.length * WEATHER_TYPES.length * OCCASIONS.length;
    const completeCount = status.complete.length;
    
    if (completeCount >= totalExpected) {
      console.log(`[CRON]   ✅ Today's inspirations are complete (${completeCount}/${totalExpected} cohorts), skipping`);
      return false;
    }
    
    console.log(`[CRON]   ✅ Should run missed generation (${completeCount}/${totalExpected} cohorts complete)`);
    return true;
  }
  
  // Schedule: Run daily at 4 AM UTC
  cron.schedule("0 4 * * *", () => {
    generateAllInspirations("scheduled daily run");
  }, {
    scheduled: true,
    timezone: "UTC"
  });
  
  console.log("[CRON] ✅ Scheduled daily inspiration generation: 4:00 AM UTC");
  
  // Check and run missed generation on startup
  (async () => {
    try {
      const shouldRun = await shouldRunMissedGeneration();
      if (shouldRun) {
        console.log("[CRON] Running missed generation on startup...");
        await generateAllInspirations("missed run on startup");
      } else {
        console.log("[CRON] Skipping startup generation (not needed or too close to next run)");
      }
    } catch (error) {
      console.error("[CRON] Error checking missed generation:", error);
    }
  })();

  const port = parseInt(process.env.PORT || "5000", 10);
  // Listen on 0.0.0.0 to allow connections from mobile devices on the same network
  const host = "0.0.0.0";
  
  server.listen(port, host, () => {
    log(`express server serving on ${host}:${port}`);
    log(`Server accessible at http://localhost:${port}`);
    if (process.env.LOCAL_IP) {
      log(`Server also accessible at http://${process.env.LOCAL_IP}:${port}`);
    }
  });
})();
