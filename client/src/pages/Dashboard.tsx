import { useState, useEffect } from "react";
import KPICard from "@/components/KPICard";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DollarSign, FileText, CheckCircle, Clock, Plus, Users, Package, Truck, TrendingUp, Award, Zap, Heart, AlertTriangle, Calendar } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import type { Invoice, DeliveryNote, TaxFilingReminder } from "@shared/schema";
import StatusBadge from "@/components/StatusBadge";
import DashboardSettings, { defaultPreferences, type DashboardPreferences } from "@/components/DashboardSettings";
import { getCurrencySymbol } from "@/lib/currency";
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import RevenuePaymentCombo from "@/components/analytics/RevenuePaymentCombo";
import ClientTierStackedBar from "@/components/analytics/ClientTierStackedBar";
import PaymentReliabilityDonut from "@/components/analytics/PaymentReliabilityDonut";
import TopClientsLeaderboard from "@/components/analytics/TopClientsLeaderboard";
import SmartInsights from "@/components/SmartInsights";
import ActivityFeed from "@/components/ActivityFeed";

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

  // Fetch analytics data
  const { data: revenueTrends = [] } = useQuery<Array<{
    period: string;
    revenue: number;
    expenses: number;
    profit: number;
  }>>({
    queryKey: ["/api/analytics/revenue-trends", { period: "monthly" }],
  });

  const { data: paymentTrends = [] } = useQuery<Array<{
    period: string;
    total: number;
    count: number;
    averagePayment: number;
    methods: { [key: string]: number };
  }>>({
    queryKey: ["/api/analytics/payment-trends"],
  });

  const { data: clientAnalytics } = useQuery<{
    topClients: Array<{
      clientId: string;
      clientName: string;
      totalRevenue: number;
      invoiceCount: number;
      paidInvoices: number;
      overdueInvoices: number;
      averageInvoice: number;
      paymentCount: number;
      averagePaymentTime: number;
      retentionDays: number;
      paymentRate: number;
      monthlyRevenue?: number[];
    }>;
    fastestPayers: Array<{
      clientId: string;
      clientName: string;
      averagePaymentTime: number;
      paymentCount: number;
      totalRevenue: number;
    }>;
    loyalClients: Array<{
      clientId: string;
      clientName: string;
      retentionDays: number;
      invoiceCount: number;
      totalRevenue: number;
    }>;
    summary: {
      totalClients: number;
      activeClients: number;
      totalRevenue: number;
      averageClientRevenue: number;
      averagePaymentTime: number;
    };
    trends?: {
      revenue: Array<{
        month: string;
        revenue: number;
        payments: number;
        averagePaymentTime: number;
        activeClients: number;
      }>;
      clientGrowth: Array<{
        month: string;
        clients: number;
      }>;
    };
    comparison?: {
      activeClients: {
        current: number;
        previous: number;
        change: number;
      };
      revenue: {
        current: number;
        previous: number;
        change: number;
      };
    };
    segmentation?: {
      tiers: Array<{
        tier: string;
        count: number;
        revenue: number;
        percentage: number;
      }>;
      concentration: number;
    };
    paymentReliability?: {
      excellent: number;
      good: number;
      fair: number;
      poor: number;
    };
  }>({
    queryKey: ["/api/analytics/client-analytics"],
  });

  // Fetch expense breakdown
  const { data: reportAnalytics } = useQuery<{
    summary: {
      totalRevenue: string;
      totalExpenses: string;
      netProfit: string;
    };
    expenseBreakdown: Array<{
      category: string;
      totalAmount: string;
    }>;
  }>({
    queryKey: ["/api/reports/analytics"],
  });

  // Fetch upcoming tax filing reminders
  const { data: upcomingTaxReminders = [] } = useQuery<TaxFilingReminder[]>({
    queryKey: ["/api/tax-filing-reminders/upcoming?days=30"],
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

  // Calculate invoice status distribution
  const invoiceStatusData = [
    { name: "Paid", value: invoiceStats.paid, color: "hsl(var(--chart-1))" },
    { name: "Sent", value: invoices.filter(inv => inv.status === 'sent' || inv.status === 'viewed').length, color: "hsl(var(--chart-2))" },
    { name: "Partially Paid", value: invoices.filter(inv => inv.status === 'partially_paid').length, color: "hsl(var(--chart-3))" },
    { name: "Overdue", value: invoiceStats.overdue, color: "hsl(var(--chart-4))" },
    { name: "Draft", value: invoiceStats.draft, color: "hsl(var(--chart-5))" },
    { name: "Cancelled", value: invoices.filter(inv => inv.status === 'cancelled').length, color: "hsl(var(--chart-1))" },
  ].filter(item => item.value > 0);

  // Prepare expense breakdown for pie chart
  const expenseBreakdownData = reportAnalytics?.expenseBreakdown.map((item, index) => ({
    name: item.category,
    value: parseFloat(item.totalAmount),
    color: `hsl(var(--chart-${(index % 5) + 1}))`
  })) || [];

  // Payment methods breakdown from payment trends
  const paymentMethodsData = paymentTrends.length > 0 
    ? Object.entries(paymentTrends[paymentTrends.length - 1].methods || {}).map(([method, amount], index) => ({
        name: method.charAt(0).toUpperCase() + method.slice(1),
        value: amount,
        color: `hsl(var(--chart-${(index % 5) + 1}))`
      }))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between animate-fade-slide-in">
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl sm:text-4xl font-bold tracking-tight mb-2">Dashboard</h1>
          <p className="text-sm sm:text-base text-muted-foreground">Welcome back! Here's your business overview.</p>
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
              comparison={clientAnalytics?.comparison?.revenue ? {
                percentage: clientAnalytics.comparison.revenue.change,
                label: "vs last month"
              } : undefined}
              trend={!clientAnalytics?.comparison?.revenue && invoiceStats.paid > 0 ? { value: `${invoiceStats.paid} paid invoices`, positive: true } : undefined}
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

      {/* Tax Filing Deadlines Widget */}
      {upcomingTaxReminders.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
              <CardTitle className="text-lg">Upcoming Tax Deadlines</CardTitle>
            </div>
            <Link href="/settings">
              <Button variant="ghost" size="sm" data-testid="link-tax-settings">
                View All
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {upcomingTaxReminders.slice(0, 5).map((reminder) => {
                const dueDate = new Date(reminder.dueDate);
                const today = new Date();
                const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                const isUrgent = daysUntilDue <= 7;
                const isOverdue = daysUntilDue < 0;
                
                return (
                  <div 
                    key={reminder.id} 
                    className="flex items-center justify-between p-3 rounded-lg border"
                    data-testid={`tax-reminder-${reminder.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <Calendar className={`w-4 h-4 ${isOverdue ? 'text-destructive' : isUrgent ? 'text-orange-500' : 'text-muted-foreground'}`} />
                      <div>
                        <p className="font-medium">{reminder.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {reminder.region} - {reminder.taxType}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge 
                        variant={isOverdue ? "destructive" : isUrgent ? "secondary" : "outline"}
                        className={isUrgent && !isOverdue ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400" : ""}
                      >
                        {isOverdue 
                          ? `${Math.abs(daysUntilDue)} days overdue`
                          : daysUntilDue === 0 
                            ? 'Due today' 
                            : `${daysUntilDue} days left`
                        }
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Smart Insights and Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SmartInsights />
        <ActivityFeed />
      </div>

      {/* Financial Analytics Charts */}
      <div className="space-y-6">
        <h2 className="text-2xl font-semibold">Financial Analytics</h2>
        <Tabs defaultValue="revenue" className="w-full">
          <div className="overflow-x-auto">
            <TabsList className="inline-flex h-auto gap-1 p-1 min-w-max">
              <TabsTrigger value="revenue" data-testid="tab-revenue-trends">Revenue & Profit</TabsTrigger>
              <TabsTrigger value="payments" data-testid="tab-payment-trends">Payments</TabsTrigger>
              <TabsTrigger value="invoices" data-testid="tab-invoice-status">Invoices</TabsTrigger>
              <TabsTrigger value="expenses" data-testid="tab-expense-breakdown">Expenses</TabsTrigger>
              <TabsTrigger value="methods" data-testid="tab-payment-methods">Methods</TabsTrigger>
            </TabsList>
          </div>
          
          <TabsContent value="revenue" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Revenue vs Expenses vs Profit (Last 12 Months)</CardTitle>
                <CardDescription>Track your financial performance over time</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={350}>
                  <LineChart data={revenueTrends}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="period" 
                      className="text-xs"
                      tick={{ fill: "hsl(var(--muted-foreground))" }}
                    />
                    <YAxis 
                      className="text-xs"
                      tick={{ fill: "hsl(var(--muted-foreground))" }}
                    />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                      formatter={(value: any) => `${currencySymbol}${value.toLocaleString()}`}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="revenue" 
                      stroke="hsl(var(--chart-1))" 
                      strokeWidth={2}
                      name="Revenue"
                      dot={{ fill: "hsl(var(--chart-1))" }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="expenses" 
                      stroke="hsl(var(--chart-2))" 
                      strokeWidth={2}
                      name="Expenses"
                      dot={{ fill: "hsl(var(--chart-2))" }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="profit" 
                      stroke="hsl(var(--chart-3))" 
                      strokeWidth={2}
                      name="Profit"
                      dot={{ fill: "hsl(var(--chart-3))" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="payments" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Payment Volume (Last 12 Months)</CardTitle>
                <CardDescription>Monitor payment collection trends</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={paymentTrends}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis 
                      dataKey="period" 
                      className="text-xs"
                      tick={{ fill: "hsl(var(--muted-foreground))" }}
                    />
                    <YAxis 
                      className="text-xs"
                      tick={{ fill: "hsl(var(--muted-foreground))" }}
                    />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "8px"
                      }}
                      formatter={(value: any, name: string) => {
                        if (name === "total") return `${currencySymbol}${value.toLocaleString()}`;
                        return value;
                      }}
                    />
                    <Legend />
                    <Bar 
                      dataKey="total" 
                      fill="hsl(var(--chart-1))" 
                      name="Total Payments"
                      radius={[8, 8, 0, 0]}
                    />
                    <Bar 
                      dataKey="count" 
                      fill="hsl(var(--chart-4))" 
                      name="Payment Count"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="invoices" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Invoice Status Distribution</CardTitle>
                <CardDescription>Breakdown of invoices by current status</CardDescription>
              </CardHeader>
              <CardContent>
                {invoiceStatusData.length > 0 ? (
                  <div className="flex flex-col lg:flex-row items-center gap-6">
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={invoiceStatusData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {invoiceStatusData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px"
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-2 w-full lg:w-auto">
                      {invoiceStatusData.map((item) => (
                        <div key={item.name} className="flex items-center gap-3 justify-between lg:justify-start min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded" style={{ backgroundColor: item.color }}></div>
                            <span className="text-sm font-medium">{item.name}</span>
                          </div>
                          <span className="text-sm text-muted-foreground font-semibold">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-12">No invoice data available</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="expenses" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Expense Breakdown by Category</CardTitle>
                <CardDescription>Distribution of your business expenses</CardDescription>
              </CardHeader>
              <CardContent>
                {expenseBreakdownData.length > 0 ? (
                  <div className="flex flex-col lg:flex-row items-center gap-6">
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={expenseBreakdownData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {expenseBreakdownData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px"
                          }}
                          formatter={(value: any) => `${currencySymbol}${value.toLocaleString()}`}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-2 w-full lg:w-auto">
                      {expenseBreakdownData.map((item) => (
                        <div key={item.name} className="flex items-center gap-3 justify-between lg:justify-start min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded" style={{ backgroundColor: item.color }}></div>
                            <span className="text-sm font-medium">{item.name}</span>
                          </div>
                          <span className="text-sm text-muted-foreground font-semibold">
                            {currencySymbol}{item.value.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-12">No expense data available</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="methods" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Payment Methods Distribution</CardTitle>
                <CardDescription>How your clients are paying you</CardDescription>
              </CardHeader>
              <CardContent>
                {paymentMethodsData.length > 0 ? (
                  <div className="flex flex-col lg:flex-row items-center gap-6">
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={paymentMethodsData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                          outerRadius={100}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {paymentMethodsData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "8px"
                          }}
                          formatter={(value: any) => `${currencySymbol}${value.toLocaleString()}`}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-2 w-full lg:w-auto">
                      {paymentMethodsData.map((item) => (
                        <div key={item.name} className="flex items-center gap-3 justify-between lg:justify-start min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <div className="w-4 h-4 rounded" style={{ backgroundColor: item.color }}></div>
                            <span className="text-sm font-medium">{item.name}</span>
                          </div>
                          <span className="text-sm text-muted-foreground font-semibold">
                            {currencySymbol}{item.value.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground py-12">No payment method data available</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Client Analytics - Enhanced with Visualizations */}
      {clientAnalytics && (
        <div className="space-y-6">
          <h2 className="text-2xl font-semibold">Client Insights</h2>
          
          {/* Tier 1: KPI Cards with Sparklines */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <KPICard
              title="Total Clients"
              value={clientAnalytics.summary.totalClients.toString()}
              icon={Users}
              trend={clientAnalytics.comparison ? {
                value: `${clientAnalytics.comparison.activeClients.change > 0 ? '+' : ''}${clientAnalytics.comparison.activeClients.change}%`,
                positive: clientAnalytics.comparison.activeClients.change >= 0
              } : { value: `${clientAnalytics.summary.activeClients} active`, positive: true }}
              sparklineData={clientAnalytics.trends?.clientGrowth.map(d => d.clients)}
            />
            <KPICard
              title="Total Revenue"
              value={`${currencySymbol}${clientAnalytics.summary.totalRevenue.toLocaleString()}`}
              icon={DollarSign}
              trend={clientAnalytics.comparison ? {
                value: `${clientAnalytics.comparison.revenue.change > 0 ? '+' : ''}${clientAnalytics.comparison.revenue.change}%`,
                positive: clientAnalytics.comparison.revenue.change >= 0
              } : undefined}
              sparklineData={clientAnalytics.trends?.revenue.map(d => d.revenue)}
            />
            <KPICard
              title="Avg Payment Time"
              value={`${clientAnalytics.summary.averagePaymentTime} days`}
              icon={Clock}
              sparklineData={clientAnalytics.trends?.revenue.map(d => d.averagePaymentTime)}
            />
            <KPICard
              title="Active Clients"
              value={clientAnalytics.summary.activeClients.toString()}
              icon={TrendingUp}
              trend={{ 
                value: `${((clientAnalytics.summary.activeClients / clientAnalytics.summary.totalClients) * 100).toFixed(0)}% of total`, 
                positive: true 
              }}
              sparklineData={clientAnalytics.trends?.revenue.map(d => d.activeClients)}
            />
          </div>

          {/* Tier 2: Insight Grid with Visualizations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Revenue vs Payment Trends Combo Chart */}
            {clientAnalytics.trends && (
              <RevenuePaymentCombo 
                data={clientAnalytics.trends.revenue}
                currencySymbol={currencySymbol}
              />
            )}

            {/* Client Tier Segmentation */}
            {clientAnalytics.segmentation && (
              <ClientTierStackedBar 
                data={clientAnalytics.segmentation.tiers}
                currencySymbol={currencySymbol}
              />
            )}

            {/* Payment Reliability Donut */}
            {clientAnalytics.paymentReliability && (
              <PaymentReliabilityDonut 
                data={clientAnalytics.paymentReliability}
              />
            )}

            {/* Top Clients Leaderboard with Sparklines */}
            <TopClientsLeaderboard 
              clients={clientAnalytics.topClients}
              currencySymbol={currencySymbol}
            />
          </div>
        </div>
      )}

      {visibleSections > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {preferences.recentSections.recentInvoices && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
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
                        <div className="flex items-center justify-between gap-3 py-3 border-b last:border-0 hover-elevate cursor-pointer">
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
              <CardHeader className="flex flex-row items-center justify-between gap-2">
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
                        <div className="flex items-center justify-between gap-3 py-3 border-b last:border-0 hover-elevate cursor-pointer">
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
