import KPICard from "@/components/KPICard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DollarSign, FileText, CheckCircle, Clock, Plus, Users, Package } from "lucide-react";
import { Link } from "wouter";

export default function Dashboard() {
  //todo: remove mock functionality
  const recentInvoices = [
    { id: "INV-001", client: "Acme Corp", amount: 2500, status: "paid" },
    { id: "INV-002", client: "Tech Solutions", amount: 1800, status: "sent" },
    { id: "INV-003", client: "Design Studio", amount: 3200, status: "overdue" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold mb-2">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's your business overview.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Total Revenue"
          value="$45,231"
          icon={DollarSign}
          trend={{ value: "12.5% from last month", positive: true }}
        />
        <KPICard
          title="Total Invoices"
          value="142"
          icon={FileText}
          trend={{ value: "8 new this week", positive: true }}
        />
        <KPICard title="Paid Invoices" value="98" icon={CheckCircle} />
        <KPICard
          title="Pending Payment"
          value="$12,450"
          icon={Clock}
          trend={{ value: "5 overdue", positive: false }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Link href="/invoices/new">
          <Card className="hover-elevate active-elevate-2 cursor-pointer">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary">
                <Plus className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold">Create Invoice</h3>
                <p className="text-sm text-muted-foreground">New invoice for client</p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/clients/new">
          <Card className="hover-elevate active-elevate-2 cursor-pointer">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold">Add Client</h3>
                <p className="text-sm text-muted-foreground">Register new client</p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/items/new">
          <Card className="hover-elevate active-elevate-2 cursor-pointer">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary">
                <Package className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold">Add Item</h3>
                <p className="text-sm text-muted-foreground">Add product or service</p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Invoices</CardTitle>
          <Link href="/invoices">
            <Button variant="ghost" size="sm" data-testid="link-view-all-invoices">
              View All
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentInvoices.map((invoice) => (
              <div
                key={invoice.id}
                className="flex items-center justify-between py-3 border-b last:border-0"
              >
                <div>
                  <p className="font-medium">{invoice.id}</p>
                  <p className="text-sm text-muted-foreground">{invoice.client}</p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="font-semibold">${invoice.amount.toLocaleString()}</p>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      invoice.status === "paid"
                        ? "bg-invoice-paid/10 text-invoice-paid"
                        : invoice.status === "sent"
                        ? "bg-invoice-sent/10 text-invoice-sent"
                        : "bg-invoice-overdue/10 text-invoice-overdue"
                    }`}
                  >
                    {invoice.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
