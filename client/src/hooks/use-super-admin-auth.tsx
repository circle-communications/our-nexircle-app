import { createContext, useContext, useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

type SuperAdminRole = 'super_admin' | 'admin' | 'manager' | 'viewer';

interface SuperAdminUser {
  id: string;
  email: string;
  name: string;
  role: string;
  superAdminRole: SuperAdminRole;
  isSuperAdmin: boolean;
  tenantId: null;
}

interface PermissionsData {
  role: SuperAdminRole;
  permissions: string[];
}

interface SuperAdminAuthContextType {
  superAdmin: SuperAdminUser | undefined;
  isAuthenticated: boolean;
  isLoading: boolean;
  getSuperAdminHeaders: () => Record<string, string>;
  permissions: string[];
  role: SuperAdminRole | null;
  hasPermission: (permission: string) => boolean;
  canViewTenants: boolean;
  canManageTenants: boolean;
  canViewEnquiries: boolean;
  canManageEnquiries: boolean;
  canViewPlans: boolean;
  canManagePlans: boolean;
  canViewBilling: boolean;
  canManageBilling: boolean;
  canViewUsage: boolean;
  canViewAudit: boolean;
  canManageAdmins: boolean;
}

// Helper to get Authorization header with super admin token
export function getSuperAdminAuthHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('superAdminToken') : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Custom fetch function for super admin API calls
export async function superAdminFetch(url: string, options?: RequestInit) {
  const token = typeof window !== 'undefined' ? localStorage.getItem('superAdminToken') : null;
  
  console.log('[superAdminFetch] Fetching:', url, 'Token:', token ? 'EXISTS' : 'NULL', 'Method:', options?.method || 'GET');
  
  // Only set Content-Type for string bodies (JSON), not FormData
  const isJsonBody = options?.body && typeof options.body === 'string';
  
  const headers: Record<string, string> = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(isJsonBody ? { 'Content-Type': 'application/json' } : {}),
  };
  
  const response = await fetch(url, {
    ...options,
    credentials: "include",
    headers: {
      ...headers,
      ...(options?.headers as Record<string, string> || {}),
    },
  });
  
  if (!response.ok) {
    throw new Error(`${response.status}: ${await response.text()}`);
  }
  
  // Handle empty responses (e.g., DELETE)
  const text = await response.text();
  if (!text) return null;
  
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const SuperAdminAuthContext = createContext<SuperAdminAuthContextType>({
  superAdmin: undefined,
  isAuthenticated: false,
  isLoading: true,
  getSuperAdminHeaders: getSuperAdminAuthHeaders,
  permissions: [],
  role: null,
  hasPermission: () => false,
  canViewTenants: false,
  canManageTenants: false,
  canViewEnquiries: false,
  canManageEnquiries: false,
  canViewPlans: false,
  canManagePlans: false,
  canViewBilling: false,
  canManageBilling: false,
  canViewUsage: false,
  canViewAudit: false,
  canManageAdmins: false,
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

  // Fetch permissions once authenticated
  const { data: permissionsData } = useQuery<PermissionsData>({
    queryKey: ["/api/superadmin/permissions"],
    queryFn: () => superAdminFetch("/api/superadmin/permissions"),
    retry: false,
    refetchOnWindowFocus: false,
    enabled: !!superAdmin, // Only run query if authenticated
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  console.log('[SuperAdminAuth] State - token:', !!token, 'superAdmin:', !!superAdmin, 'queryLoading:', queryLoading);

  // If there's a token, we're loading until we have user data
  // If there's no token, we're not loading (user is not authenticated)
  const isLoading = token ? queryLoading : false;

  // Permission helpers
  const permissions = permissionsData?.permissions || [];
  const role = permissionsData?.role || null;

  const hasPermission = (permission: string): boolean => {
    return permissions.includes(permission) || permissions.includes('*');
  };

  // Convenience permission checks - using exact permission strings that match backend
  const canViewTenants = hasPermission('tenants:view');
  const canManageTenants = hasPermission('tenants:create') || hasPermission('tenants:update');
  const canViewEnquiries = hasPermission('enquiries:view');
  const canManageEnquiries = hasPermission('enquiries:create') || hasPermission('enquiries:update');
  const canViewPlans = hasPermission('plans:view');
  const canManagePlans = hasPermission('plans:create') || hasPermission('plans:update');
  const canViewBilling = hasPermission('billing:view');
  const canManageBilling = hasPermission('billing:create') || hasPermission('billing:update');
  const canViewUsage = hasPermission('usage:view');
  const canViewAudit = hasPermission('audit:view');
  const canManageAdmins = hasPermission('super_admin_users:view');

  return (
    <SuperAdminAuthContext.Provider
      value={{
        superAdmin,
        isAuthenticated: !!superAdmin,
        isLoading,
        getSuperAdminHeaders: getSuperAdminAuthHeaders,
        permissions,
        role,
        hasPermission,
        canViewTenants,
        canManageTenants,
        canViewEnquiries,
        canManageEnquiries,
        canViewPlans,
        canManagePlans,
        canViewBilling,
        canManageBilling,
        canViewUsage,
        canViewAudit,
        canManageAdmins,
      }}
    >
      {children}
    </SuperAdminAuthContext.Provider>
  );
}

export function useSuperAdminAuth() {
  return useContext(SuperAdminAuthContext);
}
