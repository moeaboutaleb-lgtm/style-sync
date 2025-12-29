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

// Store recent logs for debug endpoint
const recentLogs: Array<{ timestamp: string; message: string }> = [];
const MAX_LOGS = 50;

function addLog(message: string) {
  const timestamp = new Date().toISOString();
  recentLogs.push({ timestamp, message });
  if (recentLogs.length > MAX_LOGS) {
    recentLogs.shift();
  }
  console.log(`[${timestamp}] ${message}`);
}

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

async function checkMetroConnection(): Promise<{ available: boolean; url: string; error?: string }> {
  const metroUrl = process.env.METRO_URL || "http://localhost:8081";
  const bundleUrl = `${metroUrl}/index.bundle?platform=ios&dev=false&hot=false&minify=true`;
  
  try {
    const fetch = (await import("node-fetch")).default;
    const response = await fetch(bundleUrl, {
      timeout: 2000,
      signal: AbortSignal.timeout(2000)
    });
    return {
      available: response.ok,
      url: metroUrl,
      error: response.ok ? undefined : `Metro returned ${response.status}`
    };
  } catch (error) {
    return {
      available: false,
      url: metroUrl,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

function checkManifestAvailability(platform: string): {
  available: boolean;
  source: string | null;
  paths: string[];
} {
  const paths: string[] = [];
  let source: string | null = null;
  
  // Check dist folder (expo export)
  const distBundlesDir = path.resolve(process.cwd(), "dist", "bundles");
  if (fs.existsSync(distBundlesDir)) {
    const manifestFiles = fs.readdirSync(distBundlesDir)
      .filter(f => f.startsWith(`${platform}-`) && f.endsWith('.json'));
    if (manifestFiles.length > 0) {
      const manifestPath = path.resolve(distBundlesDir, manifestFiles[0]);
      paths.push(manifestPath);
      if (!source) source = `dist/bundles/${manifestFiles[0]}`;
    }
  }
  
  // Check static-build folder
  const staticManifestPath = path.resolve(
    process.cwd(),
    "static-build",
    platform,
    "manifest.json",
  );
  paths.push(staticManifestPath);
  if (fs.existsSync(staticManifestPath) && !source) {
    source = `static-build/${platform}/manifest.json`;
  }
  
  // Dynamic generation is always available
  if (!source) {
    source = "dynamic (generated from app.json)";
  }
  
  return {
    available: true, // Always available (can be generated)
    source,
    paths
  };
}

function checkBundleAvailability(platform: string): {
  available: boolean;
  source: string | null;
  paths: string[];
} {
  const paths: string[] = [];
  let source: string | null = null;
  
  // Check dist/_expo/static/js/[platform]/ (expo export standard structure)
  const expoExportBundlePaths = [
    path.resolve(process.cwd(), "dist", "_expo", "static", "js", platform, "index.bundle"),
    path.resolve(process.cwd(), "dist", "_expo", "static", "js", platform, "bundle.js"),
    // Also check for any .js files in the platform directory
    path.resolve(process.cwd(), "dist", "_expo", "static", "js", platform),
  ];
  
  for (const bundlePath of expoExportBundlePaths) {
    if (bundlePath.endsWith(platform)) {
      // This is a directory, check for any bundle files inside
      if (fs.existsSync(bundlePath)) {
        try {
          const files = fs.readdirSync(bundlePath);
          const bundleFiles = files.filter(f => 
            f.endsWith('.hbc') || f.includes('bundle') || f.endsWith('.js') || f.startsWith('index-')
          );
          if (bundleFiles.length > 0) {
            const actualPath = path.resolve(bundlePath, bundleFiles[0]);
            paths.push(actualPath);
            if (!source) {
              source = `dist/_expo/static/js/${platform}/${bundleFiles[0]}`;
            }
          }
        } catch (error) {
          // Directory exists but can't read it
        }
      }
    } else {
      paths.push(bundlePath);
      if (fs.existsSync(bundlePath) && !source) {
        source = bundlePath.replace(process.cwd(), "").replace(/^\//, "");
      }
    }
  }
  
  // Check dist/bundles folder (alternative expo export structure)
  const distBundlesDir = path.resolve(process.cwd(), "dist", "bundles");
  if (fs.existsSync(distBundlesDir)) {
    try {
      const bundleFiles = fs.readdirSync(distBundlesDir)
        .filter(f => f.startsWith(`${platform}-`) && (f.endsWith('.js') || f.endsWith('.bundle') || f.endsWith('.hbc')))
        .sort()
        .reverse(); // Get most recent first
      if (bundleFiles.length > 0) {
        const bundlePath = path.resolve(distBundlesDir, bundleFiles[0]);
        paths.push(bundlePath);
        if (!source) source = `dist/bundles/${bundleFiles[0]}`;
      }
    } catch (error) {
      // Can't read directory
    }
  }
  
  // Check static-build folder
  const staticBundlePath = path.resolve(
    process.cwd(),
    "static-build",
    platform,
    "bundle.js",
  );
  paths.push(staticBundlePath);
  if (fs.existsSync(staticBundlePath) && !source) {
    source = `static-build/${platform}/bundle.js`;
  }
  
  // Check static-build with timestamp
  const staticBuildDir = path.resolve(process.cwd(), "static-build");
  if (fs.existsSync(staticBuildDir)) {
    const dirs = fs.readdirSync(staticBuildDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name)
      .sort()
      .reverse();
    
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
      paths.push(bundlePath);
      if (fs.existsSync(bundlePath) && !source) {
        source = `static-build/${dir}/_expo/static/js/${platform}/bundle.js`;
      }
    }
  }
  
  return {
    available: source !== null,
    source,
    paths
  };
}

async function getExpoDebugInfo(req: Request): Promise<any> {
  const forwardedProto = req.header("x-forwarded-proto");
  const protocol = forwardedProto || req.protocol || "https";
  const forwardedHost = req.header("x-forwarded-host");
  const host = forwardedHost || req.get("host");
  const baseUrl = `${protocol}://${host}`;
  
  const metroStatus = await checkMetroConnection();
  
  const iosManifest = checkManifestAvailability("ios");
  const androidManifest = checkManifestAvailability("android");
  const iosBundle = checkBundleAvailability("ios");
  const androidBundle = checkBundleAvailability("android");
  
  return {
    timestamp: new Date().toISOString(),
    server: {
      host,
      protocol,
      baseUrl,
      port: process.env.PORT || "5000",
      nodeEnv: process.env.NODE_ENV || "development",
    },
    metro: metroStatus,
    platforms: {
      ios: {
        manifest: {
          available: iosManifest.available,
          source: iosManifest.source,
          paths: iosManifest.paths,
          testUrl: `${baseUrl}/manifest?platform=ios`,
        },
        bundle: {
          available: iosBundle.available,
          source: iosBundle.source,
          paths: iosBundle.paths,
          testUrl: `${baseUrl}/index.bundle?platform=ios&dev=false&hot=false&minify=true`,
        },
      },
      android: {
        manifest: {
          available: androidManifest.available,
          source: androidManifest.source,
          paths: androidManifest.paths,
          testUrl: `${baseUrl}/manifest?platform=android`,
        },
        bundle: {
          available: androidBundle.available,
          source: androidBundle.source,
          paths: androidBundle.paths,
          testUrl: `${baseUrl}/index.bundle?platform=android&dev=false&hot=false&minify=true`,
        },
      },
    },
    environment: {
      EXPO_PUBLIC_DOMAIN: process.env.EXPO_PUBLIC_DOMAIN,
      RAILWAY_PUBLIC_DOMAIN: process.env.RAILWAY_PUBLIC_DOMAIN,
      METRO_URL: process.env.METRO_URL,
      LOCAL_IP: process.env.LOCAL_IP,
    },
  };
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
      addLog(`[MANIFEST] Found manifest in dist folder: ${manifestFiles[0]}`);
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
    addLog(`[MANIFEST] Found manifest in static-build folder`);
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
      main: "client/index.js", // Required entry point for Expo Go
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
      sdkVersion: "54.0.0", // Required when runtimeVersion.policy is "sdkVersion"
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
          hostUri: baseUrl, // Fixed: Use full URL with protocol
        },
        expoGo: {
          debuggerHost: baseUrl, // Fixed: Use full URL with protocol
          packagerOpts: {
            dev: false,
            strict: false,
          },
        },
      },
      updates: {
        enabled: false, // Disable updates for Expo Go
      },
      createdAt: new Date().toISOString(),
    };

    addLog(`[MANIFEST] Generated dynamic manifest for ${platform}`);
    res.setHeader("expo-protocol-version", "1");
    res.setHeader("expo-sfv-version", "0");
    res.setHeader("content-type", "application/json");
    res.send(JSON.stringify(manifest, null, 2));
  } catch (error) {
    addLog(`[MANIFEST] Error generating manifest: ${error}`);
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
  addLog(`[BUNDLE] Attempting to serve bundle for ${platform}`);
  log(`[BUNDLE] Attempting to serve bundle for ${platform}`);
  
  // First, try to proxy to Metro if it's running (for development)
  const metroUrl = process.env.METRO_URL || "http://localhost:8081";
  const bundleUrl = `${metroUrl}/index.bundle?platform=${platform}&dev=false&hot=false&minify=true`;
  addLog(`[BUNDLE] Trying Metro at ${metroUrl}...`);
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
      addLog(`[BUNDLE] Served bundle from Metro for ${platform} (${bundle.length} bytes)`);
      log(`Served bundle from Metro for ${platform}`);
      return res.send(bundle);
    } else {
      addLog(`[BUNDLE] Metro returned ${response.status} for ${platform}, trying static bundles...`);
      log(`Metro returned ${response.status} for ${platform}, trying static bundles...`);
    }
  } catch (error) {
    // Metro not running, try static bundles
    const errorMsg = error instanceof Error ? error.message : String(error);
    addLog(`[BUNDLE] Metro not available at ${metroUrl} (${errorMsg}), trying static bundles...`);
    log(`Metro not available at ${metroUrl} (${errorMsg}), trying static bundles...`);
  }

  // Try to serve from Expo export dist folder first (npx expo export)
  // Expo export creates bundles in dist/_expo/static/js/[platform]/
  addLog(`[BUNDLE] Checking dist folder for ${platform} bundles...`);
  
  // Check dist/_expo/static/js/[platform]/ (standard expo export structure)
  // Expo SDK 54+ uses Hermes bytecode (.hbc files) by default
  const expoStaticDir = path.resolve(process.cwd(), "dist", "_expo", "static", "js", platform);
  if (fs.existsSync(expoStaticDir)) {
    try {
      const files = fs.readdirSync(expoStaticDir);
      // Check for .hbc (Hermes bytecode), .bundle, or .js files
      const bundleFiles = files.filter(f => 
        f.endsWith('.hbc') || f.includes('bundle') || f.endsWith('.js') || f.startsWith('index-')
      ).sort();
      
      if (bundleFiles.length > 0) {
        // For Expo Go, prefer JavaScript bundles over Hermes bytecode
        // Expo Go doesn't support .hbc files - it only runs JavaScript
        // Prefer: index.bundle, then bundle.js, then any .js file, then .hbc as fallback
        let selectedFile = bundleFiles.find(f => f === 'index.bundle');
        if (!selectedFile) selectedFile = bundleFiles.find(f => f === 'bundle.js');
        if (!selectedFile) selectedFile = bundleFiles.find(f => f.endsWith('.js') && !f.endsWith('.hbc'));
        if (!selectedFile) selectedFile = bundleFiles.find(f => f.includes('bundle') && !f.endsWith('.hbc'));
        // Only use .hbc as last resort (for standalone apps, not Expo Go)
        if (!selectedFile) selectedFile = bundleFiles.find(f => f.endsWith('.hbc'));
        if (!selectedFile) selectedFile = bundleFiles[0];
        
        const bundlePath = path.resolve(expoStaticDir, selectedFile);
        // For .hbc files, read as binary; for .js/.bundle, read as text
        if (selectedFile.endsWith('.hbc')) {
          const bundle = fs.readFileSync(bundlePath);
          addLog(`[BUNDLE] Found Hermes bytecode bundle in dist/_expo/static/js/${platform}/${selectedFile} (${bundle.length} bytes) - WARNING: Expo Go may not support this`);
          log(`[BUNDLE] Found Hermes bytecode bundle in dist/_expo/static/js/${platform}/${selectedFile} - WARNING: Expo Go may not support this`);
          res.setHeader("content-type", "application/octet-stream");
          return res.send(bundle);
        } else {
          const bundle = fs.readFileSync(bundlePath, "utf-8");
          addLog(`[BUNDLE] Found JavaScript bundle in dist/_expo/static/js/${platform}/${selectedFile} (${bundle.length} bytes)`);
          log(`[BUNDLE] Found JavaScript bundle in dist/_expo/static/js/${platform}/${selectedFile}`);
          res.setHeader("content-type", "application/javascript");
          return res.send(bundle);
        }
      }
    } catch (error) {
      addLog(`[BUNDLE] Error reading dist/_expo/static/js/${platform}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  
  // Check dist/bundles/ (alternative expo export structure)
  const distBundlesDir = path.resolve(process.cwd(), "dist", "bundles");
  if (fs.existsSync(distBundlesDir)) {
    try {
      const files = fs.readdirSync(distBundlesDir)
        .filter(f => f.startsWith(`${platform}-`) && (f.endsWith('.js') || f.endsWith('.bundle') || f.endsWith('.hbc')))
        .sort()
        .reverse(); // Get most recent first
      
      if (files.length > 0) {
        // For Expo Go, prefer JavaScript bundles over Hermes bytecode
        // Sort to prefer .js/.bundle files over .hbc
        const jsBundles = files.filter(f => !f.endsWith('.hbc'));
        const selectedFile = jsBundles.length > 0 ? jsBundles[0] : files[0];
        
        const bundlePath = path.resolve(distBundlesDir, selectedFile);
        // For .hbc files, read as binary; for .js/.bundle, read as text
        if (selectedFile.endsWith('.hbc')) {
          const bundle = fs.readFileSync(bundlePath);
          addLog(`[BUNDLE] Found Hermes bytecode bundle in dist/bundles/${selectedFile} (${bundle.length} bytes) - WARNING: Expo Go may not support this`);
          log(`[BUNDLE] Found Hermes bytecode bundle in dist/bundles/${selectedFile} - WARNING: Expo Go may not support this`);
          res.setHeader("content-type", "application/octet-stream");
          return res.send(bundle);
        } else {
          const bundle = fs.readFileSync(bundlePath, "utf-8");
          addLog(`[BUNDLE] Found JavaScript bundle in dist/bundles/${selectedFile} (${bundle.length} bytes)`);
          log(`[BUNDLE] Found JavaScript bundle in dist/bundles/${selectedFile}`);
          res.setHeader("content-type", "application/javascript");
          return res.send(bundle);
        }
      }
    } catch (error) {
      addLog(`[BUNDLE] Error reading dist/bundles: ${error instanceof Error ? error.message : String(error)}`);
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
    const bundle = fs.readFileSync(staticBundlePath, "utf-8");
    addLog(`[BUNDLE] Found bundle in static-build for ${platform} (${bundle.length} bytes)`);
    log(`[BUNDLE] Found bundle in static-build for ${platform}`);
    res.setHeader("content-type", "application/javascript");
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
        const bundle = fs.readFileSync(bundlePath, "utf-8");
        addLog(`[BUNDLE] Found bundle in static-build/${dir} for ${platform} (${bundle.length} bytes)`);
        log(`[BUNDLE] Found bundle in static-build/${dir} for ${platform}`);
        res.setHeader("content-type", "application/javascript");
        return res.send(bundle);
      }
    }
  }

  // If no static bundle, return a minimal valid React Native bundle
  // CRITICAL: Expo Go crashes if it receives JSON or invalid JS
  // We MUST return valid JavaScript that registers a component
  // Note: expoStaticDir and distBundlesDir are already declared above
  const errorMsg = `ERROR: No bundle found for ${platform}`;
  addLog(errorMsg);
  addLog(`  - Metro URL checked: ${metroUrl}`);
  addLog(`  - dist/_expo/static/js/${platform}/ checked: ${fs.existsSync(expoStaticDir) ? 'exists' : 'missing'}`);
  addLog(`  - dist/bundles/ checked: ${fs.existsSync(distBundlesDir) ? 'exists' : 'missing'}`);
  addLog(`  - static-build/${platform}/ checked: ${fs.existsSync(staticBundlePath) ? 'exists' : 'missing'}`);
  addLog(`  - Static build dir checked: ${staticBuildDir}`);
  addLog(`[BUNDLE] Returning minimal valid bundle to prevent Expo Go crash`);
  log(`ERROR: No bundle found for ${platform}`);
  log(`  - Metro URL checked: ${metroUrl}`);
  log(`  - dist/_expo/static/js/${platform}/ checked: ${fs.existsSync(expoStaticDir) ? 'exists' : 'missing'}`);
  log(`  - dist/bundles/ checked: ${fs.existsSync(distBundlesDir) ? 'exists' : 'missing'}`);
  log(`  - static-build/${platform}/ checked: ${fs.existsSync(staticBundlePath) ? 'exists' : 'missing'}`);
  log(`  - Static build dir checked: ${staticBuildDir}`);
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

  // Debug API endpoint for Expo status
  app.get("/api/debug/expo", async (req: Request, res: Response) => {
    try {
      const debugInfo = await getExpoDebugInfo(req);
      res.json(debugInfo);
    } catch (error) {
      res.status(500).json({
        error: "Failed to get debug info",
        message: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Debug API endpoint for recent logs
  app.get("/api/debug/logs", (req: Request, res: Response) => {
    const limit = parseInt(req.query.limit as string || "50", 10);
    const logs = recentLogs.slice(-limit);
    res.json({
      count: logs.length,
      total: recentLogs.length,
      logs: logs
    });
  });

  // Debug HTML page
  app.get("/debug/expo", async (req: Request, res: Response) => {
    try {
      const debugTemplatePath = path.resolve(
        process.cwd(),
        "server",
        "templates",
        "debug-expo.html",
      );
      
      if (!fs.existsSync(debugTemplatePath)) {
        return res.status(404).send("Debug template not found");
      }
      
      const debugTemplate = fs.readFileSync(debugTemplatePath, "utf-8");
      const forwardedProto = req.header("x-forwarded-proto");
      const protocol = forwardedProto || req.protocol || "https";
      const forwardedHost = req.header("x-forwarded-host");
      const host = forwardedHost || req.get("host");
      const baseUrl = `${protocol}://${host}`;
      
      const html = debugTemplate.replace(/BASE_URL_PLACEHOLDER/g, baseUrl);
      
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.status(200).send(html);
    } catch (error) {
      res.status(500).send(`Error loading debug page: ${error}`);
    }
  });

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
    
    const logMsg = `[BUNDLE] Request received: platform=${platform}, query=${JSON.stringify(req.query)}, headers=${JSON.stringify({ 'expo-platform': req.header('expo-platform'), 'user-agent': req.header('user-agent') })}`;
    addLog(logMsg);
    log(logMsg);
    
    if (platform === "ios" || platform === "android") {
      try {
        return await serveBundle(platform, req, res);
      } catch (error) {
        const errorMsg = `Error serving bundle for ${platform}: ${error instanceof Error ? error.message : String(error)}`;
        addLog(errorMsg);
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
    const logMsg = `[MANIFEST] /manifest request: platform=${platform}, headers=${JSON.stringify({ 'expo-platform': req.header('expo-platform'), 'user-agent': req.header('user-agent') })}`;
    addLog(logMsg);
    log(logMsg);
    
    if (platform === "ios" || platform === "android") {
      addLog(`[MANIFEST] Serving manifest for ${platform}`);
      log(`[MANIFEST] Serving manifest for ${platform}`);
      return serveExpoManifest(platform, req, res);
    }
    
    // Default to iOS if no platform specified
    addLog(`[MANIFEST] No platform specified, defaulting to ios`);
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
    const logMsg = `[MANIFEST] / request: path=${req.path}, platform=${platform}, headers=${JSON.stringify({ 'expo-platform': req.header('expo-platform'), 'user-agent': req.header('user-agent') })}`;
    addLog(logMsg);
    log(logMsg);
    
    if (platform && (platform === "ios" || platform === "android")) {
      addLog(`[MANIFEST] Serving manifest for ${platform} from /`);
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
