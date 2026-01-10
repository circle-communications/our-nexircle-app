import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DollarSign, FileText, CheckCircle, Clock, Plus, Users, Package, Truck, TrendingUp, TrendingDown, AlertTriangle, Calendar, ArrowRight, Sparkles, Target, Activity, PieChart as PieChartIcon, BarChart3, Wallet, CreditCard } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import type { Invoice, DeliveryNote, TaxFilingReminder } from "@shared/schema";
import StatusBadge from "@/components/StatusBadge";
import DashboardSettings, { defaultPreferences, type DashboardPreferences } from "@/components/DashboardSettings";
import { getCurrencySymbol } from "@/lib/currency";
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, ComposedChart } from "recharts";
import RevenuePaymentCombo from "@/components/analytics/RevenuePaymentCombo";
import ClientTierStackedBar from "@/components/analytics/ClientTierStackedBar";
import PaymentReliabilityDonut from "@/components/analytics/PaymentReliabilityDonut";
import TopClientsLeaderboard from "@/components/analytics/TopClientsLeaderboard";
import SmartInsights from "@/components/SmartInsights";
import ActivityFeed from "@/components/ActivityFeed";
import EnhancedKPICard from "@/components/EnhancedKPICard";
import ProgressRing from "@/components/ProgressRing";
import MetricBar from "@/components/MetricBar";
import AnimatedCounter from "@/components/AnimatedCounter";
import DashboardNotifications from "@/components/DashboardNotifications";

const PREFERENCES_KEY = 'dashboard_preferences';

