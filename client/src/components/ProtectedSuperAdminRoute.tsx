import { Redirect } from "wouter";
import { useSuperAdminAuth } from "@/hooks/use-super-admin-auth";
import { Loader2 } from "lucide-react";

export default function ProtectedSuperAdminRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useSuperAdminAuth();

  console.log('[ProtectedSuperAdminRoute] isAuthenticated:', isAuthenticated, 'isLoading:', isLoading);

  if (isLoading) {
    console.log('[ProtectedSuperAdminRoute] Showing loader...');
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loader-super-admin-auth" />
      </div>
    );
  }

  if (!isAuthenticated) {
    console.log('[ProtectedSuperAdminRoute] Not authenticated - redirecting to login');
    return <Redirect to="/superadmin/login" />;
  }

  console.log('[ProtectedSuperAdminRoute] Authenticated - rendering children');
  return <>{children}</>;
}
