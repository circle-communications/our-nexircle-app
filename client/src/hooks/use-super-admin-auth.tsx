import { createContext, useContext } from "react";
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

const SuperAdminAuthContext = createContext<SuperAdminAuthContextType>({
  superAdmin: undefined,
  isAuthenticated: false,
  isLoading: true,
  getSuperAdminHeaders: getSuperAdminAuthHeaders,
});

export function SuperAdminAuthProvider({ children }: { children: React.ReactNode }) {
  // Get token from localStorage to send in Authorization header
  const token = typeof window !== 'undefined' ? localStorage.getItem('superAdminToken') : null;
  
  console.log('[SuperAdminAuth] Token from localStorage:', token ? 'EXISTS' : 'NULL');
  
  const { data: superAdmin, isLoading: queryLoading } = useQuery<SuperAdminUser>({
    queryKey: ["/api/superadmin/me"],
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !!token, // Only run query if token exists
    meta: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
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
