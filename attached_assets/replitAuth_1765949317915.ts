// Replit Auth integration
import * as client from "openid-client";
import { Strategy, type VerifyFunction } from "openid-client/passport";
import * as jose from "jose";

import passport from "passport";
import session from "express-session";
import type { Express, RequestHandler } from "express";
import memoize from "memoizee";
import createMemoryStore from "memorystore";
import { storage } from "./storage";
import crypto from "crypto";

export const getOidcConfig = memoize(
  async () => {
    return await client.discovery(
      new URL(process.env.ISSUER_URL ?? "https://replit.com/oidc"),
      process.env.REPL_ID!
    );
  },
  { maxAge: 3600 * 1000 }
);

// Cache JWKS for token verification
let jwksCache: jose.JWTVerifyGetKey | null = null;
async function getJWKS(): Promise<jose.JWTVerifyGetKey> {
  if (jwksCache) return jwksCache;
  
  // Get JWKS URI from OIDC discovery (it's at /oidc/jwks, not /.well-known/jwks.json)
  const config = await getOidcConfig();
  const jwksUrl = new URL(config.serverMetadata().jwks_uri!);
  
  jwksCache = jose.createRemoteJWKSet(jwksUrl);
  return jwksCache;
}

export function getSession() {
  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const MemoryStore = createMemoryStore(session);
  const sessionStore = new MemoryStore({
    checkPeriod: 86400000, // prune expired entries every 24h
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: true,
      maxAge: sessionTtl,
    },
  });
}

function updateUserSession(
  user: any,
  tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers
) {
  user.claims = tokens.claims();
  user.access_token = tokens.access_token;
  user.refresh_token = tokens.refresh_token;
  user.expires_at = user.claims?.exp;
}

async function upsertUser(
  claims: any,
) {
  await storage.upsertUser({
    id: claims["sub"],
    email: claims["email"],
    firstName: claims["first_name"],
    lastName: claims["last_name"],
    profileImageUrl: claims["profile_image_url"],
  });
}

// Allowed mobile redirect URI schemes
const ALLOWED_MOBILE_SCHEMES = [
  "exp://",           // Expo development
  "stylesync://",     // Production app scheme
  "exps://",          // Expo secure
];

function isAllowedRedirectUri(uri: string): boolean {
  return ALLOWED_MOBILE_SCHEMES.some(scheme => uri.startsWith(scheme));
}

// PKCE helper functions
function generateCodeVerifier(): string {
  // Generate a random 43-128 character string (using 64 bytes = 86 chars base64url)
  return crypto.randomBytes(48).toString('base64url');
}

function generateCodeChallenge(verifier: string): string {
  // SHA256 hash of the verifier, base64url encoded
  return crypto.createHash('sha256').update(verifier).digest('base64url');
}

// Store mobile auth states (module-level so both handlers can access)
// Now includes code_verifier for PKCE
const mobileAuthStates = new Map<string, { 
  redirectUri: string; 
  codeVerifier: string;
  createdAt: number;
}>();

// Clean up old mobile auth states every 10 minutes
setInterval(() => {
  const now = Date.now();
  const entries = Array.from(mobileAuthStates.entries());
  for (const [state, data] of entries) {
    if (now - data.createdAt > 10 * 60 * 1000) { // 10 minutes
      mobileAuthStates.delete(state);
    }
  }
}, 10 * 60 * 1000);

// Store mobile auth tokens temporarily (server-side, short-lived)
const mobileTokenStore = new Map<string, { 
  idToken: string;
  accessToken: string; 
  refreshToken: string; 
  expiresAt: number;
  createdAt: number;
}>();

