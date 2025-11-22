import { createContext, useContext, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

interface SuperAdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  isSuperAdmin: boolean;
  tenantId: null;
}

interface SuperAdminAuthContextType {
  superAdmin: SuperAdminUser | undefined;
  isAuthenticated: boolean;
  isLoading: boolean;
  getSuperAdminHeaders: () => Record<string, string>;
}

// Helper to get Authorization header with super admin token
export function getSuperAdminAuthHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('superAdminToken') : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Custom fetch function for super admin API calls
export async function superAdminFetch(url: string) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('superAdminToken') : null;
  
  console.log('[superAdminFetch] Fetching:', url, 'Token:', token ? 'EXISTS' : 'NULL');
  
  const response = await fetch(url, {
    credentials: "include",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  
  if (!response.ok) {
    throw new Error(`${response.status}: ${await response.text()}`);
  }
  
  return response.json();
}

const SuperAdminAuthContext = createContext<SuperAdminAuthContextType>({
  superAdmin: undefined,
  isAuthenticated: false,
  isLoading: true,
  getSuperAdminHeaders: getSuperAdminAuthHeaders,
});

export function SuperAdminAuthProvider({ children }: { children: React.ReactNode }) {
  // Use state to read token after hydration (fix for SSR/window availability)
  const [token, setToken] = useState<string | null>(null);
  
  // Read token from localStorage after component mounts
  useEffect(() => {
    const storedToken = localStorage.getItem('superAdminToken');
    console.log('[SuperAdminAuth] Token from localStorage:', storedToken ? 'EXISTS' : 'NULL');
    setToken(storedToken);
  }, []);
  
  const { data: superAdmin, isLoading: queryLoading } = useQuery<SuperAdminUser>({
    queryKey: ["/api/superadmin/me"],
    queryFn: () => superAdminFetch("/api/superadmin/me"),
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !!token, // Only run query if token exists
  });

  console.log('[SuperAdminAuth] Query result - superAdmin:', !!superAdmin, 'isLoading:', queryLoading);

  // If there's a token, we're loading (even if query is disabled initially)
  // If there's no token, we're not loading (user is not authenticated)
  const isLoading = token ? queryLoading : false;

  return (
    <SuperAdminAuthContext.Provider
      value={{
        superAdmin,
        isAuthenticated: !!superAdmin,
        isLoading,
        getSuperAdminHeaders: getSuperAdminAuthHeaders,
      }}
    >
      {children}
    </SuperAdminAuthContext.Provider>
  );
}

export function useSuperAdminAuth() {
  return useContext(SuperAdminAuthContext);
}
