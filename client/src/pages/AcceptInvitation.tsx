import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Loader2, AlertCircle, User, Lock, Mail } from "lucide-react";
import nexircleDarkLogo from "@assets/nexircle_logo-01_(2)_1768051659385.jpg";
import nexircleLightLogo from "@assets/nexircle_logo-01_(1)_1768051659386.png";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { apiRequest } from "@/lib/queryClient";

interface InvitationDetails {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  expiresAt: string;
}

export default function AcceptInvitation() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [, params] = useRoute("/accept-invitation/:token");
  const token = params?.token;

  const [formData, setFormData] = useState({
    name: "",
    username: "",
    password: "",
    confirmPassword: "",
  });

  // Fetch invitation details
  const { data: invitation, isLoading, error } = useQuery<InvitationDetails>({
    queryKey: ["/api/team-invitations/token", token],
    queryFn: async () => {
      const response = await fetch(`/api/team-invitations/token/${token}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to fetch invitation");
      }
      return response.json();
    },
    enabled: !!token,
    retry: false,
  });

  // Pre-fill name from invitation
  useEffect(() => {
    if (invitation) {
      setFormData(prev => ({ ...prev, name: invitation.name }));
    }
  }, [invitation]);

  // Accept invitation mutation
  const acceptInvitationMutation = useMutation({
    mutationFn: async (data: { name: string; username: string; password: string }) => {
      return await apiRequest(`/api/team-invitations/${token}/accept`, "POST", data);
    },
    onSuccess: () => {
      toast({
        title: "Welcome to Nexircle!",
        description: "Your account has been created successfully. You can now log in.",
      });
      // Redirect to login page after 2 seconds
      setTimeout(() => {
        navigate("/login");
      }, 2000);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create account",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!formData.name.trim()) {
      toast({
        title: "Error",
        description: "Please enter your full name",
        variant: "destructive",
      });
      return;
    }

    if (formData.username.length < 3) {
      toast({
        title: "Error",
        description: "Username must be at least 3 characters long",
        variant: "destructive",
      });
      return;
    }

    if (formData.password.length < 8) {
      toast({
        title: "Error",
        description: "Password must be at least 8 characters long",
        variant: "destructive",
      });
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast({
        title: "Error",
        description: "Passwords do not match",
        variant: "destructive",
      });
      return;
    }

    acceptInvitationMutation.mutate({
      name: formData.name,
      username: formData.username,
      password: formData.password,
    });
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin":
        return "default";
      case "manager":
        return "secondary";
      default:
        return "outline";
    }
  };

  // Calculate form completion progress
  const calculateProgress = () => {
    let filled = 0;
    if (formData.name.trim()) filled++;
    if (formData.username.trim()) filled++;
    if (formData.password.trim()) filled++;
    if (formData.confirmPassword.trim()) filled++;
    return (filled / 4) * 100;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading invitation...</p>
        </div>
      </div>
    );
  }

  if (error || !invitation) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
        <div className="w-full max-w-md">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-destructive/10 text-destructive">
                  <AlertCircle className="w-7 h-7" />
                </div>
                <div>
                  <CardTitle>Invalid Invitation</CardTitle>
                  <CardDescription>This invitation link is not valid</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Alert variant="destructive">
                <AlertDescription>
                  This invitation link is invalid or has expired. Please contact your administrator for a new invitation.
                </AlertDescription>
              </Alert>
              <Button
                onClick={() => navigate("/login")}
                className="w-full mt-4"
                data-testid="button-go-to-login"
              >
                Go to Login
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (acceptInvitationMutation.isSuccess) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
        <div className="w-full max-w-md">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary text-primary-foreground">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <CardTitle>Account Created!</CardTitle>
                  <CardDescription>Welcome to Nexircle</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-center text-muted-foreground mb-4">
                Your account has been created successfully. Redirecting to login...
              </p>
              <div className="flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-center mb-8">
          <img 
            src={nexircleDarkLogo} 
            alt="Nexircle" 
            className="h-12 md:h-14 dark:hidden" 
          />
          <img 
            src={nexircleLightLogo} 
            alt="Nexircle" 
            className="h-12 md:h-14 hidden dark:block" 
          />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Complete Your Profile</CardTitle>
            <CardDescription>Create your account and join the team</CardDescription>
          </CardHeader>
          <CardContent>
            {/* Invitation Info */}
            <Alert className="mb-6">
              <AlertDescription className="space-y-2">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  <p className="text-sm font-medium">You've been invited to join as:</p>
                </div>
                <div className="flex items-center justify-between pl-6">
                  <div>
                    <p className="font-semibold" data-testid="text-invitation-email">{invitation.email}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Expires: {new Date(invitation.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant={getRoleBadgeVariant(invitation.role)} data-testid="badge-invitation-role">
                    {invitation.role.charAt(0).toUpperCase() + invitation.role.slice(1)}
                  </Badge>
                </div>
              </AlertDescription>
            </Alert>

            {/* Progress Indicator */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-muted-foreground">Profile completion</p>
                <p className="text-sm font-medium text-muted-foreground">{Math.round(calculateProgress())}%</p>
              </div>
              <Progress value={calculateProgress()} className="h-2" />
            </div>

            {/* Onboarding Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name" className="flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Full Name
                </Label>
                <Input
                  id="name"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  data-testid="input-name"
                  className="h-11"
                />
                <p className="text-xs text-muted-foreground">
                  This is how your name will appear in the system
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="username" className="flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Username
                </Label>
                <Input
                  id="username"
                  placeholder="johndoe"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  required
                  minLength={3}
                  data-testid="input-username"
                  className="h-11"
                />
                <p className="text-xs text-muted-foreground">
                  Choose a unique username (minimum 3 characters)
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  minLength={8}
                  data-testid="input-password"
                  className="h-11"
                />
                <p className="text-xs text-muted-foreground">
                  Must be at least 8 characters
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="flex items-center gap-2">
                  <Lock className="w-4 h-4" />
                  Confirm Password
                </Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="••••••••"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  required
                  minLength={8}
                  data-testid="input-confirm-password"
                  className="h-11"
                />
              </div>

              <Button
                type="submit"
                className="w-full h-11"
                disabled={acceptInvitationMutation.isPending}
                data-testid="button-create-account"
              >
                {acceptInvitationMutation.isPending && (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                )}
                Complete Onboarding & Create Account
              </Button>
            </form>

            <p className="text-sm text-center text-muted-foreground mt-6">
              Already have an account?{" "}
              <a href="/login" className="text-primary hover:underline" data-testid="link-login">
                Log in
              </a>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
