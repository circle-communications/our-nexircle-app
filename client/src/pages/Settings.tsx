import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, CreditCard, Bell, Users, FileText, CheckCircle2, XCircle, Loader2, MessageSquare, Info, ExternalLink, AlertCircle } from "lucide-react";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { NotificationSettings } from "@/components/NotificationSettings";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { CompanySettings, Integration } from "@shared/schema";

export default function Settings() {
  const { toast } = useToast();
  
  const [companyData, setCompanyData] = useState({
    name: "",
    email: "",
    phone: "",
    website: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    country: "USA",
    taxId: "",
    logoUrl: "",
    currency: "USD",
  });

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");

  // Integration dialog state
  const [isIntegrationDialogOpen, setIsIntegrationDialogOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [integrationConfig, setIntegrationConfig] = useState({
    apiKey: "",
    apiSecret: "",
    phoneNumberId: "",
    accessToken: "",
  });

  // Setup guide dialog states
  const [isWhatsAppGuideOpen, setIsWhatsAppGuideOpen] = useState(false);
  const [isStripeGuideOpen, setIsStripeGuideOpen] = useState(false);
  const [isPayPalGuideOpen, setIsPayPalGuideOpen] = useState(false);
  const [isSendGridGuideOpen, setIsSendGridGuideOpen] = useState(false);

  // Fetch company settings
  const { data: settings, isLoading } = useQuery<CompanySettings>({
    queryKey: ["/api/company-settings"],
  });

  // Fetch integrations
  const { data: integrations = [] } = useQuery<Integration[]>({
    queryKey: ["/api/integrations"],
  });

  // Update local state when data is loaded
  useEffect(() => {
    if (settings) {
      setCompanyData({
        name: settings.name || "",
        email: settings.email || "",
        phone: settings.phone || "",
        website: settings.website || "",
        address: settings.address || "",
        city: settings.city || "",
        state: settings.state || "",
        zipCode: settings.zipCode || "",
        country: settings.country || "USA",
        taxId: settings.taxId || "",
        logoUrl: settings.logoUrl || "",
        currency: settings.currency || "USD",
      });
      setLogoPreview(settings.logoUrl || "");
    }
  }, [settings]);

  // Handle logo file selection
  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Mutation to update company settings
  const updateSettingsMutation = useMutation({
    mutationFn: async (data: typeof companyData) => {
      return await apiRequest("PUT", "/api/company-settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/company-settings"] });
      setLogoFile(null);
      toast({
        title: "Settings saved",
        description: "Your company information has been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update company settings.",
        variant: "destructive",
      });
    },
  });

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    
    let updatedData = { ...companyData };
    
    // Upload logo if a new file is selected
    if (logoFile) {
      try {
        const formData = new FormData();
        formData.append('file', logoFile);
        
        const response = await fetch('/api/upload-logo', {
          method: 'POST',
          body: formData,
          credentials: 'include',
        });
        
        if (!response.ok) {
          throw new Error('Failed to upload logo');
        }
        
        const { url } = await response.json();
        updatedData.logoUrl = url;
      } catch (error) {
        toast({
          title: "Upload Error",
          description: "Failed to upload logo. Settings saved without logo update.",
          variant: "destructive",
        });
      }
    }
    
    updateSettingsMutation.mutate(updatedData);
  };

  // Mutation to create/update integrations
  const saveIntegrationMutation = useMutation({
    mutationFn: async () => {
      const existingIntegration = integrations?.find(
        (int) => int.provider === selectedProvider
      );

      const integrationData = {
        provider: selectedProvider,
        name: selectedProvider.charAt(0).toUpperCase() + selectedProvider.slice(1),
        status: "active" as const,
        isEnabled: true,
        config: integrationConfig,
      };

      if (existingIntegration) {
        return await apiRequest("PUT", `/api/integrations/${existingIntegration.id}`, integrationData);
      } else {
        return await apiRequest("POST", "/api/integrations", integrationData);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/integrations"] });
      setIsIntegrationDialogOpen(false);
      setIntegrationConfig({ apiKey: "", apiSecret: "", phoneNumberId: "", accessToken: "" });
      toast({
        title: "Integration connected",
        description: `${selectedProvider.charAt(0).toUpperCase() + selectedProvider.slice(1)} has been connected successfully.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save integration settings.",
        variant: "destructive",
      });
    },
  });

  // Helper function to get integration status
  const getIntegrationStatus = (provider: string) => {
    return integrations?.find((int) => int.provider === provider && int.isEnabled);
  };

  // Handler to open integration dialog
  const handleOpenIntegrationDialog = (provider: string) => {
    setSelectedProvider(provider);
    const existingIntegration = integrations?.find((int) => int.provider === provider);
    if (existingIntegration && existingIntegration.config) {
      const config = typeof existingIntegration.config === 'string' 
        ? JSON.parse(existingIntegration.config) 
        : existingIntegration.config;
      setIntegrationConfig({
        apiKey: config.apiKey || "",
        apiSecret: config.apiSecret || "",
        phoneNumberId: config.phoneNumberId || "",
        accessToken: config.accessToken || "",
      });
    } else {
      setIntegrationConfig({ 
        apiKey: "", 
        apiSecret: "",
        phoneNumberId: "",
        accessToken: "",
      });
    }
    setIsIntegrationDialogOpen(true);
  };

  // Handler to save integration
  const handleSaveIntegration = (e: React.FormEvent) => {
    e.preventDefault();
    saveIntegrationMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold mb-2">Settings</h1>
        <p className="text-muted-foreground">Manage your account and application preferences</p>
      </div>

      <Tabs defaultValue="company" className="space-y-6">
        <TabsList>
          <TabsTrigger value="company" data-testid="tab-company">
            <Building2 className="w-4 h-4 mr-2" />
            Company
          </TabsTrigger>
          <TabsTrigger value="integrations" data-testid="tab-integrations">
            <CreditCard className="w-4 h-4 mr-2" />
            Integrations
          </TabsTrigger>
          <TabsTrigger value="pdf-documents" data-testid="tab-pdf-documents">
            <FileText className="w-4 h-4 mr-2" />
            PDF Documents
          </TabsTrigger>
          <TabsTrigger value="notifications" data-testid="tab-notifications">
            <Bell className="w-4 h-4 mr-2" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="team" data-testid="tab-team">
            <Users className="w-4 h-4 mr-2" />
            Team
          </TabsTrigger>
        </TabsList>

        <TabsContent value="company" className="space-y-6">
          <form onSubmit={handleSaveCompany}>
            <Card>
              <CardHeader>
                <CardTitle>Company Information</CardTitle>
                <CardDescription>
                  This information will appear on your invoices and estimates
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="logo">Company Logo</Label>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-24 h-24 rounded-lg bg-primary/10 text-primary border-2 border-dashed overflow-hidden">
                      {logoPreview ? (
                        <img src={logoPreview} alt="Company logo" className="w-full h-full object-contain" />
                      ) : (
                        <Building2 className="w-12 h-12" />
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <Input
                        id="logo"
                        type="file"
                        accept="image/*"
                        onChange={handleLogoChange}
                        data-testid="input-company-logo"
                        disabled={isLoading}
                        className="cursor-pointer"
                      />
                      <p className="text-xs text-muted-foreground">
                        Upload a logo image (PNG, JPG, SVG). Recommended size: 200x200px or larger.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyName">Company Name *</Label>
                    <Input
                      id="companyName"
                      value={companyData.name}
                      onChange={(e) => setCompanyData({ ...companyData, name: e.target.value })}
                      required
                      data-testid="input-company-name"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyEmail">Email</Label>
                    <Input
                      id="companyEmail"
                      type="email"
                      value={companyData.email}
                      onChange={(e) => setCompanyData({ ...companyData, email: e.target.value })}
                      data-testid="input-company-email"
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyPhone">Phone</Label>
                    <Input
                      id="companyPhone"
                      value={companyData.phone}
                      onChange={(e) => setCompanyData({ ...companyData, phone: e.target.value })}
                      data-testid="input-company-phone"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyWebsite">Website</Label>
                    <Input
                      id="companyWebsite"
                      type="url"
                      value={companyData.website}
                      onChange={(e) => setCompanyData({ ...companyData, website: e.target.value })}
                      placeholder="https://example.com"
                      data-testid="input-company-website"
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyTaxId">Tax ID</Label>
                    <Input
                      id="companyTaxId"
                      value={companyData.taxId}
                      onChange={(e) => setCompanyData({ ...companyData, taxId: e.target.value })}
                      data-testid="input-company-tax-id"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyCountry">Country</Label>
                    <Input
                      id="companyCountry"
                      value={companyData.country}
                      onChange={(e) => setCompanyData({ ...companyData, country: e.target.value })}
                      data-testid="input-company-country"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyCurrency">Default Currency</Label>
                    <Select 
                      value={companyData.currency} 
                      onValueChange={(value) => setCompanyData({ ...companyData, currency: value })}
                      disabled={isLoading}
                    >
                      <SelectTrigger id="companyCurrency" data-testid="select-company-currency">
                        <SelectValue placeholder="Select currency" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USD">USD - US Dollar</SelectItem>
                        <SelectItem value="EUR">EUR - Euro</SelectItem>
                        <SelectItem value="GBP">GBP - British Pound</SelectItem>
                        <SelectItem value="INR">INR - Indian Rupee</SelectItem>
                        <SelectItem value="CAD">CAD - Canadian Dollar</SelectItem>
                        <SelectItem value="AUD">AUD - Australian Dollar</SelectItem>
                        <SelectItem value="JPY">JPY - Japanese Yen</SelectItem>
                        <SelectItem value="CNY">CNY - Chinese Yuan</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">This currency will be used for all invoices and estimates</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="companyAddress">Address</Label>
                  <Textarea
                    id="companyAddress"
                    value={companyData.address}
                    onChange={(e) => setCompanyData({ ...companyData, address: e.target.value })}
                    rows={2}
                    data-testid="input-company-address"
                    disabled={isLoading}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyCity">City</Label>
                    <Input
                      id="companyCity"
                      value={companyData.city}
                      onChange={(e) => setCompanyData({ ...companyData, city: e.target.value })}
                      data-testid="input-company-city"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyState">State</Label>
                    <Input
                      id="companyState"
                      value={companyData.state}
                      onChange={(e) => setCompanyData({ ...companyData, state: e.target.value })}
                      data-testid="input-company-state"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyZip">ZIP Code</Label>
                    <Input
                      id="companyZip"
                      value={companyData.zipCode}
                      onChange={(e) => setCompanyData({ ...companyData, zipCode: e.target.value })}
                      data-testid="input-company-zip"
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-6 border-t">
                  <Button 
                    type="submit" 
                    data-testid="button-save-company"
                    disabled={isLoading || updateSettingsMutation.isPending}
                  >
                    {updateSettingsMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Save Changes
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>

        <TabsContent value="integrations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Payment Gateways</CardTitle>
              <CardDescription>Connect your payment providers</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                    <CreditCard className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">Stripe</h3>
                    <p className="text-sm text-muted-foreground">Accept card payments</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getIntegrationStatus("stripe") && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Connected
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    data-testid="button-stripe-guide"
                    onClick={() => setIsStripeGuideOpen(true)}
                  >
                    Setup Guide
                  </Button>
                  <Button 
                    variant="outline" 
                    data-testid="button-connect-stripe"
                    onClick={() => handleOpenIntegrationDialog("stripe")}
                  >
                    {getIntegrationStatus("stripe") ? "Configure" : "Connect"}
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                    <CreditCard className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">PayPal</h3>
                    <p className="text-sm text-muted-foreground">PayPal payment integration</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getIntegrationStatus("paypal") && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Connected
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    data-testid="button-paypal-guide"
                    onClick={() => setIsPayPalGuideOpen(true)}
                  >
                    Setup Guide
                  </Button>
                  <Button 
                    variant="outline" 
                    data-testid="button-connect-paypal"
                    onClick={() => handleOpenIntegrationDialog("paypal")}
                  >
                    {getIntegrationStatus("paypal") ? "Configure" : "Connect"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Email Service</CardTitle>
              <CardDescription>Configure email delivery for invoices</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                    <Bell className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">SendGrid</h3>
                    <p className="text-sm text-muted-foreground">Email delivery service</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getIntegrationStatus("sendgrid") && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Connected
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    data-testid="button-sendgrid-guide"
                    onClick={() => setIsSendGridGuideOpen(true)}
                  >
                    Setup Guide
                  </Button>
                  <Button 
                    variant="outline" 
                    data-testid="button-configure-email"
                    onClick={() => handleOpenIntegrationDialog("sendgrid")}
                  >
                    {getIntegrationStatus("sendgrid") ? "Configure" : "Connect"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Messaging Services</CardTitle>
              <CardDescription>Configure WhatsApp and SMS integrations</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                    <MessageSquare className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">WhatsApp Business API</h3>
                    <p className="text-sm text-muted-foreground">Send payment reminders via WhatsApp</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getIntegrationStatus("whatsapp") && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Connected
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    data-testid="button-whatsapp-guide"
                    onClick={() => setIsWhatsAppGuideOpen(true)}
                  >
                    Setup Guide
                  </Button>
                  <Button 
                    variant="outline" 
                    data-testid="button-setup-whatsapp"
                    onClick={() => handleOpenIntegrationDialog("whatsapp")}
                  >
                    {getIntegrationStatus("whatsapp") ? "Configure" : "Connect"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pdf-documents" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>PDF Generation</CardTitle>
              <CardDescription>
                Generate professional PDF documents for your business transactions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <h3 className="font-semibold">Available PDF Documents</h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Invoice PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Professional invoice documents with branding and line items
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Estimate PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Quote documents with pricing breakdown and terms
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Payment Receipt PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Payment confirmation receipts for customer records
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg opacity-60">
                    <div className="flex items-center gap-3">
                      <XCircle className="w-5 h-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">Recurring Invoice Templates</p>
                        <p className="text-sm text-muted-foreground">
                          PDF generation for recurring invoice templates
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline">Coming Soon</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Expense Report PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Expense documentation and reporting with detailed breakdowns
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Delivery Note PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Professional delivery documentation with item details and tracking
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t">
                <h3 className="font-semibold mb-3">How to Use</h3>
                <ol className="space-y-2 text-sm text-muted-foreground">
                  <li>1. Navigate to any Invoice, Estimate, Payment, Expense, or Delivery Note detail page</li>
                  <li>2. Click the "Download PDF" button in the header</li>
                  <li>3. The PDF will be generated and downloaded automatically</li>
                  <li>4. PDFs include professional formatting, company branding, and QR codes where applicable</li>
                </ol>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming Features</CardTitle>
              <CardDescription>Future enhancements to the PDF system</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <FileText className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Email Delivery</p>
                    <p className="text-sm text-muted-foreground">
                      Send PDFs directly to clients via email with customizable templates
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <FileText className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">WhatsApp Integration</p>
                    <p className="text-sm text-muted-foreground">
                      Share documents with clients via WhatsApp Business API
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <FileText className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Document Manager</p>
                    <p className="text-sm text-muted-foreground">
                      Centralized view to manage, search, and download all generated PDFs
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <FileText className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Cloud Storage</p>
                    <p className="text-sm text-muted-foreground">
                      Automatic upload to Google Cloud Storage or S3 for backup
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4">
          <NotificationSettings />

          <Card>
            <CardHeader>
              <CardTitle>Email Notifications</CardTitle>
              <CardDescription>Choose what email updates you receive</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Invoice Paid</p>
                  <p className="text-sm text-muted-foreground">
                    Get notified when a client pays an invoice
                  </p>
                </div>
                <input type="checkbox" defaultChecked className="w-4 h-4" data-testid="checkbox-invoice-paid" />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Payment Reminder</p>
                  <p className="text-sm text-muted-foreground">
                    Notify when invoices are approaching due date
                  </p>
                </div>
                <input type="checkbox" defaultChecked className="w-4 h-4" data-testid="checkbox-payment-reminder" />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">New Client</p>
                  <p className="text-sm text-muted-foreground">
                    Get notified when a new client is added
                  </p>
                </div>
                <input type="checkbox" className="w-4 h-4" data-testid="checkbox-new-client" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Team Members</CardTitle>
                  <CardDescription>Manage your team and permissions</CardDescription>
                </div>
                <Button data-testid="button-invite-member">
                  <Users className="w-4 h-4 mr-2" />
                  Invite Member
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary font-semibold">
                      JD
                    </div>
                    <div>
                      <p className="font-medium">John Doe</p>
                      <p className="text-sm text-muted-foreground">john@example.com</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                    Admin
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Stripe Setup Guide Dialog */}
      <Dialog open={isStripeGuideOpen} onOpenChange={setIsStripeGuideOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              Stripe Integration Setup Guide
            </DialogTitle>
            <DialogDescription>
              Follow these steps to enable Stripe payments for your invoices
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="step1">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 1</Badge>
                    <span>Create a Stripe Account</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Go to <a href="https://dashboard.stripe.com/register" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">Stripe Signup <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Enter your email and create a password</li>
                    <li>Complete the registration process</li>
                    <li>Verify your email address</li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step2">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 2</Badge>
                    <span>Get Your API Keys</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Log in to your <a href="https://dashboard.stripe.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">Stripe Dashboard <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Click on <strong>"Developers"</strong> in the top navigation</li>
                    <li>Click on <strong>"API keys"</strong> in the sidebar</li>
                    <li>You'll see two types of keys:</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-2 space-y-2">
                    <div className="text-xs">
                      <div><strong>Publishable key</strong> - Starts with "pk_test_" or "pk_live_"</div>
                      <div className="text-muted-foreground">Used in frontend for payment forms</div>
                    </div>
                    <div className="text-xs">
                      <div><strong>Secret key</strong> - Starts with "sk_test_" or "sk_live_"</div>
                      <div className="text-muted-foreground">Used in backend for secure operations</div>
                    </div>
                  </div>
                  <Alert className="mt-3">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Test vs Live:</strong> Use test keys (pk_test_, sk_test_) during development. Switch to live keys (pk_live_, sk_live_) when ready for production.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step3">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 3</Badge>
                    <span>Add Credentials to SmartInvoice</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Copy your <strong>Secret Key</strong> from Stripe Dashboard</li>
                    <li>Close this guide and click the <strong>"Connect"</strong> button</li>
                    <li>In the dialog, enter your Secret Key as <strong>API Key</strong></li>
                    <li>You can leave <strong>API Secret</strong> blank (not used by Stripe)</li>
                    <li>Click <strong>"Connect"</strong> to save</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-3">
                    <p className="text-sm font-medium mb-2">What you'll need:</p>
                    <div className="space-y-1 text-xs font-mono">
                      <div>• Secret Key (sk_test_... or sk_live_...)</div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step4">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 4</Badge>
                    <span>Test Your Integration</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Create a test invoice in SmartInvoice</li>
                    <li>Click on the invoice to view details</li>
                    <li>Click <strong>"Generate Payment Link"</strong></li>
                    <li>Select <strong>Stripe</strong> as the provider</li>
                    <li>A payment link will be generated</li>
                    <li>Click the link to test the payment flow</li>
                    <li>Use Stripe test card: <code className="bg-muted px-1 py-0.5 rounded text-xs">4242 4242 4242 4242</code></li>
                  </ol>
                  <Alert className="mt-3">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Test Cards:</strong> When using test mode, use Stripe's test card numbers. Any future expiry date and any 3-digit CVC will work.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <div className="mt-6 p-4 bg-muted rounded-lg space-y-2">
              <h4 className="font-medium text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Need Help?
              </h4>
              <ul className="text-xs space-y-1 text-muted-foreground">
                <li>• <a href="https://stripe.com/docs/api" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Stripe API Documentation</a></li>
                <li>• <a href="https://stripe.com/docs/testing" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Testing with Stripe</a></li>
                <li>• <a href="https://dashboard.stripe.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Stripe Dashboard</a></li>
              </ul>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsStripeGuideOpen(false)}
              data-testid="button-close-stripe-guide"
            >
              Close Guide
            </Button>
            <Button 
              onClick={() => {
                setIsStripeGuideOpen(false);
                handleOpenIntegrationDialog("stripe");
              }}
              data-testid="button-connect-from-stripe-guide"
            >
              Connect Stripe
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PayPal Setup Guide Dialog */}
      <Dialog open={isPayPalGuideOpen} onOpenChange={setIsPayPalGuideOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              PayPal Integration Setup Guide
            </DialogTitle>
            <DialogDescription>
              Follow these steps to enable PayPal payments for your invoices
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="step1">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 1</Badge>
                    <span>Create a PayPal Business Account</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Go to <a href="https://www.paypal.com/business" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">PayPal Business <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Click <strong>"Sign Up"</strong></li>
                    <li>Select <strong>"Business Account"</strong></li>
                    <li>Complete the registration with your business details</li>
                    <li>Verify your email address</li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step2">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 2</Badge>
                    <span>Access Developer Dashboard</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Log in to <a href="https://developer.paypal.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">PayPal Developer Portal <ExternalLink className="w-3 h-3" /></a></li>
                    <li>If prompted, log in with your PayPal Business account</li>
                    <li>Navigate to <strong>"Dashboard"</strong></li>
                    <li>Click on <strong>"Apps & Credentials"</strong></li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step3">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 3</Badge>
                    <span>Create an App and Get API Credentials</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Under <strong>"REST API apps"</strong>, click <strong>"Create App"</strong></li>
                    <li>Enter an app name (e.g., "SmartInvoice Integration")</li>
                    <li>Select your business account as the merchant</li>
                    <li>Click <strong>"Create App"</strong></li>
                    <li>You'll see your <strong>Client ID</strong> and <strong>Secret</strong></li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-2 space-y-2">
                    <div className="text-xs">
                      <div><strong>Client ID</strong> - Your public identifier</div>
                      <div className="text-muted-foreground">Safe to use in frontend code</div>
                    </div>
                    <div className="text-xs">
                      <div><strong>Secret</strong> - Your private key</div>
                      <div className="text-muted-foreground">Keep confidential, use only in backend</div>
                    </div>
                  </div>
                  <Alert className="mt-3">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Sandbox vs Live:</strong> Toggle between "Sandbox" and "Live" in the developer dashboard to get test or production credentials.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step4">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 4</Badge>
                    <span>Add Credentials to SmartInvoice</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Copy your <strong>Client ID</strong> from PayPal Dashboard</li>
                    <li>Copy your <strong>Secret</strong> from PayPal Dashboard</li>
                    <li>Close this guide and click the <strong>"Connect"</strong> button</li>
                    <li>Enter Client ID as <strong>API Key</strong></li>
                    <li>Enter Secret as <strong>API Secret</strong></li>
                    <li>Click <strong>"Connect"</strong> to save</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-3">
                    <p className="text-sm font-medium mb-2">What you'll need:</p>
                    <div className="space-y-1 text-xs font-mono">
                      <div>• Client ID (from PayPal App)</div>
                      <div>• Secret (from PayPal App)</div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step5">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 5</Badge>
                    <span>Test Your Integration</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Create a test invoice in SmartInvoice</li>
                    <li>Click on the invoice to view details</li>
                    <li>Click <strong>"Generate Payment Link"</strong></li>
                    <li>Select <strong>PayPal</strong> as the provider</li>
                    <li>A payment link will be generated</li>
                    <li>Click the link to test the PayPal checkout flow</li>
                    <li>Use PayPal sandbox test accounts to complete a test payment</li>
                  </ol>
                  <Alert className="mt-3">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Sandbox Testing:</strong> Create test buyer and seller accounts in the PayPal Developer Dashboard under "Sandbox Accounts" to test payments.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <div className="mt-6 p-4 bg-muted rounded-lg space-y-2">
              <h4 className="font-medium text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Need Help?
              </h4>
              <ul className="text-xs space-y-1 text-muted-foreground">
                <li>• <a href="https://developer.paypal.com/docs/api/overview/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PayPal API Documentation</a></li>
                <li>• <a href="https://developer.paypal.com/docs/api-basics/sandbox/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PayPal Sandbox Testing</a></li>
                <li>• <a href="https://developer.paypal.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PayPal Developer Portal</a></li>
              </ul>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsPayPalGuideOpen(false)}
              data-testid="button-close-paypal-guide"
            >
              Close Guide
            </Button>
            <Button 
              onClick={() => {
                setIsPayPalGuideOpen(false);
                handleOpenIntegrationDialog("paypal");
              }}
              data-testid="button-connect-from-paypal-guide"
            >
              Connect PayPal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SendGrid Setup Guide Dialog */}
      <Dialog open={isSendGridGuideOpen} onOpenChange={setIsSendGridGuideOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              SendGrid Integration Setup Guide
            </DialogTitle>
            <DialogDescription>
              Follow these steps to enable email delivery for invoices and estimates
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="step1">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 1</Badge>
                    <span>Create a SendGrid Account</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Go to <a href="https://signup.sendgrid.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">SendGrid Signup <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Enter your email and create a password</li>
                    <li>Choose the <strong>"Free"</strong> plan (100 emails/day)</li>
                    <li>Complete the registration process</li>
                    <li>Verify your email address</li>
                  </ol>
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Free Tier:</strong> SendGrid's free plan includes 100 emails per day, perfect for getting started with invoice delivery.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step2">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 2</Badge>
                    <span>Create an API Key</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Log in to <a href="https://app.sendgrid.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">SendGrid Dashboard <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Navigate to <strong>"Settings"</strong> → <strong>"API Keys"</strong></li>
                    <li>Click <strong>"Create API Key"</strong></li>
                    <li>Enter a name (e.g., "SmartInvoice")</li>
                    <li>Select <strong>"Full Access"</strong> or <strong>"Restricted Access"</strong></li>
                    <li>If using Restricted Access, ensure <strong>"Mail Send"</strong> permission is enabled</li>
                    <li>Click <strong>"Create & View"</strong></li>
                    <li>Copy the API key immediately (it won't be shown again)</li>
                  </ol>
                  <Alert className="mt-3">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Important:</strong> Save your API key securely. SendGrid will only display it once for security reasons.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step3">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 3</Badge>
                    <span>Verify Sender Identity</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>In SendGrid Dashboard, go to <strong>"Settings"</strong> → <strong>"Sender Authentication"</strong></li>
                    <li>Click <strong>"Verify a Single Sender"</strong></li>
                    <li>Enter your business email address</li>
                    <li>Fill in your business details (name, address, etc.)</li>
                    <li>Click <strong>"Create"</strong></li>
                    <li>Check your email and click the verification link</li>
                    <li>Your sender email is now verified</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-2 text-xs">
                    <strong>Note:</strong> You must verify a sender email before SendGrid will send emails. This email will appear as the "From" address in your invoices.
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step4">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 4</Badge>
                    <span>Add Credentials to SmartInvoice</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Copy your <strong>API Key</strong> from SendGrid</li>
                    <li>Note your verified sender email address</li>
                    <li>Close this guide and click the <strong>"Connect"</strong> button</li>
                    <li>Enter your API Key as <strong>API Key</strong></li>
                    <li>Enter your verified sender email as <strong>API Secret</strong></li>
                    <li>Click <strong>"Connect"</strong> to save</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-3">
                    <p className="text-sm font-medium mb-2">What you'll need:</p>
                    <div className="space-y-1 text-xs font-mono">
                      <div>• API Key (from SendGrid Settings → API Keys)</div>
                      <div>• Verified sender email (your business email)</div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step5">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 5</Badge>
                    <span>Test Email Delivery</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Create a test invoice in SmartInvoice</li>
                    <li>Add a client with a valid email address</li>
                    <li>Open the invoice details page</li>
                    <li>Click <strong>"Send Email"</strong></li>
                    <li>Review the email preview</li>
                    <li>Click <strong>"Send Email"</strong> to deliver</li>
                    <li>Check your email inbox for the invoice</li>
                  </ol>
                  <Alert className="mt-3">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Tip:</strong> Check your spam folder if you don't see the email. You may need to configure SPF/DKIM records for better deliverability in production.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <div className="mt-6 p-4 bg-muted rounded-lg space-y-2">
              <h4 className="font-medium text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Need Help?
              </h4>
              <ul className="text-xs space-y-1 text-muted-foreground">
                <li>• <a href="https://docs.sendgrid.com/api-reference/how-to-use-the-sendgrid-v3-api/authentication" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">SendGrid API Authentication</a></li>
                <li>• <a href="https://docs.sendgrid.com/ui/sending-email/sender-verification" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Sender Verification Guide</a></li>
                <li>• <a href="https://app.sendgrid.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">SendGrid Dashboard</a></li>
              </ul>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsSendGridGuideOpen(false)}
              data-testid="button-close-sendgrid-guide"
            >
              Close Guide
            </Button>
            <Button 
              onClick={() => {
                setIsSendGridGuideOpen(false);
                handleOpenIntegrationDialog("sendgrid");
              }}
              data-testid="button-connect-from-sendgrid-guide"
            >
              Connect SendGrid
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* WhatsApp Setup Guide Dialog */}
      <Dialog open={isWhatsAppGuideOpen} onOpenChange={setIsWhatsAppGuideOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              WhatsApp Integration Setup Guide
            </DialogTitle>
            <DialogDescription>
              Follow these steps to enable WhatsApp messaging using Meta's official WhatsApp Cloud API (free for most use cases)
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="step1">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 1</Badge>
                    <span>Create a Meta Business App</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Go to <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">Meta for Developers <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Sign in with your Facebook account</li>
                    <li>Click <strong>"My Apps"</strong> in the top navigation</li>
                    <li>Click <strong>"Create App"</strong></li>
                    <li>Select <strong>"Business"</strong> as the app type</li>
                    <li>Enter a name for your app and click <strong>"Create App"</strong></li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step2">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 2</Badge>
                    <span>Add WhatsApp Product</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>In your app dashboard, find the <strong>"WhatsApp"</strong> product</li>
                    <li>Click <strong>"Set up"</strong> to add WhatsApp to your app</li>
                    <li>Follow the setup wizard to create a WhatsApp Business Account</li>
                    <li>Add a phone number (you can use Meta's test number initially)</li>
                  </ol>
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Note:</strong> Meta provides a free test phone number for development. You'll need to verify your business and phone number for production use.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step3">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 3</Badge>
                    <span>Get Your Phone Number ID</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>In the WhatsApp section, navigate to <strong>"API Setup"</strong></li>
                    <li>You'll see a section called <strong>"From"</strong> with a phone number</li>
                    <li>The <strong>Phone Number ID</strong> is displayed below the phone number</li>
                    <li>Copy this ID - you'll need it as <code className="bg-muted px-1 py-0.5 rounded text-xs">WHATSAPP_PHONE_NUMBER_ID</code></li>
                  </ol>
                  <div className="bg-muted p-3 rounded text-xs font-mono mt-2">
                    Example: 123456789012345
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step4">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 4</Badge>
                    <span>Generate Permanent Access Token</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>In the same "API Setup" section, find <strong>"Temporary access token"</strong></li>
                    <li>Click <strong>"Generate Token"</strong> to create a temporary token (valid for 24 hours)</li>
                    <li>For production, click <strong>"System Users"</strong> in the left sidebar</li>
                    <li>Create a new system user with admin permissions</li>
                    <li>Generate a permanent token for this system user</li>
                    <li>Select permissions: <strong>whatsapp_business_messaging</strong> and <strong>whatsapp_business_management</strong></li>
                    <li>Copy this token - you'll need it as <code className="bg-muted px-1 py-0.5 rounded text-xs">WHATSAPP_ACCESS_TOKEN</code></li>
                  </ol>
                  <Alert className="mt-3">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Security:</strong> Never share your access token publicly. Store it securely as an environment secret.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step5">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 5</Badge>
                    <span>Add Credentials to SmartInvoice</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Close this guide and click the <strong>"Connect"</strong> button</li>
                    <li>Enter your Phone Number ID from Step 3</li>
                    <li>Enter your Access Token from Step 4</li>
                    <li>Click <strong>"Connect"</strong> to save your credentials</li>
                    <li>The integration will be activated immediately</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-3">
                    <p className="text-sm font-medium mb-2">What you'll need:</p>
                    <div className="space-y-1 text-xs font-mono">
                      <div>• Phone Number ID (from Step 3)</div>
                      <div>• Access Token (from Step 4)</div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step6">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 6</Badge>
                    <span>Test Your Integration</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Go to <strong>Settings → Payment Reminders</strong></li>
                    <li>Create a payment reminder rule with WhatsApp enabled</li>
                    <li>Create a test invoice with a due date that triggers the rule</li>
                    <li>Add your phone number to the test client (use international format: +1234567890)</li>
                    <li>Wait for the scheduled reminder or manually trigger it</li>
                    <li>You should receive a WhatsApp message</li>
                  </ol>
                  <Alert className="mt-3">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Tip:</strong> During development with Meta's test number, you can only send messages to numbers you've added in the WhatsApp Business account settings.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <div className="mt-6 p-4 bg-muted rounded-lg space-y-2">
              <h4 className="font-medium text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Need Help?
              </h4>
              <ul className="text-xs space-y-1 text-muted-foreground">
                <li>• <a href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Official WhatsApp Cloud API Documentation</a></li>
                <li>• <a href="https://developers.facebook.com/docs/whatsapp/cloud-api/overview" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">WhatsApp Cloud API Overview</a></li>
                <li>• <a href="https://business.facebook.com/wa/manage/phone-numbers/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Manage WhatsApp Phone Numbers</a></li>
              </ul>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsWhatsAppGuideOpen(false)}
              data-testid="button-close-guide"
            >
              Close Guide
            </Button>
            <Button 
              onClick={() => {
                setIsWhatsAppGuideOpen(false);
                handleOpenIntegrationDialog("whatsapp");
              }}
              data-testid="button-connect-from-guide"
            >
              Connect WhatsApp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Integration Configuration Dialog */}
      <Dialog open={isIntegrationDialogOpen} onOpenChange={setIsIntegrationDialogOpen}>
        <DialogContent data-testid="dialog-integration-config" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Configure {selectedProvider.charAt(0).toUpperCase() + selectedProvider.slice(1)}
            </DialogTitle>
            <DialogDescription>
              {selectedProvider === "whatsapp" ? (
                <>
                  Enter your WhatsApp Business API credentials. Need help getting these? 
                  <a 
                    href="#whatsapp-setup-guide" 
                    className="text-primary hover:underline ml-1"
                    onClick={(e) => {
                      e.preventDefault();
                      setIsIntegrationDialogOpen(false);
                      setTimeout(() => {
                        document.getElementById('whatsapp-setup-guide')?.scrollIntoView({ behavior: 'smooth' });
                      }, 100);
                    }}
                  >
                    View setup guide below
                  </a>
                </>
              ) : (
                `Enter your API credentials to connect ${selectedProvider}`
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveIntegration}>
            <div className="space-y-4 py-4">
              {selectedProvider === "whatsapp" ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="phoneNumberId">Phone Number ID</Label>
                    <Input
                      id="phoneNumberId"
                      data-testid="input-phone-number-id"
                      placeholder="Enter your WhatsApp Phone Number ID"
                      value={integrationConfig.phoneNumberId}
                      onChange={(e) =>
                        setIntegrationConfig({ ...integrationConfig, phoneNumberId: e.target.value })
                      }
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Find this in Meta for Developers → WhatsApp → API Setup
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="accessToken">Access Token</Label>
                    <Input
                      id="accessToken"
                      type="password"
                      data-testid="input-access-token"
                      placeholder="Enter your permanent access token"
                      value={integrationConfig.accessToken}
                      onChange={(e) =>
                        setIntegrationConfig({ ...integrationConfig, accessToken: e.target.value })
                      }
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Generate a permanent token with whatsapp_business_messaging permissions
                    </p>
                  </div>
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Note:</strong> These credentials will be stored securely and used to send WhatsApp messages via payment reminders.
                    </AlertDescription>
                  </Alert>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="apiKey">API Key</Label>
                    <Input
                      id="apiKey"
                      data-testid="input-api-key"
                      placeholder="Enter your API key"
                      value={integrationConfig.apiKey}
                      onChange={(e) =>
                        setIntegrationConfig({ ...integrationConfig, apiKey: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="apiSecret">API Secret</Label>
                    <Input
                      id="apiSecret"
                      type="password"
                      data-testid="input-api-secret"
                      placeholder="Enter your API secret"
                      value={integrationConfig.apiSecret}
                      onChange={(e) =>
                        setIntegrationConfig({ ...integrationConfig, apiSecret: e.target.value })
                      }
                      required
                    />
                  </div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsIntegrationDialogOpen(false)}
                data-testid="button-cancel-integration"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={saveIntegrationMutation.isPending}
                data-testid="button-save-integration"
              >
                {saveIntegrationMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Connect"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
