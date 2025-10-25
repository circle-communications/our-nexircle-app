import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText, Edit, Download, RefreshCw } from "lucide-react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import StatusBadge from "@/components/StatusBadge";
import { Loader2 } from "lucide-react";

interface RecurringInvoice {
  id: string;
  invoiceNumber: string;
  clientId: string;
  frequency: string;
  startDate: string;
  endDate: string | null;
  nextInvoiceDate: string;
  status: string;
  amount: string;
  currency: string;
  reference: string | null;
  notes: string | null;
}

interface RecurringInvoiceWithClient {
  recurringInvoice: RecurringInvoice;
  client: {
    id: string;
    name: string;
    email: string;
    company: string | null;
  } | null;
}

export default function RecurringInvoiceDetail() {
  const params = useParams();

  const { data, isLoading } = useQuery<RecurringInvoiceWithClient>({
    queryKey: ["/api/recurring-invoices", params.id],
  });

  const handleDownloadPDF = async () => {
    try {
      const response = await fetch(`/api/recurring-invoices/${params.id}/pdf`, {
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Failed to generate PDF");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `recurring-invoice-${data?.recurringInvoice.invoiceNumber || params.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Failed to download PDF:', error);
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
        <p className="text-lg text-muted-foreground">Recurring invoice not found</p>
        <Link href="/recurring-invoices">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Recurring Invoices
          </Button>
        </Link>
      </div>
    );
  }

  const { recurringInvoice, client } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href="/recurring-invoices">
            <Button variant="outline" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold">{recurringInvoice.invoiceNumber}</h1>
            <p className="text-muted-foreground">Recurring Invoice Details</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={handleDownloadPDF} variant="outline" data-testid="button-download-pdf">
            <Download className="mr-2 h-4 w-4" />
            Download PDF
          </Button>
          <Link href={`/recurring-invoices/${params.id}/edit`}>
            <Button data-testid="button-edit">
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5" />
              Schedule Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <StatusBadge status={recurringInvoice.status as any} module="recurring" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Frequency</p>
                <Badge variant="outline">{recurringInvoice.frequency}</Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Start Date</p>
                <p className="font-medium">{new Date(recurringInvoice.startDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Next Invoice</p>
                <p className="font-medium">{new Date(recurringInvoice.nextInvoiceDate).toLocaleDateString()}</p>
              </div>
              {recurringInvoice.endDate && (
                <div className="col-span-2">
                  <p className="text-sm text-muted-foreground">End Date</p>
                  <p className="font-medium">{new Date(recurringInvoice.endDate).toLocaleDateString()}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Invoice Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Amount</p>
              <p className="text-2xl font-bold">${parseFloat(recurringInvoice.amount).toLocaleString()}</p>
            </div>
            {client && (
              <div>
                <p className="text-sm text-muted-foreground">Client</p>
                <p className="font-medium">{client.name}</p>
                {client.company && <p className="text-sm text-muted-foreground">{client.company}</p>}
              </div>
            )}
            <div>
              <p className="text-sm text-muted-foreground">Reference</p>
              <p className="font-medium">{recurringInvoice.reference || "—"}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {recurringInvoice.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{recurringInvoice.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
