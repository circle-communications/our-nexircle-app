import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, FileText, Edit, Download, DollarSign, Mail, Link as LinkIcon } from "lucide-react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import StatusBadge from "@/components/StatusBadge";
import { Loader2 } from "lucide-react";
import RecordPayment from "@/components/RecordPayment";
import { SendEmailDialog } from "@/components/SendEmailDialog";
import { GeneratePaymentLinkDialog } from "@/components/GeneratePaymentLinkDialog";
import { getCurrencySymbol } from "@/lib/currency";
import type { Payment } from "@shared/schema";
import { useState } from "react";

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
}

export default function InvoiceDetail() {
  const params = useParams();
  const { toast } = useToast();
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
  const [isSendEmailOpen, setIsSendEmailOpen] = useState(false);
  const [isPaymentLinkOpen, setIsPaymentLinkOpen] = useState(false);

  const { data, isLoading } = useQuery<InvoiceWithItems>({
    queryKey: ["/api/invoices", params.id],
  });

  const { data: payments = [] } = useQuery<Payment[]>({
    queryKey: ["/api/invoices", params.id, "payments"],
  });

  // Fetch company settings for currency
  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  // Get currency symbol from invoice or company settings
  const currencySymbol = getCurrencySymbol(data?.invoice.currency || (companySettings as any)?.currency || "USD");

  const handleDownloadPDF = async () => {
    try {
      setIsDownloadingPDF(true);
      const response = await fetch(`/api/invoices/${params.id}/generate-pdf`, {
        method: "POST",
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <FileText className="h-16 w-16 text-muted-foreground" />
        <p className="text-lg text-muted-foreground">Invoice not found</p>
        <Link href="/invoices">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Invoices
          </Button>
        </Link>
      </div>
    );
  }

  const { invoice, items, client } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Link href="/invoices">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">{invoice.invoiceNumber}</h1>
            <p className="text-sm md:text-base text-muted-foreground">Invoice Details</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {parseFloat(invoice.amountDue) > 0 && (
            <RecordPayment invoice={invoice} />
          )}
          {parseFloat(invoice.amountDue) > 0 && (
            <Button 
              onClick={() => setIsPaymentLinkOpen(true)} 
              variant="outline" 
              data-testid="button-generate-payment-link"
            >
              <LinkIcon className="mr-2 h-4 w-4" />
              Payment Link
            </Button>
          )}
          <Button 
            onClick={() => setIsSendEmailOpen(true)} 
            variant="outline" 
            data-testid="button-send-email"
          >
            <Mail className="mr-2 h-4 w-4" />
            Send Email
          </Button>
          <Button onClick={handleDownloadPDF} variant="outline" disabled={isDownloadingPDF} data-testid="button-download-pdf">
            {isDownloadingPDF ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Download PDF
          </Button>
          <Link href={`/invoices/${params.id}/edit`}>
            <Button>
              <Edit className="mr-2 h-4 w-4" />
              Edit Invoice
            </Button>
          </Link>
        </div>
      </div>

      {/* Send Email Dialog */}
      <SendEmailDialog
        open={isSendEmailOpen}
        onOpenChange={setIsSendEmailOpen}
        documentType="invoice"
        documentId={params.id || ""}
        documentNumber={invoice.invoiceNumber}
        defaultEmail={client?.email || ""}
        defaultSubject={`Invoice ${invoice.invoiceNumber}`}
      />

      {/* Generate Payment Link Dialog */}
      <GeneratePaymentLinkDialog
        open={isPaymentLinkOpen}
        onOpenChange={setIsPaymentLinkOpen}
        invoiceId={params.id || ""}
        invoiceNumber={invoice.invoiceNumber}
        amountDue={invoice.amountDue}
        currency={invoice.currency}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Invoice Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <StatusBadge status={invoice.status as any} type="invoice" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Invoice Date</p>
                <p className="font-medium">{new Date(invoice.invoiceDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Due Date</p>
                <p className="font-medium">{new Date(invoice.dueDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Reference</p>
                <p className="font-medium">{invoice.reference || "—"}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Client Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {client ? (
              <>
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-medium">{client.name}</p>
                </div>
                {client.company && (
                  <div>
                    <p className="text-sm text-muted-foreground">Company</p>
                    <p className="font-medium">{client.company}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="font-medium">{client.email}</p>
                </div>
                {client.phone && (
                  <div>
                    <p className="text-sm text-muted-foreground">Phone</p>
                    <p className="font-medium">{client.phone}</p>
                  </div>
                )}
                {client.billingAddress && (
                  <div>
                    <p className="text-sm text-muted-foreground">Billing Address</p>
                    <p className="font-medium">{client.billingAddress}</p>
                  </div>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">No client information</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Line Items</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b">
                  <tr className="text-left text-sm text-muted-foreground">
                    <th className="pb-2">Item</th>
                    <th className="pb-2 text-right">Quantity</th>
                    <th className="pb-2 text-right">Rate</th>
                    <th className="pb-2 text-right">Discount</th>
                    <th className="pb-2 text-right">Tax</th>
                    <th className="pb-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((item) => (
                    <tr key={item.id} className="text-sm">
                      <td className="py-3">
                        <p className="font-medium">{item.itemName}</p>
                        {item.description && (
                          <p className="text-xs text-muted-foreground">{item.description}</p>
                        )}
                      </td>
                      <td className="py-3 text-right">{parseFloat(item.quantity).toLocaleString()}</td>
                      <td className="py-3 text-right">{currencySymbol}{parseFloat(item.rate).toLocaleString()}</td>
                      <td className="py-3 text-right">{currencySymbol}{parseFloat(item.discount).toLocaleString()}</td>
                      <td className="py-3 text-right">{parseFloat(item.taxRate)}%</td>
                      <td className="py-3 text-right font-medium">{currencySymbol}{parseFloat(item.amount).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal:</span>
                <span className="font-medium">{currencySymbol}{parseFloat(invoice.subtotal).toLocaleString()}</span>
              </div>
              {parseFloat(invoice.discount) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Discount:</span>
                  <span className="font-medium">-{currencySymbol}{parseFloat(invoice.discount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tax:</span>
                <span className="font-medium">{currencySymbol}{parseFloat(invoice.taxAmount).toLocaleString()}</span>
              </div>
              {parseFloat(invoice.shippingCost) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Shipping:</span>
                  <span className="font-medium">{currencySymbol}{parseFloat(invoice.shippingCost).toLocaleString()}</span>
                </div>
              )}
              {parseFloat(invoice.adjustment) !== 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Adjustment:</span>
                  <span className="font-medium">{currencySymbol}{parseFloat(invoice.adjustment).toLocaleString()}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Total:</span>
                <span>{currencySymbol}{parseFloat(invoice.total).toLocaleString()}</span>
              </div>
              {parseFloat(invoice.amountPaid) > 0 && (
                <>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Amount Paid:</span>
                    <span className="font-medium text-green-600">-{currencySymbol}{parseFloat(invoice.amountPaid).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold">
                    <span>Amount Due:</span>
                    <span className="text-primary">{currencySymbol}{parseFloat(invoice.amountDue).toLocaleString()}</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
        </CardHeader>
        <CardContent>
          {payments.length > 0 ? (
            <div className="space-y-3">
              {payments.map((payment) => (
                <div key={payment.id} className="flex items-center justify-between py-3 border-b last:border-0">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-green-100 text-green-600">
                      <DollarSign className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-medium">{currencySymbol}{parseFloat(payment.amount).toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(payment.paymentDate).toLocaleDateString()} 
                        {payment.paymentMethod && ` • ${payment.paymentMethod.replace('_', ' ')}`}
                      </p>
                      {payment.reference && (
                        <p className="text-xs text-muted-foreground">Ref: {payment.reference}</p>
                      )}
                    </div>
                  </div>
                  <Link href={`/payments/${payment.id}`}>
                    <Button variant="ghost" size="sm" data-testid={`link-payment-${payment.id}`}>
                      View Details
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8">No payments recorded yet</p>
          )}
        </CardContent>
      </Card>

      {(invoice.terms || invoice.notes) && (
        <Card>
          <CardHeader>
            <CardTitle>Additional Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {invoice.terms && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Terms & Conditions</p>
                <p className="text-sm">{invoice.terms}</p>
              </div>
            )}
            {invoice.notes && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Notes</p>
                <p className="text-sm">{invoice.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
