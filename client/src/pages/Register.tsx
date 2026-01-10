import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle2, AlertCircle, Check, ArrowLeft } from "lucide-react";
import { Link, useLocation } from "wouter";
import nexircleDarkLogo from "@assets/nexircle_logo-01_(2)_1768051659385.jpg";
import nexircleLightLogo from "@assets/nexircle_logo-01_(1)_1768051659386.png";
import { useState, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";

interface FieldValidation {
  isChecking: boolean;
  isValid: boolean | null;
  error: string | null;
  suggestions?: string[];
}

export default function Register() {
  const { toast } = useToast();
  const { signup, isAuthenticated, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    username: "",
    company: "",
    password: "",
    confirmPassword: "",
  });
  const [isLoading, setIsLoading] = useState(false);

  const latestUsernameRef = useRef<string>("");
  const latestEmailRef = useRef<string>("");

  const [usernameValidation, setUsernameValidation] = useState<FieldValidation>({
    isChecking: false,
    isValid: null,
    error: null,
    suggestions: [],
  });

  const [emailValidation, setEmailValidation] = useState<FieldValidation>({
    isChecking: false,
    isValid: null,
    error: null,
  });

  const { data: googleOAuthStatus } = useQuery<{ enabled: boolean }>({
    queryKey: ["/api/auth/google/status"],
  });

  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      setLocation('/');
    }
  }, [isAuthenticated, authLoading, setLocation]);

  const checkUsername = useCallback(async (username: string) => {
    latestUsernameRef.current = username;

    if (!username || username.length < 3) {
      setUsernameValidation({
        isChecking: false,
        isValid: false,
        error: username.length > 0 ? "Username must be at least 3 characters" : null,
        suggestions: [],
      });
      return;
    }

    setUsernameValidation(prev => ({ ...prev, isChecking: true }));

    try {
      const response = await fetch(`/api/tenants/check-username/${encodeURIComponent(username)}`);
      const data = await response.json();

      if (latestUsernameRef.current !== username) return;

      setUsernameValidation({
        isChecking: false,
        isValid: data.available,
        error: data.error,
        suggestions: data.suggestions || [],
      });
    } catch {
      if (latestUsernameRef.current !== username) return;

      setUsernameValidation({
        isChecking: false,
        isValid: null,
        error: "Failed to check username",
        suggestions: [],
      });
    }
  }, []);

  const checkEmail = useCallback(async (email: string) => {
    latestEmailRef.current = email;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email || !emailRegex.test(email)) {
      setEmailValidation({
        isChecking: false,
        isValid: false,
        error: email.length > 0 ? "Please enter a valid email address" : null,
      });
      return;
    }

    setEmailValidation(prev => ({ ...prev, isChecking: true }));

    try {
      const response = await fetch(`/api/tenants/check-email/${encodeURIComponent(email)}`);
      const data = await response.json();

      if (latestEmailRef.current !== email) return;

      setEmailValidation({
        isChecking: false,
        isValid: data.available,
        error: data.error,
      });
    } catch {
      if (latestEmailRef.current !== email) return;

      setEmailValidation({
        isChecking: false,
        isValid: null,
        error: "Failed to check email",
      });
    }
  }, []);

  useEffect(() => {
    if (!formData.username) {
      setUsernameValidation({ isChecking: false, isValid: null, error: null, suggestions: [] });
      return;
    }
    
    const timeoutId = setTimeout(() => {
      checkUsername(formData.username);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [formData.username, checkUsername]);

  useEffect(() => {
    if (!formData.email) {
      setEmailValidation({ isChecking: false, isValid: null, error: null });
      return;
    }
    
    const timeoutId = setTimeout(() => {
      checkEmail(formData.email);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [formData.email, checkEmail]);

  const selectSuggestion = (suggestion: string) => {
    setFormData({ ...formData, username: suggestion });
  };

  const isFormValid = () => {
    const hasRequiredFields = formData.name && formData.email && formData.username && formData.password && formData.confirmPassword;
    const passwordsMatch = formData.password === formData.confirmPassword;
    const passwordLongEnough = formData.password.length >= 8;
    const usernameValid = usernameValidation.isValid === true;
    const emailValid = emailValidation.isValid === true;
    const notChecking = !usernameValidation.isChecking && !emailValidation.isChecking;
    
    return hasRequiredFields && passwordsMatch && passwordLongEnough && usernameValid && emailValid && notChecking;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (formData.password !== formData.confirmPassword) {
      toast({
        title: "Error",
        description: "Passwords do not match",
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

    if (usernameValidation.isValid === false) {
      toast({
        title: "Error",
        description: usernameValidation.error || "Please choose a valid username",
        variant: "destructive",
      });
      return;
    }

    if (emailValidation.isValid === false) {
      toast({
        title: "Error",
        description: emailValidation.error || "Please use a valid email",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      await signup({
        name: formData.name,
        email: formData.email,
        username: formData.username,
        password: formData.password,
        company: formData.company || undefined,
      });
      
      toast({
        title: "Account created successfully!",
        description: "Your 15-day free trial has started. Welcome to Nexircle!",
      });
    } catch (error: any) {
      console.error("Signup error:", error);
      toast({
        title: "Registration failed",
        description: error.message || "Failed to create account. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const renderFieldStatus = (validation: FieldValidation) => {
    if (validation.isChecking) {
      return <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />;
    }
    if (validation.isValid === true) {
      return <Check className="h-4 w-4 text-green-500" />;
    }
    if (validation.isValid === false && validation.error) {
      return <AlertCircle className="h-4 w-4 text-destructive" />;
    }
    return null;
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-muted/30">
      <div className="w-full max-w-md">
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
            <Link href="/login">
              <span className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground cursor-pointer mb-2" data-testid="link-back-to-login">
                <ArrowLeft className="h-4 w-4" />
                Back to login
              </span>
            </Link>
            <CardTitle>Create an account</CardTitle>
            <CardDescription>Start your 15-day free trial today - no credit card required</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name</Label>
                <Input
                  id="name"
                  placeholder="John Doe"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  data-testid="input-name"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                    data-testid="input-email"
                    className={emailValidation.isValid === false && emailValidation.error ? "border-destructive pr-10" : emailValidation.isValid === true ? "border-green-500 pr-10" : "pr-10"}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {renderFieldStatus(emailValidation)}
                  </div>
                </div>
                {emailValidation.error && (
                  <p className="text-xs text-destructive flex items-center gap-1" data-testid="error-email">
                    <AlertCircle className="h-3 w-3" />
                    {emailValidation.error}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <div className="relative">
                  <Input
                    id="username"
                    placeholder="johndoe"
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    required
                    minLength={3}
                    data-testid="input-username"
                    className={usernameValidation.isValid === false && usernameValidation.error ? "border-destructive pr-10" : usernameValidation.isValid === true ? "border-green-500 pr-10" : "pr-10"}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {renderFieldStatus(usernameValidation)}
                  </div>
                </div>
                {usernameValidation.error && (
                  <p className="text-xs text-destructive flex items-center gap-1" data-testid="error-username">
                    <AlertCircle className="h-3 w-3" />
                    {usernameValidation.error}
                  </p>
                )}
                {usernameValidation.suggestions && usernameValidation.suggestions.length > 0 && (
                  <div className="mt-2" data-testid="username-suggestions">
                    <p className="text-xs text-muted-foreground mb-1">Try one of these:</p>
                    <div className="flex flex-wrap gap-2">
                      {usernameValidation.suggestions.map((suggestion) => (
                        <Button
                          key={suggestion}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => selectSuggestion(suggestion)}
                          data-testid={`suggestion-${suggestion}`}
                        >
                          {suggestion}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="company">Company Name (Optional)</Label>
                <Input
                  id="company"
                  placeholder="Your Company Inc"
                  value={formData.company}
                  onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                  data-testid="input-company"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  required
                  minLength={8}
                  data-testid="input-password"
                />
                <p className="text-xs text-muted-foreground">At least 8 characters</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirm Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="••••••••"
                  value={formData.confirmPassword}
                  onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                  required
                  data-testid="input-confirm-password"
                  className={formData.confirmPassword && formData.password !== formData.confirmPassword ? "border-destructive" : ""}
                />
                {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                  <p className="text-xs text-destructive flex items-center gap-1" data-testid="error-confirm-password">
                    <AlertCircle className="h-3 w-3" />
                    Passwords do not match
                  </p>
                )}
              </div>
              
              <div className="bg-muted/50 rounded-md p-3 space-y-2">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span className="text-xs text-muted-foreground">15-day free trial included</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span className="text-xs text-muted-foreground">No credit card required</span>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <span className="text-xs text-muted-foreground">Full access to all features</span>
                </div>
              </div>

              <Button 
                type="submit" 
                className="w-full" 
                disabled={isLoading || !isFormValid()} 
                data-testid="button-register"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating account...
                  </>
                ) : (
                  "Create Account & Start Free Trial"
                )}
              </Button>
            </form>

            {googleOAuthStatus?.enabled && (
              <>
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">Or continue with</span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => window.location.href = '/api/auth/google'}
                  data-testid="button-google-signup"
                >
                  <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  Continue with Google
                </Button>
              </>
            )}

            <div className="mt-6 text-center text-sm">
              <span className="text-muted-foreground">Already have an account? </span>
              <Link href="/login">
                <span className="text-primary hover:underline cursor-pointer font-medium" data-testid="link-login">
                  Sign in
                </span>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
