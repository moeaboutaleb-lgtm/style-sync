// Supabase Auth integration
import type { Express, RequestHandler } from "express";
import { createClient } from "@supabase/supabase-js";
import { storage } from "./storage";

// Initialize Supabase client for server-side operations
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.warn(
    "Warning: Supabase credentials not configured. Authentication will not work.",
    "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables."
  );
}

// Service role client (has admin privileges, server-side only)
const supabaseAdmin = supabaseUrl && supabaseServiceKey
  ? createClient(supabaseUrl, supabaseServiceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })
  : null;

/**
 * Verifies a Supabase JWT access token and returns the user data
 */
async function verifySupabaseToken(token: string): Promise<{ user: any; error: null } | { user: null; error: string }> {
  if (!supabaseAdmin) {
    return { user: null, error: "Supabase not configured" };
  }

  try {
    // Verify the token and get user
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);

    if (error || !user) {
      return { user: null, error: error?.message || "Invalid token" };
    }

    return { user, error: null };
  } catch (error) {
    console.error("Token verification error:", error);
    return { user: null, error: "Token verification failed" };
  }
}

/**
 * Syncs Supabase user to our database
 */
async function syncUserToDatabase(supabaseUser: any): Promise<any> {
  try {
    // Extract user data from Supabase user object
    const userData = {
      id: supabaseUser.id,
      email: supabaseUser.email || null,
      firstName: supabaseUser.user_metadata?.first_name || 
                  supabaseUser.user_metadata?.full_name?.split(' ')[0] || 
                  null,
      lastName: supabaseUser.user_metadata?.last_name || 
                (supabaseUser.user_metadata?.full_name?.split(' ').slice(1).join(' ') || null),
      profileImageUrl: supabaseUser.user_metadata?.avatar_url || 
                       supabaseUser.user_metadata?.picture || 
                       null,
    };

    // Upsert user in our database
    const user = await storage.upsertUser(userData);
    return user;
  } catch (error) {
    console.error("Error syncing user to database:", error);
    throw error;
  }
}

/**
 * Authentication middleware that verifies Supabase JWT tokens
 * Attaches user info to req.user for protected routes
 */
export const isAuthenticated: RequestHandler = async (req, res, next) => {
  // Get Bearer token from Authorization header
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized - No token provided" });
  }

  const token = authHeader.substring(7); // Remove "Bearer " prefix

  // Verify token with Supabase
  const { user: supabaseUser, error } = await verifySupabaseToken(token);

  if (error || !supabaseUser) {
    return res.status(401).json({ message: "Unauthorized - Invalid token", error });
  }

  try {
    // Sync user to our database
    const dbUser = await syncUserToDatabase(supabaseUser);

    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'supabaseAuth.ts:101',message:'User synced to database',data:{supabaseUserId:supabaseUser.id,dbUserId:dbUser.id,email:dbUser.email},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion

    // Attach user info to request
    (req as any).user = {
      id: dbUser.id,
      email: dbUser.email,
      firstName: dbUser.firstName,
      lastName: dbUser.lastName,
      profileImageUrl: dbUser.profileImageUrl,
      // Include Supabase user metadata for reference
      supabaseUser: {
        id: supabaseUser.id,
        email: supabaseUser.email,
        metadata: supabaseUser.user_metadata,
      },
    };

    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'supabaseAuth.ts:117',message:'req.user.id set',data:{userId:(req as any).user.id,path:req.path},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion

    return next();
  } catch (error) {
    console.error("Error in authentication middleware:", error);
    return res.status(500).json({ message: "Internal server error during authentication" });
  }
};

/**
 * Setup function for Supabase auth (minimal setup needed)
 * Unlike Replit auth, Supabase handles OAuth redirects client-side
 */
export async function setupAuth(app: Express): Promise<void> {
  // Supabase auth is primarily client-side
  // Server just needs to verify tokens via middleware
  // No special routes needed - client handles login/logout
  
  console.log("Supabase authentication configured");
  
  // Optional: Add a health check endpoint
  app.get("/api/auth/health", (req, res) => {
    res.json({ 
      status: "ok", 
      auth: "supabase",
      configured: !!supabaseUrl && !!supabaseServiceKey 
    });
  });
}

/**
 * Simple admin authentication middleware for admin routes
 * Uses ADMIN_PASSWORD environment variable
 * Supports password via query parameter or Bearer token
 */
export const isAdmin: RequestHandler = async (req, res, next) => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  
  if (!adminPassword) {
    return res.status(503).json({ 
      message: "Admin access not configured. Set ADMIN_PASSWORD environment variable." 
    });
  }

  // Check for password in query parameter or Authorization header
  const providedPassword = req.query.password || 
    (req.headers.authorization?.startsWith('Bearer ') 
      ? req.headers.authorization.substring(7) 
      : null);

  if (providedPassword !== adminPassword) {
    return res.status(401).json({ message: "Unauthorized - Invalid admin password" });
  }

  return next();
};





