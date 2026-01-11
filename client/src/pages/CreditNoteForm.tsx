import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { getCurrencySymbol } from "@/lib/currency";
import { insertCreditNoteSchema } from "@shared/schema";
import type { Client, Item, Invoice } from "@shared/schema";
import { z } from "zod";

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

const CREDIT_REASONS = [
  { value: "refund", label: "Refund" },
  { value: "discount", label: "Discount" },
  { value: "pricing_error", label: "Pricing Error" },
  { value: "quality_issue", label: "Quality Issue" },
  { value: "return", label: "Return" },
  { value: "duplicate_billing", label: "Duplicate Billing" },
  { value: "promotional", label: "Promotional" },
  { value: "goodwill", label: "Goodwill" },
  { value: "other", label: "Other" },
] as const;

const formSchema = insertCreditNoteSchema.extend({
  reason: z.string().min(1, "Reason is required"),
  reasonType: z.string().default("other"),
  discount: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().optional(),
  reference: z.string().optional(),
  invoiceId: z.string().optional(),
  expiresAt: z.coerce.date().optional().nullable(),
  autoApply: z.boolean().default(false),
});

type FormValues = z.infer<typeof formSchema>;

export default function CreditNoteForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const creditNoteId = params.id;
  const isEditMode = !!creditNoteId;
  
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: items = [] } = useQuery<Item[]>({
    queryKey: ["/api/items"],
  });

  const { data: invoices = [] } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: existingCreditNote, isLoading: isLoadingCreditNote } = useQuery<any>({
    queryKey: ["/api/credit-notes", creditNoteId],
    enabled: isEditMode && !!creditNoteId,
  });

  const { data: companySettings, isLoading: isLoadingSettings, error: settingsError } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencyCode = (companySettings as any)?.currency || "USD";
  const currencySymbol = getCurrencySymbol(currencyCode);

  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: "1", itemId: "", itemName: "", description: "", quantity: 1, rate: 0, discount: 0, taxRate: 0, amount: 0 },
  ]);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      clientId: "",
      creditNoteDate: new Date(),
      status: "draft",
      subtotal: "0",
      discount: 0,
      taxAmount: "0",
      total: "0",
      currency: currencyCode,
      reason: "",
      reasonType: "other",
      reference: "",
      notes: "",
      invoiceId: "",
      expiresAt: null,
      autoApply: false,
    },
  });

  useEffect(() => {
    if (existingCreditNote && isEditMode) {
      form.reset({
        clientId: existingCreditNote.clientId,
        creditNoteDate: existingCreditNote.creditNoteDate ? new Date(existingCreditNote.creditNoteDate) : new Date(),
        status: existingCreditNote.status || "draft",
        subtotal: existingCreditNote.subtotal || "0",
        discount: parseFloat(existingCreditNote.discount || "0"),
        taxAmount: existingCreditNote.taxAmount || "0",
        total: existingCreditNote.total || "0",
        currency: existingCreditNote.currency || currencyCode,
        reason: existingCreditNote.reason || "",
        reasonType: existingCreditNote.reasonType || "other",
        reference: existingCreditNote.reference || "",
        notes: existingCreditNote.notes || "",
        invoiceId: existingCreditNote.invoiceId || "",
        expiresAt: existingCreditNote.expiresAt ? new Date(existingCreditNote.expiresAt) : null,
        autoApply: existingCreditNote.autoApply || false,
      });
      
      if (existingCreditNote.items && existingCreditNote.items.length > 0) {
        setLineItems(existingCreditNote.items.map((item: any, index: number) => ({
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
  }, [existingCreditNote, isEditMode, form, currencyCode]);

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

  const watchedDiscount = form.watch("discount") || 0;

  const subtotal = lineItems.reduce((sum, item) => {
    const lineTotal = item.quantity * item.rate;
    const discountAmount = lineTotal * (item.discount / 100);
    return sum + (lineTotal - discountAmount);
  }, 0);

  const discountAmount = (subtotal * watchedDiscount) / 100;
  const taxableAmount = subtotal - discountAmount;
  
  const taxAmount = lineItems.reduce((sum, item) => {
    const lineTotal = item.quantity * item.rate;
    const lineDiscountAmount = lineTotal * (item.discount / 100);
    const lineTaxable = lineTotal - lineDiscountAmount;
    return sum + (lineTaxable * (item.taxRate / 100));
  }, 0);
  
  const total = taxableAmount + taxAmount;

  const saveCreditNoteMutation = useMutation({
    mutationFn: async (data: any) => {
      if (isEditMode) {
        const response = await apiRequest("PUT", `/api/credit-notes/${creditNoteId}`, data);
        return response.json();
      } else {
        const response = await apiRequest("POST", "/api/credit-notes", data);
        return response.json();
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/credit-notes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/credit-notes/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: isEditMode ? "Credit note updated" : "Credit note created",
        description: `Credit note ${data.creditNoteNumber} has been ${isEditMode ? "updated" : "created"} successfully.`,
      });
      setLocation("/credit-notes");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || `Failed to ${isEditMode ? "update" : "create"} credit note. Please try again.`,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (values: FormValues) => {
    if (lineItems.length === 0 || !lineItems.some(item => item.itemName)) {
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

    const creditNoteData = {
      clientId: values.clientId,
      invoiceId: values.invoiceId || null,
      creditNoteDate: values.creditNoteDate,
      status: values.status,
      subtotal: subtotal.toFixed(2),
      discount: discountAmount.toFixed(2),
      taxAmount: taxAmount.toFixed(2),
      total: total.toFixed(2),
      currency: isEditMode ? existingCreditNote?.currency : ((companySettings as any)?.currency || "USD"),
      reasonType: values.reasonType || "other",
      reason: values.reason,
      expiresAt: values.expiresAt || null,
      autoApply: values.autoApply || false,
      reference: values.reference || null,
      notes: values.notes || null,
      items: lineItems
        .filter(item => item.itemName)
        .map(item => ({
          itemId: item.itemId || null,
          itemName: item.itemName,
          description: item.description || null,
          quantity: item.quantity.toFixed(2),
          rate: item.rate.toFixed(2),
          discount: item.discount.toFixed(2),
          taxRate: item.taxRate.toFixed(2),
          amount: item.amount.toFixed(2),
        })),
    };

    saveCreditNoteMutation.mutate(creditNoteData);
  };

  if (isEditMode && isLoadingCreditNote) {
    return (
      <div className="flex items-center justify-center min-h-screen" data-testid="loading-state">
        <p className="text-muted-foreground">Loading credit note...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/credit-notes">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">{isEditMode ? "Edit Credit Note" : "New Credit Note"}</h1>
          <p className="text-sm md:text-base text-muted-foreground">{isEditMode ? "Update credit note details" : "Create a new credit note for your client"}</p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Credit Note Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="clientId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Client *</FormLabel>
                          {isEditMode ? (
                            <FormControl>
                              <Input 
                                value={isLoadingCreditNote || !field.value ? "Loading..." : (clients.find(c => c.id === field.value)?.name || "Unknown Client")} 
                                disabled 
                                className="bg-muted" 
                                data-testid="input-client-readonly"
                              />
                            </FormControl>
                          ) : (
                            <Select onValueChange={field.onChange} value={field.value || undefined}>
                              <FormControl>
                                <SelectTrigger data-testid="select-client">
                                  <SelectValue placeholder="Select client" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {clients.map((client) => (
                                  <SelectItem key={client.id} value={client.id}>
                                    {client.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormItem>
                      <FormLabel>Credit Note Number</FormLabel>
                      <FormControl>
                        <Input
                          value={isEditMode && existingCreditNote ? existingCreditNote.creditNoteNumber : "Auto-generated (CN-YYYYMMDD-XXX)"}
                          readOnly
                          disabled
                          className="bg-muted"
                          data-testid="input-credit-note-number"
                        />
                      </FormControl>
                      {!isEditMode && (
                        <p className="text-xs text-muted-foreground">Credit note number will be automatically generated when you save</p>
                      )}
                    </FormItem>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="creditNoteDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Credit Note Date</FormLabel>
                          <FormControl>
                            <Input
                              type="date"
                              value={field.value instanceof Date ? field.value.toISOString().split("T")[0] : ""}
                              onChange={(e) => field.onChange(new Date(e.target.value))}
                              data-testid="input-credit-note-date"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="invoiceId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Related Invoice (Optional)</FormLabel>
                          <Select onValueChange={(value) => field.onChange(value || undefined)} value={field.value || undefined}>
                            <FormControl>
                              <SelectTrigger data-testid="select-invoice">
                                <SelectValue placeholder="None - No related invoice" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {invoices.map((invoice) => (
                                <SelectItem key={invoice.id} value={invoice.id}>
                                  {invoice.invoiceNumber}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="reasonType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Reason Type *</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || "other"}>
                            <FormControl>
                              <SelectTrigger data-testid="select-reason-type">
                                <SelectValue placeholder="Select reason" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {CREDIT_REASONS.map((reason) => (
                                <SelectItem key={reason.value} value={reason.value}>
                                  {reason.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="expiresAt"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Expiry Date (Optional)</FormLabel>
                          <FormControl>
                            <Input
                              type="date"
                              value={field.value instanceof Date ? field.value.toISOString().split("T")[0] : ""}
                              onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : null)}
                              data-testid="input-expiry-date"
                            />
                          </FormControl>
                          <p className="text-xs text-muted-foreground">Leave empty for no expiration</p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="reason"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reason Details *</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            placeholder="Detailed reason for issuing this credit note..."
                            rows={2}
                            data-testid="input-reason"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="reference"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reference</FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            placeholder="Reference number or code"
                            data-testid="input-reference"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="text-sm text-muted-foreground">
                    Currency: {(companySettings as any)?.currency || "USD"} (Change in Settings → Company)
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between gap-1">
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
                          <FormLabel>Item</FormLabel>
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
                          <FormLabel>Description</FormLabel>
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
                          <FormLabel>Qty</FormLabel>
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
                          <FormLabel>Rate</FormLabel>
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
                          <FormLabel>Tax%</FormLabel>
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
                  <FormField
                    control={form.control}
                    name="discount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Discount (%)</FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            {...field}
                            value={field.value || 0}
                            onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                            min="0"
                            max="100"
                            step="0.01"
                            data-testid="input-discount"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes</FormLabel>
                        <FormControl>
                          <Textarea
                            {...field}
                            placeholder="Additional notes..."
                            rows={2}
                            data-testid="input-notes"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-status">
                              <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="issued">Issued</SelectItem>
                            <SelectItem value="applied">Applied</SelectItem>
                            <SelectItem value="cancelled">Cancelled</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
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
                  {watchedDiscount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Discount ({watchedDiscount}%)</span>
                      <span data-testid="text-discount">-{currencySymbol}{discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Tax</span>
                    <span data-testid="text-tax">{currencySymbol}{taxAmount.toFixed(2)}</span>
                  </div>
                  <div className="pt-3 border-t">
                    <div className="flex justify-between">
                      <span className="font-semibold text-lg">Total</span>
                      <span className="font-semibold text-lg" data-testid="text-total">{currencySymbol}{total.toFixed(2)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6 space-y-3">
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={saveCreditNoteMutation.isPending || (!isEditMode && isLoadingSettings)} 
                    data-testid="button-save"
                  >
                    {saveCreditNoteMutation.isPending 
                      ? (isEditMode ? "Updating..." : "Creating...") 
                      : (isEditMode ? "Update Credit Note" : "Create Credit Note")}
                  </Button>
                  {!isEditMode && isLoadingSettings && (
                    <p className="text-xs text-center text-muted-foreground">Loading settings...</p>
                  )}
                  {settingsError && (
                    <p className="text-xs text-destructive text-center">Failed to load company settings. Please refresh the page.</p>
                  )}
                  <Link href="/credit-notes">
                    <Button variant="outline" className="w-full" type="button" data-testid="button-cancel">
                      Cancel
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}
