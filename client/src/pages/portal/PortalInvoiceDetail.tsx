import { useEffect, useState } from "react";
import { useLocation, Link, useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, FileText, Download, CreditCard, Loader2, Calendar, Building2, Mail, Phone, MapPin } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { getCurrencySymbol } from "@/lib/currency";

interface InvoiceWithItems {
  invoice: {
    id: string;
    invoiceNumber: string;
    clientId: string;
    invoiceDate: string;
    dueDate: string;
    status: string;
    subtotal: string;
    discount: string;
    taxAmount: string;
    shippingCost: string;
    adjustment: string;
    total: string;
    amountPaid: string;
    amountDue: string;
    currency: string;
    reference: string | null;
    terms: string | null;
    notes: string | null;
  };
  items: {
    id: string;
    itemName: string;
    description: string | null;
    quantity: string;
    rate: string;
    discount: string;
    taxRate: string;
    amount: string;
  }[];
  client: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    company: string | null;
    billingAddress: string | null;
  } | null;
  companySettings: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    zipCode: string | null;
    country: string | null;
    logoUrl: string | null;
  } | null;
}

export default function PortalInvoiceDetail() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const [clientId, setClientId] = useState<string | null>(null);
  const { toast } = useToast();
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  useEffect(() => {
    const storedClientId = sessionStorage.getItem("portalClientId");
    
    if (!storedClientId) {
      setLocation("/client-portal/login");
      return;
    }

    setClientId(storedClientId);
  }, [setLocation]);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const paymentStatus = urlParams.get("payment");
    
    if (paymentStatus === "success") {
      toast({
        title: "Payment Successful",
        description: "Thank you for your payment. The invoice will be updated shortly.",
      });
      window.history.replaceState({}, "", window.location.pathname);
    } else if (paymentStatus === "cancelled") {
      toast({
        title: "Payment Cancelled",
        description: "Your payment was cancelled. You can try again anytime.",
        variant: "destructive",
      });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, [toast]);

  const { data, isLoading } = useQuery<InvoiceWithItems>({
    queryKey: ["/api/portal/invoices", params.id],
    enabled: !!clientId && !!params.id,
    retry: false,
  });

  const paymentMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/portal/invoices/${params.id}/pay`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create payment session");
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      if (data.paymentUrl) {
        window.location.href = data.paymentUrl;
      } else {
        toast({
          title: "Error",
          description: "No payment URL received",
          variant: "destructive",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Payment Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleDownloadPDF = async () => {
    try {
      setIsDownloadingPDF(true);
      const response = await fetch(`/api/portal/invoices/${params.id}/pdf`, {
        method: "GET",
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Failed to generate PDF");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `invoice-${data?.invoice.invoiceNumber || params.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Success",
        description: "Invoice PDF downloaded successfully",
      });
    } catch (error) {
      console.error('Failed to download PDF:', error);
      toast({
        title: "Error",
        description: "Failed to generate PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      draft: "secondary",
      sent: "default",
      paid: "outline",
      overdue: "destructive",
      partially_paid: "outline",
    };

    const labels: Record<string, string> = {
      draft: "Draft",
      sent: "Sent",
      paid: "Paid",
      overdue: "Overdue",
      partially_paid: "Partially Paid",
    };

    return (
      <Badge variant={variants[status] || "default"} data-testid={`badge-status-${status}`}>
        {labels[status] || status}
      </Badge>
    );
  };

  if (!clientId || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Loading invoice...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Invoice not found</p>
          <Link href="/client-portal/invoices">
            <Button variant="ghost" className="mt-4">Back to Invoices</Button>
          </Link>
        </div>
      </div>
    );
  }

  const { invoice, items, client, companySettings } = data;
  const currencySymbol = getCurrencySymbol(invoice.currency || "USD");
  const amountDue = parseFloat(invoice.amountDue);
  const canPay = amountDue > 0 && invoice.status !== "paid";

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-5xl mx-auto p-4 md:p-6">
        <div className="mb-6">
          <Link href="/client-portal/invoices">
            <Button variant="ghost" size="sm" data-testid="button-back">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Invoices
            </Button>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-invoice-number">
              Invoice {invoice.invoiceNumber}
            </h1>
            <div className="flex items-center gap-2 mt-2">
              {getStatusBadge(invoice.status)}
              <span className="text-sm text-muted-foreground">
                Due: {format(new Date(invoice.dueDate), "MMM dd, yyyy")}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button 
              onClick={handleDownloadPDF} 
              variant="outline" 
              disabled={isDownloadingPDF}
              data-testid="button-download-pdf"
            >
              {isDownloadingPDF ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Download PDF
            </Button>
            {canPay && (
              <Button 
                onClick={() => paymentMutation.mutate()}
                disabled={paymentMutation.isPending}
                data-testid="button-pay-now"
              >
                {paymentMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <CreditCard className="mr-2 h-4 w-4" />
                )}
                Pay {currencySymbol}{amountDue.toLocaleString()}
              </Button>
            )}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 mb-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                From
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {companySettings ? (
                <>
                  <p className="font-semibold">{companySettings.name}</p>
                  {companySettings.address && (
                    <p className="text-sm text-muted-foreground">{companySettings.address}</p>
                  )}
                  {(companySettings.city || companySettings.state || companySettings.zipCode) && (
                    <p className="text-sm text-muted-foreground">
                      {[companySettings.city, companySettings.state, companySettings.zipCode].filter(Boolean).join(", ")}
                    </p>
                  )}
                  {companySettings.email && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Mail className="h-3 w-3" /> {companySettings.email}
                    </p>
                  )}
                  {companySettings.phone && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {companySettings.phone}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-muted-foreground">Company information not available</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                Invoice Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Invoice Date</span>
                <span className="text-sm font-medium">{format(new Date(invoice.invoiceDate), "MMM dd, yyyy")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Due Date</span>
                <span className="text-sm font-medium">{format(new Date(invoice.dueDate), "MMM dd, yyyy")}</span>
              </div>
              {invoice.reference && (
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Reference</span>
                  <span className="text-sm font-medium">{invoice.reference}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Line Items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px]">
                <thead className="border-b">
                  <tr className="text-left text-sm text-muted-foreground">
                    <th className="pb-3">Item</th>
                    <th className="pb-3 text-right">Qty</th>
                    <th className="pb-3 text-right">Rate</th>
                    <th className="pb-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((item) => (
                    <tr key={item.id} className="text-sm" data-testid={`row-item-${item.id}`}>
                      <td className="py-3">
                        <p className="font-medium">{item.itemName}</p>
                        {item.description && (
                          <p className="text-xs text-muted-foreground mt-1">{item.description}</p>
                        )}
                      </td>
                      <td className="py-3 text-right">{parseFloat(item.quantity).toLocaleString()}</td>
                      <td className="py-3 text-right">{currencySymbol}{parseFloat(item.rate).toLocaleString()}</td>
                      <td className="py-3 text-right font-medium">{currencySymbol}{parseFloat(item.amount).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Separator className="my-4" />

            <div className="space-y-2 max-w-xs ml-auto">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">{currencySymbol}{parseFloat(invoice.subtotal).toLocaleString()}</span>
              </div>
              {parseFloat(invoice.discount) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Discount</span>
                  <span className="font-medium text-green-600">-{currencySymbol}{parseFloat(invoice.discount).toLocaleString()}</span>
                </div>
              )}
              {parseFloat(invoice.taxAmount) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax</span>
                  <span className="font-medium">{currencySymbol}{parseFloat(invoice.taxAmount).toLocaleString()}</span>
                </div>
              )}
              {parseFloat(invoice.shippingCost) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Shipping</span>
                  <span className="font-medium">{currencySymbol}{parseFloat(invoice.shippingCost).toLocaleString()}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span>{currencySymbol}{parseFloat(invoice.total).toLocaleString()}</span>
              </div>
              {parseFloat(invoice.amountPaid) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Amount Paid</span>
                  <span className="font-medium text-green-600">-{currencySymbol}{parseFloat(invoice.amountPaid).toLocaleString()}</span>
                </div>
              )}
              {amountDue > 0 && (
                <div className="flex justify-between text-lg font-bold text-primary">
                  <span>Amount Due</span>
                  <span>{currencySymbol}{amountDue.toLocaleString()}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {invoice.notes && (
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{invoice.notes}</p>
            </CardContent>
          </Card>
        )}

        {invoice.terms && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Terms & Conditions</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{invoice.terms}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
