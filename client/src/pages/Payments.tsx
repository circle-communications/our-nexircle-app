import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, CreditCard, CheckCircle } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";
import EmptyState from "@/components/EmptyState";

export default function Payments() {
  //todo: remove mock functionality
  const [searchQuery, setSearchQuery] = useState("");

  const payments = [
    {
      id: "PAY-001",
      invoiceId: "INV-001",
      clientName: "Acme Corporation",
      amount: 2500,
      method: "Bank Transfer",
      date: "2024-01-20",
      status: "completed",
    },
    {
      id: "PAY-002",
      invoiceId: "INV-002",
      clientName: "Tech Solutions Inc",
      amount: 1800,
      method: "Credit Card",
      date: "2024-01-22",
      status: "completed",
    },
    {
      id: "PAY-003",
      invoiceId: "INV-004",
      clientName: "Design Studio LLC",
      amount: 1500,
      method: "PayPal",
      date: "2024-01-25",
      status: "pending",
    },
  ];

  const filteredPayments = payments.filter((payment) =>
    payment.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
    payment.invoiceId.toLowerCase().includes(searchQuery.toLowerCase()) ||
    payment.clientName.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
          onAction={() => console.log("Record payment")}
        />
      ) : (
        <div className="space-y-3">
          {filteredPayments.map((payment) => (
            <Card key={payment.id} className="hover-elevate active-elevate-2" data-testid={`card-payment-${payment.id}`}>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-status-online/10 text-status-online">
                      {payment.status === "completed" ? (
                        <CheckCircle className="w-6 h-6" />
                      ) : (
                        <CreditCard className="w-6 h-6" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <h3 className="font-semibold">{payment.id}</h3>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-medium ${
                            payment.status === "completed"
                              ? "bg-status-online/10 text-status-online"
                              : "bg-status-away/10 text-status-away"
                          }`}
                        >
                          {payment.status}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2">
                        {payment.clientName} • Invoice {payment.invoiceId}
                      </p>
                      <div className="flex items-center gap-4 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          {new Date(payment.date).toLocaleDateString()}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          via {payment.method}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground mb-1">Amount</p>
                    <p className="text-2xl font-bold text-status-online">
                      +${payment.amount.toLocaleString()}
                    </p>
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
