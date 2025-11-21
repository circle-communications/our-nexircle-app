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
  Settings,
  LogOut,
  Menu,
  AlertTriangle
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2 } from "lucide-react";

interface User {
  id: string;
  email: string;
  fullName: string;
  role: string;
  isSuperAdmin?: boolean;
}

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const { data: user, isLoading, isError } = useQuery<User>({
    queryKey: ["/api/auth/me"],
  });

  // Security: Only super admins can access this panel
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError || !user) {
    return <Redirect to="/login" />;
  }

  if (!user.isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4 p-6">
        <AlertTriangle className="h-16 w-16 text-destructive" />
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p className="text-muted-foreground text-center max-w-md">
          You do not have permission to access the Super Admin Control Panel.
        </p>
        <Link href="/dashboard">
          <Button>Return to Dashboard</Button>
        </Link>
      </div>
    );
  }

  const navigation = [
    {
      name: "Dashboard",
      href: "/superadmin/dashboard",
      icon: LayoutDashboard,
      badge: null,
    },
    {
      name: "Tenants",
      href: "/superadmin/tenants",
      icon: Building2,
      badge: null,
    },
    {
      name: "Enquiries",
      href: "/superadmin/enquiries",
      icon: Mail,
      badge: null,
    },
    {
      name: "Subscription Plans",
      href: "/superadmin/plans",
      icon: CreditCard,
      badge: null,
    },
    {
      name: "Platform Billing",
      href: "/superadmin/billing",
      icon: FileText,
      badge: null,
    },
    {
      name: "Usage & Metrics",
      href: "/superadmin/usage",
      icon: Database,
      badge: null,
    },
    {
      name: "Audit Logs",
      href: "/superadmin/audit-logs",
      icon: FileText,
      badge: null,
    },
  ];

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      window.location.href = "/login";
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <aside
        className={cn(
          "flex flex-col border-r bg-card transition-all duration-300",
          isSidebarOpen ? "w-64" : "w-0"
        )}
      >
        {isSidebarOpen && (
          <>
            {/* Header */}
            <div className="p-6 border-b">
              <div className="flex items-center gap-2">
                <Settings className="h-6 w-6 text-primary" />
                <div>
                  <h1 className="text-lg font-bold" data-testid="text-super-admin-title">Super Admin</h1>
                  <p className="text-xs text-muted-foreground">Platform Control</p>
                </div>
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
                    {user?.fullName || "Super Admin"}
                  </div>
                  <div className="text-xs text-muted-foreground" data-testid="text-user-email">
                    {user?.email}
                  </div>
                </div>
                <Link href="/dashboard">
                  <Button variant="outline" className="w-full justify-start gap-2" data-testid="button-exit-admin">
                    <LayoutDashboard className="h-4 w-4" />
                    Exit Admin Panel
                  </Button>
                </Link>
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
              <Badge variant="default" data-testid="badge-super-admin">
                Super Admin
              </Badge>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
