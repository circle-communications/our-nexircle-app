import { useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Lock, Mail } from "lucide-react";
import nexircleDarkLogo from "@assets/nexircle_logo-01_(2)_1768051659385.jpg";
import nexircleLightLogo from "@assets/nexircle_logo-01_(1)_1768051659386.png";
import { queryClient } from "@/lib/queryClient";

export default function SuperAdminLogin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const response = await fetch("/api/superadmin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        toast({
          title: "Login Failed",
          description: data.error || "Invalid credentials",
          variant: "destructive",
        });
        return;
      }

      // Store token in localStorage (iframe-compatible auth)
      if (data.token) {
        localStorage.setItem('superAdminToken', data.token);
        console.log('[SuperAdminLogin] Token stored in localStorage:', data.token.substring(0, 20) + '...');
      }

      // Important: Wait a tick to ensure localStorage write is complete
      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify token was stored
      const storedToken = localStorage.getItem('superAdminToken');
      console.log('[SuperAdminLogin] Token verification - stored:', !!storedToken);

      // Invalidate super admin query to refetch with new token
      await queryClient.invalidateQueries({ queryKey: ['/api/superadmin/me'] });

      // Prefetch the user data before navigating
      try {
        await queryClient.fetchQuery({
          queryKey: ['/api/superadmin/me'],
          queryFn: async () => {
            const token = localStorage.getItem('superAdminToken');
            const response = await fetch('/api/superadmin/me', {
              credentials: 'include',
              headers: token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (!response.ok) throw new Error('Failed to fetch user');
            return response.json();
          },
        });
        console.log('[SuperAdminLogin] User data prefetched successfully');
      } catch (error) {
        console.error('[SuperAdminLogin] Failed to prefetch user:', error);
      }

      // Success - use SPA navigation (not window.location) to preserve localStorage in iframe
      setLocation("/superadmin/dashboard");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to connect to server",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-accent/5 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1 text-center">
          <div className="mx-auto mb-4 flex items-center justify-center">
            <img 
              src={nexircleDarkLogo} 
              alt="Nexircle" 
              className="h-12 dark:hidden" 
              data-testid="logo-dark"
            />
            <img 
              src={nexircleLightLogo} 
              alt="Nexircle" 
              className="h-12 hidden dark:block" 
              data-testid="logo-light"
            />
          </div>
          <CardTitle className="text-2xl font-bold">Super Admin</CardTitle>
          <CardDescription>
            Sign in to access the platform administration dashboard
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="superadmin@platform.local"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="pl-10"
                  required
                  data-testid="input-email"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="pl-10"
                  required
                  data-testid="input-password"
                />
              </div>
            </div>
            <div className="rounded-md bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 p-3">
              <p className="text-xs text-amber-800 dark:text-amber-200">
                <strong>Super Admin Access Only.</strong> Regular tenant users should use the main login page.
              </p>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button
              type="submit"
              className="w-full"
              disabled={isLoading}
              data-testid="button-login"
            >
              {isLoading ? "Signing in..." : "Sign In as Super Admin"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/login")}
              className="w-full text-xs"
              data-testid="link-tenant-login"
            >
              Go to Tenant Login
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
