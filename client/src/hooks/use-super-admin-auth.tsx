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
  // Read token immediately (synchronously) - needed for ProtectedRoute to work
  const getToken = () => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('superAdminToken');
  };
  
  const [token, setToken] = useState<string | null>(getToken);
  
  // Check for token changes on mount and when localStorage might have changed
  useEffect(() => {
    const storedToken = getToken();
    console.log('[SuperAdminAuth] Checking token - stored:', storedToken ? 'EXISTS' : 'NULL', 'current:', token ? 'EXISTS' : 'NULL');
    
    if (storedToken !== token) {
      console.log('[SuperAdminAuth] Token state mismatch - updating state');
      setToken(storedToken);
    }
    
    // Also listen for storage events (in case token is set in another tab/window)
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'superAdminToken') {
        console.log('[SuperAdminAuth] Storage event - token changed');
        setToken(e.newValue);
      }
    };
    
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []); // Run only on mount
  
  const { data: superAdmin, isLoading: queryLoading } = useQuery<SuperAdminUser>({
    queryKey: ["/api/superadmin/me"],
    queryFn: () => superAdminFetch("/api/superadmin/me"),
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !!token, // Only run query if token exists
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  console.log('[SuperAdminAuth] State - token:', !!token, 'superAdmin:', !!superAdmin, 'queryLoading:', queryLoading);

  // If there's a token, we're loading until we have user data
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
