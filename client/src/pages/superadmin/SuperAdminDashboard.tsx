import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Building2, 
  Users, 
  DollarSign, 
  TrendingUp, 
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock,
  Mail,
  Receipt,
  HardDrive,
  Activity,
  ArrowRight,
  AlertTriangle,
  Server,
  BarChart3,
  Percent,
  Target,
  Heart,
  Loader2
} from "lucide-react";
import { superAdminFetch } from "@/hooks/use-super-admin-auth";
import { formatDistanceToNow } from "date-fns";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Legend,
} from "recharts";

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

interface PendingActions {
  newEnquiries: Array<{
    id: string;
    companyName: string;
    contactName: string;
    email: string;
    createdAt: string;
  }>;
  expiringTrials: Array<{
    id: string;
    name: string;
    subdomain: string;
    trialEndsAt: string;
    daysRemaining: number;
  }>;
  overdueInvoices: Array<{
    id: string;
    tenantId: string;
    invoiceNumber: string;
    amount: string;
    dueDate: string;
    daysOverdue: number;
  }>;
  tenantsApproachingLimits: Array<{
    tenantId: string;
    tenantName: string;
    limitType: string;
    usagePercent: number;
  }>;
}

interface ActivityItem {
  id: string;
  type: string;
  description: string;
  resourceType: string;
  resourceId?: string;
  tenantId?: string;
  adminEmail?: string;
  createdAt: string;
}

interface TrendData {
  monthly: Array<{
    month: string;
    tenantCount: number;
    newTenants: number;
    revenue: number;
    churn: number;
    trialConversions: number;
  }>;
  conversionRate: string;
}

interface Metrics {
  arpu: string;
  ltv: string;
  conversionRate: string;
  retentionRate: string;
  mrr: string;
  activeCount: number;
  trialCount: number;
  cancelledCount: number;
  totalRevenue: string;
}

interface SystemHealth {
  totalStorageUsed: number;
  totalApiCalls: number;
  activeTenantCount: number;
  avgStoragePerTenant: string | number;
  topTenantsByUsage: Array<{
    id: string;
    name: string;
    storageUsed: number;
    userCount: number;
    invoiceCount: number;
  }>;
}

function safeParseNumber(value: string | number | undefined | null): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? 0 : parsed;
}

