import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Building2, 
  Users,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Loader2
} from "lucide-react";
import { superAdminFetch } from "@/hooks/use-super-admin-auth";
import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface PlatformMetrics {
  totalRevenue: string;
  totalInvoiced: string;
  totalCollected: string;
  revenueGrowth: number;
  tenantGrowth: number;
  churnRate: number;
  activeTenantsCount: number;
  newTenantsThisPeriod: number;
  cancelledTenantsThisPeriod: number;
}

interface TenantRanking {
  tenantId: string;
  tenantName: string;
  totalRevenue: string;
  invoiceCount: number;
  clientCount: number;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16'];

export default function TenantAnalytics() {
  const [dateRange, setDateRange] = useState("30");

  const getDateRange = () => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - parseInt(dateRange));
    return { startDate: start.toISOString(), endDate: end.toISOString() };
  };

  const { startDate, endDate } = getDateRange();

  const { data: metrics, isLoading: metricsLoading } = useQuery<PlatformMetrics>({
    queryKey: ["/api/superadmin/analytics/platform-metrics", startDate, endDate],
    queryFn: async () => {
      const response = await superAdminFetch(`/api/superadmin/analytics/platform-metrics?startDate=${startDate}&endDate=${endDate}`);
      if (!response.ok) throw new Error("Failed to fetch metrics");
      return response.json();
    },
  });

  const { data: ranking, isLoading: rankingLoading } = useQuery<TenantRanking[]>({
    queryKey: ["/api/superadmin/analytics/tenant-ranking"],
    queryFn: async () => {
      const response = await superAdminFetch("/api/superadmin/analytics/tenant-ranking?limit=10");
      if (!response.ok) throw new Error("Failed to fetch ranking");
      return response.json();
    },
  });

  const formatCurrency = (value: string | number) => {
    const num = typeof value === "string" ? parseFloat(value) : value;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(num);
  };

  const MetricCard = ({ 
    title, 
    value, 
    icon: Icon, 
    trend, 
    trendValue,
    description 
  }: { 
    title: string; 
    value: string | number; 
    icon: any;
    trend?: "up" | "down" | "neutral";
    trendValue?: string;
    description?: string;
  }) => (
    <Card data-testid={`card-metric-${title.toLowerCase().replace(/\s+/g, '-')}`}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {(trend || description) && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground">
            {trend === "up" && <ArrowUpRight className="h-3 w-3 text-green-500" />}
            {trend === "down" && <ArrowDownRight className="h-3 w-3 text-red-500" />}
            {trendValue && (
              <span className={trend === "up" ? "text-green-500" : trend === "down" ? "text-red-500" : ""}>
                {trendValue}
              </span>
            )}
            {description && <span>{description}</span>}
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6" data-testid="page-tenant-analytics">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tenant Analytics</h1>
          <p className="text-muted-foreground">
            Platform-wide revenue, growth, and churn metrics
          </p>
        </div>
        <Select value={dateRange} onValueChange={setDateRange}>
          <SelectTrigger className="w-40" data-testid="select-date-range">
            <SelectValue placeholder="Select range" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
            <SelectItem value="90">Last 90 days</SelectItem>
            <SelectItem value="365">Last year</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {metricsLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-32" />
                <Skeleton className="h-3 w-20 mt-2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            title="Total Revenue"
            value={formatCurrency(metrics?.totalCollected || 0)}
            icon={DollarSign}
            trend={metrics?.revenueGrowth && metrics.revenueGrowth > 0 ? "up" : "down"}
            trendValue={`${Math.abs(metrics?.revenueGrowth || 0).toFixed(1)}%`}
            description="vs previous period"
          />
          <MetricCard
            title="Active Tenants"
            value={metrics?.activeTenantsCount || 0}
            icon={Building2}
            trend={metrics?.tenantGrowth && metrics.tenantGrowth > 0 ? "up" : "neutral"}
            trendValue={`+${metrics?.newTenantsThisPeriod || 0} new`}
          />
          <MetricCard
            title="Churn Rate"
            value={`${(metrics?.churnRate || 0).toFixed(2)}%`}
            icon={AlertTriangle}
            trend={(metrics?.churnRate || 0) < 5 ? "up" : "down"}
            description={`${metrics?.cancelledTenantsThisPeriod || 0} cancelled`}
          />
          <MetricCard
            title="Total Invoiced"
            value={formatCurrency(metrics?.totalInvoiced || 0)}
            icon={TrendingUp}
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-testid="card-top-tenants">
          <CardHeader>
            <CardTitle>Top Revenue Tenants</CardTitle>
            <CardDescription>
              Tenants ranked by total revenue generated
            </CardDescription>
          </CardHeader>
          <CardContent>
            {rankingLoading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : ranking && ranking.length > 0 ? (
              <div className="space-y-4">
                {ranking.slice(0, 5).map((tenant, index) => (
                  <div 
                    key={tenant.tenantId} 
                    className="flex items-center justify-between gap-4"
                    data-testid={`row-tenant-${tenant.tenantId}`}
                  >
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="w-6 h-6 rounded-full flex items-center justify-center text-xs">
                        {index + 1}
                      </Badge>
                      <div>
                        <p className="font-medium">{tenant.tenantName}</p>
                        <p className="text-xs text-muted-foreground">
                          {tenant.invoiceCount} invoices · {tenant.clientCount} clients
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{formatCurrency(tenant.totalRevenue)}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-muted-foreground">
                No tenant data available
              </div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-revenue-distribution">
          <CardHeader>
            <CardTitle>Revenue Distribution</CardTitle>
            <CardDescription>
              Revenue share by top tenants
            </CardDescription>
          </CardHeader>
          <CardContent>
            {rankingLoading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : ranking && ranking.length > 0 ? (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={ranking.slice(0, 5).map((t) => ({
                      name: t.tenantName,
                      value: parseFloat(t.totalRevenue),
                    }))}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {ranking.slice(0, 5).map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value: number) => formatCurrency(value)}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-64 text-muted-foreground">
                No data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-tenant-leaderboard">
        <CardHeader>
          <CardTitle>Tenant Leaderboard</CardTitle>
          <CardDescription>
            Complete ranking of all tenants by revenue
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rankingLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2">Rank</th>
                    <th className="text-left py-3 px-2">Tenant</th>
                    <th className="text-right py-3 px-2">Revenue</th>
                    <th className="text-right py-3 px-2">Invoices</th>
                    <th className="text-right py-3 px-2">Clients</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking?.map((tenant, index) => (
                    <tr 
                      key={tenant.tenantId} 
                      className="border-b hover:bg-muted/50"
                      data-testid={`row-leaderboard-${tenant.tenantId}`}
                    >
                      <td className="py-3 px-2">
                        <Badge 
                          variant={index < 3 ? "default" : "outline"}
                          className={index === 0 ? "bg-yellow-500" : index === 1 ? "bg-gray-400" : index === 2 ? "bg-amber-600" : ""}
                        >
                          #{index + 1}
                        </Badge>
                      </td>
                      <td className="py-3 px-2 font-medium">{tenant.tenantName}</td>
                      <td className="py-3 px-2 text-right font-bold">
                        {formatCurrency(tenant.totalRevenue)}
                      </td>
                      <td className="py-3 px-2 text-right">{tenant.invoiceCount}</td>
                      <td className="py-3 px-2 text-right">{tenant.clientCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
