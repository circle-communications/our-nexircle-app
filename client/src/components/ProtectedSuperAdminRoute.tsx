import { Redirect } from "wouter";
import { useSuperAdminAuth } from "@/hooks/use-super-admin-auth";
import { Loader2 } from "lucide-react";

export default function ProtectedSuperAdminRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useSuperAdminAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loader-super-admin-auth" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/superadmin/login" />;
  }

  return <>{children}</>;
}
