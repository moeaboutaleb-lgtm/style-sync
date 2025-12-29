// Load environment variables from .env file
import "dotenv/config";

import express from "express";
import type { Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupAuth } from "./supabaseAuth";
import * as fs from "fs";
import * as path from "path";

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
  // First, try to serve from Expo export dist folder (npx expo export)
  const expoExportManifest = path.resolve(
    process.cwd(),
    "dist",
    "_expo",
    "static",
    "js",
    platform,
    "index.bundle"
  );
  
  // Check if dist folder exists (from expo export)
  const distManifestPath = path.resolve(process.cwd(), "dist", "bundles", `${platform}-*.json`);
  const distManifestGlob = path.resolve(process.cwd(), "dist", "bundles", `${platform}-*.json`);
  
  // Try to find manifest in dist folder
  const distBundlesDir = path.resolve(process.cwd(), "dist", "bundles");
  if (fs.existsSync(distBundlesDir)) {
    const manifestFiles = fs.readdirSync(distBundlesDir)
      .filter(f => f.startsWith(`${platform}-`) && f.endsWith('.json'))
      .sort()
      .reverse();
    
    if (manifestFiles.length > 0) {
      const manifestPath = path.resolve(distBundlesDir, manifestFiles[0]);
      log(`[MANIFEST] Found manifest in dist folder: ${manifestFiles[0]}`);
      res.setHeader("expo-protocol-version", "1");
      res.setHeader("expo-sfv-version", "0");
      res.setHeader("content-type", "application/json");
      const manifest = fs.readFileSync(manifestPath, "utf-8");
      return res.send(manifest);
    }
  }

  // Try to serve static build manifest if it exists (from custom build script)
  const manifestPath = path.resolve(
    process.cwd(),
    "static-build",
    platform,
    "manifest.json",
  );

  if (fs.existsSync(manifestPath)) {
    log(`[MANIFEST] Found manifest in static-build folder`);
    res.setHeader("expo-protocol-version", "1");
    res.setHeader("expo-sfv-version", "0");
    res.setHeader("content-type", "application/json");
    const manifest = fs.readFileSync(manifestPath, "utf-8");
    return res.send(manifest);
  }

  // If no static build, generate development manifest
  try {
    const appJsonPath = path.resolve(process.cwd(), "app.json");
    const appJsonContent = fs.readFileSync(appJsonPath, "utf-8");
    const appJson = JSON.parse(appJsonContent);

    const forwardedProto = req.header("x-forwarded-proto");
    const protocol = forwardedProto || req.protocol || "https";
    const forwardedHost = req.header("x-forwarded-host");
    const host = forwardedHost || req.get("host");
    const baseUrl = `${protocol}://${host}`;

    // Get splash screen config
    const splashPlugin = appJson.expo?.plugins?.find((p: any) => 
      Array.isArray(p) && p[0] === "expo-splash-screen"
    );
    const splashConfig = splashPlugin?.[1] || {};

    // Generate development manifest compatible with Expo Go
    // Expo Go requires specific fields: launchAsset, extra.expoClient, extra.expoGo
    const manifest = {
      id: `@${appJson.expo?.slug || "stylesync"}/${appJson.expo?.slug || "stylesync"}`,
      name: appJson.expo?.name || "Style Sync",
      slug: appJson.expo?.slug || "stylesync",
      version: appJson.expo?.version || "1.0.0",
      orientation: appJson.expo?.orientation || "portrait",
      icon: appJson.expo?.icon || "./assets/images/icon.png",
      scheme: appJson.expo?.scheme || "stylesync",
      userInterfaceStyle: appJson.expo?.userInterfaceStyle || "dark",
      splash: {
        image: splashConfig.image || appJson.expo?.icon || "./assets/images/icon.png",
        resizeMode: splashConfig.resizeMode || "contain",
        backgroundColor: splashConfig.backgroundColor || "#000000",
      },
      ios: {
        ...appJson.expo?.ios,
        bundleIdentifier: appJson.expo?.ios?.bundleIdentifier || "com.stylesync.app",
      },
      android: {
        ...appJson.expo?.android,
        package: appJson.expo?.android?.package || "com.stylesync.app",
      },
      web: appJson.expo?.web || {},
      runtimeVersion: {
        policy: "sdkVersion",
      },
      // Critical: Expo Go requires launchAsset
      launchAsset: {
        url: `${baseUrl}/index.bundle?platform=${platform}&dev=false&hot=false&minify=true`,
        key: `bundle-${Date.now()}`,
      },
      // Critical: Expo Go requires extra.expoClient and extra.expoGo
      extra: {
        ...appJson.expo?.extra,
        eas: {
          projectId: appJson.expo?.extra?.eas?.projectId,
        },
        expoClient: {
          hostUri: `${host}/${platform}`,
        },
        expoGo: {
          debuggerHost: `${host}/${platform}`,
          packagerOpts: {
            dev: false,
            strict: false,
          },
        },
      },
      createdAt: new Date().toISOString(),
    };

    res.setHeader("expo-protocol-version", "1");
    res.setHeader("expo-sfv-version", "0");
    res.setHeader("content-type", "application/json");
    res.send(JSON.stringify(manifest, null, 2));
  } catch (error) {
    log("Error generating manifest:", error);
    return res
      .status(500)
      .json({ error: `Failed to generate manifest: ${error}` });
  }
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

