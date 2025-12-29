import axios, { AxiosInstance } from "axios";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import * as Linking from "expo-linking";
import { Platform } from "react-native";
import { getApiUrl } from "./query-client";

// Supabase configuration
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn(
    "Warning: Supabase credentials not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY"
  );
}

// Initialize Supabase client
let supabaseClient: SupabaseClient | null = null;

function getSupabaseClient(): SupabaseClient {
  if (supabaseClient) {
    return supabaseClient;
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Supabase credentials not configured");
  }

  // Create custom storage adapter for SecureStore
  const customStorage = {
    getItem: async (key: string) => {
      try {
        return await SecureStore.getItemAsync(key);
      } catch {
        return null;
      }
    },
    setItem: async (key: string, value: string) => {
      try {
        await SecureStore.setItemAsync(key, value);
      } catch (error) {
        console.error("Error storing auth data:", error);
      }
    },
    removeItem: async (key: string) => {
      try {
        await SecureStore.deleteItemAsync(key);
      } catch (error) {
        console.error("Error removing auth data:", error);
      }
    },
  };

  supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage: customStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });

  return supabaseClient;
}

// Remove trailing slash from API URL
const API_BASE_URL = getApiUrl().replace(/\/$/, '');

let authClient: AxiosInstance | null = null;

export function getAuthClient(): AxiosInstance {
  if (authClient) {
    return authClient;
  }

  authClient = axios.create({
    baseURL: API_BASE_URL,
    timeout: 120000, // 2 minutes for long-running outfit generation
  });

  // Add Supabase access token to requests
  authClient.interceptors.request.use(async (config) => {
    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.access_token) {
        config.headers.Authorization = `Bearer ${session.access_token}`;
      }
    } catch (error) {
      console.error("Error getting session:", error);
    }
    
    return config;
  });

  // Handle 401 errors - try to refresh token
  authClient.interceptors.response.use(
    (response) => response,
    async (error) => {
      if (error.response?.status === 401) {
        try {
          const supabase = getSupabaseClient();
          const { data: { session }, error: refreshError } = await supabase.auth.refreshSession();
          
          if (!refreshError && session?.access_token && error.config) {
            error.config.headers.Authorization = `Bearer ${session.access_token}`;
            return axios.request(error.config);
          }
        } catch (refreshErr) {
          console.error("Token refresh failed:", refreshErr);
        }
      }
      return Promise.reject(error);
    }
  );

  return authClient;
}

/**
 * Sign up with email and password
 */
export async function signUp(email: string, password: string, metadata?: { firstName?: string; lastName?: string }): Promise<{ success: boolean; error?: string }> {
  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:125',message:'signUp entry',data:{email:email.substring(0,20),hasPassword:!!password,hasMetadata:!!metadata},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'F'})}).catch(()=>{});
  // #endregion
  try {
    const supabase = getSupabaseClient();
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:129',message:'Before signUp call',data:{hasSupabaseClient:!!supabase},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'F'})}).catch(()=>{});
    // #endregion
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata || {},
      },
    });

    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:137',message:'After signUp call',data:{hasError:!!error,errorMessage:error?.message,hasData:!!data,hasUser:!!data?.user,needsConfirmation:!!data?.user && !data?.session},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'F'})}).catch(()=>{});
    // #endregion

    if (error) {
      return { success: false, error: error.message };
    }

    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:143',message:'signUp success',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'F'})}).catch(()=>{});
    // #endregion
    return { success: true };
  } catch (error) {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:147',message:'signUp exception',data:{errorMessage:error instanceof Error ? error.message : String(error)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'G'})}).catch(()=>{});
    // #endregion
    return { success: false, error: error instanceof Error ? error.message : "Sign up failed" };
  }
}

/**
 * Sign in with email and password
 */
export async function signIn(email: string, password: string): Promise<{ success: boolean; error?: string }> {
  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:149',message:'signIn entry',data:{email:email.substring(0,20),hasPassword:!!password},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
  // #endregion
  try {
    const supabase = getSupabaseClient();
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:153',message:'Before signInWithPassword call',data:{hasSupabaseClient:!!supabase},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:159',message:'After signInWithPassword call',data:{hasError:!!error,errorMessage:error?.message,hasData:!!data,hasUser:!!data?.user},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion

    if (error) {
      return { success: false, error: error.message };
    }

    // Reset auth client to pick up new session
    authClient = null;
    
    // Ensure session is persisted by waiting a moment
    // Supabase should persist automatically, but we'll wait to be sure
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Verify session is available
    const { data: { session: verifySession } } = await supabase.auth.getSession();
    console.log('[signIn] Session verification after login:', { hasSession: !!verifySession, hasToken: !!verifySession?.access_token });

    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:167',message:'signIn success',data:{hasSession:!!verifySession},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion
    return { success: true };
  } catch (error) {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:171',message:'signIn exception',data:{errorMessage:error instanceof Error ? error.message : String(error)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
    // #endregion
    return { success: false, error: error instanceof Error ? error.message : "Sign in failed" };
  }
}

/**
 * Sign in with OAuth provider (Google, Apple, etc.)
 */
