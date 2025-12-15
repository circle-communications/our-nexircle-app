import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Building2, 
  Users, 
  DollarSign, 
  TrendingUp, 
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { superAdminFetch } from "@/hooks/use-super-admin-auth";

const PLATFORM_CURRENCY_SYMBOL = "$";

interface TenantStats {
  total: number;
  active: number;
  trial: number;
  suspended: number;
  cancelled: number;
  totalRevenue: string | number;
  mrr: string | number;
  newThisMonth: number;
  churnThisMonth: number;
}

// Helper function to safely parse numeric values
function safeParseNumber(value: string | number | undefined | null): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? 0 : parsed;
}

export default function SuperAdminDashboard() {
  const { data: stats, isLoading } = useQuery<TenantStats>({
    queryKey: ["/api/superadmin/stats"],
    queryFn: () => superAdminFetch("/api/superadmin/stats"),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-muted-foreground">Loading statistics...</div>
      </div>
    );
  }

  const kpiCards = [
    {
      title: "Total Tenants",
      value: stats?.total || 0,
      description: `${stats?.newThisMonth || 0} new this month`,
      icon: Building2,
      trend: stats?.newThisMonth || 0,
      color: "text-blue-600 dark:text-blue-400",
    },
    {
      title: "Active Tenants",
      value: stats?.active || 0,
      description: `${((stats?.active || 0) / (stats?.total || 1) * 100).toFixed(1)}% of total`,
      icon: CheckCircle,
      color: "text-green-600 dark:text-green-400",
    },
    {
      title: "Monthly Revenue (MRR)",
      value: `${PLATFORM_CURRENCY_SYMBOL}${safeParseNumber(stats?.mrr).toLocaleString()}`,
      description: `Total: ${PLATFORM_CURRENCY_SYMBOL}${safeParseNumber(stats?.totalRevenue).toLocaleString()}`,
      icon: DollarSign,
      color: "text-emerald-600 dark:text-emerald-400",
    },
    {
      title: "Churn This Month",
      value: stats?.churnThisMonth || 0,
      description: `${((stats?.churnThisMonth || 0) / (stats?.total || 1) * 100).toFixed(1)}% churn rate`,
      icon: TrendingUp,
      color: stats?.churnThisMonth && stats.churnThisMonth > 0 ? "text-red-600 dark:text-red-400" : "text-gray-600 dark:text-gray-400",
    },
  ];

  const statusCards = [
    {
      label: "Trial",
      count: stats?.trial || 0,
      icon: Clock,
      variant: "default" as const,
    },
    {
      label: "Active",
      count: stats?.active || 0,
      icon: CheckCircle,
      variant: "success" as const,
    },
    {
      label: "Suspended",
      count: stats?.suspended || 0,
      icon: AlertCircle,
      variant: "warning" as const,
    },
    {
      label: "Cancelled",
      count: stats?.cancelled || 0,
      icon: XCircle,
      variant: "destructive" as const,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold" data-testid="text-page-title">Super Admin Dashboard</h1>
        <p className="text-muted-foreground">
          Platform-wide statistics and tenant management
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.title} data-testid={`card-kpi-${kpi.title.toLowerCase().replace(/\s+/g, '-')}`}>
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {kpi.title}
                </CardTitle>
                <Icon className={`h-4 w-4 ${kpi.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid={`text-kpi-value-${kpi.title.toLowerCase().replace(/\s+/g, '-')}`}>
                  {kpi.value}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {kpi.description}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Status Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Tenant Status Breakdown</CardTitle>
          <CardDescription>
            Distribution of tenants across different statuses
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {statusCards.map((status) => {
              const Icon = status.icon;
              return (
                <div
                  key={status.label}
                  className="flex items-center gap-3 p-4 rounded-lg border bg-card"
                  data-testid={`card-status-${status.label.toLowerCase()}`}
                >
                  <Icon className="h-8 w-8 text-muted-foreground" />
                  <div>
                    <div className="text-2xl font-bold" data-testid={`text-status-count-${status.label.toLowerCase()}`}>
                      {status.count}
                    </div>
                    <div className="text-sm text-muted-foreground">{status.label}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Quick Stats Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Growth Metrics</CardTitle>
            <CardDescription>This month's performance</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">New Tenants</span>
              <Badge variant="default" data-testid="badge-new-tenants">
                +{stats?.newThisMonth || 0}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Churned Tenants</span>
              <Badge variant="destructive" data-testid="badge-churned-tenants">
                {stats?.churnThisMonth || 0}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Net Growth</span>
              <Badge 
                variant={(stats?.newThisMonth || 0) - (stats?.churnThisMonth || 0) > 0 ? "default" : "secondary"}
                data-testid="badge-net-growth"
              >
                {(stats?.newThisMonth || 0) - (stats?.churnThisMonth || 0)}
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue Overview</CardTitle>
            <CardDescription>Financial metrics</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Monthly Recurring Revenue</span>
              <span className="font-bold" data-testid="text-mrr">
                {PLATFORM_CURRENCY_SYMBOL}{safeParseNumber(stats?.mrr).toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total Revenue</span>
              <span className="font-bold" data-testid="text-total-revenue">
                {PLATFORM_CURRENCY_SYMBOL}{safeParseNumber(stats?.totalRevenue).toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Avg Revenue per Tenant</span>
              <span className="font-bold" data-testid="text-avg-revenue">
                {PLATFORM_CURRENCY_SYMBOL}{(safeParseNumber(stats?.totalRevenue) / (stats?.total || 1)).toFixed(2)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
