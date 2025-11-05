import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Eye, AlertCircle } from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";
import RecordPayment from "@/components/RecordPayment";

interface PartialPaymentInvoice {
  id: string;
  invoiceNumber: string;
  clientName: string;
  invoiceDate: Date;
  dueDate: Date;
  total: string;
  amountPaid: string;
  amountDue: string;
  currency: string;
  status: string;
}

export default function PartialPayments() {
  const { data: invoices, isLoading } = useQuery<PartialPaymentInvoice[]>({
    queryKey: ["/api/partial-payments"],
  });

  const { data: companySettings } = useQuery<any>({
    queryKey: ["/api/company-settings"],
  });

  const currency = companySettings?.currency || "USD";
  const currencySymbol = getCurrencySymbol(currency);

  const totalOutstanding = invoices?.reduce((sum, inv) => 
    sum + parseFloat(inv.amountDue || "0"), 0
  ) || 0;

  const totalPaid = invoices?.reduce((sum, inv) => 
    sum + parseFloat(inv.amountPaid || "0"), 0
  ) || 0;

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Partial Payments</h1>
          <p className="text-muted-foreground">Track invoices with partial payment status</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Invoices with Partial Payments</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-partial-payment-count">
              {invoices?.length || 0}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Awaiting full payment
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Paid So Far</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="text-total-paid">
              {currencySymbol}{totalPaid.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Partial payments received
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outstanding Amount</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600 dark:text-orange-400" data-testid="text-total-outstanding">
              {currencySymbol}{totalOutstanding.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Still to be collected
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Partial Payments List */}
      <Card>
        <CardHeader>
          <CardTitle>Partially Paid Invoices</CardTitle>
          <CardDescription>Invoices that have received partial payment but are not fully paid</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">Loading partial payments...</div>
          ) : !invoices || invoices.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No partial payments found</p>
              <p className="text-sm text-muted-foreground mt-1">
                All invoices are either fully paid or unpaid
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {invoices.map((invoice) => {
                const total = parseFloat(invoice.total);
                const paid = parseFloat(invoice.amountPaid || "0");
                const due = parseFloat(invoice.amountDue || "0");
                const percentPaid = total > 0 ? (paid / total) * 100 : 0;
                const isOverdue = new Date(invoice.dueDate) < new Date();

                return (
                  <Card key={invoice.id} className="overflow-hidden" data-testid={`card-partial-payment-${invoice.id}`}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-2">
                            <Link href={`/invoices/${invoice.id}`}>
                              <span className="font-semibold hover:underline cursor-pointer" data-testid={`link-invoice-${invoice.id}`}>
                                {invoice.invoiceNumber}
                              </span>
                            </Link>
                            {isOverdue && (
                              <Badge variant="destructive" className="text-xs">Overdue</Badge>
                            )}
                          </div>
                          
                          <div className="text-sm text-muted-foreground">
                            <div>Client: <span className="font-medium text-foreground">{invoice.clientName}</span></div>
                            <div className="flex gap-4 mt-1">
                              <span>Issued: {new Date(invoice.invoiceDate).toLocaleDateString()}</span>
                              <span>Due: {new Date(invoice.dueDate).toLocaleDateString()}</span>
                            </div>
                          </div>

                          {/* Payment Progress Bar */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-muted-foreground">{percentPaid.toFixed(0)}% paid</span>
                              <span className="font-medium">
                                {currencySymbol}{paid.toFixed(2)} of {currencySymbol}{total.toFixed(2)}
                              </span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-2">
                              <div 
                                className="bg-primary h-2 rounded-full transition-all"
                                style={{ width: `${percentPaid}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        <div className="text-right space-y-2">
                          <div>
                            <div className="text-sm text-muted-foreground">Amount Due</div>
                            <div className="text-xl font-bold text-orange-600 dark:text-orange-400" data-testid={`text-amount-due-${invoice.id}`}>
                              {currencySymbol}{due.toFixed(2)}
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Link href={`/invoices/${invoice.id}`}>
                              <Button variant="outline" size="sm" data-testid={`button-view-${invoice.id}`}>
                                <Eye className="w-4 h-4 mr-1" />
                                View
                              </Button>
                            </Link>
                            <RecordPayment invoice={invoice} />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