function formatBytes(mb: number): string {
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(2)} MB`;
}

export default function SuperAdminDashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery<TenantStats>({
    queryKey: ["/api/superadmin/stats"],
    queryFn: () => superAdminFetch("/api/superadmin/stats"),
  });

  const { data: pendingActions, isLoading: actionsLoading } = useQuery<PendingActions>({
    queryKey: ["/api/superadmin/dashboard/pending-actions"],
    queryFn: () => superAdminFetch("/api/superadmin/dashboard/pending-actions"),
  });

  const { data: activities = [], isLoading: activitiesLoading } = useQuery<ActivityItem[]>({
    queryKey: ["/api/superadmin/dashboard/activity"],
    queryFn: () => superAdminFetch("/api/superadmin/dashboard/activity"),
  });

  const { data: trends, isLoading: trendsLoading } = useQuery<TrendData>({
    queryKey: ["/api/superadmin/dashboard/trends"],
    queryFn: () => superAdminFetch("/api/superadmin/dashboard/trends"),
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery<Metrics>({
    queryKey: ["/api/superadmin/dashboard/metrics"],
    queryFn: () => superAdminFetch("/api/superadmin/dashboard/metrics"),
  });

  const { data: health, isLoading: healthLoading } = useQuery<SystemHealth>({
    queryKey: ["/api/superadmin/dashboard/health"],
    queryFn: () => superAdminFetch("/api/superadmin/dashboard/health"),
  });

  if (statsLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const kpiCards = [
    {
      title: "Total Tenants",
      value: stats?.total || 0,
      description: `${stats?.newThisMonth || 0} new this month`,
      icon: Building2,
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
    { label: "Trial", count: stats?.trial || 0, icon: Clock, variant: "default" as const },
    { label: "Active", count: stats?.active || 0, icon: CheckCircle, variant: "default" as const },
    { label: "Suspended", count: stats?.suspended || 0, icon: AlertCircle, variant: "secondary" as const },
    { label: "Cancelled", count: stats?.cancelled || 0, icon: XCircle, variant: "destructive" as const },
  ];

  const totalPendingActions = 
    (pendingActions?.newEnquiries?.length || 0) +
    (pendingActions?.expiringTrials?.length || 0) +
    (pendingActions?.overdueInvoices?.length || 0) +
    (pendingActions?.tenantsApproachingLimits?.length || 0);

  const getActivityIcon = (type: string) => {
    if (type.includes('tenant')) return Building2;
    if (type.includes('plan')) return DollarSign;
    if (type.includes('enquiry')) return Mail;
    return Activity;
  };

  const getActivityColor = (type: string) => {
    if (type.includes('created') || type.includes('activated') || type.includes('converted')) 
      return "text-green-600 dark:text-green-400";
    if (type.includes('suspended') || type.includes('deleted')) 
      return "text-red-600 dark:text-red-400";
    return "text-blue-600 dark:text-blue-400";
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-page-title">Super Admin Dashboard</h1>
        <p className="text-sm md:text-base text-muted-foreground">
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

      {/* Quick Navigation */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Quick Navigation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Link href="/superadmin/tenants?filter=trial">
              <Button variant="outline" size="sm" data-testid="link-expiring-trials">
                <Clock className="h-4 w-4 mr-2" />
                Trials ({stats?.trial || 0})
              </Button>
            </Link>
            <Link href="/superadmin/enquiries?filter=new">
              <Button variant="outline" size="sm" data-testid="link-pending-enquiries">
                <Mail className="h-4 w-4 mr-2" />
                New Enquiries ({pendingActions?.newEnquiries?.length || 0})
              </Button>
            </Link>
            <Link href="/superadmin/billing?filter=overdue">
              <Button variant="outline" size="sm" data-testid="link-unpaid-invoices">
                <Receipt className="h-4 w-4 mr-2" />
                Overdue Invoices ({pendingActions?.overdueInvoices?.length || 0})
              </Button>
            </Link>
            <Link href="/superadmin/tenants?filter=suspended">
              <Button variant="outline" size="sm" data-testid="link-suspended-tenants">
                <AlertCircle className="h-4 w-4 mr-2" />
                Suspended ({stats?.suspended || 0})
              </Button>
            </Link>
            <Link href="/superadmin/usage">
              <Button variant="outline" size="sm" data-testid="link-usage-monitoring">
                <HardDrive className="h-4 w-4 mr-2" />
                Usage Monitoring
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      {/* Pending Actions & Activity Feed Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pending Actions */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Pending Actions
                {totalPendingActions > 0 && (
                  <Badge variant="destructive">{totalPendingActions}</Badge>
                )}
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {actionsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : totalPendingActions === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <CheckCircle className="h-12 w-12 mx-auto mb-2 text-green-500" />
                <p>All caught up! No pending actions.</p>
              </div>
            ) : (
              <ScrollArea className="h-[300px]">
                <div className="space-y-3">
                  {pendingActions?.newEnquiries?.slice(0, 3).map((enquiry) => (
                    <div key={enquiry.id} className="flex items-start gap-3 p-3 rounded-lg border bg-amber-50 dark:bg-amber-950/20" data-testid={`alert-enquiry-${enquiry.id}`}>
                      <Mail className="h-4 w-4 mt-1 text-amber-600" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{enquiry.companyName}</p>
                        <p className="text-xs text-muted-foreground">{enquiry.contactName} - New enquiry</p>
                      </div>
                      <Link href="/superadmin/enquiries">
                        <Button size="sm" variant="ghost" data-testid={`button-view-enquiry-${enquiry.id}`}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  ))}

                  {pendingActions?.expiringTrials?.slice(0, 3).map((tenant) => (
                    <div key={tenant.id} className="flex items-start gap-3 p-3 rounded-lg border bg-orange-50 dark:bg-orange-950/20" data-testid={`alert-trial-${tenant.id}`}>
                      <Clock className="h-4 w-4 mt-1 text-orange-600" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{tenant.name}</p>
                        <p className="text-xs text-muted-foreground">Trial expires in {tenant.daysRemaining} day{tenant.daysRemaining !== 1 ? 's' : ''}</p>
                      </div>
                      <Link href="/superadmin/tenants">
                        <Button size="sm" variant="ghost" data-testid={`button-view-trial-${tenant.id}`}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  ))}

                  {pendingActions?.overdueInvoices?.slice(0, 3).map((invoice) => (
                    <div key={invoice.id} className="flex items-start gap-3 p-3 rounded-lg border bg-red-50 dark:bg-red-950/20" data-testid={`alert-invoice-${invoice.id}`}>
                      <Receipt className="h-4 w-4 mt-1 text-red-600" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{invoice.invoiceNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          ${safeParseNumber(invoice.amount).toFixed(2)} - {invoice.daysOverdue} days overdue
                        </p>
                      </div>
                      <Link href="/superadmin/billing">
                        <Button size="sm" variant="ghost" data-testid={`button-view-invoice-${invoice.id}`}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  ))}

                  {pendingActions?.tenantsApproachingLimits?.slice(0, 3).map((item, idx) => (
                    <div key={`${item.tenantId}-${item.limitType}-${idx}`} className="flex items-start gap-3 p-3 rounded-lg border bg-blue-50 dark:bg-blue-950/20" data-testid={`alert-limit-${item.tenantId}-${item.limitType}`}>
                      <HardDrive className="h-4 w-4 mt-1 text-blue-600" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{item.tenantName}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.limitType === 'users' ? 'User' : 'Storage'} limit at {item.usagePercent}%
                        </p>
                      </div>
                      <Link href="/superadmin/usage">
                        <Button size="sm" variant="ghost" data-testid={`button-view-limit-${item.tenantId}`}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Recent Activity Feed */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <Activity className="h-5 w-5 text-blue-500" />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activitiesLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : activities.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Activity className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No recent activity</p>
              </div>
            ) : (
              <ScrollArea className="h-[300px]">
                <div className="space-y-3">
                  {activities.slice(0, 15).map((activity) => {
                    const Icon = getActivityIcon(activity.type);
                    const colorClass = getActivityColor(activity.type);
                    return (
                      <div key={activity.id} className="flex items-start gap-3 p-2">
                        <Icon className={`h-4 w-4 mt-1 ${colorClass}`} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm">{activity.description}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                            {activity.adminEmail && ` by ${activity.adminEmail}`}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Status Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Tenant Status Breakdown</CardTitle>
          <CardDescription>Distribution of tenants across different statuses</CardDescription>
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

      {/* Additional Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">ARPU</CardTitle>
            <DollarSign className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-arpu">
              {PLATFORM_CURRENCY_SYMBOL}{safeParseNumber(metrics?.arpu).toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Avg Revenue Per User</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">LTV</CardTitle>
            <Target className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-ltv">
              {PLATFORM_CURRENCY_SYMBOL}{safeParseNumber(metrics?.ltv).toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Customer Lifetime Value</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Conversion</CardTitle>
            <Percent className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-conversion">
              {metrics?.conversionRate || 0}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">Trial to Paid Rate</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Retention</CardTitle>
            <Heart className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-retention">
              {metrics?.retentionRate || 0}%
            </div>
            <p className="text-xs text-muted-foreground mt-1">Customer Retention Rate</p>
          </CardContent>
        </Card>
      </div>

      {/* Trend Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Tenant Growth Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Tenant Growth
            </CardTitle>
            <CardDescription>Monthly tenant count over time</CardDescription>
          </CardHeader>
          <CardContent>
            {trendsLoading ? (
              <div className="flex items-center justify-center h-[250px]">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <AreaChart data={trends?.monthly || []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="tenantCount" 
                    stroke="hsl(var(--primary))" 
                    fill="hsl(var(--primary))" 
                    fillOpacity={0.2}
                    name="Total Tenants"
                  />
                  <Area 
                    type="monotone" 
                    dataKey="newTenants" 
                    stroke="hsl(var(--chart-2))" 
                    fill="hsl(var(--chart-2))" 
                    fillOpacity={0.2}
                    name="New Tenants"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Revenue Trend Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Revenue Trend
            </CardTitle>
            <CardDescription>Monthly revenue over time</CardDescription>
          </CardHeader>
          <CardContent>
            {trendsLoading ? (
              <div className="flex items-center justify-center h-[250px]">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={trends?.monthly || []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip 
                    formatter={(value: number) => [`$${value.toLocaleString()}`, 'Revenue']}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="revenue" 
                    stroke="hsl(var(--chart-2))" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--chart-2))' }}
                    name="Revenue"
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Churn vs Conversions */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Churn vs Conversions
            </CardTitle>
            <CardDescription>Monthly comparison</CardDescription>
          </CardHeader>
          <CardContent>
            {trendsLoading ? (
              <div className="flex items-center justify-center h-[250px]">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={trends?.monthly || []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 12 }} className="text-muted-foreground" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Legend />
                  <Bar dataKey="trialConversions" fill="hsl(var(--chart-2))" name="Conversions" />
                  <Bar dataKey="churn" fill="hsl(var(--chart-5))" name="Churn" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* System Health Overview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-5 w-5" />
              System Health
            </CardTitle>
            <CardDescription>Platform resource usage</CardDescription>
          </CardHeader>
          <CardContent>
            {healthLoading ? (
              <div className="flex items-center justify-center h-[250px]">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="text-sm text-muted-foreground">Total Storage</div>
                    <div className="text-xl font-bold">{formatBytes(health?.totalStorageUsed || 0)}</div>
                  </div>
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="text-sm text-muted-foreground">API Calls (Month)</div>
                    <div className="text-xl font-bold">{(health?.totalApiCalls || 0).toLocaleString()}</div>
                  </div>
                </div>

                <Separator />

                <div>
                  <div className="text-sm font-medium mb-2">Top Tenants by Storage</div>
                  <div className="space-y-2">
                    {health?.topTenantsByUsage?.slice(0, 5).map((tenant) => (
                      <div key={tenant.id} className="flex items-center justify-between text-sm">
                        <span className="truncate flex-1">{tenant.name}</span>
                        <span className="text-muted-foreground ml-2">{formatBytes(tenant.storageUsed)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Growth & Revenue Summary */}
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
