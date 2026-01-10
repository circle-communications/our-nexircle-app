import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, FileText, Edit, Download, FileCheck, Mail } from "lucide-react";
import { Link, useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import StatusBadge from "@/components/StatusBadge";
import { Loader2 } from "lucide-react";
import { SendEmailDialog } from "@/components/SendEmailDialog";
import { getCurrencySymbol } from "@/lib/currency";
import { useState } from "react";

interface EstimateWithItems {
  estimate: {
    id: string;
    estimateNumber: string;
    clientId: string;
    estimateDate: string;
    validUntil: string;
    status: string;
    subtotal: string;
    discount: string;
    taxAmount: string;
    total: string;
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

export default function EstimateDetail() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
  const [isSendEmailOpen, setIsSendEmailOpen] = useState(false);

  const { data, isLoading } = useQuery<EstimateWithItems>({
    queryKey: ["/api/estimates", params.id],
  });

  // Fetch company settings for currency
  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  // Get currency symbol from estimate or company settings
  const currencySymbol = getCurrencySymbol(data?.estimate.currency || (companySettings as any)?.currency || "USD");

  const convertMutation = useMutation({
    mutationFn: async () => {
      const { estimate, items } = data!;
      
      // Prepare invoice data from estimate
      const invoiceData = {
        clientId: estimate.clientId,
        invoiceDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days from now
        status: "draft",
        subtotal: estimate.subtotal,
        discount: estimate.discount,
        taxAmount: estimate.taxAmount,
        shippingCost: "0",
        adjustment: "0",
        total: estimate.total,
        amountPaid: "0",
        amountDue: estimate.total,
        currency: estimate.currency,
        reference: estimate.reference,
        terms: estimate.terms,
        notes: estimate.notes,
      };

      // Prepare invoice items from estimate items
      const invoiceItems = items.map(item => ({
        itemId: null,
        itemName: item.itemName,
        description: item.description,
        quantity: item.quantity,
        rate: item.rate,
        discount: item.discount,
        taxRate: item.taxRate,
        amount: item.amount,
      }));

      const response = await apiRequest("POST", `/api/estimates/${params.id}/convert`, {
        invoiceData,
        invoiceItems,
      });
      return response.json();
    },
    onSuccess: (invoice: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/estimates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimates/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimates", params.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices/paginated"] });
      toast({
        title: "Success",
        description: `Estimate converted to invoice ${invoice.invoiceNumber}`,
      });
      setLocation(`/invoices/${invoice.id}`);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to convert estimate to invoice",
        variant: "destructive",
      });
    },
  });

  const handleConvertToInvoice = () => {
    if (window.confirm("Are you sure you want to convert this estimate to an invoice? This action cannot be undone.")) {
      convertMutation.mutate();
    }
  };

  const handleDownloadPDF = async () => {
    try {
      setIsDownloadingPDF(true);
      const response = await fetch(`/api/estimates/${params.id}/generate-pdf`, {
        method: "POST",
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Failed to generate PDF");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `estimate-${data?.estimate.estimateNumber || params.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Success",
        description: "Estimate PDF downloaded successfully",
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
        <p className="text-lg text-muted-foreground">Estimate not found</p>
        <Link href="/estimates">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Estimates
          </Button>
        </Link>
      </div>
    );
  }

  const { estimate, items, client } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Link href="/estimates">
            <Button variant="outline" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">{estimate.estimateNumber}</h1>
            <p className="text-sm md:text-base text-muted-foreground">Estimate Details</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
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
          {estimate.status !== "converted" && (
            <Button 
              onClick={handleConvertToInvoice} 
              variant="default"
              disabled={convertMutation.isPending}
              data-testid="button-convert-to-invoice"
            >
              {convertMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Converting...
                </>
              ) : (
                <>
                  <FileCheck className="mr-2 h-4 w-4" />
                  Convert to Invoice
                </>
              )}
            </Button>
          )}
          <Link href={`/estimates/${params.id}/edit`}>
            <Button data-testid="button-edit">
              <Edit className="mr-2 h-4 w-4" />
              Edit Estimate
            </Button>
          </Link>
        </div>
      </div>

      {/* Send Email Dialog */}
      <SendEmailDialog
        open={isSendEmailOpen}
        onOpenChange={setIsSendEmailOpen}
        documentType="estimate"
        documentId={params.id || ""}
        documentNumber={estimate.estimateNumber}
        defaultEmail={client?.email || ""}
        defaultSubject={`Estimate ${estimate.estimateNumber}`}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Estimate Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <StatusBadge status={estimate.status as any} type="estimate" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Estimate Date</p>
                <p className="font-medium">{new Date(estimate.estimateDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Valid Until</p>
                <p className="font-medium">{new Date(estimate.validUntil).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Reference</p>
                <p className="font-medium">{estimate.reference || "—"}</p>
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
                <span className="font-medium">{currencySymbol}{parseFloat(estimate.subtotal).toLocaleString()}</span>
              </div>
              {parseFloat(estimate.discount) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Discount:</span>
                  <span className="font-medium">-{currencySymbol}{parseFloat(estimate.discount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tax:</span>
                <span className="font-medium">{currencySymbol}{parseFloat(estimate.taxAmount).toLocaleString()}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Total:</span>
                <span>{currencySymbol}{parseFloat(estimate.total).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {(estimate.terms || estimate.notes) && (
        <Card>
          <CardHeader>
            <CardTitle>Additional Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {estimate.terms && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Terms & Conditions</p>
                <p className="text-sm">{estimate.terms}</p>
              </div>
            )}
            {estimate.notes && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Notes</p>
                <p className="text-sm">{estimate.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
