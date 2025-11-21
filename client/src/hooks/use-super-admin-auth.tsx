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
}

const SuperAdminAuthContext = createContext<SuperAdminAuthContextType>({
  superAdmin: undefined,
  isAuthenticated: false,
  isLoading: true,
});

export function SuperAdminAuthProvider({ children }: { children: React.ReactNode }) {
  const { data: superAdmin, isLoading } = useQuery<SuperAdminUser>({
    queryKey: ["/api/superadmin/me"],
    retry: false,
    refetchOnWindowFocus: false,
  });

  return (
    <SuperAdminAuthContext.Provider
      value={{
        superAdmin,
        isAuthenticated: !!superAdmin,
        isLoading,
      }}
    >
      {children}
    </SuperAdminAuthContext.Provider>
  );
}

export function useSuperAdminAuth() {
  return useContext(SuperAdminAuthContext);
}
