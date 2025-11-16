import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, TrendingUp, TrendingDown, Loader2, Calendar, Package, AlertTriangle, DollarSign } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Legend, ResponsiveContainer } from "recharts";
import { getCurrencySymbol } from "@/lib/currency";
import { Link } from "wouter";

interface AnalyticsData {
  summary: {
    totalRevenue: string;
    totalExpenses: string;
    netProfit: string;
  };
  topClients: Array<{
    clientId: string;
    clientName: string;
    revenue: string;
  }>;
  expenseBreakdown: Array<{
    category: string;
    totalAmount: string;
  }>;
}

interface RevenueHeatmapData {
  date: string;
  revenue: string;
  count: number;
}

interface SalesData {
  itemId: string;
  itemName: string;
  quantity: number;
  revenue: string;
}

interface AgingData {
  invoiceId: string;
  clientName: string;
  invoiceNumber: string;
  dueDate: string;
  amountDue: string;
  daysOverdue: number;
}

interface ProfitMarginData {
  invoiceId: string;
  invoiceNumber: string;
  clientName: string;
  revenue: string;
  costs: string;
  profit: string;
  margin: number;
}

interface TaxSummaryData {
  period: string;
  summary: {
    totalSales: number;
    totalTax: number;
    taxableAmount: number;
    nonTaxableAmount: number;
    invoiceCount: number;
    averageTaxRate: number;
  };
  monthlyBreakdown: Array<{
    month: string;
    sales: number;
    tax: number;
    invoices: number;
  }>;
}

