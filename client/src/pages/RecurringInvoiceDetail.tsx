import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, FileText, Edit, Download, RefreshCw } from "lucide-react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import StatusBadge from "@/components/StatusBadge";
import { Loader2 } from "lucide-react";

interface RecurringInvoiceWithItems {
  recurringInvoice: {
    id: string;
    recurringNumber: string;
    clientId: string;
    frequency: string;
    startDate: string;
    endDate: string | null;
    nextInvoiceDate: string;
    isActive: boolean;
    subtotal: string;
    discount: string;
    taxAmount: string;
    shippingCost: string;
    adjustment: string;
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

export default function RecurringInvoiceDetail() {
  const params = useParams();

  const { data, isLoading } = useQuery<RecurringInvoiceWithItems>({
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
      a.download = `recurring-invoice-${data?.recurringInvoice.recurringNumber || params.id}.pdf`;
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

  const { recurringInvoice, items, client } = data;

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
            <h1 className="text-3xl font-bold">{recurringInvoice.recurringNumber}</h1>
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
              Edit Recurring Invoice
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recurring Invoice Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <StatusBadge status={recurringInvoice.isActive ? "active" : "paused"} type="recurring" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Frequency</p>
                <Badge variant="outline" className="capitalize">{recurringInvoice.frequency}</Badge>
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
                <div>
                  <p className="text-sm text-muted-foreground">End Date</p>
                  <p className="font-medium">{new Date(recurringInvoice.endDate).toLocaleDateString()}</p>
                </div>
              )}
              <div>
                <p className="text-sm text-muted-foreground">Reference</p>
                <p className="font-medium">{recurringInvoice.reference || "—"}</p>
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
                      <td className="py-3 text-right">${parseFloat(item.rate).toLocaleString()}</td>
                      <td className="py-3 text-right">${parseFloat(item.discount).toLocaleString()}</td>
                      <td className="py-3 text-right">{parseFloat(item.taxRate)}%</td>
                      <td className="py-3 text-right font-medium">${parseFloat(item.amount).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal:</span>
                <span className="font-medium">${parseFloat(recurringInvoice.subtotal).toLocaleString()}</span>
              </div>
              {parseFloat(recurringInvoice.discount) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Discount:</span>
                  <span className="font-medium">-${parseFloat(recurringInvoice.discount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tax:</span>
                <span className="font-medium">${parseFloat(recurringInvoice.taxAmount).toLocaleString()}</span>
              </div>
              {parseFloat(recurringInvoice.shippingCost) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Shipping:</span>
                  <span className="font-medium">${parseFloat(recurringInvoice.shippingCost).toLocaleString()}</span>
                </div>
              )}
              {parseFloat(recurringInvoice.adjustment) !== 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Adjustment:</span>
                  <span className="font-medium">${parseFloat(recurringInvoice.adjustment).toLocaleString()}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Total:</span>
                <span>${parseFloat(recurringInvoice.total).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {(recurringInvoice.terms || recurringInvoice.notes) && (
        <Card>
          <CardHeader>
            <CardTitle>Additional Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {recurringInvoice.terms && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Terms & Conditions</p>
                <p className="text-sm">{recurringInvoice.terms}</p>
              </div>
            )}
            {recurringInvoice.notes && (
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Notes</p>
                <p className="text-sm">{recurringInvoice.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
