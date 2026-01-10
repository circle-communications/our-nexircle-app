import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation, useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Save, Loader2, Eye, Palette, Type, Layout, Settings2, FileText, RotateCcw } from "lucide-react";

interface DocumentTemplate {
  id: string;
  name: string;
  type: "invoice" | "estimate";
  templateStyle: string;
  isDefault: boolean;
  primaryColor: string;
  secondaryColor: string | null;
  accentColor: string | null;
  fontFamily: string;
  fontSize: number;
  showLogo: boolean;
  logoPosition: string | null;
  showCompanyInfo: boolean;
  showQrCode: boolean;
  headerText: string | null;
  footerText: string | null;
  termsAndConditions: string | null;
  pageMarginTop: number | null;
  pageMarginBottom: number | null;
  pageMarginLeft: number | null;
  pageMarginRight: number | null;
  customLayout: string | null;
  headerLayout: string | null;
  itemTableStyle: string | null;
  showItemDescription: boolean | null;
  showItemQuantity: boolean | null;
  showItemRate: boolean | null;
  showTaxBreakdown: boolean | null;
  showPaymentInfo: boolean | null;
  showDueDate: boolean | null;
  showInvoiceNumber: boolean | null;
  numberPrefix: string | null;
  labelInvoiceNumber: string | null;
  labelDueDate: string | null;
  labelSubtotal: string | null;
  labelTax: string | null;
  labelTotal: string | null;
  labelAmountDue: string | null;
  createdAt: string;
  updatedAt: string;
}

const templateStyles = [
  { value: "classic", label: "Classic" },
  { value: "modern", label: "Modern" },
  { value: "minimalist", label: "Minimalist" },
  { value: "professional", label: "Professional" },
];

const headerLayouts = [
  { value: "logo-left", label: "Logo Left" },
  { value: "logo-center", label: "Logo Center" },
  { value: "logo-right", label: "Logo Right" },
  { value: "split", label: "Split Layout" },
];

const tableStyles = [
  { value: "bordered", label: "Bordered" },
  { value: "striped", label: "Striped" },
  { value: "minimal", label: "Minimal" },
  { value: "modern", label: "Modern Cards" },
];

const fontFamilies = [
  { value: "Segoe UI, sans-serif", label: "Segoe UI" },
  { value: "Arial, sans-serif", label: "Arial" },
  { value: "Helvetica, sans-serif", label: "Helvetica" },
  { value: "Times New Roman, serif", label: "Times New Roman" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "Roboto, sans-serif", label: "Roboto" },
  { value: "Inter, sans-serif", label: "Inter" },
];

const sampleInvoiceData = {
  invoiceNumber: "INV-20240115-001",
  invoiceDate: new Date().toLocaleDateString(),
  dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString(),
  client: {
    name: "Acme Corporation",
    company: "Acme Corp",
    email: "billing@acme.com",
    phone: "+1 (555) 123-4567",
    billingAddress: "123 Business Ave, Suite 100\nNew York, NY 10001",
  },
  items: [
    { name: "Web Development Services", description: "Custom website development including responsive design", quantity: 40, rate: 150, amount: 6000 },
    { name: "UI/UX Design", description: "User interface and experience design", quantity: 20, rate: 125, amount: 2500 },
    { name: "Server Setup", description: "Cloud infrastructure configuration", quantity: 8, rate: 200, amount: 1600 },
  ],
  subtotal: 10100,
  taxRate: 10,
  taxAmount: 1010,
  total: 11110,
  amountPaid: 2000,
  amountDue: 9110,
  currency: "$",
};

const defaultFormData = {
  name: "",
  type: "invoice" as "invoice" | "estimate",
  templateStyle: "classic",
  primaryColor: "#7c3aed",
  secondaryColor: "#333333",
  accentColor: "#666666",
  fontFamily: "Segoe UI, sans-serif",
  fontSize: 12,
  showLogo: true,
  logoPosition: "left",
  showCompanyInfo: true,
  showQrCode: true,
  headerText: "",
  footerText: "",
  termsAndConditions: "",
  pageMarginTop: 20,
  pageMarginBottom: 20,
  pageMarginLeft: 20,
  pageMarginRight: 20,
  isDefault: false,
  headerLayout: "logo-left",
  itemTableStyle: "bordered",
  showItemDescription: true,
  showItemQuantity: true,
  showItemRate: true,
  showTaxBreakdown: true,
  showPaymentInfo: true,
  showDueDate: true,
  showInvoiceNumber: true,
  numberPrefix: "",
  labelInvoiceNumber: "Invoice #",
  labelDueDate: "Due Date",
  labelSubtotal: "Subtotal",
  labelTax: "Tax",
  labelTotal: "Total",
  labelAmountDue: "Amount Due",
};

