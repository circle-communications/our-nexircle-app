import { Link, useLocation, Redirect } from "wouter";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard,
  Building2,
  Mail,
  CreditCard,
  Database,
  FileText,
  LogOut,
  Menu,
  AlertTriangle,
  Users,
  Shield,
  X,
  BarChart3,
  Megaphone,
  Flag,
  UserCog
} from "lucide-react";
import { useSuperAdminAuth } from "@/hooks/use-super-admin-auth";
import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import nexircleDarkLogo from "@assets/nexircle_logo-01_(2)_1768051659385.jpg";
import nexircleLightLogo from "@assets/nexircle_logo-01_(1)_1768051659386.png";

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isMobile, setIsMobile] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Detect mobile viewport
  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (mobile) {
        setIsSidebarOpen(false);
      } else {
        setIsSidebarOpen(true);
      }
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Close sidebar on navigation for mobile
  useEffect(() => {
    if (isMobile) {
      setIsSidebarOpen(false);
    }
  }, [location, isMobile]);

  // Use super admin auth hook (NOT tenant auth!)
  const { 
    superAdmin, 
    isLoading, 
    isAuthenticated,
    role,
    canViewTenants,
    canViewEnquiries,
    canViewPlans,
    canViewBilling,
    canViewUsage,
    canViewAudit,
    canManageAdmins
  } = useSuperAdminAuth();

  // Security: Only super admins can access this panel
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated || !superAdmin) {
    return <Redirect to="/superadmin/login" />;
  }

  if (!superAdmin.isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-6">
        <AlertTriangle className="h-16 w-16 text-destructive" />
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p className="text-muted-foreground text-center max-w-md">
          You do not have permission to access the Super Admin Control Panel.
        </p>
        <Link href="/superadmin/login">
          <Button>Return to Login</Button>
        </Link>
      </div>
    );
  }

  // Role display label
  const roleLabels: Record<string, string> = {
    super_admin: "Super Admin",
    admin: "Admin",
    manager: "Manager",
    viewer: "Viewer"
  };

  // Build navigation based on permissions
  const navigation = [
    {
      name: "Dashboard",
      href: "/superadmin/dashboard",
      icon: LayoutDashboard,
      badge: null,
      visible: true, // Everyone can view dashboard
    },
    {
      name: "Tenants",
      href: "/superadmin/tenants",
      icon: Building2,
      badge: null,
      visible: canViewTenants,
    },
    {
      name: "Enquiries",
      href: "/superadmin/enquiries",
      icon: Mail,
      badge: null,
      visible: canViewEnquiries,
    },
    {
      name: "Subscription Plans",
      href: "/superadmin/plans",
      icon: CreditCard,
      badge: null,
      visible: canViewPlans,
    },
    {
      name: "Payment Methods",
      href: "/superadmin/payment-methods",
      icon: CreditCard,
      badge: null,
      visible: canViewBilling,
    },
    {
      name: "Platform Billing",
      href: "/superadmin/billing",
      icon: FileText,
      badge: null,
      visible: canViewBilling,
    },
    {
      name: "Usage & Metrics",
      href: "/superadmin/usage",
      icon: Database,
      badge: null,
      visible: canViewUsage,
    },
    {
      name: "Audit Logs",
      href: "/superadmin/audit-logs",
      icon: FileText,
      badge: null,
      visible: canViewAudit,
    },
    {
      name: "Admin Users",
      href: "/superadmin/users",
      icon: Users,
      badge: null,
      visible: canManageAdmins,
    },
    {
      name: "Tenant Analytics",
      href: "/superadmin/analytics",
      icon: BarChart3,
      badge: null,
      visible: true,
    },
    {
      name: "Announcements",
      href: "/superadmin/announcements",
      icon: Megaphone,
      badge: null,
      visible: canViewTenants,
    },
    {
      name: "Feature Flags",
      href: "/superadmin/feature-flags",
      icon: Flag,
      badge: null,
      visible: canViewTenants,
    },
    {
      name: "Impersonation",
      href: "/superadmin/impersonation",
      icon: UserCog,
      badge: null,
      visible: canManageAdmins,
    },
  ].filter(item => item.visible);

  const handleLogout = async () => {
    try {
      // Clear super admin token from localStorage
      localStorage.removeItem('superAdminToken');
      
      // Call super admin logout endpoint
      await fetch("/api/superadmin/logout", {
        method: "POST",
        credentials: "include",
      });
      
      // Redirect to super admin login
      window.location.href = "/superadmin/login";
    } catch (error) {
      console.error("Logout error:", error);
      // Still redirect even if logout fails
      window.location.href = "/superadmin/login";
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile Overlay - z-30 to allow dialogs (z-50) to appear above */}
      {isMobile && isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
          data-testid="sidebar-overlay"
        />
      )}

      {/* Sidebar - z-40 to stay above overlay but below dialogs */}
      <aside
        className={cn(
          "flex flex-col border-r bg-card transition-all duration-300 z-40",
          isMobile 
            ? cn(
                "fixed inset-y-0 left-0 w-64",
                isSidebarOpen ? "translate-x-0" : "-translate-x-full"
              )
            : cn(
                isSidebarOpen ? "w-64" : "w-0"
              )
        )}
      >
        {(isSidebarOpen || isMobile) && (
          <>
            {/* Header */}
            <div className="p-4 md:p-6 border-b">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <img 
                    src={nexircleDarkLogo} 
                    alt="Nexircle" 
                    className="h-8 dark:hidden" 
                  />
                  <img 
                    src={nexircleLightLogo} 
                    alt="Nexircle" 
                    className="h-8 hidden dark:block" 
                  />
                  <p className="text-xs text-muted-foreground" data-testid="text-super-admin-title">Super Admin</p>
                </div>
                {isMobile && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsSidebarOpen(false)}
                    className="md:hidden"
                    data-testid="button-close-sidebar"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                )}
              </div>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto p-4">
              <div className="space-y-1">
                {navigation.map((item) => {
                  const isActive = location === item.href;
                  const Icon = item.icon;
                  return (
                    <Link key={item.href} href={item.href}>
                      <Button
                        variant={isActive ? "secondary" : "ghost"}
                        className={cn(
                          "w-full justify-start gap-3",
                          isActive && "bg-secondary"
                        )}
                        data-testid={`nav-link-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.name}</span>
                        {item.badge && (
                          <Badge variant="default" className="ml-auto">
                            {item.badge}
                          </Badge>
                        )}
                      </Button>
                    </Link>
                  );
                })}
              </div>
            </nav>

            {/* Footer */}
            <div className="p-4 border-t">
              <div className="space-y-2">
                <div className="px-2 py-1">
                  <div className="text-sm font-medium" data-testid="text-user-name">
                    {superAdmin?.name || "Super Admin"}
                  </div>
                  <div className="text-xs text-muted-foreground" data-testid="text-user-email">
                    {superAdmin?.email}
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="w-full justify-start gap-2"
                  onClick={handleLogout}
                  data-testid="button-logout"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </Button>
              </div>
            </div>
          </>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex flex-col flex-1 overflow-hidden">
        {/* Top Bar */}
        <header className="border-b bg-card">
          <div className="flex items-center justify-between h-16 px-6">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              data-testid="button-toggle-sidebar"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-4">
              <Badge 
                variant={role === 'super_admin' ? 'default' : 'secondary'} 
                className="flex items-center gap-1"
                data-testid="badge-role"
              >
                <Shield className="h-3 w-3" />
                {roleLabels[role || 'viewer'] || 'Viewer'}
              </Badge>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-3 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
