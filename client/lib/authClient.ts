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
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata || {},
      },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Sign up failed" };
  }
}

/**
 * Sign in with email and password
 */
export async function signIn(email: string, password: string): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    // Reset auth client to pick up new session
    authClient = null;
    
    // Ensure session is persisted by waiting a moment
    // Supabase should persist automatically, but we'll wait to be sure
    await new Promise(resolve => setTimeout(resolve, 100));
    
    return { success: true };
  } catch (error) {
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
    
    if (error || !session) {
      return false;
    }

    // If we have a valid session, consider the user authenticated
    // The API call is just for verification, but if it fails we should still allow access
    // if we have a valid Supabase session
    const hasValidSession = !!session?.access_token;
    
    // Try to verify session with API call, but don't fail if it errors
    try {
      const client = getAuthClient();
      const response = await client.get("/api/auth/user");
      return !!response.data?.id;
    } catch (apiError) {
      // API call failed, but if we have a valid session, still consider authenticated
      // This allows the app to work even if there's a temporary server issue
      return hasValidSession;
    }
  } catch (error) {
    return false;
  }
}

/**
 * Get current user
 */
export async function getUser(): Promise<any | null> {
  try {
    const client = getAuthClient();
    const response = await client.get("/api/auth/user");
    return response.data;
  } catch (error) {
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
      // Silently fail and return null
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