// Clean up expired tokens every 5 minutes
setInterval(() => {
  const now = Date.now();
  const entries = Array.from(mobileTokenStore.entries());
  for (const [code, data] of entries) {
    // Tokens expire after 2 minutes
    if (now - data.createdAt > 2 * 60 * 1000) {
      mobileTokenStore.delete(code);
    }
  }
}, 5 * 60 * 1000);

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
  app.use(passport.initialize());
  app.use(passport.session());

  const config = await getOidcConfig();

  const verify: VerifyFunction = async (
    tokens: client.TokenEndpointResponse & client.TokenEndpointResponseHelpers,
    verified: passport.AuthenticateCallback
  ) => {
    const user = {};
    updateUserSession(user, tokens);
    await upsertUser(tokens.claims());
    verified(null, user);
  };

  // Keep track of registered strategies
  const registeredStrategies = new Set<string>();

  // Helper function to ensure strategy exists for a domain
  const ensureStrategy = (domain: string) => {
    const strategyName = `replitauth:${domain}`;
    if (!registeredStrategies.has(strategyName)) {
      const strategy = new Strategy(
        {
          name: strategyName,
          config,
          scope: "openid email profile offline_access",
          callbackURL: `https://${domain}/api/callback`,
        },
        verify,
      );
      passport.use(strategy);
      registeredStrategies.add(strategyName);
    }
  };

  passport.serializeUser((user: Express.User, cb) => cb(null, user));
  passport.deserializeUser((user: Express.User, cb) => cb(null, user));

  app.get("/api/login", (req, res, next) => {
    ensureStrategy(req.hostname);
    passport.authenticate(`replitauth:${req.hostname}`, {
      prompt: "login consent",
      scope: ["openid", "email", "profile", "offline_access"],
    })(req, res, next);
  });

  // Unified callback handler for both web and mobile
  app.get("/api/callback", async (req, res, next) => {
    const { state, code, error } = req.query;
    
    // Check if this is a mobile auth request
    if (state && mobileAuthStates.has(state as string)) {
      // Handle mobile callback
      try {
        const stateData = mobileAuthStates.get(state as string)!;
        
        if (error) {
          mobileAuthStates.delete(state as string);
          if (isAllowedRedirectUri(stateData.redirectUri)) {
            return res.redirect(`${stateData.redirectUri}?error=${encodeURIComponent(error as string)}`);
          }
          return res.status(400).json({ error: error as string });
        }

        if (!code) {
          mobileAuthStates.delete(state as string);
          return res.status(400).json({ error: "Missing authorization code" });
        }

        // Re-validate redirect URI
        if (!isAllowedRedirectUri(stateData.redirectUri)) {
          mobileAuthStates.delete(state as string);
          return res.status(400).json({ error: "Invalid redirect URI" });
        }

        // Get code verifier before deleting state
        const codeVerifier = stateData.codeVerifier;
        mobileAuthStates.delete(state as string);

        // Exchange code for tokens with PKCE code_verifier
        const currentUrl = new URL(`https://${req.hostname}${req.originalUrl}`);
        const tokens = await client.authorizationCodeGrant(config, currentUrl, {
          expectedState: state as string,
          pkceCodeVerifier: codeVerifier,
        });

        const claims = tokens.claims();
        await upsertUser(claims);

        // Generate a one-time code and store tokens server-side
        // Include id_token for mobile JWT verification
        const oneTimeCode = crypto.randomBytes(32).toString('hex');
        mobileTokenStore.set(oneTimeCode, {
          idToken: tokens.id_token || "",
          accessToken: tokens.access_token || "",
          refreshToken: tokens.refresh_token || "",
          expiresAt: claims?.exp || 0,
          createdAt: Date.now(),
        });

        // Redirect with one-time code only (not tokens)
        const redirectUrl = new URL(stateData.redirectUri);
        redirectUrl.searchParams.set("code", oneTimeCode);

        console.log("Mobile auth successful, redirecting with one-time code");
        return res.redirect(redirectUrl.href);
      } catch (err) {
        console.error("Mobile callback error:", err);
        return res.status(500).json({ error: "Authentication failed" });
      }
    }
    
    // Handle web callback using Passport
    ensureStrategy(req.hostname);
    passport.authenticate(`replitauth:${req.hostname}`, {
      successReturnToOrRedirect: "/",
      failureRedirect: "/api/login",
    })(req, res, next);
  });

  app.get("/api/logout", (req, res) => {
    req.logout(() => {
      res.redirect(
        client.buildEndSessionUrl(config, {
          client_id: process.env.REPL_ID!,
          post_logout_redirect_uri: `${req.protocol}://${req.hostname}`,
        }).href
      );
    });
  });

  // Mobile login: Start OAuth flow for mobile apps (uses /api/callback)
  app.get("/api/mobile/login", (req, res) => {
    const redirectUri = req.query.redirect_uri as string;
    
    if (!redirectUri) {
      return res.status(400).json({ error: "Missing redirect_uri parameter" });
    }

    // Validate redirect URI - only allow known mobile schemes
    if (!isAllowedRedirectUri(redirectUri)) {
      console.warn("Blocked unauthorized redirect_uri:", redirectUri);
      return res.status(400).json({ error: "Invalid redirect_uri - must be a mobile app scheme" });
    }

    // Generate a random state to link the callback
    const state = crypto.randomBytes(32).toString('hex');
    
    // Generate PKCE code verifier and challenge
    const codeVerifier = generateCodeVerifier();
    const codeChallenge = generateCodeChallenge(codeVerifier);
    
    // Store state with code verifier for later use
    mobileAuthStates.set(state, { 
      redirectUri, 
      codeVerifier,
      createdAt: Date.now() 
    });

    // Redirect to Replit OIDC using the same /api/callback as web
    // Include PKCE parameters (required by Replit OIDC)
    const authUrl = client.buildAuthorizationUrl(config, {
      redirect_uri: `https://${req.hostname}/api/callback`,
      scope: "openid email profile offline_access",
      state: state,
      response_type: "code",
      client_id: process.env.REPL_ID!,
      prompt: "login consent",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });

    console.log("Mobile auth URL:", authUrl.href);
    res.redirect(authUrl.href);
  });

  // Mobile: Exchange one-time code for tokens (POST request, more secure)
  app.post("/api/mobile/exchange", async (req, res) => {
    try {
      const { code } = req.body;
      
      if (!code || typeof code !== 'string') {
        return res.status(400).json({ error: "Missing or invalid code" });
      }

      const tokenData = mobileTokenStore.get(code);
      if (!tokenData) {
        return res.status(400).json({ error: "Invalid or expired code" });
      }

      // Delete the one-time code immediately (single use)
      mobileTokenStore.delete(code);

      // Check if code is still valid (2 minute expiry)
      if (Date.now() - tokenData.createdAt > 2 * 60 * 1000) {
        return res.status(400).json({ error: "Code expired" });
      }

      // Return id_token for mobile JWT verification (used as bearer token)
      res.json({
        id_token: tokenData.idToken,
        access_token: tokenData.accessToken,
        refresh_token: tokenData.refreshToken,
        expires_at: tokenData.expiresAt,
      });
    } catch (error) {
      console.error("Token exchange error:", error);
      res.status(500).json({ error: "Token exchange failed" });
    }
  });

  // Mobile auth: Refresh tokens
  app.post("/api/mobile/refresh", async (req, res) => {
    try {
      const { refreshToken } = req.body;
      
      if (!refreshToken) {
        return res.status(400).json({ error: "Missing refresh token" });
      }

      const config = await getOidcConfig();
      const tokens = await client.refreshTokenGrant(config, refreshToken);
      const claims = tokens.claims();

      // Return id_token for mobile JWT verification
      res.json({
        id_token: tokens.id_token,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token,
        expires_at: claims?.exp,
      });
    } catch (error) {
      console.error("Token refresh error:", error);
      res.status(401).json({ error: "Token refresh failed" });
    }
  });
}

