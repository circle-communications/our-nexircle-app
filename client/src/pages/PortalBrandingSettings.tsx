import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  Palette, 
  Image,
  Globe,
  Mail,
  Phone,
  Save,
  Eye,
  Upload
} from "lucide-react";

interface PortalBranding {
  id?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  logoUrl: string;
  faviconUrl: string;
  customDomain: string;
  welcomeMessage: string;
  footerText: string;
  supportEmail: string;
  supportPhone: string;
}

export default function PortalBrandingSettings() {
  const { toast } = useToast();
  const [branding, setBranding] = useState<PortalBranding>({
    primaryColor: "#3b82f6",
    secondaryColor: "#64748b",
    accentColor: "#8b5cf6",
    logoUrl: "",
    faviconUrl: "",
    customDomain: "",
    welcomeMessage: "Welcome to your client portal",
    footerText: "",
    supportEmail: "",
    supportPhone: "",
  });

  const { data: savedBranding, isLoading } = useQuery<PortalBranding>({
    queryKey: ["/api/portal-branding"],
  });

  useEffect(() => {
    if (savedBranding) {
      setBranding(savedBranding);
    }
  }, [savedBranding]);

  const saveMutation = useMutation({
    mutationFn: async (data: PortalBranding) => {
      const response = await apiRequest("POST", "/api/portal-branding", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/portal-branding"] });
      toast({ title: "Branding saved", description: "Portal branding has been updated successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save branding settings", variant: "destructive" });
    },
  });

  const handleSave = () => {
    saveMutation.mutate(branding);
  };

  const updateBranding = (field: keyof PortalBranding, value: string) => {
    setBranding(prev => ({ ...prev, [field]: value }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <p className="text-muted-foreground">Loading branding settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Portal Branding</h1>
          <p className="text-muted-foreground">Customize your client portal appearance</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <a href="/portal" target="_blank" rel="noopener noreferrer">
              <Eye className="w-4 h-4 mr-2" />
              Preview Portal
            </a>
          </Button>
          <Button onClick={handleSave} disabled={saveMutation.isPending} data-testid="button-save">
            <Save className="w-4 h-4 mr-2" />
            {saveMutation.isPending ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5" />
              Color Scheme
            </CardTitle>
            <CardDescription>Define your brand colors</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Primary Color</Label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={branding.primaryColor}
                  onChange={(e) => updateBranding("primaryColor", e.target.value)}
                  className="w-12 h-9 rounded border cursor-pointer"
                  data-testid="input-primary-color"
                />
                <Input
                  value={branding.primaryColor}
                  onChange={(e) => updateBranding("primaryColor", e.target.value)}
                  placeholder="#3b82f6"
                  className="flex-1"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Secondary Color</Label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={branding.secondaryColor}
                  onChange={(e) => updateBranding("secondaryColor", e.target.value)}
                  className="w-12 h-9 rounded border cursor-pointer"
                  data-testid="input-secondary-color"
                />
                <Input
                  value={branding.secondaryColor}
                  onChange={(e) => updateBranding("secondaryColor", e.target.value)}
                  placeholder="#64748b"
                  className="flex-1"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Accent Color</Label>
              <div className="flex gap-2">
                <input
                  type="color"
                  value={branding.accentColor}
                  onChange={(e) => updateBranding("accentColor", e.target.value)}
                  className="w-12 h-9 rounded border cursor-pointer"
                  data-testid="input-accent-color"
                />
                <Input
                  value={branding.accentColor}
                  onChange={(e) => updateBranding("accentColor", e.target.value)}
                  placeholder="#8b5cf6"
                  className="flex-1"
                />
              </div>
            </div>

            <Separator />

            <div className="p-4 rounded-md" style={{ 
              background: `linear-gradient(135deg, ${branding.primaryColor} 0%, ${branding.secondaryColor} 100%)` 
            }}>
              <p className="text-white font-medium">Color Preview</p>
              <p className="text-white/80 text-sm">Your brand colors in action</p>
              <Button 
                className="mt-2" 
                style={{ backgroundColor: branding.accentColor }}
              >
                Accent Button
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Image className="w-5 h-5" />
              Logo & Favicon
            </CardTitle>
            <CardDescription>Upload your brand assets</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Logo URL</Label>
              <Input
                value={branding.logoUrl}
                onChange={(e) => updateBranding("logoUrl", e.target.value)}
                placeholder="https://example.com/logo.png"
                data-testid="input-logo-url"
              />
              <p className="text-xs text-muted-foreground">
                Recommended size: 200x50px (PNG or SVG)
              </p>
            </div>

            {branding.logoUrl && (
              <div className="p-4 border rounded-md bg-muted/50">
                <img 
                  src={branding.logoUrl} 
                  alt="Logo preview" 
                  className="max-h-12 object-contain"
                  onError={(e) => (e.currentTarget.style.display = "none")}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label>Favicon URL</Label>
              <Input
                value={branding.faviconUrl}
                onChange={(e) => updateBranding("faviconUrl", e.target.value)}
                placeholder="https://example.com/favicon.ico"
                data-testid="input-favicon-url"
              />
              <p className="text-xs text-muted-foreground">
                Recommended size: 32x32px (ICO or PNG)
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="w-5 h-5" />
              Custom Domain
            </CardTitle>
            <CardDescription>Use your own domain for the portal</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Custom Domain</Label>
              <Input
                value={branding.customDomain}
                onChange={(e) => updateBranding("customDomain", e.target.value)}
                placeholder="portal.yourdomain.com"
                data-testid="input-custom-domain"
              />
              <p className="text-xs text-muted-foreground">
                Point your DNS CNAME record to our servers
              </p>
            </div>

            <div className="p-4 border rounded-md bg-muted/50">
              <p className="text-sm font-medium">DNS Configuration</p>
              <p className="text-xs text-muted-foreground mt-1">
                Add a CNAME record pointing to: <code className="bg-muted px-1 rounded">portal.nexircle.com</code>
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Contact Information
            </CardTitle>
            <CardDescription>Support contact for portal users</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Support Email</Label>
              <Input
                type="email"
                value={branding.supportEmail}
                onChange={(e) => updateBranding("supportEmail", e.target.value)}
                placeholder="support@yourcompany.com"
                data-testid="input-support-email"
              />
            </div>

            <div className="space-y-2">
              <Label>Support Phone</Label>
              <Input
                type="tel"
                value={branding.supportPhone}
                onChange={(e) => updateBranding("supportPhone", e.target.value)}
                placeholder="+1 (555) 123-4567"
                data-testid="input-support-phone"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Portal Content</CardTitle>
            <CardDescription>Customize portal messages and text</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Welcome Message</Label>
              <Textarea
                value={branding.welcomeMessage}
                onChange={(e) => updateBranding("welcomeMessage", e.target.value)}
                placeholder="Welcome to your client portal. Here you can view invoices, make payments, and more."
                rows={3}
                data-testid="input-welcome-message"
              />
            </div>

            <div className="space-y-2">
              <Label>Footer Text</Label>
              <Input
                value={branding.footerText}
                onChange={(e) => updateBranding("footerText", e.target.value)}
                placeholder="© 2025 Your Company. All rights reserved."
                data-testid="input-footer-text"
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
