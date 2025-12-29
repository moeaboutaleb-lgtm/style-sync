import axios, { AxiosInstance } from "axios";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || "https://37a8e64a-1a4b-4045-b1fd-0bcf6233d0ea-00-2khy1bvhdleeh.worf.replit.dev";

const ID_TOKEN_KEY = "stylesync_id_token";
const REFRESH_TOKEN_KEY = "stylesync_refresh_token";
const EXPIRES_AT_KEY = "stylesync_expires_at";

let authClient: AxiosInstance | null = null;

export function getAuthClient(): AxiosInstance {
  if (authClient) {
    return authClient;
  }

  authClient = axios.create({
    baseURL: API_BASE_URL,
    timeout: 30000,
  });

  // Add authorization header with stored token
  authClient.interceptors.request.use(async (config) => {
    const token = await getStoredToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  // Handle 401 errors - try to refresh token
  authClient.interceptors.response.use(
    (response) => response,
    async (error) => {
      if (error.response?.status === 401) {
        // Try to refresh the token
        const refreshed = await refreshToken();
        if (refreshed && error.config) {
          // Retry the request with new token
          const token = await getStoredToken();
          error.config.headers.Authorization = `Bearer ${token}`;
          return axios.request(error.config);
        }
      }
      return Promise.reject(error);
    }
  );

  return authClient;
}

async function getStoredToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(ID_TOKEN_KEY);
  } catch {
    return null;
  }
}

async function getStoredRefreshToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

async function storeTokens(idToken: string, refreshToken: string, expiresAt: number): Promise<void> {
  await SecureStore.setItemAsync(ID_TOKEN_KEY, idToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
  await SecureStore.setItemAsync(EXPIRES_AT_KEY, expiresAt.toString());
}

async function clearTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(ID_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
  await SecureStore.deleteItemAsync(EXPIRES_AT_KEY);
}

async function refreshToken(): Promise<boolean> {
  try {
    const refreshTokenValue = await getStoredRefreshToken();
    if (!refreshTokenValue) return false;

    const response = await axios.post(`${API_BASE_URL}/api/mobile/refresh`, {
      refreshToken: refreshTokenValue,
    });

    // Use id_token for authentication (it's a JWT we can verify)
    if (response.data.id_token) {
      await storeTokens(
        response.data.id_token,
        response.data.refresh_token || refreshTokenValue,
        response.data.expires_at
      );
      return true;
    }
    return false;
  } catch (error) {
    console.error("Token refresh failed:", error);
    await clearTokens();
    return false;
  }
}

export async function checkAuthStatus(): Promise<boolean> {
  try {
    const token = await getStoredToken();
    if (!token) return false;

    // Check if token is expired
    const expiresAtStr = await SecureStore.getItemAsync(EXPIRES_AT_KEY);
    if (expiresAtStr) {
      const expiresAt = parseInt(expiresAtStr, 10);
      const now = Math.floor(Date.now() / 1000);
      if (now >= expiresAt) {
        // Token expired, try to refresh
        return await refreshToken();
      }
    }

    // Verify token with server
    const client = getAuthClient();
    const response = await client.get("/api/auth/user");
    return !!response.data?.id;
  } catch (error) {
    return false;
  }
}

export async function loginWithBrowser(): Promise<{ success: boolean; error?: string }> {
  try {
    // Create callback URL for mobile app
    const callbackUrl = Linking.createURL("auth-callback");
    const loginUrl = `${API_BASE_URL}/api/mobile/login?redirect_uri=${encodeURIComponent(callbackUrl)}`;
    
    console.log("Opening login URL:", loginUrl);
    console.log("Callback URL:", callbackUrl);
    
    // Open browser for login
    const result = await WebBrowser.openAuthSessionAsync(loginUrl, callbackUrl);
    
    console.log("Browser result:", result);
    
    if (result.type === "success" && result.url) {
      // Parse the callback URL to extract the one-time code
      const url = new URL(result.url);
      const oneTimeCode = url.searchParams.get("code");
      const error = url.searchParams.get("error");
      
      if (error) {
        return { success: false, error };
      }
      
      if (oneTimeCode) {
        // Exchange the one-time code for tokens via POST request
        const exchangeResponse = await axios.post(`${API_BASE_URL}/api/mobile/exchange`, {
          code: oneTimeCode,
        });
        
        // Use id_token for authentication (it's a JWT we can verify on the server)
        if (exchangeResponse.data.id_token) {
          await storeTokens(
            exchangeResponse.data.id_token,
            exchangeResponse.data.refresh_token,
            exchangeResponse.data.expires_at
          );
          // Reset the auth client to pick up new token
          authClient = null;
          return { success: true };
        }
        
        return { success: false, error: "Token exchange failed" };
      }
      
      return { success: false, error: "Missing authorization code" };
    }
    
    if (result.type === "cancel") {
      return { success: false, error: "Login cancelled" };
    }
    
    return { success: false, error: "Login failed" };
  } catch (error) {
    console.error("Login error:", error);
    return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
  }
}

export async function logout(): Promise<void> {
  await clearTokens();
  authClient = null;
}

export async function getUser(): Promise<any | null> {
  try {
    const client = getAuthClient();
    const response = await client.get("/api/auth/user");
    return response.data;
  } catch {
    return null;
  }
}
