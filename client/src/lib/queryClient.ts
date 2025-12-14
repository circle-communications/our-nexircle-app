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
    // Handle query key: base URL is first element, object params (if any) become query string
    let url = typeof queryKey[0] === 'string' ? queryKey[0] : String(queryKey[0]);
    
    // Check if there are additional segments
    if (queryKey.length > 1) {
      const additionalSegments: string[] = [];
      let paramsObj: Record<string, string> | null = null;
      
      for (let i = 1; i < queryKey.length; i++) {
        const segment = queryKey[i];
        if (typeof segment === 'string') {
          additionalSegments.push(segment);
        } else if (typeof segment === 'object' && segment !== null) {
          // Convert object to query params
          paramsObj = segment as Record<string, string>;
        }
      }
      
      // Append string segments as path parts
      if (additionalSegments.length > 0) {
        url = url + '/' + additionalSegments.join('/');
      }
      
      // Append object as query string
      if (paramsObj) {
        const searchParams = new URLSearchParams();
        for (const [key, value] of Object.entries(paramsObj)) {
          if (value !== undefined && value !== null) {
            searchParams.append(key, String(value));
          }
        }
        const queryString = searchParams.toString();
        if (queryString) {
          url = url + (url.includes('?') ? '&' : '?') + queryString;
        }
      }
    }
    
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
