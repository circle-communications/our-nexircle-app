import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function PortalLogin() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const verifyToken = async () => {
      const params = new URLSearchParams(window.location.search);
      const token = params.get("token");

      if (!token) {
        setError("No access token provided");
        return;
      }

      setIsVerifying(true);
      try {
        const res = await apiRequest("POST", "/api/portal/auth/verify-token", { token });
        const data = await res.json();

        if (data.success) {
          sessionStorage.setItem("portalClientId", data.clientId);
          sessionStorage.setItem("portalClientName", data.name);
          sessionStorage.setItem("portalClientEmail", data.email);

          toast({
            title: "Success",
            description: `Welcome, ${data.name}!`,
          });

          setLocation("/client-portal/dashboard");
        }
      } catch (err: any) {
        setError(err.message || "Invalid or expired access link");
      } finally {
        setIsVerifying(false);
      }
    };

    verifyToken();
  }, [setLocation, toast]);

  if (isVerifying) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Verifying Access</CardTitle>
            <CardDescription>Please wait while we verify your access link...</CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Access Error</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Please contact your service provider for a new access link.
            </p>
            <Button
              onClick={() => window.location.href = "/"}
              variant="outline"
              className="w-full"
              data-testid="button-return-home"
            >
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}
