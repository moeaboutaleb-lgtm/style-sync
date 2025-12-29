import { QueryClient, QueryFunction } from "@tanstack/react-query";

/**
 * Gets the base URL for the Express API server
 * Auto-detects local development and supports both http and https
 * @returns {string} The API base URL
 */
export function getApiUrl(): string {
  // Check for explicit domain setting
  let host = process.env.EXPO_PUBLIC_DOMAIN;
  
  // If no explicit domain, try to detect local development
  if (!host) {
    // In development, default to localhost
    // @ts-ignore - __DEV__ is a React Native global
    const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : process.env.NODE_ENV === 'development';
    if (isDev) {
      // Check if we have a local IP set (for Expo Go on same network)
      const localIp = process.env.EXPO_PUBLIC_LOCAL_IP;
      if (localIp) {
        host = `${localIp}:5000`;
      } else {
        host = 'localhost:5000';
      }
    } else {
      throw new Error("EXPO_PUBLIC_DOMAIN is not set and not in development mode");
    }
  }

  // Determine protocol
  let protocol = 'https://';
  // Use http for localhost or local IP addresses
  if (host.includes('localhost') || host.match(/^192\.168\.|^10\.|^172\.(1[6-9]|2[0-9]|3[01])\./)) {
    protocol = 'http://';
  }
  
  // If host already includes protocol, use it as-is
  if (host.startsWith('http://') || host.startsWith('https://')) {
    return host.endsWith('/') ? host.slice(0, -1) : host;
  }

  const url = `${protocol}${host}`;
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  route: string,
  data?: unknown | undefined,
): Promise<Response> {
  const baseUrl = getApiUrl();
  const url = new URL(route, baseUrl);

  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const baseUrl = getApiUrl();
    const url = new URL(queryKey.join("/") as string, baseUrl);

    const res = await fetch(url, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
