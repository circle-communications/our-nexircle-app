import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText, Edit, Download, DollarSign } from "lucide-react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { getCurrencySymbol } from "@/lib/currency";

interface Payment {
  id: string;
  invoiceId: string | null;
  clientId: string;
  paymentDate: string;
  amount: string;
  paymentMethod: string;
  reference: string | null;
  notes: string | null;
}

interface PaymentWithRelations {
  payment: Payment;
  client: {
    id: string;
    name: string;
    email: string;
    company: string | null;
  } | null;
  invoice: {
    id: string;
    invoiceNumber: string;
    total: string;
  } | null;
}

export default function PaymentDetail() {
  const params = useParams();
  const { toast } = useToast();
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  const { data, isLoading } = useQuery<PaymentWithRelations>({
    queryKey: ["/api/payments", params.id],
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const handleDownloadPDF = async () => {
    try {
      setIsDownloadingPDF(true);
      const response = await fetch(`/api/payments/${params.id}/generate-receipt-pdf`, {
        method: "POST",
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Failed to generate PDF");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `payment-receipt-${params.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Success",
        description: "Payment receipt PDF downloaded successfully",
      });
    } catch (error) {
      console.error('Failed to download PDF:', error);
      toast({
        title: "Error",
        description: "Failed to generate payment receipt PDF. Please try again.",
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
        <p className="text-lg text-muted-foreground">Payment not found</p>
        <Link href="/payments">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Payments
          </Button>
        </Link>
      </div>
    );
  }

  const { payment, client, invoice } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Link href="/payments">
            <Button variant="outline" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Payment Details</h1>
            <p className="text-sm md:text-base text-muted-foreground">
              {new Date(payment.paymentDate).toLocaleDateString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button onClick={handleDownloadPDF} variant="outline" disabled={isDownloadingPDF} data-testid="button-download-pdf">
            {isDownloadingPDF ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Download PDF
          </Button>
          <Link href={`/payments/${params.id}/edit`}>
            <Button data-testid="button-edit">
              <Edit className="mr-2 h-4 w-4" />
              Edit Payment
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Payment Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <p className="text-sm text-muted-foreground">Amount</p>
                <p className="text-2xl font-bold text-green-600">{currencySymbol}{parseFloat(payment.amount).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Payment Date</p>
                <p className="font-medium">{new Date(payment.paymentDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Payment Method</p>
                <Badge variant="outline">{payment.paymentMethod}</Badge>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-muted-foreground">Reference</p>
                <p className="font-medium">{payment.reference || "—"}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Related Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {client && (
              <div>
                <p className="text-sm text-muted-foreground">Client</p>
                <p className="font-medium">{client.name}</p>
                {client.company && <p className="text-sm text-muted-foreground">{client.company}</p>}
              </div>
            )}
            {invoice && (
              <div>
                <p className="text-sm text-muted-foreground">Invoice</p>
                <Link href={`/invoices/${invoice.id}`}>
                  <span className="font-medium hover:text-primary cursor-pointer" data-testid="link-invoice">
                    {invoice.invoiceNumber}
                  </span>
                </Link>
                <p className="text-sm text-muted-foreground">Total: {currencySymbol}{parseFloat(invoice.total).toLocaleString()}</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {payment.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{payment.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
