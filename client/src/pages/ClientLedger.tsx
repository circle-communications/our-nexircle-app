import { useParams, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText, DollarSign, TrendingUp } from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";

interface Payment {
  id: string;
  amount: string;
  paymentDate: Date;
  paymentMethod: string;
  reference?: string;
}

interface Invoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: Date;
  dueDate: Date;
  status: string;
  total: string;
  amountPaid: string;
  amountDue: string;
  currency: string;
  paymentHistory: Payment[];
}

interface ClientLedgerData {
  client: {
    id: string;
    name: string;
    email?: string;
    phone?: string;
  };
  totalInvoiced: string;
  totalPaid: string;
  outstandingBalance: string;
  invoices: Invoice[];
}

export default function ClientLedger() {
  const params = useParams();
  const clientId = params.id;

  const { data: ledger, isLoading } = useQuery<ClientLedgerData>({
    queryKey: ["/api/clients", clientId, "ledger"],
  });

  const { data: companySettings } = useQuery<any>({
    queryKey: ["/api/company-settings"],
  });

  const currency = companySettings?.currency || "USD";
  const currencySymbol = getCurrencySymbol(currency);

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      draft: { variant: "secondary", label: "Draft" },
      sent: { variant: "outline", label: "Sent" },
      viewed: { variant: "outline", label: "Viewed" },
      paid: { variant: "default", label: "Paid" },
      partially_paid: { variant: "outline", label: "Partially Paid" },
      overdue: { variant: "destructive", label: "Overdue" },
      cancelled: { variant: "secondary", label: "Cancelled" },
    };
    const statusInfo = statusMap[status] || { variant: "secondary" as const, label: status };
    return <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="text-muted-foreground">Loading client ledger...</div>
        </div>
      </div>
    );
  }

  if (!ledger) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <p className="text-muted-foreground">Client not found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/clients">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-client-name">{ledger.client.name}</h1>
            <p className="text-sm md:text-base text-muted-foreground">Account Ledger & Balance Sheet</p>
          </div>
        </div>
      </div>

      {/* Client Info */}
      {(ledger.client.email || ledger.client.phone) && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {ledger.client.email && (
              <p className="text-sm">
                <span className="font-medium">Email:</span> {ledger.client.email}
              </p>
            )}
            {ledger.client.phone && (
              <p className="text-sm">
                <span className="font-medium">Phone:</span> {ledger.client.phone}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Financial Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Invoiced</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-invoiced">
              {currencySymbol}{parseFloat(ledger.totalInvoiced).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Across {ledger.invoices.length} invoice{ledger.invoices.length !== 1 ? 's' : ''}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="text-total-paid">
              {currencySymbol}{parseFloat(ledger.totalPaid).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Payments received
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outstanding Balance</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div 
              className={`text-2xl font-bold ${parseFloat(ledger.outstandingBalance) > 0 ? 'text-orange-600 dark:text-orange-400' : 'text-green-600 dark:text-green-400'}`}
              data-testid="text-outstanding-balance"
            >
              {currencySymbol}{parseFloat(ledger.outstandingBalance).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Amount due
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Invoices List */}
      <Card>
        <CardHeader>
          <CardTitle>Invoice History</CardTitle>
          <CardDescription>All invoices and payment transactions for this client</CardDescription>
        </CardHeader>
        <CardContent>
          {ledger.invoices.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No invoices found for this client
            </div>
          ) : (
            <div className="space-y-4">
              {ledger.invoices.map((invoice) => (
                <Card key={invoice.id} className="overflow-hidden" data-testid={`card-invoice-${invoice.id}`}>
                  <CardHeader className="bg-muted/50">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <CardTitle className="text-base">
                            <Link href={`/invoices/${invoice.id}`}>
                              <span className="hover:underline cursor-pointer" data-testid={`link-invoice-${invoice.id}`}>
                                {invoice.invoiceNumber}
                              </span>
                            </Link>
                          </CardTitle>
                          {getStatusBadge(invoice.status)}
                        </div>
                        <CardDescription>
                          Issued: {new Date(invoice.invoiceDate).toLocaleDateString()} | 
                          Due: {new Date(invoice.dueDate).toLocaleDateString()}
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-bold">{currencySymbol}{parseFloat(invoice.total).toFixed(2)}</div>
                        {parseFloat(invoice.amountDue) > 0 && (
                          <div className="text-sm text-muted-foreground">
                            Due: {currencySymbol}{parseFloat(invoice.amountDue).toFixed(2)}
                          </div>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  
                  {invoice.paymentHistory && invoice.paymentHistory.length > 0 && (
                    <CardContent className="pt-4">
                      <div className="space-y-2">
                        <h4 className="text-sm font-medium">Payment History ({invoice.paymentHistory.length})</h4>
                        {invoice.paymentHistory.map((payment) => {
                          const paymentAmount = parseFloat(payment.amount);
                          return (
                            <div 
                              key={payment.id} 
                              className="flex items-center justify-between text-sm py-2 border-b last:border-0"
                              data-testid={`payment-${payment.id}`}
                            >
                              <div>
                                <div className="font-medium">{new Date(payment.paymentDate).toLocaleDateString()}</div>
                                <div className="text-muted-foreground text-xs">
                                  {payment.paymentMethod.replace('_', ' ').toUpperCase()}
                                  {payment.reference && ` • Ref: ${payment.reference}`}
                                </div>
                              </div>
                              <div className="font-bold text-green-600 dark:text-green-400">
                                +{currencySymbol}{paymentAmount.toFixed(2)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  )}
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