// Cache for verified ID tokens to avoid repeated verification
// Key: token hash, Value: { claims, expiresAt }
const tokenCache = new Map<string, { claims: any; expiresAt: number }>();

// Clean up expired cache entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  const entries = Array.from(tokenCache.entries());
  for (const [key, value] of entries) {
    if (now > value.expiresAt) {
      tokenCache.delete(key);
    }
  }
}, 5 * 60 * 1000);

// Hash token for cache key (don't store raw tokens)
function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex').substring(0, 16);
}

// Verify ID token (JWT) from mobile app using JWKS
// Mobile sends the id_token as the bearer token for authentication
async function verifyBearerToken(token: string): Promise<any | null> {
  try {
    // Check cache first
    const cacheKey = hashToken(token);
    const cached = tokenCache.get(cacheKey);
    if (cached && Date.now() < cached.expiresAt) {
      return { claims: cached.claims, sub: cached.claims.sub };
    }

    // Verify the ID token as a JWT using JWKS
    const issuerUrl = process.env.ISSUER_URL ?? "https://replit.com/oidc";
    const expectedAudience = process.env.REPL_ID!;
    const jwks = await getJWKS();
    
    const { payload } = await jose.jwtVerify(token, jwks, {
      issuer: issuerUrl,
      audience: expectedAudience,
      algorithms: ["RS256", "ES256"],
    });

    // Additional check for azp (authorized party) if present
    if (payload.azp && payload.azp !== expectedAudience) {
      console.log("Token azp claim does not match expected client:", payload.azp);
      return null;
    }

    // Cache the verified token for 30 seconds
    tokenCache.set(cacheKey, {
      claims: payload,
      expiresAt: Date.now() + 30 * 1000,
    });

    return {
      claims: payload,
      sub: payload.sub,
    };
  } catch (error) {
    if (error instanceof jose.errors.JWTExpired) {
      console.log("ID token expired");
    } else if (error instanceof jose.errors.JWTClaimValidationFailed) {
      console.log("ID token claim validation failed:", (error as any).message);
    } else if (error instanceof jose.errors.JWSSignatureVerificationFailed) {
      console.log("ID token signature verification failed");
    } else {
      console.error("ID token verification error:", error);
    }
    return null;
  }
}

export const isAuthenticated: RequestHandler = async (req, res, next) => {
  // First check for Bearer token (mobile auth)
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const verified = await verifyBearerToken(token);
    
    if (verified) {
      // Attach user info to request for mobile clients
      (req as any).user = {
        claims: verified.claims,
        expires_at: verified.claims.exp,
      };
      return next();
    }
    // If bearer token is invalid, fall through to check session
  }

  // Fall back to session-based auth (web)
  const user = req.user as any;

  if (!req.isAuthenticated() || !user?.expires_at) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const now = Math.floor(Date.now() / 1000);
  if (now <= user.expires_at) {
    return next();
  }

  const refreshToken = user.refresh_token;
  if (!refreshToken) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }

  try {
    const config = await getOidcConfig();
    const tokenResponse = await client.refreshTokenGrant(config, refreshToken);
    updateUserSession(user, tokenResponse);
    return next();
  } catch (error) {
    res.status(401).json({ message: "Unauthorized" });
    return;
  }
};
