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
import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useCurrency } from "@/hooks/use-currency";
import type { InsertPayment, Invoice } from "@shared/schema";

export default function PaymentForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const paymentId = params.id;
  const isEditMode = !!paymentId;

  const { baseCurrency, currencySymbol, currencyOptions, getSymbol, isLoading: isCurrencyLoading } = useCurrency();

  const [formData, setFormData] = useState<any>({
    invoiceId: "",
    amount: "0.00",
    currency: "",
    exchangeRate: "1",
    paymentDate: new Date(),
    paymentMethod: "bank_transfer",
    reference: "",
    notes: "",
  });

  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!isCurrencyLoading && baseCurrency && !initialized && !isEditMode) {
      setFormData((prev: any) => ({ ...prev, currency: baseCurrency }));
      setInitialized(true);
    }
  }, [baseCurrency, initialized, isEditMode, isCurrencyLoading]);

  const { data: invoices = [] } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: existingPayment } = useQuery<any>({
    queryKey: ["/api/payments", paymentId],
    enabled: isEditMode,
  });

  useEffect(() => {
    if (existingPayment && isEditMode) {
      setFormData({
        invoiceId: existingPayment.invoiceId,
        amount: existingPayment.amount,
        currency: existingPayment.currency || baseCurrency,
        exchangeRate: existingPayment.exchangeRate || "1",
        paymentDate: new Date(existingPayment.paymentDate),
        paymentMethod: existingPayment.paymentMethod,
        reference: existingPayment.reference || "",
        notes: existingPayment.notes || "",
      });
      setInitialized(true);
    }
  }, [existingPayment, isEditMode, baseCurrency]);

  const unpaidInvoices = invoices.filter(inv => 
    inv.status !== 'paid' && inv.status !== 'cancelled'
  );

  const savePaymentMutation = useMutation({
    mutationFn: async (data: InsertPayment) => {
      if (isEditMode) {
        const response = await apiRequest("PUT", `/api/payments/${paymentId}`, data);
        return response.json();
      } else {
        const response = await apiRequest("POST", "/api/payments", data);
        return response.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/payments/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: isEditMode ? "Payment updated" : "Payment recorded",
        description: isEditMode ? "Payment has been updated successfully." : "Payment has been successfully recorded and invoice status updated.",
      });
      setLocation("/payments");
    },
    onError: () => {
      toast({
        title: "Error",
        description: `Failed to ${isEditMode ? "update" : "record"} payment. Please try again.`,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    savePaymentMutation.mutate(formData);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.type === "date" ? new Date(e.target.value) : e.target.value;
    setFormData({ ...formData, [e.target.name]: value });
  };

  const selectedInvoice = invoices.find(inv => inv.id === formData.invoiceId);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/payments">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">{isEditMode ? "Edit Payment" : "Record Payment"}</h1>
          <p className="text-sm md:text-base text-muted-foreground">{isEditMode ? "Update payment details" : "Record a payment received from a client"}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Payment Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="invoiceId">Invoice *</Label>
                    <Select
                      value={formData.invoiceId}
                      onValueChange={(value) => setFormData({ ...formData, invoiceId: value })}
                    >
                      <SelectTrigger data-testid="select-invoice">
                        <SelectValue placeholder="Select invoice" />
                      </SelectTrigger>
                      <SelectContent>
                        {unpaidInvoices.map((invoice) => (
                          <SelectItem key={invoice.id} value={invoice.id}>
                            {invoice.invoiceNumber} - {currencySymbol}{parseFloat(invoice.amountDue || "0").toFixed(2)} due
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="amount">Amount Received *</Label>
                    <Input
                      id="amount"
                      name="amount"
                      type="number"
                      value={formData.amount}
                      onChange={handleChange}
                      placeholder="0.00"
                      step="0.01"
                      min="0"
                      max={selectedInvoice ? parseFloat(selectedInvoice.amountDue || "0") : undefined}
                      required
                      data-testid="input-amount"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="currency">Currency</Label>
                    <Select
                      value={formData.currency || baseCurrency}
                      onValueChange={(value) => setFormData({ ...formData, currency: value })}
                    >
                      <SelectTrigger data-testid="select-currency">
                        <SelectValue placeholder="Select currency" />
                      </SelectTrigger>
                      <SelectContent>
                        {currencyOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {formData.currency && formData.currency !== baseCurrency && (
                    <div className="space-y-2">
                      <Label htmlFor="exchangeRate">Exchange Rate (to {baseCurrency})</Label>
                      <Input
                        id="exchangeRate"
                        name="exchangeRate"
                        type="number"
                        value={formData.exchangeRate}
                        onChange={handleChange}
                        placeholder="1.00"
                        step="0.000001"
                        min="0"
                        data-testid="input-exchange-rate"
                      />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="paymentDate">Payment Date *</Label>
                    <Input
                      id="paymentDate"
                      name="paymentDate"
                      type="date"
                      value={formData.paymentDate instanceof Date ? formData.paymentDate.toISOString().split("T")[0] : ""}
                      onChange={handleChange}
                      required
                      data-testid="input-payment-date"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="paymentMethod">Payment Method *</Label>
                    <Select
                      value={formData.paymentMethod}
                      onValueChange={(value: any) => setFormData({ ...formData, paymentMethod: value })}
                    >
                      <SelectTrigger data-testid="select-payment-method">
                        <SelectValue placeholder="Select method" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                        <SelectItem value="credit_card">Credit Card</SelectItem>
                        <SelectItem value="paypal">PayPal</SelectItem>
                        <SelectItem value="stripe">Stripe</SelectItem>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="check">Check</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="reference">Reference Number</Label>
                  <Input
                    id="reference"
                    name="reference"
                    value={formData.reference || ""}
                    onChange={handleChange}
                    placeholder="Transaction ID or reference number"
                    data-testid="input-reference"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Notes</Label>
                  <Textarea
                    id="notes"
                    name="notes"
                    value={formData.notes || ""}
                    onChange={handleChange}
                    placeholder="Additional notes about this payment..."
                    rows={3}
                    data-testid="input-notes"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            {selectedInvoice && (
              <Card>
                <CardHeader>
                  <CardTitle>Invoice Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Invoice Total</span>
                    <span className="font-medium">{currencySymbol}{parseFloat(selectedInvoice.total).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Paid</span>
                    <span className="font-medium">{currencySymbol}{parseFloat(selectedInvoice.amountPaid || "0").toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between pt-3 border-t">
                    <span className="font-semibold">Amount Due</span>
                    <span className="font-semibold text-lg">{currencySymbol}{parseFloat(selectedInvoice.amountDue || "0").toFixed(2)}</span>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="flex flex-col gap-3">
              <Button type="submit" className="w-full" disabled={savePaymentMutation.isPending} data-testid="button-submit">
                {savePaymentMutation.isPending ? "Recording..." : "Record Payment"}
              </Button>
              <Link href="/payments">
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
