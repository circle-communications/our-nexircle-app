import { useState, useEffect } from "react";
import KPICard from "@/components/KPICard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DollarSign, FileText, CheckCircle, Clock, Plus, Users, Package, Truck, TrendingUp } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import type { Invoice, DeliveryNote } from "@shared/schema";
import StatusBadge from "@/components/StatusBadge";
import DashboardSettings, { defaultPreferences, type DashboardPreferences } from "@/components/DashboardSettings";
import { getCurrencySymbol } from "@/lib/currency";

const PREFERENCES_KEY = 'dashboard_preferences';

export default function Dashboard() {
  const [preferences, setPreferences] = useState<DashboardPreferences>(() => {
    const saved = localStorage.getItem(PREFERENCES_KEY);
    return saved ? JSON.parse(saved) : defaultPreferences;
  });

  useEffect(() => {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  }, [preferences]);

  const { data: stats } = useQuery<{
    invoices: { total: number; paid: number; overdue: number; draft: number; totalRevenue: string };
    expenses: { total: number; totalAmount: string };
  }>({
    queryKey: ["/api/dashboard/stats"],
  });

  const { data: invoices = [] } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: deliveries = [] } = useQuery<DeliveryNote[]>({
    queryKey: ["/api/delivery-notes"],
  });

  // Fetch company settings for currency
  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  // Get currency symbol from company settings
  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const recentInvoices = invoices.slice(0, 5);
  const recentDeliveries = deliveries
    .filter(d => d.status === "out_for_delivery" || d.status === "dispatched")
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5);

  const invoiceStats = stats?.invoices || { total: 0, paid: 0, overdue: 0, draft: 0, totalRevenue: "0" };
  const expenseStats = stats?.expenses || { total: 0, totalAmount: "0" };

  const pendingAmount = invoices
    .filter(inv => inv.status !== 'paid' && inv.status !== 'cancelled')
    .reduce((sum, inv) => sum + parseFloat(inv.amountDue || "0"), 0);

  const deliveryStats = {
    total: deliveries.length,
    pending: deliveries.filter(d => d.status === "dispatched" || d.status === "out_for_delivery").length,
    delivered: deliveries.filter(d => d.status === "delivered").length,
    deliveredToday: deliveries.filter(d => {
      if (d.status !== "delivered") return false;
      const updatedAt = new Date(d.updatedAt || d.createdAt);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return updatedAt >= today;
    }).length,
  };

  const visibleWidgets = Object.values(preferences.widgets).filter(Boolean).length;
  const visibleActions = Object.values(preferences.quickActions).filter(Boolean).length;
  const visibleSections = Object.values(preferences.recentSections).filter(Boolean).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back! Here's your business overview.</p>
        </div>
        <DashboardSettings preferences={preferences} onPreferencesChange={setPreferences} />
      </div>

      {visibleWidgets > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {preferences.widgets.revenue && (
            <KPICard
              title="Total Revenue"
              value={`${currencySymbol}${parseFloat(invoiceStats.totalRevenue).toLocaleString()}`}
              icon={DollarSign}
              trend={invoiceStats.paid > 0 ? { value: `${invoiceStats.paid} paid invoices`, positive: true } : undefined}
            />
          )}
          {preferences.widgets.invoices && (
            <KPICard
              title="Total Invoices"
              value={invoiceStats.total.toString()}
              icon={FileText}
              trend={invoiceStats.draft > 0 ? { value: `${invoiceStats.draft} drafts`, positive: false } : undefined}
            />
          )}
          {preferences.widgets.paidInvoices && (
            <KPICard 
              title="Paid Invoices" 
              value={invoiceStats.paid.toString()} 
              icon={CheckCircle} 
            />
          )}
          {preferences.widgets.pendingPayment && (
            <KPICard
              title="Pending Payment"
              value={`${currencySymbol}${pendingAmount.toLocaleString()}`}
              icon={Clock}
              trend={invoiceStats.overdue > 0 ? { value: `${invoiceStats.overdue} overdue`, positive: false } : undefined}
            />
          )}
          {preferences.widgets.totalDeliveries && (
            <KPICard
              title="Total Deliveries"
              value={deliveryStats.total.toString()}
              icon={Package}
            />
          )}
          {preferences.widgets.pendingDeliveries && (
            <KPICard
              title="Pending Deliveries"
              value={deliveryStats.pending.toString()}
              icon={Truck}
              trend={deliveryStats.pending > 0 ? { value: "In transit", positive: true } : undefined}
            />
          )}
          {preferences.widgets.completedDeliveries && (
            <KPICard
              title="Completed Deliveries"
              value={deliveryStats.delivered.toString()}
              icon={CheckCircle}
            />
          )}
          {preferences.widgets.deliveredToday && (
            <KPICard
              title="Delivered Today"
              value={deliveryStats.deliveredToday.toString()}
              icon={TrendingUp}
            />
          )}
        </div>
      )}

      {visibleActions > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {preferences.quickActions.createInvoice && (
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
          )}

          {preferences.quickActions.createDelivery && (
            <Link href="/delivery-notes/new">
              <Card className="hover-elevate active-elevate-2 cursor-pointer">
                <CardContent className="flex items-center gap-4 p-6">
                  <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary">
                    <Truck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-semibold">Create Delivery</h3>
                    <p className="text-sm text-muted-foreground">New delivery note</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}

          {preferences.quickActions.addClient && (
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
          )}

          {preferences.quickActions.addItem && (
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
          )}
        </div>
      )}

      {visibleSections > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {preferences.recentSections.recentInvoices && (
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
                {recentInvoices.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No invoices yet</p>
                ) : (
                  <div className="space-y-3">
                    {recentInvoices.map((invoice) => (
                      <Link key={invoice.id} href={`/invoices/${invoice.id}`}>
                        <div className="flex items-center justify-between py-3 border-b last:border-0 hover-elevate cursor-pointer">
                          <div>
                            <p className="font-medium">{invoice.invoiceNumber}</p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(invoice.invoiceDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <p className="font-semibold">{currencySymbol}{parseFloat(invoice.total).toLocaleString()}</p>
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-medium ${
                                invoice.status === "paid"
                                  ? "bg-invoice-paid/10 text-invoice-paid"
                                  : invoice.status === "sent"
                                  ? "bg-invoice-sent/10 text-invoice-sent"
                                  : invoice.status === "overdue"
                                  ? "bg-invoice-overdue/10 text-invoice-overdue"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {invoice.status}
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {preferences.recentSections.activeDeliveries && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Active Deliveries</CardTitle>
                <Link href="/delivery-notes">
                  <Button variant="ghost" size="sm" data-testid="link-view-all-deliveries">
                    View All
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {recentDeliveries.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No active deliveries</p>
                ) : (
                  <div className="space-y-3">
                    {recentDeliveries.map((delivery) => (
                      <Link key={delivery.id} href={`/delivery-notes/${delivery.id}`}>
                        <div className="flex items-center justify-between py-3 border-b last:border-0 hover-elevate cursor-pointer">
                          <div>
                            <p className="font-medium">{delivery.deliveryNoteNumber}</p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(delivery.deliveryDate).toLocaleDateString()}
                            </p>
                          </div>
                          <StatusBadge status={delivery.status} type="delivery" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