export default function Reports() {
  const { toast } = useToast();
  const [heatmapPeriod, setHeatmapPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [taxYear, setTaxYear] = useState<number>(new Date().getFullYear());
  const [taxQuarter, setTaxQuarter] = useState<number | undefined>(undefined);
  
  const { data: analytics, isLoading: isLoadingAnalytics } = useQuery<AnalyticsData>({
    queryKey: ["/api/reports/analytics"],
  });

  const { data: revenueHeatmap, isLoading: isLoadingHeatmap } = useQuery<RevenueHeatmapData[]>({
    queryKey: [`/api/reports/revenue-heatmap?period=${heatmapPeriod}`, heatmapPeriod],
  });

  const { data: salesByProduct, isLoading: isLoadingSales } = useQuery<SalesData[]>({
    queryKey: ["/api/reports/sales-by-product"],
  });

  const { data: agingReport, isLoading: isLoadingAging } = useQuery<AgingData[]>({
    queryKey: ["/api/reports/aging-report"],
  });

  const { data: profitMargins, isLoading: isLoadingProfit } = useQuery<ProfitMarginData[]>({
    queryKey: ["/api/reports/profit-margins"],
  });

  const { data: taxSummary, isLoading: isLoadingTax } = useQuery<TaxSummaryData>({
    queryKey: ["/api/reports/tax-summary", { year: taxYear, quarter: taxQuarter }],
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const handleExportCSV = () => {
    if (!analytics) return;

    try {
      const escapeCSV = (field: string): string => {
        const str = String(field ?? '');
        if (str.includes(',') || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      };

      const csvRows = [
        ['Financial Summary'],
        ['Metric', 'Amount'],
        ['Total Revenue', `${currencySymbol}${parseFloat(analytics.summary.totalRevenue).toFixed(2)}`],
        ['Total Expenses', `${currencySymbol}${parseFloat(analytics.summary.totalExpenses).toFixed(2)}`],
        ['Net Profit', `${currencySymbol}${parseFloat(analytics.summary.netProfit).toFixed(2)}`],
        [''],
        ['Top Clients by Revenue'],
        ['Client Name', 'Revenue'],
        ...analytics.topClients.map(client => [
          client.clientName,
          `${currencySymbol}${parseFloat(client.revenue).toFixed(2)}`
        ]),
        [''],
        ['Expense Breakdown'],
        ['Category', 'Amount'],
        ...analytics.expenseBreakdown.map(expense => [
          expense.category,
          `${currencySymbol}${parseFloat(expense.totalAmount).toFixed(2)}`
        ]),
      ];

      const csvContent = csvRows.map(row => row.map(escapeCSV).join(',')).join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `financial_report_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast({
        title: "Export successful",
        description: "Your financial report has been downloaded as CSV.",
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export failed",
        description: "There was an error exporting the report. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (isLoadingAnalytics) {
    return (
      <div className="flex items-center justify-center h-[500px]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!analytics) {
    return null;
  }

  const totalRevenue = parseFloat(analytics.summary.totalRevenue);
  const totalExpenses = parseFloat(analytics.summary.totalExpenses);
  const netProfit = parseFloat(analytics.summary.netProfit);

  const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Reports & Analytics</h1>
          <p className="text-muted-foreground">Business insights and financial overview</p>
        </div>
        <Button onClick={handleExportCSV} data-testid="button-export-report">
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <p className="text-sm font-medium text-muted-foreground">Total Revenue</p>
              <TrendingUp className="w-5 h-5 text-status-online" />
            </div>
            <div className="text-3xl font-bold" data-testid="text-total-revenue">
              {currencySymbol}{totalRevenue.toLocaleString()}
            </div>
            <p className="text-sm text-muted-foreground mt-2">From paid invoices</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <p className="text-sm font-medium text-muted-foreground">Total Expenses</p>
              <TrendingDown className="w-5 h-5 text-destructive" />
            </div>
            <div className="text-3xl font-bold" data-testid="text-total-expenses">
              {currencySymbol}{totalExpenses.toLocaleString()}
            </div>
            <p className="text-sm text-muted-foreground mt-2">All recorded expenses</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <p className="text-sm font-medium text-muted-foreground">Net Profit</p>
              {netProfit >= 0 ? (
                <TrendingUp className="w-5 h-5 text-status-online" />
              ) : (
                <TrendingDown className="w-5 h-5 text-destructive" />
              )}
            </div>
            <div
              className={`text-3xl font-bold ${
                netProfit >= 0 ? "text-status-online" : "text-destructive"
              }`}
              data-testid="text-net-profit"
            >
              {netProfit >= 0 ? currencySymbol : `-${currencySymbol}`}{Math.abs(netProfit).toLocaleString()}
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              Revenue minus expenses
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="revenue" data-testid="tab-revenue">Revenue Trends</TabsTrigger>
          <TabsTrigger value="sales" data-testid="tab-sales">Product Sales</TabsTrigger>
          <TabsTrigger value="aging" data-testid="tab-aging">Aging Report</TabsTrigger>
          <TabsTrigger value="profit" data-testid="tab-profit">Profit Margins</TabsTrigger>
          <TabsTrigger value="tax" data-testid="tab-tax">Tax Reports</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Top Clients by Revenue</CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.topClients.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No revenue data available yet. Create paid invoices to see top clients.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {analytics.topClients.map((client, index) => (
                      <div key={client.clientId} className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-sm font-semibold">
                            {index + 1}
                          </div>
                          <span className="font-medium" data-testid={`text-client-name-${index}`}>
                            {client.clientName}
                          </span>
                        </div>
                        <span className="font-semibold" data-testid={`text-client-revenue-${index}`}>
                          {currencySymbol}{parseFloat(client.revenue).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Expenses by Category</CardTitle>
              </CardHeader>
              <CardContent>
                {analytics.expenseBreakdown.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No expense data available yet. Record expenses to see breakdown.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {analytics.expenseBreakdown.map((item) => {
                      const percentage = totalExpenses > 0
                        ? (parseFloat(item.totalAmount) / totalExpenses) * 100
                        : 0;
                      
                      return (
                        <div key={item.category}>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <span className="text-sm font-medium" data-testid={`text-category-${item.category}`}>
                              {item.category}
                            </span>
                            <span className="text-sm font-semibold" data-testid={`text-category-amount-${item.category}`}>
                              {currencySymbol}{parseFloat(item.totalAmount).toLocaleString()}
                            </span>
                          </div>
                          <div className="h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-destructive"
                              style={{
                                width: `${percentage}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="revenue" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>Revenue Heatmap</CardTitle>
              <Select value={heatmapPeriod} onValueChange={(v) => setHeatmapPeriod(v as any)}>
                <SelectTrigger className="w-32" data-testid="select-period">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent>
              {isLoadingHeatmap ? (
                <div className="flex items-center justify-center h-[300px]">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : revenueHeatmap && revenueHeatmap.length > 0 ? (
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueHeatmap}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        stroke="hsl(var(--muted-foreground))"
                        tick={{ fontSize: 12 }}
                      />
                      <YAxis stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 12 }} />
                      <ChartTooltip content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        return (
                          <div className="bg-background border rounded-md p-3 shadow-lg">
                            <p className="text-sm font-medium">{payload[0].payload.date}</p>
                            <p className="text-sm text-muted-foreground">
                              Revenue: {currencySymbol}{parseFloat(payload[0].value as string).toLocaleString()}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Invoices: {payload[0].payload.count}
                            </p>
                          </div>
                        );
                      }} />
                      <Bar dataKey="revenue" fill="hsl(var(--chart-1))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-12">No revenue data available for selected period</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sales" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Sales by Product/Service</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingSales ? (
                <div className="flex items-center justify-center h-[300px]">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : salesByProduct && salesByProduct.length > 0 ? (
                <div className="space-y-6">
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={salesByProduct.slice(0, 10)} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis type="number" stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 12 }} />
                        <YAxis 
                          dataKey="itemName" 
                          type="category" 
                          width={150}
                          stroke="hsl(var(--muted-foreground))"
                          tick={{ fontSize: 12 }}
                        />
                        <ChartTooltip content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          return (
                            <div className="bg-background border rounded-md p-3 shadow-lg">
                              <p className="text-sm font-medium">{payload[0].payload.itemName}</p>
                              <p className="text-sm text-muted-foreground">
                                Revenue: {currencySymbol}{parseFloat(payload[0].value as string).toLocaleString()}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                Quantity: {payload[0].payload.quantity}
                              </p>
                            </div>
                          );
                        }} />
                        <Bar dataKey="revenue" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-semibold">Detailed Breakdown</h3>
                    <div className="overflow-x-auto">
                      <div className="border rounded-md min-w-[500px]">
                        <div className="grid grid-cols-3 gap-4 p-3 bg-muted font-medium text-sm">
                          <div>Product/Service</div>
                          <div className="text-right">Quantity</div>
                          <div className="text-right">Revenue</div>
                        </div>
                        {salesByProduct.slice(0, 10).map((item, index) => (
                          <div key={item.itemId} className="grid grid-cols-3 gap-4 p-3 border-t" data-testid={`row-product-${index}`}>
                            <div className="font-medium truncate">{item.itemName}</div>
                            <div className="text-right text-muted-foreground">{item.quantity}</div>
                            <div className="text-right font-semibold">{currencySymbol}{parseFloat(item.revenue).toLocaleString()}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-12">No sales data available yet</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="aging" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-destructive" />
                Accounts Receivable Aging Report
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingAging ? (
                <div className="flex items-center justify-center h-[300px]">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : agingReport && agingReport.length > 0 ? (
                <div className="space-y-4">
                  <div className="overflow-x-auto">
                    <div className="border rounded-md min-w-[700px]">
                      <div className="grid grid-cols-5 gap-4 p-3 bg-muted font-medium text-sm">
                        <div>Invoice</div>
                        <div>Client</div>
                        <div className="text-right">Amount Due</div>
                        <div className="text-right">Due Date</div>
                        <div className="text-right">Days Overdue</div>
                      </div>
                      {agingReport.map((item, index) => {
                        let severityColor = 'text-yellow-600';
                        if (item.daysOverdue > 60) severityColor = 'text-destructive';
                        else if (item.daysOverdue > 30) severityColor = 'text-orange-600';

                        return (
                          <Link key={item.invoiceId} href={`/invoices/${item.invoiceId}`}>
                            <div className="grid grid-cols-5 gap-4 p-3 border-t hover-elevate cursor-pointer" data-testid={`row-aging-${index}`}>
                              <div className="font-medium">{item.invoiceNumber}</div>
                              <div className="text-muted-foreground truncate">{item.clientName}</div>
                              <div className="text-right font-semibold">{currencySymbol}{parseFloat(item.amountDue).toLocaleString()}</div>
                              <div className="text-right text-muted-foreground text-sm">
                                {new Date(item.dueDate).toLocaleDateString()}
                              </div>
                              <div className={`text-right font-bold ${severityColor}`}>
                                {item.daysOverdue} days
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">0-30 Days</p>
                        <p className="text-2xl font-bold text-yellow-600">
                          {agingReport.filter(i => i.daysOverdue <= 30).length}
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">31-60 Days</p>
                        <p className="text-2xl font-bold text-orange-600">
                          {agingReport.filter(i => i.daysOverdue > 30 && i.daysOverdue <= 60).length}
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">60+ Days</p>
                        <p className="text-2xl font-bold text-destructive">
                          {agingReport.filter(i => i.daysOverdue > 60).length}
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-12">No overdue invoices - great job!</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profit" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profit Margin Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingProfit ? (
                <div className="flex items-center justify-center h-[300px]">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : profitMargins && profitMargins.length > 0 ? (
                <div className="space-y-6">
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={profitMargins.slice(0, 10)}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="invoiceNumber" 
                          stroke="hsl(var(--muted-foreground))"
                          tick={{ fontSize: 12 }}
                        />
                        <YAxis stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 12 }} />
                        <ChartTooltip content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const data = payload[0].payload;
                          return (
                            <div className="bg-background border rounded-md p-3 shadow-lg">
                              <p className="text-sm font-medium">{data.invoiceNumber}</p>
                              <p className="text-sm text-muted-foreground">Client: {data.clientName}</p>
                              <p className="text-sm text-muted-foreground">
                                Revenue: {currencySymbol}{parseFloat(data.revenue).toLocaleString()}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                Costs: {currencySymbol}{parseFloat(data.costs).toLocaleString()}
                              </p>
                              <p className="text-sm font-semibold text-status-online">
                                Profit: {currencySymbol}{parseFloat(data.profit).toLocaleString()} ({data.margin}%)
                              </p>
                            </div>
                          );
                        }} />
                        <Bar dataKey="margin" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-semibold">Detailed Profit Analysis</h3>
                    <div className="overflow-x-auto">
                      <div className="border rounded-md min-w-[800px]">
                        <div className="grid grid-cols-6 gap-4 p-3 bg-muted font-medium text-sm">
                          <div>Invoice</div>
                          <div>Client</div>
                          <div className="text-right">Revenue</div>
                          <div className="text-right">Costs</div>
                          <div className="text-right">Profit</div>
                          <div className="text-right">Margin</div>
                        </div>
                        {profitMargins.slice(0, 10).map((item, index) => (
                          <Link key={item.invoiceId} href={`/invoices/${item.invoiceId}`}>
                            <div className="grid grid-cols-6 gap-4 p-3 border-t hover-elevate cursor-pointer" data-testid={`row-profit-${index}`}>
                              <div className="font-medium">{item.invoiceNumber}</div>
                              <div className="text-muted-foreground truncate">{item.clientName}</div>
                              <div className="text-right">{currencySymbol}{parseFloat(item.revenue).toLocaleString()}</div>
                              <div className="text-right text-destructive">{currencySymbol}{parseFloat(item.costs).toLocaleString()}</div>
                              <div className="text-right font-semibold text-status-online">{currencySymbol}{parseFloat(item.profit).toLocaleString()}</div>
                              <div className={`text-right font-bold ${item.margin > 30 ? 'text-status-online' : item.margin > 15 ? 'text-yellow-600' : 'text-destructive'}`}>
                                {item.margin}%
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">Average Margin</p>
                        <p className="text-2xl font-bold">
                          {(profitMargins.reduce((sum, item) => sum + item.margin, 0) / profitMargins.length).toFixed(1)}%
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">Total Profit</p>
                        <p className="text-2xl font-bold text-status-online">
                          {currencySymbol}{profitMargins.reduce((sum, item) => sum + parseFloat(item.profit), 0).toLocaleString()}
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">Total Costs</p>
                        <p className="text-2xl font-bold text-destructive">
                          {currencySymbol}{profitMargins.reduce((sum, item) => sum + parseFloat(item.costs), 0).toLocaleString()}
                        </p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-12">No profit data available yet</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tax" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-primary" />
                  Tax Summary Report
                </CardTitle>
                <p className="text-sm text-muted-foreground mt-1">
                  Automated tax calculations and quarterly reports
                </p>
              </div>
              <div className="flex gap-2">
                <Select value={taxQuarter?.toString() || "all"} onValueChange={(v) => setTaxQuarter(v === "all" ? undefined : parseInt(v))}>
                  <SelectTrigger className="w-32" data-testid="select-tax-quarter">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Full Year</SelectItem>
                    <SelectItem value="1">Q1</SelectItem>
                    <SelectItem value="2">Q2</SelectItem>
                    <SelectItem value="3">Q3</SelectItem>
                    <SelectItem value="4">Q4</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={taxYear.toString()} onValueChange={(v) => setTaxYear(parseInt(v))}>
                  <SelectTrigger className="w-32" data-testid="select-tax-year">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i).map(year => (
                      <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingTax ? (
                <div className="flex items-center justify-center h-[300px]">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : taxSummary ? (
                <div className="space-y-6">
                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">Total Sales</p>
                        <p className="text-2xl font-bold" data-testid="text-tax-total-sales">
                          {currencySymbol}{taxSummary.summary.totalSales.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {taxSummary.summary.invoiceCount} invoices
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">Total Tax Collected</p>
                        <p className="text-2xl font-bold text-primary" data-testid="text-tax-total-collected">
                          {currencySymbol}{taxSummary.summary.totalTax.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {taxSummary.summary.averageTaxRate.toFixed(2)}% avg rate
                        </p>
                      </CardContent>
                    </Card>
                    <Card>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground mb-1">Taxable Amount</p>
                        <p className="text-2xl font-bold" data-testid="text-tax-taxable-amount">
                          {currencySymbol}{taxSummary.summary.taxableAmount.toLocaleString()}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {currencySymbol}{taxSummary.summary.nonTaxableAmount.toLocaleString()} non-taxable
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Monthly Breakdown Chart */}
                  {taxSummary.monthlyBreakdown.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Monthly Tax Breakdown - {taxSummary.period}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="h-[350px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={taxSummary.monthlyBreakdown}>
                              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                              <XAxis 
                                dataKey="month" 
                                stroke="hsl(var(--muted-foreground))"
                                tick={{ fontSize: 12 }}
                              />
                              <YAxis stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 12 }} />
                              <ChartTooltip content={({ active, payload }) => {
                                if (!active || !payload?.length) return null;
                                const data = payload[0].payload;
                                return (
                                  <div className="bg-background border rounded-md p-3 shadow-lg">
                                    <p className="text-sm font-medium">{data.month}</p>
                                    <p className="text-sm text-muted-foreground">
                                      Sales: {currencySymbol}{data.sales.toLocaleString()}
                                    </p>
                                    <p className="text-sm font-semibold text-primary">
                                      Tax: {currencySymbol}{data.tax.toLocaleString()}
                                    </p>
                                    <p className="text-sm text-muted-foreground">
                                      Invoices: {data.invoices}
                                    </p>
                                  </div>
                                );
                              }} />
                              <Legend />
                              <Bar dataKey="sales" fill="hsl(var(--chart-1))" name="Sales" radius={[4, 4, 0, 0]} />
                              <Bar dataKey="tax" fill="hsl(var(--chart-2))" name="Tax" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Detailed Breakdown Table */}
                  {taxSummary.monthlyBreakdown.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Detailed Monthly Breakdown</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="border rounded-md">
                          <div className="grid grid-cols-4 gap-4 p-3 bg-muted font-medium text-sm">
                            <div>Month</div>
                            <div className="text-right">Sales</div>
                            <div className="text-right">Tax</div>
                            <div className="text-right">Invoices</div>
                          </div>
                          {taxSummary.monthlyBreakdown.map((month, index) => (
                            <div key={month.month} className="grid grid-cols-4 gap-4 p-3 border-t" data-testid={`row-tax-month-${index}`}>
                              <div className="font-medium">{month.month}</div>
                              <div className="text-right">{currencySymbol}{month.sales.toLocaleString()}</div>
                              <div className="text-right font-semibold text-primary">{currencySymbol}{month.tax.toLocaleString()}</div>
                              <div className="text-right text-muted-foreground">{month.invoices}</div>
                            </div>
                          ))}
                          {/* Total Row */}
                          <div className="grid grid-cols-4 gap-4 p-3 border-t bg-muted font-semibold">
                            <div>Total</div>
                            <div className="text-right">{currencySymbol}{taxSummary.summary.totalSales.toLocaleString()}</div>
                            <div className="text-right text-primary">{currencySymbol}{taxSummary.summary.totalTax.toLocaleString()}</div>
                            <div className="text-right">{taxSummary.summary.invoiceCount}</div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-12">No tax data available for selected period</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
