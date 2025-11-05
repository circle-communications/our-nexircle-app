import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { DollarSign } from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface RecordPaymentProps {
  invoice: {
    id: string;
    invoiceNumber: string;
    total: string;
    amountDue: string;
    amountPaid: string;
    currency?: string;
  };
}

export default function RecordPayment({ invoice }: RecordPaymentProps) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  
  // Fetch company settings for currency
  const { data: companySettings } = useQuery<any>({
    queryKey: ["/api/company-settings"],
  });
  
  const currency = invoice.currency || companySettings?.currency || "USD";
  const currencySymbol = getCurrencySymbol(currency);
  const amountDue = parseFloat(invoice.amountDue || "0");
  const amountPaid = parseFloat(invoice.amountPaid || "0");
  const total = parseFloat(invoice.total || "0");
  
  const [formData, setFormData] = useState({
    amount: amountDue.toString(),
    paymentDate: new Date().toISOString().split('T')[0],
    paymentMethod: "bank_transfer" as const,
    reference: "",
    notes: "",
  });

  const recordPaymentMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await apiRequest("POST", "/api/payments", {
        invoiceId: invoice.id,
        amount: data.amount,
        paymentDate: data.paymentDate,
        paymentMethod: data.paymentMethod,
        reference: data.reference || undefined,
        notes: data.notes || undefined,
      });
      return await response.json();
    },
    onSuccess: () => {
      // Invalidate invoice detail query to update amounts and status
      queryClient.invalidateQueries({ queryKey: ["/api/invoices", invoice.id] });
      // Invalidate payment history query to show new payment immediately
      queryClient.invalidateQueries({ queryKey: ["/api/invoices", invoice.id, "payments"] });
      // Invalidate all invoices list queries
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      // Invalidate all paginated invoice queries to update list view
      queryClient.invalidateQueries({ 
        predicate: (query) => {
          const key = query.queryKey[0];
          return typeof key === 'string' && key.startsWith('/api/invoices/paginated');
        }
      });
      // Invalidate payments list query
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      // Invalidate dashboard stats to update KPIs
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: "Payment Recorded",
        description: "Payment has been successfully recorded.",
      });
      setOpen(false);
      setFormData({
        amount: "",
        paymentDate: new Date().toISOString().split('T')[0],
        paymentMethod: "bank_transfer",
        reference: "",
        notes: "",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to record payment",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const paymentAmount = parseFloat(formData.amount);
    
    if (isNaN(paymentAmount) || paymentAmount <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid payment amount greater than 0",
        variant: "destructive",
      });
      return;
    }
    
    if (paymentAmount > amountDue) {
      toast({
        title: "Invalid Amount",
        description: `Payment amount cannot exceed the amount due (${currencySymbol}${amountDue.toFixed(2)})`,
        variant: "destructive",
      });
      return;
    }
    
    recordPaymentMutation.mutate(formData);
  };

  const handleQuickAmount = (percentage: number) => {
    const amount = (amountDue * percentage).toFixed(2);
    setFormData({ ...formData, amount });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-testid="button-record-payment">
          <DollarSign className="w-4 h-4 mr-2" />
          Record Payment
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Alert className="bg-muted">
            <AlertDescription>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Invoice Total:</span>
                  <span className="font-medium">{currencySymbol}{total.toFixed(2)}</span>
                </div>
                {amountPaid > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Already Paid:</span>
                    <span className="text-green-600 dark:text-green-500">{currencySymbol}{amountPaid.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1 border-t">
                  <span className="font-medium">Amount Due:</span>
                  <span className="font-semibold">{currencySymbol}{amountDue.toFixed(2)}</span>
                </div>
              </div>
            </AlertDescription>
          </Alert>

          <div>
            <Label htmlFor="amount">Payment Amount</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="amount"
                type="number"
                step="0.01"
                placeholder="0.00"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                required
                data-testid="input-payment-amount"
              />
            </div>
            <div className="flex gap-2 mt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleQuickAmount(0.25)}
                data-testid="button-quick-25"
              >
                25%
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleQuickAmount(0.5)}
                data-testid="button-quick-50"
              >
                50%
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleQuickAmount(0.75)}
                data-testid="button-quick-75"
              >
                75%
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleQuickAmount(1)}
                data-testid="button-quick-100"
              >
                Full
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              Partial payments are supported. Pay any amount up to {currencySymbol}{amountDue.toFixed(2)}.
            </p>
          </div>

          <div>
            <Label htmlFor="paymentDate">Payment Date</Label>
            <Input
              id="paymentDate"
              type="date"
              value={formData.paymentDate}
              onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
              required
              data-testid="input-payment-date"
            />
          </div>

          <div>
            <Label htmlFor="paymentMethod">Payment Method</Label>
            <Select
              value={formData.paymentMethod}
              onValueChange={(value) => setFormData({ ...formData, paymentMethod: value as any })}
            >
              <SelectTrigger data-testid="select-payment-method">
                <SelectValue />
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

          <div>
            <Label htmlFor="reference">Reference Number (Optional)</Label>
            <Input
              id="reference"
              placeholder="Transaction ID, Check #, etc."
              value={formData.reference}
              onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
              data-testid="input-payment-reference"
            />
          </div>

          <div>
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Additional payment notes..."
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={3}
              data-testid="input-payment-notes"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              data-testid="button-cancel-payment"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={recordPaymentMutation.isPending}
              data-testid="button-submit-payment"
            >
              {recordPaymentMutation.isPending ? "Recording..." : "Record Payment"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
