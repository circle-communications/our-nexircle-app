import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { getCurrencySymbol } from "@/lib/currency";
import type { Client, Item, InsertInvoice } from "@shared/schema";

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

export default function InvoiceForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const invoiceId = params.id;
  const isEditMode = !!invoiceId;
  
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: items = [] } = useQuery<Item[]>({
    queryKey: ["/api/items"],
  });

  const { data: existingInvoice, isLoading: isLoadingInvoice } = useQuery<any>({
    queryKey: ["/api/invoices", invoiceId],
    enabled: isEditMode,
  });

  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: "1", itemId: "", itemName: "", description: "", quantity: 1, rate: 0, discount: 0, taxRate: 0, amount: 0 },
  ]);

  const [formData, setFormData] = useState({
    clientId: "",
    invoiceDate: new Date().toISOString().split("T")[0],
    dueDate: "",
    discount: 0,
    shippingCost: 0,
    adjustment: 0,
    notes: "",
    terms: "",
  });

  // Fetch company settings for currency
  const { data: companySettings, isLoading: isLoadingSettings, error: settingsError } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  // Get currency symbol from company settings
  const currencyCode = (companySettings as any)?.currency || "USD";
  const currencySymbol = getCurrencySymbol(currencyCode);

  useEffect(() => {
    if (existingInvoice && isEditMode) {
      setFormData({
        clientId: existingInvoice.clientId,
        invoiceDate: existingInvoice.invoiceDate ? new Date(existingInvoice.invoiceDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
        dueDate: existingInvoice.dueDate ? new Date(existingInvoice.dueDate).toISOString().split("T")[0] : "",
        discount: parseFloat(existingInvoice.discount || "0"),
        shippingCost: parseFloat(existingInvoice.shippingCost || "0"),
        adjustment: parseFloat(existingInvoice.adjustment || "0"),
        notes: existingInvoice.notes || "",
        terms: existingInvoice.terms || "",
      });
      
      if (existingInvoice.items && existingInvoice.items.length > 0) {
        setLineItems(existingInvoice.items.map((item: any, index: number) => ({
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
  }, [existingInvoice, isEditMode]);

  const addLineItem = () => {
    setLineItems([
      ...lineItems,
      { id: Date.now().toString(), itemId: "", itemName: "", description: "", quantity: 1, rate: 0, discount: 0, taxRate: 0, amount: 0 },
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
              updated.taxRate = parseFloat(selectedItem.taxRate || "0");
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

  const subtotal = lineItems.reduce((sum, item) => {
    const lineTotal = item.quantity * item.rate;
    const discountAmount = lineTotal * (item.discount / 100);
    return sum + (lineTotal - discountAmount);
  }, 0);

  const discountAmount = (subtotal * formData.discount) / 100;
  const taxableAmount = subtotal - discountAmount + formData.shippingCost + formData.adjustment;
  
  const taxAmount = lineItems.reduce((sum, item) => {
    const lineTotal = item.quantity * item.rate;
    const lineDiscountAmount = lineTotal * (item.discount / 100);
    const lineTaxable = lineTotal - lineDiscountAmount;
    return sum + (lineTaxable * (item.taxRate / 100));
  }, 0);
  
  const total = taxableAmount + taxAmount;
  const amountDue = total;

  const saveInvoiceMutation = useMutation({
    mutationFn: async (data: any) => {
      if (isEditMode) {
        const response = await apiRequest("PUT", `/api/invoices/${invoiceId}`, data);
        return response.json();
      } else {
        const response = await fetch("/api/invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Failed to create invoice");
        }
        return response.json();
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: isEditMode ? "Invoice updated" : "Invoice created",
        description: `Invoice ${data.invoiceNumber} has been ${isEditMode ? "updated" : "created"} successfully.`,
      });
      setLocation("/invoices");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || `Failed to ${isEditMode ? "update" : "create"} invoice. Please try again.`,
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

    const invoiceData = {
      clientId: formData.clientId,
      invoiceDate: new Date(formData.invoiceDate),
      dueDate: new Date(formData.dueDate),
      status: "draft",
      subtotal: subtotal.toFixed(2),
      discount: discountAmount.toFixed(2),
      taxAmount: taxAmount.toFixed(2),
      shippingCost: formData.shippingCost.toFixed(2),
      adjustment: formData.adjustment.toFixed(2),
      total: total.toFixed(2),
      amountPaid: "0.00",
      amountDue: amountDue.toFixed(2),
      currency: isEditMode ? existingInvoice?.currency : ((companySettings as any)?.currency || "USD"),
      notes: formData.notes,
      terms: formData.terms,
      reference: "",
      attachments: null,
    };

    const invoiceItems = lineItems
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

    saveInvoiceMutation.mutate({
      ...invoiceData,
      items: invoiceItems,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/invoices">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-semibold">{isEditMode ? "Edit Invoice" : "New Invoice"}</h1>
          <p className="text-muted-foreground">{isEditMode ? "Update invoice details" : "Create a new invoice for your client"}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Invoice Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="clientId">Client *</Label>
                    {isEditMode ? (
                      <Input 
                        value={isLoadingInvoice || !formData.clientId ? "Loading..." : (clients.find(c => c.id === formData.clientId)?.name || "Unknown Client")} 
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
                    <Label htmlFor="invoiceNumber">Invoice Number</Label>
                    <Input
                      id="invoiceNumber"
                      value={isEditMode && existingInvoice ? existingInvoice.invoiceNumber : "Auto-generated (YYYYMMDD-XXX)"}
                      readOnly
                      disabled
                      className="bg-muted"
                      data-testid="input-invoice-number"
                    />
                    {!isEditMode && (
                      <p className="text-xs text-muted-foreground">Invoice number will be automatically generated when you save</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="invoiceDate">Invoice Date</Label>
                    <Input
                      id="invoiceDate"
                      type="date"
                      value={formData.invoiceDate}
                      onChange={(e) =>
                        setFormData({ ...formData, invoiceDate: e.target.value })
                      }
                      data-testid="input-invoice-date"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="dueDate">Due Date *</Label>
                    <Input
                      id="dueDate"
                      type="date"
                      value={formData.dueDate}
                      onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                      required
                      data-testid="input-due-date"
                    />
                  </div>
                </div>
                <div className="text-sm text-muted-foreground">
                  Currency: {(companySettings as any)?.currency || "USD"} (Change in Settings → Company)
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Line Items</CardTitle>
                <Button type="button" variant="outline" size="sm" onClick={addLineItem} data-testid="button-add-line-item">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Item
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {lineItems.map((item, index) => (
                    <div key={item.id} className="grid grid-cols-12 gap-3 pb-4 border-b last:border-0">
                      <div className="col-span-12 md:col-span-3">
                        <Label>Item</Label>
                        <Select
                          value={item.itemId}
                          onValueChange={(value) => updateLineItem(item.id, "itemId", value)}
                        >
                          <SelectTrigger data-testid={`select-item-${index}`}>
                            <SelectValue placeholder="Select item" />
                          </SelectTrigger>
                          <SelectContent>
                            {items.map((availableItem) => (
                              <SelectItem key={availableItem.id} value={availableItem.id}>
                                {availableItem.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-12 md:col-span-3">
                        <Label>Description</Label>
                        <Input
                          value={item.description}
                          onChange={(e) =>
                            updateLineItem(item.id, "description", e.target.value)
                          }
                          placeholder="Details"
                          data-testid={`input-description-${index}`}
                        />
                      </div>
                      <div className="col-span-4 md:col-span-2">
                        <Label>Qty</Label>
                        <Input
                          type="number"
                          value={item.quantity}
                          onChange={(e) =>
                            updateLineItem(item.id, "quantity", parseFloat(e.target.value) || 0)
                          }
                          min="0"
                          step="0.01"
                          data-testid={`input-quantity-${index}`}
                        />
                      </div>
                      <div className="col-span-4 md:col-span-2">
                        <Label>Rate</Label>
                        <Input
                          type="number"
                          value={item.rate}
                          onChange={(e) =>
                            updateLineItem(item.id, "rate", parseFloat(e.target.value) || 0)
                          }
                          min="0"
                          step="0.01"
                          data-testid={`input-rate-${index}`}
                        />
                      </div>
                      <div className="col-span-4 md:col-span-1">
                        <Label>Tax%</Label>
                        <Input
                          type="number"
                          value={item.taxRate}
                          onChange={(e) =>
                            updateLineItem(item.id, "taxRate", parseFloat(e.target.value) || 0)
                          }
                          min="0"
                          step="0.01"
                          data-testid={`input-tax-${index}`}
                        />
                      </div>
                      <div className="col-span-12 md:col-span-1 flex items-end justify-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLineItem(item.id)}
                          disabled={lineItems.length === 1}
                          data-testid={`button-remove-${index}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Additional Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="discount">Discount (%)</Label>
                    <Input
                      id="discount"
                      type="number"
                      value={formData.discount}
                      onChange={(e) =>
                        setFormData({ ...formData, discount: parseFloat(e.target.value) || 0 })
                      }
                      min="0"
                      max="100"
                      step="0.01"
                      data-testid="input-discount"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="shippingCost">Shipping Cost</Label>
                    <Input
                      id="shippingCost"
                      type="number"
                      value={formData.shippingCost}
                      onChange={(e) =>
                        setFormData({ ...formData, shippingCost: parseFloat(e.target.value) || 0 })
                      }
                      min="0"
                      step="0.01"
                      data-testid="input-shipping"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="adjustment">Adjustment</Label>
                    <Input
                      id="adjustment"
                      type="number"
                      value={formData.adjustment}
                      onChange={(e) =>
                        setFormData({ ...formData, adjustment: parseFloat(e.target.value) || 0 })
                      }
                      step="0.01"
                      data-testid="input-adjustment"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Additional notes for the client..."
                    rows={2}
                    data-testid="input-notes"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="terms">Terms & Conditions</Label>
                  <Textarea
                    id="terms"
                    value={formData.terms}
                    onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                    placeholder="Payment terms and conditions..."
                    rows={2}
                    data-testid="input-terms"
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
              <CardContent className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span className="font-medium" data-testid="text-subtotal">{currencySymbol}{subtotal.toFixed(2)}</span>
                </div>
                {formData.discount > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Discount ({formData.discount}%)</span>
                    <span>-{currencySymbol}{discountAmount.toFixed(2)}</span>
                  </div>
                )}
                {formData.shippingCost > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Shipping</span>
                    <span>{currencySymbol}{formData.shippingCost.toFixed(2)}</span>
                  </div>
                )}
                {formData.adjustment !== 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Adjustment</span>
                    <span>{currencySymbol}{formData.adjustment.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax</span>
                  <span>{currencySymbol}{taxAmount.toFixed(2)}</span>
                </div>
                <div className="pt-3 border-t">
                  <div className="flex justify-between">
                    <span className="font-semibold text-lg">Total</span>
                    <span className="font-bold text-2xl" data-testid="text-total">{currencySymbol}{total.toFixed(2)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-3">
              <Button 
                type="submit" 
                className="w-full" 
                disabled={saveInvoiceMutation.isPending || (!isEditMode && (isLoadingSettings || !!settingsError))} 
                data-testid="button-save-invoice"
              >
                {saveInvoiceMutation.isPending ? (isEditMode ? "Updating..." : "Creating...") : 
                 (!isEditMode && isLoadingSettings) ? "Loading settings..." :
                 (!isEditMode && settingsError) ? "Settings failed to load" :
                 (isEditMode ? "Update Invoice" : "Save Invoice")}
              </Button>
              {!isEditMode && settingsError && (
                <p className="text-xs text-destructive text-center">Failed to load company settings. Please refresh the page.</p>
              )}
              <Link href="/invoices">
                <Button variant="ghost" className="w-full" type="button" data-testid="button-cancel">
                  Cancel
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