async function serveBundle(platform: string, req: Request, res: Response) {
  log(`[BUNDLE] Attempting to serve bundle for ${platform}`);
  
  // First, try to proxy to Metro if it's running (for development)
  const metroUrl = process.env.METRO_URL || "http://localhost:8081";
  const bundleUrl = `${metroUrl}/index.bundle?platform=${platform}&dev=false&hot=false&minify=true`;
  log(`[BUNDLE] Trying Metro at ${metroUrl}...`);
  
  try {
    const fetch = (await import("node-fetch")).default;
    const response = await fetch(bundleUrl, { 
      timeout: 5000, // 5 second timeout
      signal: AbortSignal.timeout(5000)
    });
    if (response.ok) {
      const bundle = await response.text();
      res.setHeader("content-type", "application/javascript");
      res.setHeader("Cache-Control", "no-cache");
      log(`Served bundle from Metro for ${platform}`);
      return res.send(bundle);
    } else {
      log(`Metro returned ${response.status} for ${platform}, trying static bundles...`);
    }
  } catch (error) {
    // Metro not running, try static bundles
    log(`Metro not available at ${metroUrl} (${error instanceof Error ? error.message : String(error)}), trying static bundles...`);
  }

  // Try to serve from Expo export dist folder first (npx expo export)
  // Expo export creates bundles in dist/_expo/static/js/[platform]/
  const expoExportBundlePaths = [
    path.resolve(process.cwd(), "dist", "_expo", "static", "js", platform, "index.bundle"),
    path.resolve(process.cwd(), "dist", "_expo", "static", "js", platform, "bundle.js"),
    path.resolve(process.cwd(), "dist", "bundles", `${platform}-*.js`),
  ];
  
  for (const bundlePath of expoExportBundlePaths) {
    // Handle glob patterns
    if (bundlePath.includes('*')) {
      const dir = path.dirname(bundlePath);
      const pattern = path.basename(bundlePath);
      if (fs.existsSync(dir)) {
        const files = fs.readdirSync(dir)
          .filter(f => f.startsWith(`${platform}-`) && (f.endsWith('.js') || f.endsWith('.bundle')))
          .sort()
          .reverse();
        if (files.length > 0) {
          const actualPath = path.resolve(dir, files[0]);
          log(`[BUNDLE] Found bundle in dist folder: ${files[0]}`);
          res.setHeader("content-type", "application/javascript");
          const bundle = fs.readFileSync(actualPath, "utf-8");
          return res.send(bundle);
        }
      }
    } else if (fs.existsSync(bundlePath)) {
      log(`[BUNDLE] Found bundle in dist folder for ${platform}`);
      res.setHeader("content-type", "application/javascript");
      const bundle = fs.readFileSync(bundlePath, "utf-8");
      return res.send(bundle);
    }
  }

  // Try to serve static bundle if it exists (from custom build script)
  const staticBundlePath = path.resolve(
    process.cwd(),
    "static-build",
    platform,
    "bundle.js",
  );

  if (fs.existsSync(staticBundlePath)) {
    log(`[BUNDLE] Found bundle in static-build for ${platform}`);
    res.setHeader("content-type", "application/javascript");
    const bundle = fs.readFileSync(staticBundlePath, "utf-8");
    return res.send(bundle);
  }

  // Try to find bundle in static-build with timestamp
  const staticBuildDir = path.resolve(process.cwd(), "static-build");
  if (fs.existsSync(staticBuildDir)) {
    const dirs = fs.readdirSync(staticBuildDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name)
      .sort()
      .reverse(); // Get most recent first

    for (const dir of dirs) {
      const bundlePath = path.resolve(
        staticBuildDir,
        dir,
        "_expo",
        "static",
        "js",
        platform,
        "bundle.js",
      );
      if (fs.existsSync(bundlePath)) {
        log(`[BUNDLE] Found bundle in static-build/${dir} for ${platform}`);
        res.setHeader("content-type", "application/javascript");
        const bundle = fs.readFileSync(bundlePath, "utf-8");
        return res.send(bundle);
      }
    }
  }

  // If no static bundle, return a minimal valid React Native bundle
  // CRITICAL: Expo Go crashes if it receives JSON or invalid JS
  // We MUST return valid JavaScript that registers a component
  log(`ERROR: No bundle found for ${platform}`);
  log(`  - Metro URL checked: ${metroUrl}`);
  log(`  - Static bundle path checked: ${staticBundlePath}`);
  log(`  - Static build dir checked: ${staticBuildDir}`);
  log(`  - Dist folder checked: ${path.resolve(process.cwd(), "dist")}`);
  log(`[BUNDLE] Returning minimal valid bundle to prevent Expo Go crash`);
  
  res.status(200);
  res.setHeader("content-type", "application/javascript");
  res.setHeader("Cache-Control", "no-cache");
  
  // Minimal valid React Native bundle that shows an error message
  // This format is compatible with Expo Go and prevents crashes
  const errorBundle = `__d(function(g,r,i,a,m,e,d){'use strict';var React=r(d[0]);var RN=r(d[1]);var Expo=r(d[2]);Expo.registerRootComponent(function(){return React.createElement(RN.View,{style:{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'#000'}},React.createElement(RN.Text,{style:{color:'#fff',fontSize:16,textAlign:'center',padding:20}},'Bundle not found. Run: npx expo export'))})},0,[require('react'),require('react-native'),require('expo')]);`;
  
  return res.send(errorBundle);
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

  // Bundle endpoint for Expo Go
  app.get("/index.bundle", async (req: Request, res: Response) => {
    const platform = req.query.platform as string || req.header("expo-platform") || "ios";
    
    // Add CORS headers for Expo Go
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    
    if (req.method === "OPTIONS") {
      return res.status(200).end();
    }
    
    log(`[BUNDLE] Request received: platform=${platform}, query=${JSON.stringify(req.query)}, headers=${JSON.stringify({ 'expo-platform': req.header('expo-platform'), 'user-agent': req.header('user-agent') })}`);
    
    if (platform === "ios" || platform === "android") {
      try {
        return await serveBundle(platform, req, res);
      } catch (error) {
        log(`Error serving bundle for ${platform}:`, error);
        res.status(500);
        res.setHeader("content-type", "application/json");
        return res.json({ 
          error: "Failed to serve bundle",
          platform,
          message: error instanceof Error ? error.message : String(error)
        });
      }
    }
    res.status(400);
    res.setHeader("content-type", "application/json");
    return res.json({ error: "Invalid platform", platform });
  });

  // Handle /manifest route explicitly (for direct browser access or Expo Go)
  app.get("/manifest", (req: Request, res: Response) => {
    const platform = req.header("expo-platform") || req.query.platform as string || "ios";
    log(`[MANIFEST] /manifest request: platform=${platform}, headers=${JSON.stringify({ 'expo-platform': req.header('expo-platform'), 'user-agent': req.header('user-agent') })}`);
    
    if (platform === "ios" || platform === "android") {
      log(`[MANIFEST] Serving manifest for ${platform}`);
      return serveExpoManifest(platform, req, res);
    }
    
    // Default to iOS if no platform specified
    log(`[MANIFEST] No platform specified, defaulting to ios`);
    return serveExpoManifest("ios", req, res);
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api")) {
      return next();
    }

    if (req.path !== "/") {
      return next();
    }

    const platform = req.header("expo-platform");
    log(`[MANIFEST] / request: path=${req.path}, platform=${platform}, headers=${JSON.stringify({ 'expo-platform': req.header('expo-platform'), 'user-agent': req.header('user-agent') })}`);
    
    if (platform && (platform === "ios" || platform === "android")) {
      log(`[MANIFEST] Serving manifest for ${platform} from /`);
      return serveExpoManifest(platform, req, res);
    }

    // Serve landing page for browser access
    return serveLandingPage({
      req,
      res,
      landingPageTemplate,
      appName,
    });
  });

  app.use("/assets", express.static(path.resolve(process.cwd(), "assets")));
  app.use(express.static(path.resolve(process.cwd(), "static-build")));

  log("Expo routing: Checking expo-platform header on / and /manifest");
  log("Bundle endpoint: /index.bundle?platform=ios|android");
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

  setupErrorHandler(app);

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