export async function signInWithOAuth(provider: 'google' | 'apple' | 'github'): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = getSupabaseClient();
    
    // Get redirect URL for deep linking
    const redirectUrl = Platform.OS === 'web' 
      ? `${window.location.origin}/auth/callback`
      : Linking.createURL('auth/callback');

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: Platform.OS !== 'web',
      },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    // For native, open the OAuth URL in browser
    if (Platform.OS !== 'web' && data.url) {
      const { openAuthSessionAsync } = await import('expo-web-browser');
      const result = await openAuthSessionAsync(data.url, redirectUrl);
      
      if (result.type === 'success') {
        // Parse the URL to extract the session
        const url = new URL(result.url);
        const accessToken = url.searchParams.get('access_token');
        const refreshToken = url.searchParams.get('refresh_token');
        
        if (accessToken && refreshToken) {
          // Set the session
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          
          if (sessionError) {
            return { success: false, error: sessionError.message };
          }
          
          authClient = null;
          return { success: true };
        }
      }
      
      return { success: false, error: 'OAuth authentication cancelled or failed' };
    }

    // For web, redirect happens automatically
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "OAuth sign in failed" };
  }
}

/**
 * Sign out
 */
export async function logout(): Promise<void> {
  try {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    authClient = null;
  } catch (error) {
    console.error("Logout error:", error);
  }
}

/**
 * Check if user is authenticated
 */
export async function checkAuthStatus(): Promise<boolean> {
  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:279',message:'checkAuthStatus entry',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
  // #endregion
  try {
    const supabase = getSupabaseClient();
    // Try to get session, with a small retry if needed
    let { data: { session }, error } = await supabase.auth.getSession();
    
    // If no session, wait a bit and try once more (for timing issues after login)
    if (!session && !error) {
      await new Promise(resolve => setTimeout(resolve, 100));
      const retryResult = await supabase.auth.getSession();
      session = retryResult.data.session;
      error = retryResult.error;
    }
    
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:282',message:'Supabase session check',data:{hasError:!!error,errorMessage:error?.message,hasSession:!!session,hasAccessToken:!!session?.access_token},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    
    if (error || !session) {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:285',message:'No session found, returning false',data:{hasError:!!error,hasSession:!!session},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      console.log('[checkAuthStatus] No session found:', { error: error?.message, hasSession: !!session });
      return false;
    }

    // If we have a valid session, consider the user authenticated
    // The API call is just for verification, but if it fails we should still allow access
    // if we have a valid Supabase session
    const hasValidSession = !!session?.access_token;
    
    // Try to verify session with API call, but don't fail if it errors
    try {
      const client = getAuthClient();
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:290',message:'Making API call to verify session',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      const response = await client.get("/api/auth/user");
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:291',message:'API call result',data:{status:response.status,hasData:!!response.data,hasUserId:!!response.data?.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      const isAuthenticated = !!response.data?.id;
      console.log('[checkAuthStatus] API verification result:', { isAuthenticated, userId: response.data?.id });
      return isAuthenticated;
    } catch (apiError) {
      // API call failed, but if we have a valid session, still consider authenticated
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:298',message:'API call failed but session exists',data:{errorMessage:apiError instanceof Error ? apiError.message : String(apiError),hasValidSession,statusCode:apiError && typeof apiError === 'object' && 'response' in apiError ? (apiError as any).response?.status : undefined},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
      // #endregion
      console.warn('[checkAuthStatus] API verification failed, but session exists:', { 
        error: apiError instanceof Error ? apiError.message : String(apiError),
        hasValidSession 
      });
      // Return true if we have a valid session, even if API call failed
      // This allows the app to work even if there's a temporary server issue
      return hasValidSession;
    }
  } catch (error) {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:293',message:'checkAuthStatus exception',data:{errorMessage:error instanceof Error ? error.message : String(error),isAxiosError:error && typeof error === 'object' && 'response' in error,statusCode:error && typeof error === 'object' && 'response' in error ? (error as any).response?.status : undefined},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    console.error('[checkAuthStatus] Error:', error);
    return false;
  }
}

/**
 * Get current user
 */
export async function getUser(): Promise<any | null> {
  // #region agent log
  fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:300',message:'getUser entry',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
  // #endregion
  try {
    const client = getAuthClient();
    const response = await client.get("/api/auth/user");
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:303',message:'getUser API call result',data:{status:response.status,hasData:!!response.data,userId:response.data?.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion
    return response.data;
  } catch (error) {
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/f184a689-4533-426d-9e44-f9d9f816a66b',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'authClient.ts:305',message:'getUser exception',data:{errorMessage:error instanceof Error ? error.message : String(error),isAxiosError:error && typeof error === 'object' && 'response' in error,statusCode:error && typeof error === 'object' && 'response' in error ? (error as any).response?.status : undefined},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
    // #endregion
    console.warn('[getUser] Failed to fetch user data:', error instanceof Error ? error.message : String(error));
    // Return a basic user object from Supabase session if API fails
    try {
      const supabase = getSupabaseClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        return {
          id: session.user.id,
          email: session.user.email,
          firstName: session.user.user_metadata?.first_name || session.user.user_metadata?.full_name?.split(' ')[0] || null,
          lastName: session.user.user_metadata?.last_name || session.user.user_metadata?.full_name?.split(' ').slice(1).join(' ') || null,
        };
      }
    } catch (supabaseError) {
      console.error('[getUser] Failed to get user from Supabase session:', supabaseError);
    }
    return null;
  }
}

/**
 * Get current Supabase session
 */
export async function getSession() {
  try {
    const supabase = getSupabaseClient();
    const { data: { session } } = await supabase.auth.getSession();
    return session;
  } catch {
    return null;
  }
}

// Legacy function name for compatibility
export async function loginWithBrowser(): Promise<{ success: boolean; error?: string }> {
  // For Supabase, we use signInWithOAuth instead
  // This is kept for backward compatibility but redirects to OAuth
  return signInWithOAuth('google');
}
