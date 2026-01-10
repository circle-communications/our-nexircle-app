import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowLeft, Plus, Palette, FileText, Loader2, Star, Trash2, Edit, Eye, Check, PenTool } from "lucide-react";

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
  createdAt: string;
  updatedAt: string;
}

const templateStyles = [
  { value: "classic", label: "Classic" },
  { value: "modern", label: "Modern" },
  { value: "minimal", label: "Minimal" },
  { value: "professional", label: "Professional" },
];

const fontFamilies = [
  { value: "Segoe UI, sans-serif", label: "Segoe UI" },
  { value: "Arial, sans-serif", label: "Arial" },
  { value: "Helvetica, sans-serif", label: "Helvetica" },
  { value: "Times New Roman, serif", label: "Times New Roman" },
  { value: "Georgia, serif", label: "Georgia" },
  { value: "Roboto, sans-serif", label: "Roboto" },
];

export default function InvoiceTemplates() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<DocumentTemplate | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<DocumentTemplate | null>(null);

  const [formData, setFormData] = useState({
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
  });

  const { data: templates, isLoading } = useQuery<DocumentTemplate[]>({
    queryKey: ["/api/document-templates"],
  });

  const invoiceTemplates = templates?.filter((t) => t.type === "invoice") || [];

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await apiRequest("POST", "/api/document-templates", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Success", description: "Template created successfully" });
      setIsDialogOpen(false);
      resetForm();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create template", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const response = await apiRequest("PUT", `/api/document-templates/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Success", description: "Template updated successfully" });
      setIsDialogOpen(false);
      setEditingTemplate(null);
      resetForm();
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update template", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/document-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Success", description: "Template deleted successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete template", variant: "destructive" });
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("PUT", `/api/document-templates/${id}`, { isDefault: true });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ title: "Success", description: "Default template updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to set default template", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      name: "",
      type: "invoice",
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
    });
  };

  const handleEdit = (template: DocumentTemplate) => {
    setEditingTemplate(template);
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
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name) {
      toast({ title: "Error", description: "Template name is required", variant: "destructive" });
      return;
    }

    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getStylePreviewColor = (style: string) => {
    switch (style) {
      case "modern": return "from-blue-500 to-purple-500";
      case "minimal": return "from-gray-400 to-gray-500";
      case "professional": return "from-green-600 to-teal-600";
      default: return "from-violet-500 to-purple-600";
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/invoices")} data-testid="button-back">
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">Invoice Templates</h1>
            <p className="text-muted-foreground">Customize your invoice appearance</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={() => setLocation("/invoices/templates/new")} data-testid="button-new-template">
            <PenTool className="h-4 w-4 mr-2" />
            Visual Editor
          </Button>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) {
              setEditingTemplate(null);
              resetForm();
            }
          }}>
            <DialogTrigger asChild>
              <Button variant="outline" data-testid="button-quick-create">
                <Plus className="h-4 w-4 mr-2" />
                Quick Create
              </Button>
            </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingTemplate ? "Edit Template" : "Create New Template"}</DialogTitle>
              <DialogDescription>
                Customize your invoice template appearance and settings
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">Template Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g., Professional Invoice"
                    data-testid="input-template-name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="templateStyle">Style</Label>
                  <Select
                    value={formData.templateStyle}
                    onValueChange={(value) => setFormData({ ...formData, templateStyle: value })}
                  >
                    <SelectTrigger data-testid="select-template-style">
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
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="primaryColor">Primary Color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="primaryColor"
                      type="color"
                      value={formData.primaryColor}
                      onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                      className="w-12 h-9 p-1 cursor-pointer"
                      data-testid="input-primary-color"
                    />
                    <Input
                      value={formData.primaryColor}
                      onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="secondaryColor">Secondary Color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="secondaryColor"
                      type="color"
                      value={formData.secondaryColor}
                      onChange={(e) => setFormData({ ...formData, secondaryColor: e.target.value })}
                      className="w-12 h-9 p-1 cursor-pointer"
                      data-testid="input-secondary-color"
                    />
                    <Input
                      value={formData.secondaryColor}
                      onChange={(e) => setFormData({ ...formData, secondaryColor: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="accentColor">Accent Color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="accentColor"
                      type="color"
                      value={formData.accentColor}
                      onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                      className="w-12 h-9 p-1 cursor-pointer"
                      data-testid="input-accent-color"
                    />
                    <Input
                      value={formData.accentColor}
                      onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fontFamily">Font Family</Label>
                  <Select
                    value={formData.fontFamily}
                    onValueChange={(value) => setFormData({ ...formData, fontFamily: value })}
                  >
                    <SelectTrigger data-testid="select-font-family">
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
                  <Label htmlFor="fontSize">Font Size (px)</Label>
                  <Input
                    id="fontSize"
                    type="number"
                    value={formData.fontSize}
                    onChange={(e) => setFormData({ ...formData, fontSize: parseInt(e.target.value) || 12 })}
                    min={8}
                    max={18}
                    data-testid="input-font-size"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <Label htmlFor="showLogo" className="cursor-pointer">Show Logo</Label>
                  <Switch
                    id="showLogo"
                    checked={formData.showLogo}
                    onCheckedChange={(checked) => setFormData({ ...formData, showLogo: checked })}
                    data-testid="switch-show-logo"
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <Label htmlFor="showCompanyInfo" className="cursor-pointer">Company Info</Label>
                  <Switch
                    id="showCompanyInfo"
                    checked={formData.showCompanyInfo}
                    onCheckedChange={(checked) => setFormData({ ...formData, showCompanyInfo: checked })}
                    data-testid="switch-show-company"
                  />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <Label htmlFor="showQrCode" className="cursor-pointer">Show QR Code</Label>
                  <Switch
                    id="showQrCode"
                    checked={formData.showQrCode}
                    onCheckedChange={(checked) => setFormData({ ...formData, showQrCode: checked })}
                    data-testid="switch-show-qr"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="logoPosition">Logo Position</Label>
                  <Select
                    value={formData.logoPosition}
                    onValueChange={(value) => setFormData({ ...formData, logoPosition: value })}
                  >
                    <SelectTrigger data-testid="select-logo-position">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="left">Left</SelectItem>
                      <SelectItem value="center">Center</SelectItem>
                      <SelectItem value="right">Right</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="headerText">Header Text</Label>
                <Input
                  id="headerText"
                  value={formData.headerText}
                  onChange={(e) => setFormData({ ...formData, headerText: e.target.value })}
                  placeholder="Optional header text..."
                  data-testid="input-header-text"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="footerText">Footer Text</Label>
                <Input
                  id="footerText"
                  value={formData.footerText}
                  onChange={(e) => setFormData({ ...formData, footerText: e.target.value })}
                  placeholder="Optional footer text..."
                  data-testid="input-footer-text"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="termsAndConditions">Terms and Conditions</Label>
                <Textarea
                  id="termsAndConditions"
                  value={formData.termsAndConditions}
                  onChange={(e) => setFormData({ ...formData, termsAndConditions: e.target.value })}
                  placeholder="Default terms and conditions for this template..."
                  rows={3}
                  data-testid="input-terms"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-2">
                  <Label htmlFor="marginTop">Margin Top</Label>
                  <Input
                    id="marginTop"
                    type="number"
                    value={formData.pageMarginTop}
                    onChange={(e) => setFormData({ ...formData, pageMarginTop: parseInt(e.target.value) || 20 })}
                    data-testid="input-margin-top"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="marginBottom">Margin Bottom</Label>
                  <Input
                    id="marginBottom"
                    type="number"
                    value={formData.pageMarginBottom}
                    onChange={(e) => setFormData({ ...formData, pageMarginBottom: parseInt(e.target.value) || 20 })}
                    data-testid="input-margin-bottom"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="marginLeft">Margin Left</Label>
                  <Input
                    id="marginLeft"
                    type="number"
                    value={formData.pageMarginLeft}
                    onChange={(e) => setFormData({ ...formData, pageMarginLeft: parseInt(e.target.value) || 20 })}
                    data-testid="input-margin-left"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="marginRight">Margin Right</Label>
                  <Input
                    id="marginRight"
                    type="number"
                    value={formData.pageMarginRight}
                    onChange={(e) => setFormData({ ...formData, pageMarginRight: parseInt(e.target.value) || 20 })}
                    data-testid="input-margin-right"
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)} data-testid="button-cancel">
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-save-template"
              >
                {(createMutation.isPending || updateMutation.isPending) ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : editingTemplate ? (
                  "Update Template"
                ) : (
                  "Create Template"
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
          </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : invoiceTemplates.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Palette className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Invoice Templates</h3>
            <p className="text-muted-foreground text-center mb-4">
              Create your first template to customize how your invoices look
            </p>
            <Button onClick={() => setLocation("/invoices/templates/new")} data-testid="button-create-first">
              <PenTool className="h-4 w-4 mr-2" />
              Create Template
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {invoiceTemplates.map((template) => (
            <Card key={template.id} className="overflow-hidden" data-testid={`template-card-${template.id}`}>
              <div
                className={`h-3 bg-gradient-to-r ${getStylePreviewColor(template.templateStyle)}`}
                style={{ backgroundColor: template.primaryColor }}
              />
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <CardTitle className="text-lg truncate">{template.name}</CardTitle>
                    <CardDescription className="capitalize">{template.templateStyle} Style</CardDescription>
                  </div>
                  {template.isDefault && (
                    <div className="flex items-center gap-1 text-yellow-600 bg-yellow-100 dark:bg-yellow-900/20 px-2 py-1 rounded-full text-xs flex-shrink-0">
                      <Star className="h-3 w-3 fill-current" />
                      Default
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <div
                    className="w-4 h-4 rounded-full border"
                    style={{ backgroundColor: template.primaryColor }}
                  />
                  <span className="truncate">{template.fontFamily.split(",")[0]}</span>
                  <span className="text-xs">({template.fontSize}px)</span>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                  {template.showLogo && (
                    <span className="bg-muted px-2 py-1 rounded">Logo</span>
                  )}
                  {template.showCompanyInfo && (
                    <span className="bg-muted px-2 py-1 rounded">Company Info</span>
                  )}
                  {template.showQrCode && (
                    <span className="bg-muted px-2 py-1 rounded">QR Code</span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t">
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setLocation(`/invoices/templates/${template.id}/edit`)}
                      title="Open in Visual Editor"
                      data-testid={`button-visual-edit-${template.id}`}
                    >
                      <PenTool className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEdit(template)}
                      title="Quick Edit"
                      data-testid={`button-edit-${template.id}`}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => deleteMutation.mutate(template.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-${template.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {!template.isDefault && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDefaultMutation.mutate(template.id)}
                      disabled={setDefaultMutation.isPending}
                      data-testid={`button-set-default-${template.id}`}
                    >
                      <Check className="h-4 w-4 mr-1" />
                      Set Default
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