export default function TemplateVisualEditor() {
  const [, setLocation] = useLocation();
  const params = useParams<{ id?: string }>();
  const { toast } = useToast();
  const isEditing = !!params.id;

  const [formData, setFormData] = useState(defaultFormData);

  const { data: template, isLoading: loadingTemplate } = useQuery<DocumentTemplate>({
    queryKey: [`/api/document-templates/${params.id}`],
    enabled: isEditing,
  });

  useEffect(() => {
    if (template) {
      setFormData({
        name: template.name,
        type: template.type,
        templateStyle: template.templateStyle || "classic",
        primaryColor: template.primaryColor,
        secondaryColor: template.secondaryColor || "#333333",
        accentColor: template.accentColor || "#666666",
        fontFamily: template.fontFamily,
        fontSize: template.fontSize,
        showLogo: template.showLogo,
        logoPosition: template.logoPosition || "left",
        showCompanyInfo: template.showCompanyInfo,
        showQrCode: template.showQrCode,
        headerText: template.headerText || "",
        footerText: template.footerText || "",
        termsAndConditions: template.termsAndConditions || "",
        pageMarginTop: template.pageMarginTop || 20,
        pageMarginBottom: template.pageMarginBottom || 20,
        pageMarginLeft: template.pageMarginLeft || 20,
        pageMarginRight: template.pageMarginRight || 20,
        isDefault: template.isDefault,
        headerLayout: template.headerLayout || "logo-left",
        itemTableStyle: template.itemTableStyle || "bordered",
        showItemDescription: template.showItemDescription ?? true,
        showItemQuantity: template.showItemQuantity ?? true,
        showItemRate: template.showItemRate ?? true,
        showTaxBreakdown: template.showTaxBreakdown ?? true,
        showPaymentInfo: template.showPaymentInfo ?? true,
        showDueDate: template.showDueDate ?? true,
        showInvoiceNumber: template.showInvoiceNumber ?? true,
        numberPrefix: template.numberPrefix || "",
        labelInvoiceNumber: template.labelInvoiceNumber || "Invoice #",
        labelDueDate: template.labelDueDate || "Due Date",
        labelSubtotal: template.labelSubtotal || "Subtotal",
        labelTax: template.labelTax || "Tax",
        labelTotal: template.labelTotal || "Total",
        labelAmountDue: template.labelAmountDue || "Amount Due",
      });
    }
  }, [template]);

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await apiRequest("POST", "/api/document-templates", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Success", description: "Template created successfully" });
      setLocation("/invoices/templates");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create template", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await apiRequest("PUT", `/api/document-templates/${params.id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Success", description: "Template updated successfully" });
      setLocation("/invoices/templates");
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update template", variant: "destructive" });
    },
  });

  const handleSave = () => {
    if (!formData.name.trim()) {
      toast({ title: "Error", description: "Template name is required", variant: "destructive" });
      return;
    }
    if (isEditing) {
      updateMutation.mutate(formData);
    } else {
      createMutation.mutate(formData);
    }
  };

  const resetToDefaults = () => {
    setFormData({
      ...defaultFormData,
      name: formData.name,
      type: formData.type,
    });
    toast({ title: "Reset", description: "Template settings reset to defaults" });
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const previewHtml = useMemo(() => {
    return generatePreviewHtml(formData, sampleInvoiceData);
  }, [formData]);

  if (isEditing && loadingTemplate) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen">
      <header className="flex items-center justify-between gap-4 p-4 border-b bg-background shrink-0">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/invoices/templates")} data-testid="button-back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold">
              {isEditing ? "Edit Template" : "Create Template"}
            </h1>
            <p className="text-sm text-muted-foreground">
              Customize your invoice template with live preview
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={resetToDefaults} data-testid="button-reset">
            <RotateCcw className="h-4 w-4 mr-2" />
            Reset
          </Button>
          <Button onClick={handleSave} disabled={isSaving} data-testid="button-save">
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" />
                Save Template
              </>
            )}
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-80 border-r bg-muted/30 shrink-0">
          <ScrollArea className="h-full">
            <div className="p-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Template Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="My Custom Template"
                  data-testid="input-template-name"
                />
              </div>

              <Tabs defaultValue="style" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="style" className="text-xs px-2">
                    <Palette className="h-4 w-4" />
                  </TabsTrigger>
                  <TabsTrigger value="layout" className="text-xs px-2">
                    <Layout className="h-4 w-4" />
                  </TabsTrigger>
                  <TabsTrigger value="content" className="text-xs px-2">
                    <FileText className="h-4 w-4" />
                  </TabsTrigger>
                  <TabsTrigger value="labels" className="text-xs px-2">
                    <Type className="h-4 w-4" />
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="style" className="space-y-4 mt-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Template Style</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label>Style Preset</Label>
                        <Select
                          value={formData.templateStyle}
                          onValueChange={(value) => setFormData({ ...formData, templateStyle: value })}
                        >
                          <SelectTrigger data-testid="select-style">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {templateStyles.map((style) => (
                              <SelectItem key={style.value} value={style.value}>
                                {style.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Colors</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label>Primary</Label>
                        <div className="flex gap-2">
                          <Input
                            type="color"
                            value={formData.primaryColor}
                            onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                            className="w-12 h-9 p-1 cursor-pointer"
                            data-testid="input-primary-color"
                          />
                          <Input
                            value={formData.primaryColor}
                            onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                            className="flex-1 font-mono text-xs"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Secondary</Label>
                        <div className="flex gap-2">
                          <Input
                            type="color"
                            value={formData.secondaryColor}
                            onChange={(e) => setFormData({ ...formData, secondaryColor: e.target.value })}
                            className="w-12 h-9 p-1 cursor-pointer"
                            data-testid="input-secondary-color"
                          />
                          <Input
                            value={formData.secondaryColor}
                            onChange={(e) => setFormData({ ...formData, secondaryColor: e.target.value })}
                            className="flex-1 font-mono text-xs"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Accent</Label>
                        <div className="flex gap-2">
                          <Input
                            type="color"
                            value={formData.accentColor}
                            onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                            className="w-12 h-9 p-1 cursor-pointer"
                            data-testid="input-accent-color"
                          />
                          <Input
                            value={formData.accentColor}
                            onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                            className="flex-1 font-mono text-xs"
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Typography</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label>Font Family</Label>
                        <Select
                          value={formData.fontFamily}
                          onValueChange={(value) => setFormData({ ...formData, fontFamily: value })}
                        >
                          <SelectTrigger data-testid="select-font">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {fontFamilies.map((font) => (
                              <SelectItem key={font.value} value={font.value}>
                                {font.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Font Size: {formData.fontSize}px</Label>
                        <Input
                          type="range"
                          min={10}
                          max={16}
                          value={formData.fontSize}
                          onChange={(e) => setFormData({ ...formData, fontSize: parseInt(e.target.value) })}
                          className="w-full"
                          data-testid="input-font-size"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="layout" className="space-y-4 mt-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Header Layout</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label>Header Style</Label>
                        <Select
                          value={formData.headerLayout}
                          onValueChange={(value) => setFormData({ ...formData, headerLayout: value })}
                        >
                          <SelectTrigger data-testid="select-header-layout">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {headerLayouts.map((layout) => (
                              <SelectItem key={layout.value} value={layout.value}>
                                {layout.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Table Style</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label>Item Table Style</Label>
                        <Select
                          value={formData.itemTableStyle}
                          onValueChange={(value) => setFormData({ ...formData, itemTableStyle: value })}
                        >
                          <SelectTrigger data-testid="select-table-style">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {tableStyles.map((style) => (
                              <SelectItem key={style.value} value={style.value}>
                                {style.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Page Margins</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Top</Label>
                          <Input
                            type="number"
                            min={0}
                            max={50}
                            value={formData.pageMarginTop}
                            onChange={(e) => setFormData({ ...formData, pageMarginTop: parseInt(e.target.value) || 0 })}
                            className="h-8"
                            data-testid="input-margin-top"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Bottom</Label>
                          <Input
                            type="number"
                            min={0}
                            max={50}
                            value={formData.pageMarginBottom}
                            onChange={(e) => setFormData({ ...formData, pageMarginBottom: parseInt(e.target.value) || 0 })}
                            className="h-8"
                            data-testid="input-margin-bottom"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Left</Label>
                          <Input
                            type="number"
                            min={0}
                            max={50}
                            value={formData.pageMarginLeft}
                            onChange={(e) => setFormData({ ...formData, pageMarginLeft: parseInt(e.target.value) || 0 })}
                            className="h-8"
                            data-testid="input-margin-left"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Right</Label>
                          <Input
                            type="number"
                            min={0}
                            max={50}
                            value={formData.pageMarginRight}
                            onChange={(e) => setFormData({ ...formData, pageMarginRight: parseInt(e.target.value) || 0 })}
                            className="h-8"
                            data-testid="input-margin-right"
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Visibility</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Show Logo</Label>
                        <Switch
                          checked={formData.showLogo}
                          onCheckedChange={(checked) => setFormData({ ...formData, showLogo: checked })}
                          data-testid="switch-logo"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Company Info</Label>
                        <Switch
                          checked={formData.showCompanyInfo}
                          onCheckedChange={(checked) => setFormData({ ...formData, showCompanyInfo: checked })}
                          data-testid="switch-company-info"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">QR Code</Label>
                        <Switch
                          checked={formData.showQrCode}
                          onCheckedChange={(checked) => setFormData({ ...formData, showQrCode: checked })}
                          data-testid="switch-qr"
                        />
                      </div>
                      <Separator />
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Invoice Number</Label>
                        <Switch
                          checked={formData.showInvoiceNumber}
                          onCheckedChange={(checked) => setFormData({ ...formData, showInvoiceNumber: checked })}
                          data-testid="switch-invoice-number"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Due Date</Label>
                        <Switch
                          checked={formData.showDueDate}
                          onCheckedChange={(checked) => setFormData({ ...formData, showDueDate: checked })}
                          data-testid="switch-due-date"
                        />
                      </div>
                      <Separator />
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Item Description</Label>
                        <Switch
                          checked={formData.showItemDescription}
                          onCheckedChange={(checked) => setFormData({ ...formData, showItemDescription: checked })}
                          data-testid="switch-item-desc"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Quantity Column</Label>
                        <Switch
                          checked={formData.showItemQuantity}
                          onCheckedChange={(checked) => setFormData({ ...formData, showItemQuantity: checked })}
                          data-testid="switch-quantity"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Rate Column</Label>
                        <Switch
                          checked={formData.showItemRate}
                          onCheckedChange={(checked) => setFormData({ ...formData, showItemRate: checked })}
                          data-testid="switch-rate"
                        />
                      </div>
                      <Separator />
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Tax Breakdown</Label>
                        <Switch
                          checked={formData.showTaxBreakdown}
                          onCheckedChange={(checked) => setFormData({ ...formData, showTaxBreakdown: checked })}
                          data-testid="switch-tax"
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <Label className="text-sm">Payment Info</Label>
                        <Switch
                          checked={formData.showPaymentInfo}
                          onCheckedChange={(checked) => setFormData({ ...formData, showPaymentInfo: checked })}
                          data-testid="switch-payment-info"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="content" className="space-y-4 mt-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Header & Footer</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <Label>Header Text</Label>
                        <Input
                          value={formData.headerText}
                          onChange={(e) => setFormData({ ...formData, headerText: e.target.value })}
                          placeholder="Optional header text"
                          data-testid="input-header-text"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Footer Text</Label>
                        <Input
                          value={formData.footerText}
                          onChange={(e) => setFormData({ ...formData, footerText: e.target.value })}
                          placeholder="Thank you for your business!"
                          data-testid="input-footer-text"
                        />
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Terms & Conditions</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Textarea
                        value={formData.termsAndConditions}
                        onChange={(e) => setFormData({ ...formData, termsAndConditions: e.target.value })}
                        placeholder="Enter default terms and conditions..."
                        rows={4}
                        data-testid="input-terms"
                      />
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Number Prefix</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <Label>Invoice Number Prefix</Label>
                        <Input
                          value={formData.numberPrefix}
                          onChange={(e) => setFormData({ ...formData, numberPrefix: e.target.value })}
                          placeholder="e.g., INV-"
                          data-testid="input-prefix"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>

                <TabsContent value="labels" className="space-y-4 mt-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm">Custom Labels</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="space-y-2">
                        <Label className="text-xs">Invoice Number Label</Label>
                        <Input
                          value={formData.labelInvoiceNumber}
                          onChange={(e) => setFormData({ ...formData, labelInvoiceNumber: e.target.value })}
                          className="h-8"
                          data-testid="input-label-invoice"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">Due Date Label</Label>
                        <Input
                          value={formData.labelDueDate}
                          onChange={(e) => setFormData({ ...formData, labelDueDate: e.target.value })}
                          className="h-8"
                          data-testid="input-label-due-date"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">Subtotal Label</Label>
                        <Input
                          value={formData.labelSubtotal}
                          onChange={(e) => setFormData({ ...formData, labelSubtotal: e.target.value })}
                          className="h-8"
                          data-testid="input-label-subtotal"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">Tax Label</Label>
                        <Input
                          value={formData.labelTax}
                          onChange={(e) => setFormData({ ...formData, labelTax: e.target.value })}
                          className="h-8"
                          data-testid="input-label-tax"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">Total Label</Label>
                        <Input
                          value={formData.labelTotal}
                          onChange={(e) => setFormData({ ...formData, labelTotal: e.target.value })}
                          className="h-8"
                          data-testid="input-label-total"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs">Amount Due Label</Label>
                        <Input
                          value={formData.labelAmountDue}
                          onChange={(e) => setFormData({ ...formData, labelAmountDue: e.target.value })}
                          className="h-8"
                          data-testid="input-label-amount-due"
                        />
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </div>
          </ScrollArea>
        </div>

        <div className="flex-1 bg-muted/50 overflow-auto p-8">
          <div className="flex items-center gap-2 mb-4">
            <Eye className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Live Preview</span>
          </div>
          <div 
            className="bg-white shadow-lg rounded-lg mx-auto"
            style={{ 
              maxWidth: "210mm",
              minHeight: "297mm",
            }}
          >
            <div
              dangerouslySetInnerHTML={{ __html: previewHtml }}
              className="invoice-preview"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function generatePreviewHtml(formData: typeof defaultFormData, invoice: typeof sampleInvoiceData): string {
  const {
    primaryColor,
    secondaryColor,
    accentColor,
    fontFamily,
    fontSize,
    templateStyle,
    headerLayout,
    itemTableStyle,
    showLogo,
    showCompanyInfo,
    showQrCode,
    showInvoiceNumber,
    showDueDate,
    showItemDescription,
    showItemQuantity,
    showItemRate,
    showTaxBreakdown,
    showPaymentInfo,
    headerText,
    footerText,
    pageMarginTop,
    pageMarginBottom,
    pageMarginLeft,
    pageMarginRight,
    labelInvoiceNumber,
    labelDueDate,
    labelSubtotal,
    labelTax,
    labelTotal,
    labelAmountDue,
  } = formData;

  const getHeaderStyle = () => {
    switch (headerLayout) {
      case "logo-center":
        return "text-align: center;";
      case "logo-right":
        return "text-align: right;";
      case "split":
        return "display: flex; justify-content: space-between; align-items: flex-start;";
      default:
        return "display: flex; justify-content: space-between; align-items: flex-start;";
    }
  };

  const getTableStyle = () => {
    switch (itemTableStyle) {
      case "striped":
        return `
          .items-table tr:nth-child(even) { background-color: #f9fafb; }
          .items-table td { border: none; border-bottom: 1px solid #e5e7eb; }
        `;
      case "minimal":
        return `
          .items-table th { background: none; border-bottom: 2px solid ${primaryColor}; }
          .items-table td { border: none; border-bottom: 1px solid #e5e7eb; }
        `;
      case "modern":
        return `
          .items-table { border-collapse: separate; border-spacing: 0 8px; }
          .items-table th { background: none; }
          .items-table tr { background: #f9fafb; }
          .items-table td { border: none; padding: 12px 8px; }
          .items-table td:first-child { border-radius: 8px 0 0 8px; }
          .items-table td:last-child { border-radius: 0 8px 8px 0; }
        `;
      default:
        return `
          .items-table th { background-color: ${primaryColor}15; }
          .items-table td { border-bottom: 1px solid #e5e7eb; }
        `;
    }
  };

  const getTemplateAccent = () => {
    switch (templateStyle) {
      case "modern":
        return `
          .header-bar { background: linear-gradient(135deg, ${primaryColor}, ${primaryColor}dd); color: white; padding: 24px; margin: -${pageMarginTop}px -${pageMarginRight}px ${pageMarginTop}px -${pageMarginLeft}px; }
          .header-bar .company-name { color: white; }
        `;
      case "minimalist":
        return `
          .header { border-bottom: 1px solid #e5e7eb; padding-bottom: 20px; }
        `;
      case "professional":
        return `
          .header { border-left: 4px solid ${primaryColor}; padding-left: 16px; }
        `;
      default:
        return `
          .header { border-bottom: 3px solid ${primaryColor}; padding-bottom: 20px; }
        `;
    }
  };

  return `
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body {
        font-family: ${fontFamily};
        font-size: ${fontSize}px;
        color: ${secondaryColor};
        line-height: 1.6;
      }
      .container {
        padding: ${pageMarginTop}px ${pageMarginRight}px ${pageMarginBottom}px ${pageMarginLeft}px;
      }
      .header {
        ${getHeaderStyle()}
        margin-bottom: 30px;
      }
      ${getTemplateAccent()}
      .company-name {
        font-size: 24px;
        font-weight: bold;
        color: ${primaryColor};
        margin-bottom: 4px;
      }
      .company-details {
        font-size: 11px;
        color: ${accentColor};
      }
      .document-title {
        font-size: 32px;
        font-weight: bold;
        color: ${primaryColor};
        text-transform: uppercase;
        letter-spacing: 2px;
      }
      .document-info {
        font-size: 11px;
        color: ${accentColor};
        text-align: right;
      }
      .document-info strong {
        color: ${secondaryColor};
      }
      .parties {
        display: flex;
        justify-content: space-between;
        margin-bottom: 30px;
      }
      .party-section {
        flex: 1;
        max-width: 45%;
      }
      .party-label {
        font-size: 10px;
        font-weight: bold;
        color: ${accentColor};
        text-transform: uppercase;
        letter-spacing: 1px;
        margin-bottom: 8px;
      }
      .party-name {
        font-size: 14px;
        font-weight: bold;
        color: ${secondaryColor};
        margin-bottom: 4px;
      }
      .party-details {
        font-size: 11px;
        color: ${accentColor};
      }
      .items-table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 24px;
      }
      .items-table th {
        padding: 10px 8px;
        text-align: left;
        font-size: 10px;
        font-weight: 600;
        color: ${secondaryColor};
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }
      .items-table td {
        padding: 10px 8px;
        font-size: 11px;
      }
      .items-table .number {
        text-align: right;
      }
      .item-name {
        font-weight: 600;
        color: ${secondaryColor};
      }
      .item-description {
        font-size: 10px;
        color: ${accentColor};
        margin-top: 2px;
      }
      ${getTableStyle()}
      .totals-section {
        display: flex;
        justify-content: flex-end;
        margin-bottom: 24px;
      }
      .totals {
        width: 280px;
      }
      .total-row {
        display: flex;
        justify-content: space-between;
        padding: 8px 12px;
        font-size: 12px;
      }
      .total-row.grand-total {
        background-color: ${primaryColor};
        color: white;
        font-weight: bold;
        font-size: 14px;
        border-radius: 4px;
        margin-top: 8px;
      }
      .total-row.amount-due {
        background-color: #dc2626;
        color: white;
        font-weight: bold;
        border-radius: 4px;
        margin-top: 4px;
      }
      .footer-section {
        margin-top: 32px;
        padding-top: 16px;
        border-top: 1px solid #e5e7eb;
        font-size: 11px;
        color: ${accentColor};
      }
      .qr-placeholder {
        width: 80px;
        height: 80px;
        background: #f3f4f6;
        border: 1px dashed #d1d5db;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 9px;
        color: #9ca3af;
        border-radius: 4px;
      }
      .logo-placeholder {
        width: 120px;
        height: 50px;
        background: #f3f4f6;
        border: 1px dashed #d1d5db;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 10px;
        color: #9ca3af;
        border-radius: 4px;
        margin-bottom: 12px;
      }
    </style>
    <div class="container">
      ${templateStyle === "modern" ? `<div class="header-bar">` : ""}
      <div class="header">
        <div class="company-section">
          ${showLogo ? `<div class="logo-placeholder">Logo</div>` : ""}
          ${showCompanyInfo ? `
            <div class="company-name">Your Company Name</div>
            <div class="company-details">
              123 Business Street<br>
              City, State 12345<br>
              contact@company.com
            </div>
          ` : ""}
        </div>
        <div class="document-section">
          <div class="document-title">Invoice</div>
          <div class="document-info">
            ${showInvoiceNumber ? `<div><strong>${labelInvoiceNumber}</strong> ${invoice.invoiceNumber}</div>` : ""}
            <div><strong>Date:</strong> ${invoice.invoiceDate}</div>
            ${showDueDate ? `<div><strong>${labelDueDate}:</strong> ${invoice.dueDate}</div>` : ""}
          </div>
        </div>
      </div>
      ${templateStyle === "modern" ? `</div>` : ""}

      ${headerText ? `<div style="margin-bottom: 20px; color: ${accentColor}; font-size: 12px;">${headerText}</div>` : ""}

      <div class="parties">
        <div class="party-section">
          <div class="party-label">Bill To</div>
          <div class="party-name">${invoice.client.name}</div>
          <div class="party-details">
            ${invoice.client.company}<br>
            ${invoice.client.email}<br>
            ${invoice.client.phone}
          </div>
        </div>
      </div>

      <table class="items-table">
        <thead>
          <tr>
            <th>Item</th>
            ${showItemQuantity ? `<th class="number">Qty</th>` : ""}
            ${showItemRate ? `<th class="number">Rate</th>` : ""}
            <th class="number">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${invoice.items.map(item => `
            <tr>
              <td>
                <div class="item-name">${item.name}</div>
                ${showItemDescription && item.description ? `<div class="item-description">${item.description}</div>` : ""}
              </td>
              ${showItemQuantity ? `<td class="number">${item.quantity}</td>` : ""}
              ${showItemRate ? `<td class="number">${invoice.currency}${item.rate.toFixed(2)}</td>` : ""}
              <td class="number">${invoice.currency}${item.amount.toFixed(2)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      <div class="totals-section">
        <div class="totals">
          <div class="total-row">
            <span>${labelSubtotal}</span>
            <span>${invoice.currency}${invoice.subtotal.toFixed(2)}</span>
          </div>
          ${showTaxBreakdown ? `
            <div class="total-row">
              <span>${labelTax} (${invoice.taxRate}%)</span>
              <span>${invoice.currency}${invoice.taxAmount.toFixed(2)}</span>
            </div>
          ` : ""}
          <div class="total-row grand-total">
            <span>${labelTotal}</span>
            <span>${invoice.currency}${invoice.total.toFixed(2)}</span>
          </div>
          ${showPaymentInfo ? `
            <div class="total-row">
              <span>Amount Paid</span>
              <span>-${invoice.currency}${invoice.amountPaid.toFixed(2)}</span>
            </div>
            <div class="total-row amount-due">
              <span>${labelAmountDue}</span>
              <span>${invoice.currency}${invoice.amountDue.toFixed(2)}</span>
            </div>
          ` : ""}
        </div>
      </div>

      <div class="footer-section" style="display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          ${footerText ? `<p>${footerText}</p>` : "<p>Thank you for your business!</p>"}
        </div>
        ${showQrCode ? `<div class="qr-placeholder">QR Code</div>` : ""}
      </div>
    </div>
  `;
}
