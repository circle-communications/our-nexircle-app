import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Plus, Trash2, Calculator } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { getCurrencySymbol } from "@/lib/currency";
import type { Client, Item, InsertEstimate, TaxConfiguration } from "@shared/schema";

interface LineItem {
  id: string;
  itemId: string;
  itemName: string;
  description: string;
  quantity: number;
  rate: number;
  discount: number;
  taxRate: number;
  amount: number;
}

export default function EstimateForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const estimateId = params.id;
  const isEditMode = !!estimateId;
  
  const templateId = new URLSearchParams(window.location.search).get("templateId");
  
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });
  
  const { data: template } = useQuery<any>({
    queryKey: ["/api/estimate-templates", templateId],
    queryFn: async () => {
      const response = await fetch(`/api/estimate-templates/${templateId}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch template");
      return response.json();
    },
    enabled: !!templateId && !isEditMode,
  });

  const { data: items = [] } = useQuery<Item[]>({
    queryKey: ["/api/items"],
  });

  const { data: taxConfigurations = [] } = useQuery<TaxConfiguration[]>({
    queryKey: ["/api/tax-configurations"],
  });

  const { data: defaultTaxConfig } = useQuery<TaxConfiguration | null>({
    queryKey: ["/api/tax-configurations/default"],
  });

  const { data: existingEstimate, isLoading: isLoadingEstimate } = useQuery<any>({
    queryKey: ["/api/estimates", estimateId],
    enabled: isEditMode,
  });

  const [selectedTaxConfigId, setSelectedTaxConfigId] = useState<string>("");

  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: "1", itemId: "", itemName: "", description: "", quantity: 1, rate: 0, discount: 0, taxRate: 0, amount: 0 },
  ]);

  const [formData, setFormData] = useState({
    clientId: "",
    estimateDate: new Date().toISOString().split("T")[0],
    validUntil: "",
    discount: 0,
    notes: "",
    terms: "",
    reference: "",
  });

  const { data: companySettings, isLoading: isLoadingSettings, error: settingsError } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencyCode = (companySettings as any)?.currency || "USD";
  const currencySymbol = getCurrencySymbol(currencyCode);

  useEffect(() => {
    if (existingEstimate && isEditMode) {
      setFormData({
        clientId: existingEstimate.clientId,
        estimateDate: existingEstimate.estimateDate ? new Date(existingEstimate.estimateDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
        validUntil: existingEstimate.validUntil ? new Date(existingEstimate.validUntil).toISOString().split("T")[0] : "",
        discount: parseFloat(existingEstimate.discount || "0"),
        notes: existingEstimate.notes || "",
        terms: existingEstimate.terms || "",
        reference: existingEstimate.reference || "",
      });
      
      if (existingEstimate.items && existingEstimate.items.length > 0) {
        setLineItems(existingEstimate.items.map((item: any, index: number) => ({
          id: item.id || String(index + 1),
          itemId: item.itemId || "",
          itemName: item.itemName || "",
          description: item.description || "",
          quantity: parseFloat(item.quantity || "1"),
          rate: parseFloat(item.rate || "0"),
          discount: parseFloat(item.discount || "0"),
          taxRate: parseFloat(item.taxRate || "0"),
          amount: parseFloat(item.amount || "0"),
        })));
      }
    }
  }, [existingEstimate, isEditMode]);

  // Set default tax configuration when it loads
  useEffect(() => {
    if (defaultTaxConfig && !isEditMode && !selectedTaxConfigId) {
      setSelectedTaxConfigId(defaultTaxConfig.id);
      const defaultRate = parseFloat(defaultTaxConfig.rate);
      setLineItems(prev => prev.map(item => ({
        ...item,
        taxRate: item.taxRate === 0 ? defaultRate : item.taxRate
      })));
    }
  }, [defaultTaxConfig, isEditMode, selectedTaxConfigId]);

  // Load template data when creating from template
  useEffect(() => {
    if (template && !isEditMode) {
      const validUntilDate = new Date();
      validUntilDate.setDate(validUntilDate.getDate() + (template.validityDays || 30));
      
      setFormData(prev => ({
        ...prev,
        validUntil: validUntilDate.toISOString().split("T")[0],
        notes: template.notes || prev.notes,
        terms: template.terms || prev.terms,
      }));
      
      if (template.lineItems && template.lineItems.length > 0) {
        const templateRate = parseFloat(template.taxRate) || 0;
        setLineItems(template.lineItems.map((item: any, index: number) => ({
          id: String(Date.now() + index),
          itemId: "",
          itemName: item.description || "",
          description: item.description || "",
          quantity: parseFloat(item.quantity) || 1,
          rate: parseFloat(item.rate) || 0,
          discount: 0,
          taxRate: templateRate,
          amount: parseFloat(item.amount) || 0,
        })));
      }
      
      toast({
        title: "Template loaded",
        description: `Using template: ${template.name}`,
      });
    }
  }, [template, isEditMode, toast]);

  // Get the current selected tax configuration
  const selectedTaxConfig = taxConfigurations.find(tc => tc.id === selectedTaxConfigId);
  const currentTaxRate = selectedTaxConfig ? parseFloat(selectedTaxConfig.rate) : 0;

  const addLineItem = () => {
    setLineItems([
      ...lineItems,
      { id: Date.now().toString(), itemId: "", itemName: "", description: "", quantity: 1, rate: 0, discount: 0, taxRate: currentTaxRate, amount: 0 },
    ]);
  };

  const removeLineItem = (id: string) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((item) => item.id !== id));
    }
  };

  const updateLineItem = (id: string, field: keyof LineItem, value: any) => {
    setLineItems(
      lineItems.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          
          if (field === "itemId" && value) {
            const selectedItem = items.find(i => i.id === value);
            if (selectedItem) {
              updated.itemName = selectedItem.name;
              updated.description = selectedItem.description || "";
              updated.rate = parseFloat(selectedItem.unitCost);
              const itemTaxRate = parseFloat(selectedItem.taxRate || "0");
              updated.taxRate = itemTaxRate > 0 ? itemTaxRate : currentTaxRate;
            }
          }
          
          const qty = updated.quantity || 0;
          const rate = updated.rate || 0;
          const discount = updated.discount || 0;
          const lineTotal = qty * rate;
          const discountAmount = lineTotal * (discount / 100);
          updated.amount = lineTotal - discountAmount;
          
          return updated;
        }
        return item;
      })
    );
  };

  // Apply selected tax rate to all line items
  const applyTaxRateToAll = () => {
    setLineItems(prev => prev.map(item => ({
      ...item,
      taxRate: currentTaxRate
    })));
  };

  // Handle tax configuration change
  const handleTaxConfigChange = (configId: string) => {
    setSelectedTaxConfigId(configId);
    const config = taxConfigurations.find(tc => tc.id === configId);
    if (config) {
      const newRate = parseFloat(config.rate);
      setLineItems(prev => prev.map(item => ({
        ...item,
        taxRate: newRate
      })));
    }
  };

  const subtotal = lineItems.reduce((sum, item) => {
    const lineTotal = item.quantity * item.rate;
    const discountAmount = lineTotal * (item.discount / 100);
    return sum + (lineTotal - discountAmount);
  }, 0);

  const discountAmount = (subtotal * formData.discount) / 100;
  const taxableAmount = subtotal - discountAmount;
  
  const taxAmount = lineItems.reduce((sum, item) => {
    const lineTotal = item.quantity * item.rate;
    const lineDiscountAmount = lineTotal * (item.discount / 100);
    const lineTaxable = lineTotal - lineDiscountAmount;
    return sum + (lineTaxable * (item.taxRate / 100));
  }, 0);
  
  const total = taxableAmount + taxAmount;

  const saveEstimateMutation = useMutation({
    mutationFn: async (data: any) => {
      if (isEditMode) {
        const response = await apiRequest("PUT", `/api/estimates/${estimateId}`, data);
        return response.json();
      } else {
        const response = await apiRequest("POST", "/api/estimates", data);
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Failed to create estimate");
        }
        return response.json();
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/estimates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimates/paginated"] });
      toast({
        title: isEditMode ? "Estimate updated" : "Estimate created",
        description: `Estimate ${data.estimateNumber} has been ${isEditMode ? "updated" : "created"} successfully.`,
      });
      setLocation("/estimates");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create estimate. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.clientId) {
      toast({
        title: "Error",
        description: "Please select a client",
        variant: "destructive",
      });
      return;
    }

    if (lineItems.length === 0 || lineItems.every(item => !item.itemName)) {
      toast({
        title: "Error",
        description: "Please add at least one line item",
        variant: "destructive",
      });
      return;
    }

    if (!isEditMode && (isLoadingSettings || !companySettings)) {
      toast({
        title: "Error",
        description: settingsError ? "Failed to load company settings. Please refresh the page." : "Loading company settings...",
        variant: "destructive",
      });
      return;
    }

    const estimateData: InsertEstimate = {
      clientId: formData.clientId,
      estimateNumber: "",
      estimateDate: new Date(formData.estimateDate),
      validUntil: new Date(formData.validUntil),
      status: "draft",
      subtotal: subtotal.toFixed(2),
      discount: discountAmount.toFixed(2),
      taxAmount: taxAmount.toFixed(2),
      total: total.toFixed(2),
      currency: isEditMode ? existingEstimate?.currency : ((companySettings as any)?.currency || "USD"),
      notes: formData.notes,
      terms: formData.terms,
      convertedToInvoiceId: null,
    };

    const estimateItems = lineItems
      .filter(item => item.itemName)
      .map(item => ({
        itemId: item.itemId || null,
        itemName: item.itemName,
        description: item.description,
        quantity: item.quantity.toFixed(2),
        rate: item.rate.toFixed(2),
        discount: item.discount.toFixed(2),
        taxRate: item.taxRate.toFixed(2),
        amount: item.amount.toFixed(2),
      }));

    saveEstimateMutation.mutate({
      ...estimateData,
      items: estimateItems,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/estimates">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">{isEditMode ? "Edit Estimate" : "New Estimate"}</h1>
          <p className="text-sm md:text-base text-muted-foreground">{isEditMode ? "Update estimate details" : "Create a new estimate for your client"}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Estimate Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="clientId">Client *</Label>
                    {isEditMode ? (
                      <Input 
                        value={isLoadingEstimate || !formData.clientId ? "Loading..." : (clients.find(c => c.id === formData.clientId)?.name || "Unknown Client")} 
                        disabled 
                        className="bg-muted" 
                        data-testid="input-client-readonly"
                      />
                    ) : (
                      <Select
                        value={formData.clientId || undefined}
                        onValueChange={(value) => setFormData({ ...formData, clientId: value })}
                      >
                        <SelectTrigger data-testid="select-client">
                          <SelectValue placeholder="Select client" />
                        </SelectTrigger>
                        <SelectContent>
                          {clients.map((client) => (
                            <SelectItem key={client.id} value={client.id}>
                              {client.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="estimateNumber">Estimate Number</Label>
                    <Input
                      id="estimateNumber"
                      value={isEditMode && existingEstimate ? existingEstimate.estimateNumber : "Auto-generated (YYYYMMDD-XXX)"}
                      readOnly
                      disabled
                      className="bg-muted"
                      data-testid="input-estimate-number"
                    />
                    {!isEditMode && (
                      <p className="text-xs text-muted-foreground">Estimate number will be automatically generated when you save</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="estimateDate">Estimate Date</Label>
                    <Input
                      id="estimateDate"
                      type="date"
                      value={formData.estimateDate}
                      onChange={(e) =>
                        setFormData({ ...formData, estimateDate: e.target.value })
                      }
                      data-testid="input-estimate-date"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="validUntil">Valid Until *</Label>
                    <Input
                      id="validUntil"
                      type="date"
                      value={formData.validUntil}
                      onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                      required
                      data-testid="input-valid-until"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="taxConfig">Tax Configuration</Label>
                    <div className="flex gap-2">
                      <Select
                        value={selectedTaxConfigId || "none"}
                        onValueChange={(value) => {
                          if (value === "none") {
                            setSelectedTaxConfigId("");
                          } else {
                            handleTaxConfigChange(value);
                          }
                        }}
                      >
                        <SelectTrigger data-testid="select-tax-config">
                          <SelectValue placeholder="Select tax configuration" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No tax / Manual entry</SelectItem>
                          {taxConfigurations.filter(tc => tc.isActive).map((config) => (
                            <SelectItem key={config.id} value={config.id}>
                              {config.name} ({config.rate}%)
                              {config.isDefault && " (Default)"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {selectedTaxConfig && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={applyTaxRateToAll}
                          className="whitespace-nowrap"
                          data-testid="button-apply-tax-all"
                        >
                          <Calculator className="w-4 h-4 mr-1" />
                          Apply to All
                        </Button>
                      )}
                    </div>
                    {selectedTaxConfig && (
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary" className="text-xs">
                          {selectedTaxConfig.region.replace("_", " ").toUpperCase()}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {selectedTaxConfig.taxCode}: {selectedTaxConfig.rate}%
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-end">
                    <div className="text-sm text-muted-foreground">
                      Currency: {(companySettings as any)?.currency || "USD"} (Change in Settings)
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Line Items</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {lineItems.map((lineItem) => (
                    <div key={lineItem.id} className="grid grid-cols-12 gap-2 items-start">
                      <div className="col-span-12 md:col-span-3">
                        <Label className="text-xs">Item</Label>
                        <Select
                          value={lineItem.itemId}
                          onValueChange={(value) => updateLineItem(lineItem.id, "itemId", value)}
                        >
                          <SelectTrigger data-testid={`select-item-${lineItem.id}`}>
                            <SelectValue placeholder="Select item" />
                          </SelectTrigger>
                          <SelectContent>
                            {items.map((item) => (
                              <SelectItem key={item.id} value={item.id}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-12 md:col-span-3">
                        <Label className="text-xs">Description</Label>
                        <Input
                          value={lineItem.description}
                          onChange={(e) => updateLineItem(lineItem.id, "description", e.target.value)}
                          placeholder="Description"
                          data-testid={`input-description-${lineItem.id}`}
                        />
                      </div>
                      <div className="col-span-4 md:col-span-1">
                        <Label className="text-xs">Qty</Label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={lineItem.quantity}
                          onChange={(e) => updateLineItem(lineItem.id, "quantity", parseFloat(e.target.value) || 0)}
                          data-testid={`input-quantity-${lineItem.id}`}
                        />
                      </div>
                      <div className="col-span-4 md:col-span-2">
                        <Label className="text-xs">Rate</Label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={lineItem.rate}
                          onChange={(e) => updateLineItem(lineItem.id, "rate", parseFloat(e.target.value) || 0)}
                          data-testid={`input-rate-${lineItem.id}`}
                        />
                      </div>
                      <div className="col-span-4 md:col-span-1">
                        <Label className="text-xs">Disc%</Label>
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={lineItem.discount}
                          onChange={(e) => updateLineItem(lineItem.id, "discount", parseFloat(e.target.value) || 0)}
                          data-testid={`input-discount-${lineItem.id}`}
                        />
                      </div>
                      <div className="col-span-4 md:col-span-1">
                        <Label className="text-xs">Tax%</Label>
                        <Input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={lineItem.taxRate}
                          onChange={(e) => updateLineItem(lineItem.id, "taxRate", parseFloat(e.target.value) || 0)}
                          data-testid={`input-tax-rate-${lineItem.id}`}
                        />
                      </div>
                      <div className="col-span-7 md:col-span-1">
                        <Label className="text-xs">Amount</Label>
                        <Input
                          value={lineItem.amount.toFixed(2)}
                          readOnly
                          className="bg-muted"
                          data-testid={`input-amount-${lineItem.id}`}
                        />
                      </div>
                      <div className="col-span-1 flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLineItem(lineItem.id)}
                          disabled={lineItems.length === 1}
                          data-testid={`button-remove-item-${lineItem.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addLineItem}
                    className="w-full"
                    data-testid="button-add-line-item"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Line Item
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Additional Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Internal notes or customer-facing notes"
                    rows={3}
                    data-testid="input-notes"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="terms">Terms & Conditions</Label>
                  <Textarea
                    id="terms"
                    value={formData.terms}
                    onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                    placeholder="Payment terms, cancellation policy, etc."
                    rows={3}
                    data-testid="input-terms"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="reference">Reference</Label>
                  <Input
                    id="reference"
                    value={formData.reference}
                    onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
                    placeholder="PO number, project code, etc."
                    data-testid="input-reference"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span data-testid="text-subtotal">{currencySymbol}{subtotal.toFixed(2)}</span>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="discount">Discount (%)</Label>
                    <Input
                      id="discount"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={formData.discount}
                      onChange={(e) => setFormData({ ...formData, discount: parseFloat(e.target.value) || 0 })}
                      data-testid="input-global-discount"
                    />
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>Discount Amount</span>
                      <span data-testid="text-discount-amount">-{currencySymbol}{discountAmount.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax</span>
                    <span data-testid="text-tax-amount">{currencySymbol}{taxAmount.toFixed(2)}</span>
                  </div>
                  <div className="border-t pt-2 flex justify-between font-semibold">
                    <span>Total</span>
                    <span data-testid="text-total">{currencySymbol}{total.toFixed(2)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                className="w-full"
                disabled={saveEstimateMutation.isPending || (!isEditMode && (isLoadingSettings || !!settingsError))}
                data-testid="button-save-estimate"
              >
                {saveEstimateMutation.isPending ? (isEditMode ? "Updating..." : "Creating...") : 
                 (!isEditMode && isLoadingSettings) ? "Loading settings..." :
                 (!isEditMode && settingsError) ? "Settings failed to load" :
                 (isEditMode ? "Update Estimate" : "Save Estimate")}
              </Button>
              {!isEditMode && settingsError && (
                <p className="text-xs text-destructive text-center">Failed to load company settings. Please refresh the page.</p>
              )}
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setLocation("/estimates")}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
