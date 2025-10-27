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
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Client, Item, InsertRecurringInvoice } from "@shared/schema";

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

export default function RecurringInvoiceForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const recurringInvoiceId = params.id;
  const isEditMode = !!recurringInvoiceId;
  
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: items = [] } = useQuery<Item[]>({
    queryKey: ["/api/items"],
  });

  const { data: existingRecurringInvoice } = useQuery({
    queryKey: ["/api/recurring-invoices", recurringInvoiceId],
    enabled: isEditMode,
  });

  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: "1", itemId: "", itemName: "", description: "", quantity: 1, rate: 0, discount: 0, taxRate: 0, amount: 0 },
  ]);

  const [formData, setFormData] = useState({
    clientId: "",
    frequency: "monthly" as "daily" | "weekly" | "monthly" | "quarterly" | "yearly",
    startDate: new Date().toISOString().split("T")[0],
    nextInvoiceDate: new Date().toISOString().split("T")[0],
    endDate: "",
    isActive: true,
    discount: 0,
    shippingCost: 0,
    adjustment: 0,
    notes: "",
    terms: "",
    reference: "",
  });

  useEffect(() => {
    if (existingRecurringInvoice && isEditMode) {
      setFormData({
        clientId: existingRecurringInvoice.clientId,
        frequency: existingRecurringInvoice.frequency,
        startDate: existingRecurringInvoice.startDate ? new Date(existingRecurringInvoice.startDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
        nextInvoiceDate: existingRecurringInvoice.nextInvoiceDate ? new Date(existingRecurringInvoice.nextInvoiceDate).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
        endDate: existingRecurringInvoice.endDate ? new Date(existingRecurringInvoice.endDate).toISOString().split("T")[0] : "",
        isActive: existingRecurringInvoice.isActive,
        discount: parseFloat(existingRecurringInvoice.discount || "0"),
        shippingCost: parseFloat(existingRecurringInvoice.shippingCost || "0"),
        adjustment: parseFloat(existingRecurringInvoice.adjustment || "0"),
        notes: existingRecurringInvoice.notes || "",
        terms: existingRecurringInvoice.terms || "",
        reference: existingRecurringInvoice.reference || "",
      });
      
      if (existingRecurringInvoice.items && existingRecurringInvoice.items.length > 0) {
        setLineItems(existingRecurringInvoice.items.map((item: any, index: number) => ({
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
  }, [existingRecurringInvoice, isEditMode]);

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

  const saveRecurringInvoiceMutation = useMutation({
    mutationFn: async (data: any) => {
      if (isEditMode) {
        const response = await apiRequest("PUT", `/api/recurring-invoices/${recurringInvoiceId}`, data);
        return response.json();
      } else {
        const response = await fetch("/api/recurring-invoices", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Failed to create recurring invoice");
        }
        return response.json();
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices/paginated"] });
      toast({
        title: isEditMode ? "Recurring invoice updated" : "Recurring invoice created",
        description: `Recurring invoice ${data.recurringNumber} has been ${isEditMode ? "updated" : "created"} successfully.`,
      });
      setLocation("/recurring-invoices");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || `Failed to ${isEditMode ? "update" : "create"} recurring invoice. Please try again.`,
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

    const recurringInvoiceData: InsertRecurringInvoice = {
      clientId: formData.clientId,
      recurringNumber: "", // Will be auto-generated by backend
      frequency: formData.frequency,
      startDate: new Date(formData.startDate),
      nextInvoiceDate: new Date(formData.nextInvoiceDate),
      endDate: formData.endDate ? new Date(formData.endDate) : undefined,
      isActive: formData.isActive,
      subtotal: subtotal.toFixed(2),
      discount: discountAmount.toFixed(2),
      taxAmount: taxAmount.toFixed(2),
      shippingCost: formData.shippingCost.toFixed(2),
      adjustment: formData.adjustment.toFixed(2),
      total: total.toFixed(2),
      currency: "USD",
      notes: formData.notes,
      terms: formData.terms,
      reference: formData.reference,
      attachments: null,
    };

    const recurringInvoiceItems = lineItems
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

    saveRecurringInvoiceMutation.mutate({
      ...recurringInvoiceData,
      items: recurringInvoiceItems,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/recurring-invoices">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-semibold">{isEditMode ? "Edit Recurring Invoice" : "New Recurring Invoice"}</h1>
          <p className="text-muted-foreground">{isEditMode ? "Update recurring invoice template" : "Set up automatic invoice generation at regular intervals"}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Schedule & Client Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="clientId">Client *</Label>
                    <Select
                      value={formData.clientId}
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
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="recurringNumber">Recurring Invoice Number</Label>
                    <Input
                      id="recurringNumber"
                      value="Auto-generated (YYYYMMDD-XXX)"
                      readOnly
                      disabled
                      className="bg-muted"
                      data-testid="input-recurring-number"
                    />
                    <p className="text-xs text-muted-foreground">Recurring invoice number will be automatically generated when you save</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="frequency">Frequency *</Label>
                    <Select
                      value={formData.frequency}
                      onValueChange={(value: any) => setFormData({ ...formData, frequency: value })}
                    >
                      <SelectTrigger data-testid="select-frequency">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="daily">Daily</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="quarterly">Quarterly</SelectItem>
                        <SelectItem value="yearly">Yearly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="isActive">Status</Label>
                    <Select
                      value={formData.isActive ? "active" : "paused"}
                      onValueChange={(value) => setFormData({ ...formData, isActive: value === "active" })}
                    >
                      <SelectTrigger data-testid="select-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="paused">Paused</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="startDate">Start Date *</Label>
                    <Input
                      id="startDate"
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                      data-testid="input-start-date"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nextInvoiceDate">Next Invoice Date *</Label>
                    <Input
                      id="nextInvoiceDate"
                      type="date"
                      value={formData.nextInvoiceDate}
                      onChange={(e) => setFormData({ ...formData, nextInvoiceDate: e.target.value })}
                      data-testid="input-next-invoice-date"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endDate">End Date (Optional)</Label>
                    <Input
                      id="endDate"
                      type="date"
                      value={formData.endDate}
                      onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                      data-testid="input-end-date"
                    />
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
                    <span data-testid="text-subtotal">${subtotal.toFixed(2)}</span>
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
                      <span data-testid="text-discount-amount">-${discountAmount.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="shippingCost">Shipping Cost</Label>
                    <Input
                      id="shippingCost"
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.shippingCost}
                      onChange={(e) => setFormData({ ...formData, shippingCost: parseFloat(e.target.value) || 0 })}
                      data-testid="input-shipping-cost"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="adjustment">Adjustment</Label>
                    <Input
                      id="adjustment"
                      type="number"
                      step="0.01"
                      value={formData.adjustment}
                      onChange={(e) => setFormData({ ...formData, adjustment: parseFloat(e.target.value) || 0 })}
                      data-testid="input-adjustment"
                    />
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax</span>
                    <span data-testid="text-tax-amount">${taxAmount.toFixed(2)}</span>
                  </div>
                  <div className="border-t pt-2 flex justify-between font-semibold">
                    <span>Total</span>
                    <span data-testid="text-total">${total.toFixed(2)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                className="w-full"
                disabled={saveRecurringInvoiceMutation.isPending}
                data-testid="button-save"
              >
                {saveRecurringInvoiceMutation.isPending ? (isEditMode ? "Updating..." : "Creating...") : (isEditMode ? "Update Recurring Invoice" : "Create Recurring Invoice")}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setLocation("/recurring-invoices")}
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
