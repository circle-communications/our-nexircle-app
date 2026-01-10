import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Receipt, Download, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const formatCurrency = (amount: number, currency: string = "USD") => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
  }).format(amount);
};

interface Payment {
  id: string;
  invoiceId: string;
  invoiceNumber: string;
  amount: string;
  paymentDate: string;
  paymentMethod: string;
  reference: string | null;
  notes: string | null;
  currency: string;
}

export default function PortalPayments() {
  const [, setLocation] = useLocation();
  const [clientId, setClientId] = useState<string | null>(null);
  const { toast } = useToast();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    const storedClientId = sessionStorage.getItem("portalClientId");
    
    if (!storedClientId) {
      setLocation("/client-portal/login");
      return;
    }

    setClientId(storedClientId);
  }, [setLocation]);

  const { data: payments, isLoading } = useQuery<Payment[]>({
    queryKey: ["/api/portal/payments"],
    enabled: !!clientId,
    retry: false,
  });

  const handleDownloadReceipt = async (paymentId: string, invoiceNumber: string) => {
    try {
      setDownloadingId(paymentId);
      const response = await fetch(`/api/portal/payments/${paymentId}/receipt`, {
        method: "GET",
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Failed to generate receipt");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${invoiceNumber}-${paymentId.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({ title: "Success", description: "Receipt downloaded successfully" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to download receipt", variant: "destructive" });
    } finally {
      setDownloadingId(null);
    }
  };

  const getPaymentMethodBadge = (method: string) => {
    const labels: Record<string, string> = {
      cash: "Cash",
      bank_transfer: "Bank Transfer",
      credit_card: "Credit Card",
      debit_card: "Debit Card",
      check: "Check",
      online: "Online",
      stripe: "Stripe",
      paypal: "PayPal",
      other: "Other",
    };

    return (
      <Badge variant="outline" data-testid={`badge-method-${method}`}>
        {labels[method] || method}
      </Badge>
    );
  };

  if (!clientId || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Loading payments...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-7xl mx-auto p-6">
        <div className="mb-6">
          <Link href="/client-portal/dashboard">
            <Button variant="ghost" size="sm" data-testid="button-back">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <Receipt className="h-6 w-6 text-primary" />
              <div>
                <CardTitle>Payment History</CardTitle>
                <CardDescription>
                  View all payments made on your account and download receipts
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!payments || payments.length === 0 ? (
              <div className="text-center py-12">
                <Receipt className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No payments found</p>
              </div>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Invoice</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((payment) => (
                      <TableRow key={payment.id} data-testid={`row-payment-${payment.id}`}>
                        <TableCell>{format(new Date(payment.paymentDate), "MMM dd, yyyy")}</TableCell>
                        <TableCell>
                          <Link href={`/client-portal/invoices/${payment.invoiceId}`} className="text-primary hover:underline">
                            {payment.invoiceNumber}
                          </Link>
                        </TableCell>
                        <TableCell>{getPaymentMethodBadge(payment.paymentMethod)}</TableCell>
                        <TableCell className="text-muted-foreground">{payment.reference || "-"}</TableCell>
                        <TableCell className="text-right font-medium text-green-600">
                          {formatCurrency(parseFloat(payment.amount), payment.currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownloadReceipt(payment.id, payment.invoiceNumber)}
                            disabled={downloadingId === payment.id}
                            data-testid={`button-receipt-${payment.id}`}
                          >
                            {downloadingId === payment.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Download className="w-4 h-4" />
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
