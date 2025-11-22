import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const headers: Record<string, string> = data ? { "Content-Type": "application/json" } : {};
  
  // AUTO-INJECT super admin token for all /api/superadmin/* endpoints
  const isSuperAdminEndpoint = url.startsWith('/api/superadmin/');
  if (isSuperAdminEndpoint) {
    const token = typeof window !== 'undefined' ? localStorage.getItem('superAdminToken') : null;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
      console.log('[apiRequest] Auto-injected super admin token for:', method, url);
    }
  }
  
  const res = await fetch(url, {
    method,
    headers,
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
  async ({ queryKey, meta }) => {
    // Handle query key: if it's a single string element, use it directly; otherwise join
    const url = typeof queryKey[0] === 'string' && queryKey.length === 1 
      ? queryKey[0] 
      : queryKey.join("/");
    
    // CRITICAL: Skip tenant auth endpoints when on super admin routes
    // This prevents tenant auth from interfering with super admin authentication
    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    const isSuperAdminRoute = currentPath.startsWith('/superadmin');
    const isTenantAuthEndpoint = url === '/api/auth/me' || url.startsWith('/api/auth/');
    
    if (isSuperAdminRoute && isTenantAuthEndpoint) {
      console.log('[QueryClient] BLOCKED tenant auth request on super admin route:', url);
      // Return null to prevent the request from being made
      throw new Error('Tenant auth not available on super admin routes');
    }
    
    // Extract headers from meta if provided (used for super admin and portal authentication)
    const metaHeaders = (meta as any)?.headers || {};
    
    // AUTO-INJECT super admin token for all /api/superadmin/* endpoints
    const isSuperAdminEndpoint = url.startsWith('/api/superadmin/');
    if (isSuperAdminEndpoint && !metaHeaders.Authorization) {
      const token = typeof window !== 'undefined' ? localStorage.getItem('superAdminToken') : null;
      if (token) {
        metaHeaders.Authorization = `Bearer ${token}`;
        console.log('[QueryClient] Auto-injected super admin token for:', url);
      }
    }
    
    // Log for debugging
    if (metaHeaders.Authorization) {
      console.log('[QueryClient] Sending Authorization header for:', url);
    }
    
    const res = await fetch(url, {
      credentials: "include",
      headers: metaHeaders, // Use the extracted headers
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
