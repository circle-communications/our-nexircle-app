import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, CreditCard, CheckCircle, Loader2 } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Payment, Invoice, Client } from "@shared/schema";
import EmptyState from "@/components/EmptyState";

export default function Payments() {
  const [searchQuery, setSearchQuery] = useState("");

  const { data: payments = [], isLoading: loadingPayments } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
  });

  const { data: invoices = [], isLoading: loadingInvoices } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: clients = [], isLoading: loadingClients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const isLoading = loadingPayments || loadingInvoices || loadingClients;

  const enrichedPayments = payments.map(payment => {
    const invoice = invoices.find(inv => inv.id === payment.invoiceId);
    const client = invoice ? clients.find(c => c.id === invoice.clientId) : null;
    return {
      ...payment,
      invoiceNumber: invoice?.invoiceNumber || "N/A",
      clientName: client?.name || "Unknown Client",
    };
  });

  const filteredPayments = enrichedPayments.filter((payment) =>
    payment.reference?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    payment.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    payment.clientName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[500px]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Payments</h1>
          <p className="text-muted-foreground">Track and manage payment receipts</p>
        </div>
        <Link href="/payments/new">
          <Button data-testid="button-record-payment">
            <Plus className="w-4 h-4 mr-2" />
            Record Payment
          </Button>
        </Link>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search payments..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-payments"
          />
        </div>
      </div>

      {filteredPayments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payments recorded"
          description="Record payments received from your clients to track invoice status."
          actionLabel="Record Payment"
          onAction={() => window.location.href = "/payments/new"}
        />
      ) : (
        <div className="space-y-3">
          {filteredPayments.map((payment) => (
            <Card key={payment.id} className="hover-elevate active-elevate-2" data-testid={`card-payment-${payment.id}`}>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-status-online/10 text-status-online">
                      <CheckCircle className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <h3 className="font-semibold" data-testid={`text-invoice-number-${payment.invoiceNumber}`}>{payment.invoiceNumber}</h3>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2" data-testid={`text-client-name-${payment.invoiceNumber}`}>{payment.clientName}</p>
                      <div className="flex items-center gap-4 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          {new Date(payment.paymentDate).toLocaleDateString()}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {payment.paymentMethod}
                        </span>
                        {payment.reference && (
                          <span className="text-xs text-muted-foreground">
                            Ref: {payment.reference}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground mb-1">Amount</p>
                    <p className="text-2xl font-bold" data-testid={`text-amount-${payment.invoiceNumber}`}>${parseFloat(payment.amount).toLocaleString()}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