export default function Dashboard() {
  const [preferences, setPreferences] = useState<DashboardPreferences>(() => {
    const saved = localStorage.getItem(PREFERENCES_KEY);
    return saved ? JSON.parse(saved) : defaultPreferences;
  });

  useEffect(() => {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  }, [preferences]);

  const { data: stats, isLoading: statsLoading } = useQuery<{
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

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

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

  const { data: upcomingTaxReminders = [] } = useQuery<TaxFilingReminder[]>({
    queryKey: ["/api/tax-filing-reminders/upcoming?days=30"],
  });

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

  const invoiceStatusData = [
    { name: "Paid", value: invoiceStats.paid, color: "hsl(var(--chart-2))" },
    { name: "Sent", value: invoices.filter(inv => inv.status === 'sent' || inv.status === 'viewed').length, color: "hsl(var(--chart-1))" },
    { name: "Partially Paid", value: invoices.filter(inv => inv.status === 'partially_paid').length, color: "hsl(var(--chart-3))" },
    { name: "Overdue", value: invoiceStats.overdue, color: "hsl(var(--chart-5))" },
    { name: "Draft", value: invoiceStats.draft, color: "hsl(var(--chart-4))" },
  ].filter(item => item.value > 0);

  const expenseBreakdownData = reportAnalytics?.expenseBreakdown.map((item, index) => ({
    name: item.category,
    value: parseFloat(item.totalAmount),
    color: `hsl(var(--chart-${(index % 5) + 1}))`
  })) || [];

  const paymentMethodsData = paymentTrends.length > 0 
    ? Object.entries(paymentTrends[paymentTrends.length - 1].methods || {}).map(([method, amount], index) => ({
        name: method.charAt(0).toUpperCase() + method.slice(1),
        value: amount,
        color: `hsl(var(--chart-${(index % 5) + 1}))`
      }))
    : [];

  const recentActivities = useMemo(() => {
    const activities: Array<{
      id: string;
      type: "invoice" | "payment" | "client" | "expense" | "delivery";
      title: string;
      description: string;
      timestamp: string;
      status?: "success" | "pending" | "warning";
    }> = [];

    invoices.forEach(inv => {
      const statusMap: Record<string, "success" | "pending" | "warning"> = {
        paid: "success",
        sent: "pending",
        viewed: "pending",
        overdue: "warning",
        partially_paid: "pending",
        draft: "pending",
      };
      activities.push({
        id: `inv-${inv.id}`,
        type: "invoice",
        title: `Invoice ${inv.invoiceNumber}`,
        description: inv.status === "paid" 
          ? `Payment received - ${currencySymbol}${parseFloat(inv.total).toLocaleString()}`
          : inv.status === "overdue"
          ? `Overdue - ${currencySymbol}${parseFloat(inv.amountDue || inv.total).toLocaleString()}`
          : `${inv.status.charAt(0).toUpperCase() + inv.status.slice(1).replace('_', ' ')} - ${currencySymbol}${parseFloat(inv.total).toLocaleString()}`,
        timestamp: String(inv.updatedAt || inv.createdAt),
        status: statusMap[inv.status] || "pending",
      });
    });

    deliveries.forEach(del => {
      const statusMap: Record<string, "success" | "pending" | "warning"> = {
        delivered: "success",
        out_for_delivery: "pending",
        dispatched: "pending",
        pending: "warning",
        cancelled: "warning",
      };
      activities.push({
        id: `del-${del.id}`,
        type: "delivery",
        title: `Delivery ${del.deliveryNoteNumber}`,
        description: del.status === "delivered" 
          ? "Successfully delivered"
          : del.status === "out_for_delivery"
          ? "Out for delivery"
          : del.status.charAt(0).toUpperCase() + del.status.slice(1).replace('_', ' '),
        timestamp: String(del.updatedAt || del.createdAt),
        status: statusMap[del.status] || "pending",
      });
    });

    return activities
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 10);
  }, [invoices, deliveries, currencySymbol]);

  const totalRevenue = parseFloat(invoiceStats.totalRevenue);
  const totalExpenses = parseFloat(expenseStats.totalAmount);
  const netProfit = totalRevenue - totalExpenses;
  const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
  const collectionRate = invoiceStats.total > 0 ? (invoiceStats.paid / invoiceStats.total) * 100 : 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1 min-w-0 animate-fade-slide-in">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-md">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Dashboard</h1>
              <p className="text-sm text-muted-foreground">Your business at a glance</p>
            </div>
          </div>
        </div>
        <DashboardSettings preferences={preferences} onPreferencesChange={setPreferences} />
      </div>

      <DashboardNotifications />

      {visibleWidgets > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {preferences.widgets.revenue && (
            <EnhancedKPICard
              title="Total Revenue"
              value={totalRevenue}
              prefix={currencySymbol}
              icon={DollarSign}
              iconColor="text-emerald-600 dark:text-emerald-400"
              iconBgColor="bg-emerald-100 dark:bg-emerald-900/30"
              trend={clientAnalytics?.comparison?.revenue ? {
                value: clientAnalytics.comparison.revenue.change,
                label: "vs last month"
              } : undefined}
              sparklineData={revenueTrends.map(t => t.revenue)}
              delay={0}
            />
          )}
          {preferences.widgets.invoices && (
            <EnhancedKPICard
              title="Total Invoices"
              value={invoiceStats.total}
              icon={FileText}
              iconColor="text-blue-600 dark:text-blue-400"
              iconBgColor="bg-blue-100 dark:bg-blue-900/30"
              sparklineData={paymentTrends.map(t => t.count)}
              delay={100}
            />
          )}
          {preferences.widgets.paidInvoices && (
            <EnhancedKPICard
              title="Paid Invoices"
              value={invoiceStats.paid}
              icon={CheckCircle}
              iconColor="text-green-600 dark:text-green-400"
              iconBgColor="bg-green-100 dark:bg-green-900/30"
              trend={invoiceStats.total > 0 ? { value: collectionRate, label: "collection rate" } : undefined}
              delay={200}
            />
          )}
          {preferences.widgets.pendingPayment && (
            <EnhancedKPICard
              title="Pending Payment"
              value={pendingAmount}
              prefix={currencySymbol}
              icon={Clock}
              iconColor="text-amber-600 dark:text-amber-400"
              iconBgColor="bg-amber-100 dark:bg-amber-900/30"
              trend={invoiceStats.overdue > 0 ? { value: -invoiceStats.overdue, label: "overdue" } : undefined}
              delay={300}
            />
          )}
          {preferences.widgets.totalDeliveries && (
            <EnhancedKPICard
              title="Total Deliveries"
              value={deliveryStats.total}
              icon={Package}
              iconColor="text-purple-600 dark:text-purple-400"
              iconBgColor="bg-purple-100 dark:bg-purple-900/30"
              delay={400}
            />
          )}
          {preferences.widgets.pendingDeliveries && (
            <EnhancedKPICard
              title="In Transit"
              value={deliveryStats.pending}
              icon={Truck}
              iconColor="text-orange-600 dark:text-orange-400"
              iconBgColor="bg-orange-100 dark:bg-orange-900/30"
              delay={500}
            />
          )}
          {preferences.widgets.completedDeliveries && (
            <EnhancedKPICard
              title="Completed"
              value={deliveryStats.delivered}
              icon={CheckCircle}
              iconColor="text-teal-600 dark:text-teal-400"
              iconBgColor="bg-teal-100 dark:bg-teal-900/30"
              delay={600}
            />
          )}
          {preferences.widgets.deliveredToday && (
            <EnhancedKPICard
              title="Delivered Today"
              value={deliveryStats.deliveredToday}
              icon={TrendingUp}
              iconColor="text-indigo-600 dark:text-indigo-400"
              iconBgColor="bg-indigo-100 dark:bg-indigo-900/30"
              delay={700}
            />
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 hover-lift">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10">
                <BarChart3 className="w-4 h-4 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Revenue Overview</CardTitle>
                <CardDescription>12-month financial performance</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={320}>
              <ComposedChart data={revenueTrends}>
                <defs>
                  <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" vertical={false} />
                <XAxis 
                  dataKey="period" 
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis 
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(value) => `${currencySymbol}${value >= 1000 ? `${(value/1000).toFixed(0)}k` : value}`}
                />
                <Tooltip 
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "12px",
                    boxShadow: "var(--shadow-lg)"
                  }}
                  formatter={(value: any) => [`${currencySymbol}${value.toLocaleString()}`, ""]}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="hsl(var(--chart-1))"
                  strokeWidth={2}
                  fill="url(#revenueGradient)"
                  name="Revenue"
                  animationDuration={1500}
                  animationEasing="ease-out"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="hsl(var(--chart-2))"
                  strokeWidth={2}
                  fill="url(#profitGradient)"
                  name="Profit"
                  animationDuration={1800}
                  animationEasing="ease-out"
                />
                <Bar
                  dataKey="expenses"
                  fill="hsl(var(--chart-5))"
                  name="Expenses"
                  radius={[4, 4, 0, 0]}
                  opacity={0.8}
                  animationDuration={1200}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="hover-lift">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10">
                <Target className="w-4 h-4 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Performance</CardTitle>
                <CardDescription>Key business metrics</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-center">
              <ProgressRing
                value={invoiceStats.paid}
                max={invoiceStats.total || 1}
                size={140}
                strokeWidth={12}
                color="hsl(var(--chart-2))"
                label="Collection Rate"
              />
            </div>

            <div className="space-y-4">
              <MetricBar
                value={invoiceStats.paid}
                max={invoiceStats.total || 1}
                label="Paid Invoices"
                sublabel={`${invoiceStats.paid} of ${invoiceStats.total}`}
                color="bg-emerald-500"
                showValue={false}
                animationDelay={200}
              />
              <MetricBar
                value={invoiceStats.overdue}
                max={invoiceStats.total || 1}
                label="Overdue"
                sublabel={`${invoiceStats.overdue} invoices`}
                color="bg-rose-500"
                showValue={false}
                animationDelay={400}
              />
              <MetricBar
                value={deliveryStats.delivered}
                max={deliveryStats.total || 1}
                label="Deliveries Completed"
                sublabel={`${deliveryStats.delivered} of ${deliveryStats.total}`}
                color="bg-blue-500"
                showValue={false}
                animationDelay={600}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {visibleActions > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {preferences.quickActions.createInvoice && (
            <Link href="/invoices/new">
              <Card className="hover-lift cursor-pointer group h-full">
                <CardContent className="flex flex-col items-center justify-center gap-2 sm:gap-3 p-4 sm:p-6 text-center">
                  <div className="flex items-center justify-center w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-500/25 transition-transform duration-300 group-hover:scale-110">
                    <Plus className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold">New Invoice</h3>
                    <p className="text-xs text-muted-foreground hidden sm:block">Create invoice</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}

          {preferences.quickActions.createDelivery && (
            <Link href="/delivery-notes/new">
              <Card className="hover-lift cursor-pointer group h-full">
                <CardContent className="flex flex-col items-center justify-center gap-2 sm:gap-3 p-4 sm:p-6 text-center">
                  <div className="flex items-center justify-center w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-purple-500 to-purple-600 text-white shadow-lg shadow-purple-500/25 transition-transform duration-300 group-hover:scale-110">
                    <Truck className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold">New Delivery</h3>
                    <p className="text-xs text-muted-foreground hidden sm:block">Create delivery note</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}

          {preferences.quickActions.addClient && (
            <Link href="/clients/new">
              <Card className="hover-lift cursor-pointer group h-full">
                <CardContent className="flex flex-col items-center justify-center gap-2 sm:gap-3 p-4 sm:p-6 text-center">
                  <div className="flex items-center justify-center w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/25 transition-transform duration-300 group-hover:scale-110">
                    <Users className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold">Add Client</h3>
                    <p className="text-xs text-muted-foreground hidden sm:block">New customer</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}

          {preferences.quickActions.addItem && (
            <Link href="/items/new">
              <Card className="hover-lift cursor-pointer group h-full">
                <CardContent className="flex flex-col items-center justify-center gap-2 sm:gap-3 p-4 sm:p-6 text-center">
                  <div className="flex items-center justify-center w-10 h-10 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-lg shadow-amber-500/25 transition-transform duration-300 group-hover:scale-110">
                    <Package className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-semibold">Add Item</h3>
                    <p className="text-xs text-muted-foreground hidden sm:block">Product or service</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          )}
        </div>
      )}

      {upcomingTaxReminders.length > 0 && (
        <Card className="border-amber-200 dark:border-amber-800/50 bg-amber-50/50 dark:bg-amber-950/20 hover-lift">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/50">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <CardTitle className="text-lg">Upcoming Tax Deadlines</CardTitle>
                <CardDescription>Important dates to remember</CardDescription>
              </div>
            </div>
            <Link href="/settings">
              <Button variant="ghost" size="sm" data-testid="link-tax-settings">
                View All <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {upcomingTaxReminders.slice(0, 3).map((reminder) => {
                const dueDate = new Date(reminder.dueDate);
                const today = new Date();
                const daysUntilDue = Math.ceil((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                const isUrgent = daysUntilDue <= 7;
                const isOverdue = daysUntilDue < 0;
                
                return (
                  <div 
                    key={reminder.id} 
                    className="flex items-center gap-4 p-4 rounded-xl bg-background border transition-all duration-200 hover:shadow-md"
                    data-testid={`tax-reminder-${reminder.id}`}
                  >
                    <div className={`flex items-center justify-center w-12 h-12 rounded-xl ${
                      isOverdue ? 'bg-red-100 dark:bg-red-900/30' : 
                      isUrgent ? 'bg-amber-100 dark:bg-amber-900/30' : 
                      'bg-blue-100 dark:bg-blue-900/30'
                    }`}>
                      <Calendar className={`w-5 h-5 ${
                        isOverdue ? 'text-red-600 dark:text-red-400' : 
                        isUrgent ? 'text-amber-600 dark:text-amber-400' : 
                        'text-blue-600 dark:text-blue-400'
                      }`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{reminder.taxConfigId}</p>
                      <p className="text-sm text-muted-foreground">
                        {dueDate.toLocaleDateString()}
                      </p>
                    </div>
                    <Badge 
                      variant={isOverdue ? "destructive" : "secondary"}
                      className={isUrgent && !isOverdue ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : ""}
                    >
                      {isOverdue 
                        ? `${Math.abs(daysUntilDue)}d overdue`
                        : daysUntilDue === 0 
                          ? 'Today' 
                          : `${daysUntilDue}d left`
                      }
                    </Badge>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SmartInsights />
        <ActivityFeed activities={recentActivities} />
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10">
              <PieChartIcon className="w-4 h-4 text-primary" />
            </div>
            <h2 className="text-lg font-semibold">Analytics</h2>
          </div>
        </div>
        
        <Tabs defaultValue="revenue" className="w-full">
          <div className="overflow-x-auto">
            <TabsList className="inline-flex h-9 gap-0.5 p-0.5 min-w-max glass rounded-lg">
              <TabsTrigger value="revenue" className="gap-1.5 px-3 text-sm h-8" data-testid="tab-revenue-trends">
                <TrendingUp className="w-3.5 h-3.5" />
                Revenue
              </TabsTrigger>
              <TabsTrigger value="payments" className="gap-1.5 px-3 text-sm h-8" data-testid="tab-payment-trends">
                <CreditCard className="w-3.5 h-3.5" />
                Payments
              </TabsTrigger>
              <TabsTrigger value="invoices" className="gap-1.5 px-3 text-sm h-8" data-testid="tab-invoice-status">
                <FileText className="w-3.5 h-3.5" />
                Invoices
              </TabsTrigger>
              <TabsTrigger value="expenses" className="gap-1.5 px-3 text-sm h-8" data-testid="tab-expense-breakdown">
                <Wallet className="w-3.5 h-3.5" />
                Expenses
              </TabsTrigger>
            </TabsList>
          </div>
          
          <TabsContent value="revenue" className="mt-3">
            <Card variant="glass" className="hover-lift">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Revenue vs Expenses vs Profit</CardTitle>
                <CardDescription className="text-xs">12-month financial performance</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={revenueTrends}>
                    <defs>
                      <linearGradient id="revenueAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="expenseAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--chart-5))" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="hsl(var(--chart-5))" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="profitAreaGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--chart-2))" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" vertical={false} />
                    <XAxis 
                      dataKey="period" 
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => `${currencySymbol}${value >= 1000 ? `${(value/1000).toFixed(0)}k` : value}`}
                    />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "12px",
                        boxShadow: "var(--shadow-lg)"
                      }}
                      formatter={(value: any) => [`${currencySymbol}${value.toLocaleString()}`, ""]}
                    />
                    <Legend />
                    <Area 
                      type="monotone" 
                      dataKey="revenue" 
                      stroke="hsl(var(--chart-1))" 
                      strokeWidth={2.5}
                      fill="url(#revenueAreaGradient)"
                      name="Revenue"
                      animationDuration={1500}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="expenses" 
                      stroke="hsl(var(--chart-5))" 
                      strokeWidth={2.5}
                      fill="url(#expenseAreaGradient)"
                      name="Expenses"
                      animationDuration={1800}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="profit" 
                      stroke="hsl(var(--chart-2))" 
                      strokeWidth={2.5}
                      fill="url(#profitAreaGradient)"
                      name="Profit"
                      animationDuration={2100}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="payments" className="mt-3">
            <Card variant="glass" className="hover-lift">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Payment Collection Trends</CardTitle>
                <CardDescription className="text-xs">Monthly payment volume and count</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={paymentTrends} barGap={8}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" vertical={false} />
                    <XAxis 
                      dataKey="period" 
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis 
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => `${currencySymbol}${value >= 1000 ? `${(value/1000).toFixed(0)}k` : value}`}
                    />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: "hsl(var(--card))",
                        border: "1px solid hsl(var(--border))",
                        borderRadius: "12px",
                        boxShadow: "var(--shadow-lg)"
                      }}
                      formatter={(value: any, name: string) => {
                        if (name === "Total Payments") return [`${currencySymbol}${value.toLocaleString()}`, name];
                        return [value, name];
                      }}
                    />
                    <Legend />
                    <Bar 
                      dataKey="total" 
                      fill="hsl(var(--chart-1))" 
                      name="Total Payments"
                      radius={[6, 6, 0, 0]}
                      animationDuration={1200}
                    />
                    <Bar 
                      dataKey="count" 
                      fill="hsl(var(--chart-3))" 
                      name="Payment Count"
                      radius={[6, 6, 0, 0]}
                      animationDuration={1500}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="invoices" className="mt-3">
            <Card variant="glass" className="hover-lift">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Invoice Status Distribution</CardTitle>
                <CardDescription className="text-xs">Current status breakdown</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {invoiceStatusData.length > 0 ? (
                  <div className="flex flex-col lg:flex-row items-center gap-4">
                    <ResponsiveContainer width="100%" height={240}>
                      <PieChart>
                        <Pie
                          data={invoiceStatusData}
                          cx="50%"
                          cy="50%"
                          innerRadius={70}
                          outerRadius={120}
                          paddingAngle={4}
                          dataKey="value"
                          animationDuration={1500}
                          animationEasing="ease-out"
                        >
                          {invoiceStatusData.map((entry, index) => (
                            <Cell 
                              key={`cell-${index}`} 
                              fill={entry.color}
                              stroke="hsl(var(--background))"
                              strokeWidth={2}
                            />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "12px",
                            boxShadow: "var(--shadow-lg)"
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-3 w-full lg:w-auto lg:min-w-[220px]">
                      {invoiceStatusData.map((item, index) => (
                        <div 
                          key={item.name} 
                          className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 animate-stagger"
                          style={{ animationDelay: `${index * 100}ms` }}
                        >
                          <div 
                            className="w-4 h-4 rounded-full shadow-sm" 
                            style={{ backgroundColor: item.color }}
                          />
                          <div className="flex-1">
                            <span className="text-sm font-medium">{item.name}</span>
                          </div>
                          <span className="text-lg font-bold tabular-nums">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <FileText className="w-12 h-12 text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground">No invoice data available yet</p>
                    <Link href="/invoices/new">
                      <Button variant="outline" className="mt-4">
                        Create your first invoice
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="expenses" className="mt-4">
            <Card className="hover-lift">
              <CardHeader>
                <CardTitle>Expense Breakdown by Category</CardTitle>
                <CardDescription>How your money is being spent</CardDescription>
              </CardHeader>
              <CardContent>
                {expenseBreakdownData.length > 0 ? (
                  <div className="flex flex-col lg:flex-row items-center gap-8">
                    <ResponsiveContainer width="100%" height={320}>
                      <PieChart>
                        <Pie
                          data={expenseBreakdownData}
                          cx="50%"
                          cy="50%"
                          innerRadius={70}
                          outerRadius={120}
                          paddingAngle={4}
                          dataKey="value"
                          animationDuration={1500}
                          animationEasing="ease-out"
                        >
                          {expenseBreakdownData.map((entry, index) => (
                            <Cell 
                              key={`cell-${index}`} 
                              fill={entry.color}
                              stroke="hsl(var(--background))"
                              strokeWidth={2}
                            />
                          ))}
                        </Pie>
                        <Tooltip 
                          contentStyle={{
                            backgroundColor: "hsl(var(--card))",
                            border: "1px solid hsl(var(--border))",
                            borderRadius: "12px",
                            boxShadow: "var(--shadow-lg)"
                          }}
                          formatter={(value: any) => [`${currencySymbol}${value.toLocaleString()}`, ""]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="space-y-3 w-full lg:w-auto lg:min-w-[220px]">
                      {expenseBreakdownData.map((item, index) => (
                        <div 
                          key={item.name} 
                          className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 animate-stagger"
                          style={{ animationDelay: `${index * 100}ms` }}
                        >
                          <div 
                            className="w-4 h-4 rounded-full shadow-sm" 
                            style={{ backgroundColor: item.color }}
                          />
                          <div className="flex-1">
                            <span className="text-sm font-medium">{item.name}</span>
                          </div>
                          <span className="text-sm font-bold tabular-nums">
                            {currencySymbol}{item.value.toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <Wallet className="w-12 h-12 text-muted-foreground/50 mb-4" />
                    <p className="text-muted-foreground">No expense data available yet</p>
                    <Link href="/expenses/new">
                      <Button variant="outline" className="mt-4">
                        Record your first expense
                      </Button>
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {clientAnalytics && (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-primary/10">
              <Users className="w-4 h-4 text-primary" />
            </div>
            <h2 className="text-xl font-semibold">Client Insights</h2>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <EnhancedKPICard
              title="Total Clients"
              value={clientAnalytics.summary.totalClients}
              icon={Users}
              iconColor="text-violet-600 dark:text-violet-400"
              iconBgColor="bg-violet-100 dark:bg-violet-900/30"
              trend={clientAnalytics.comparison ? {
                value: clientAnalytics.comparison.activeClients.change,
                label: "growth"
              } : undefined}
              sparklineData={clientAnalytics.trends?.clientGrowth.map(d => d.clients)}
              delay={0}
            />
            <EnhancedKPICard
              title="Client Revenue"
              value={clientAnalytics.summary.totalRevenue}
              prefix={currencySymbol}
              icon={DollarSign}
              iconColor="text-emerald-600 dark:text-emerald-400"
              iconBgColor="bg-emerald-100 dark:bg-emerald-900/30"
              trend={clientAnalytics.comparison ? {
                value: clientAnalytics.comparison.revenue.change,
                label: "vs last month"
              } : undefined}
              sparklineData={clientAnalytics.trends?.revenue.map(d => d.revenue)}
              delay={100}
            />
            <EnhancedKPICard
              title="Avg Payment Time"
              value={clientAnalytics.summary.averagePaymentTime}
              suffix=" days"
              icon={Clock}
              iconColor="text-amber-600 dark:text-amber-400"
              iconBgColor="bg-amber-100 dark:bg-amber-900/30"
              sparklineData={clientAnalytics.trends?.revenue.map(d => d.averagePaymentTime)}
              delay={200}
            />
            <EnhancedKPICard
              title="Active Clients"
              value={clientAnalytics.summary.activeClients}
              icon={TrendingUp}
              iconColor="text-blue-600 dark:text-blue-400"
              iconBgColor="bg-blue-100 dark:bg-blue-900/30"
              trend={{ 
                value: (clientAnalytics.summary.activeClients / clientAnalytics.summary.totalClients) * 100, 
                label: "of total" 
              }}
              sparklineData={clientAnalytics.trends?.revenue.map(d => d.activeClients)}
              delay={300}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {clientAnalytics.trends && (
              <RevenuePaymentCombo 
                data={clientAnalytics.trends.revenue}
                currencySymbol={currencySymbol}
              />
            )}

            {clientAnalytics.segmentation && (
              <ClientTierStackedBar 
                data={clientAnalytics.segmentation.tiers}
                currencySymbol={currencySymbol}
              />
            )}

            {clientAnalytics.paymentReliability && (
              <PaymentReliabilityDonut 
                data={clientAnalytics.paymentReliability}
              />
            )}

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
            <Card className="hover-lift">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                    <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  </div>
                  <CardTitle className="text-lg">Recent Invoices</CardTitle>
                </div>
                <Link href="/invoices">
                  <Button variant="ghost" size="sm" data-testid="link-view-all-invoices">
                    View All <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {recentInvoices.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <FileText className="w-10 h-10 text-muted-foreground/50 mb-3" />
                    <p className="text-muted-foreground">No invoices yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recentInvoices.map((invoice, index) => (
                      <Link key={invoice.id} href={`/invoices/${invoice.id}`}>
                        <div 
                          className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 cursor-pointer transition-all duration-200 animate-stagger"
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{invoice.invoiceNumber}</p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(invoice.invoiceDate).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <p className="font-semibold tabular-nums">{currencySymbol}{parseFloat(invoice.total).toLocaleString()}</p>
                            <Badge 
                              variant={
                                invoice.status === "paid" ? "default" :
                                invoice.status === "overdue" ? "destructive" :
                                "secondary"
                              }
                              className={
                                invoice.status === "paid" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : ""
                              }
                            >
                              {invoice.status}
                            </Badge>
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
            <Card className="hover-lift">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                    <Truck className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  </div>
                  <CardTitle className="text-lg">Active Deliveries</CardTitle>
                </div>
                <Link href="/delivery-notes">
                  <Button variant="ghost" size="sm" data-testid="link-view-all-deliveries">
                    View All <ArrowRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              </CardHeader>
              <CardContent>
                {recentDeliveries.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Truck className="w-10 h-10 text-muted-foreground/50 mb-3" />
                    <p className="text-muted-foreground">No active deliveries</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recentDeliveries.map((delivery, index) => (
                      <Link key={delivery.id} href={`/delivery-notes/${delivery.id}`}>
                        <div 
                          className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 cursor-pointer transition-all duration-200 animate-stagger"
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{delivery.deliveryNoteNumber}</p>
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
