import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import {
  Database,
  HardDrive,
  TrendingUp,
  TrendingDown,
  Search,
  AlertTriangle,
  CheckCircle,
  Loader2
} from "lucide-react";
import { useState } from "react";

// Helper function to safely parse numeric values
function safeParseNumber(value: string | number | undefined | null): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? 0 : parsed;
}

interface TenantUsage {
  tenantId: string;
  tenantName: string;
  userCount: number;
  clientCount: number;
  invoiceCount: number;
  storageUsed: number; // in MB
  storageLimit: number; // in MB
  apiCallsThisMonth: number;
  apiCallLimit: number;
  status: string;
}

interface UsageStats {
  totalStorage: number;
  totalStorageLimit: number;
  avgStoragePerTenant: number;
  totalApiCalls: number;
  tenantCount: number;
}

export default function UsageMonitoring() {
  const [searchQuery, setSearchQuery] = useState("");

  // Fetch usage statistics
  const { data: stats, isLoading: statsLoading } = useQuery<UsageStats>({
    queryKey: ["/api/superadmin/usage/stats"],
  });

  // Fetch tenant usage
  const { data: tenantUsage = [], isLoading: usageLoading } = useQuery<TenantUsage[]>({
    queryKey: ["/api/superadmin/usage/tenants"],
  });

  // Filter tenants
  const filteredTenants = tenantUsage.filter((tenant) =>
    tenant.tenantName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStorageStatus = (used: number, limit: number) => {
    if (limit === 0) {
      return { variant: "outline" as const, label: "No Quota", icon: AlertTriangle };
    }
    const percentage = (used / limit) * 100;
    if (percentage >= 90) return { variant: "destructive" as const, label: "Critical", icon: AlertTriangle };
    if (percentage >= 70) return { variant: "secondary" as const, label: "Warning", icon: TrendingUp };
    return { variant: "default" as const, label: "Healthy", icon: CheckCircle };
  };

  const formatBytes = (mb: number): string => {
    if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
    return `${mb.toFixed(2)} MB`;
  };

  if (statsLoading || usageLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const statCards = [
    {
      title: "Total Storage Used",
      value: formatBytes(stats?.totalStorage || 0),
      description: stats?.totalStorageLimit && stats.totalStorageLimit > 0 
        ? `of ${formatBytes(stats.totalStorageLimit)} limit` 
        : "No limit configured",
      icon: Database,
      color: "text-blue-600 dark:text-blue-400",
      progress: stats?.totalStorageLimit && stats.totalStorageLimit > 0
        ? ((stats.totalStorage || 0) / stats.totalStorageLimit) * 100
        : undefined,
    },
    {
      title: "Avg Storage/Tenant",
      value: formatBytes(stats?.avgStoragePerTenant || 0),
      description: `Across ${stats?.tenantCount || 0} tenants`,
      icon: HardDrive,
      color: "text-purple-600 dark:text-purple-400",
    },
    {
      title: "Total API Calls",
      value: (stats?.totalApiCalls || 0).toLocaleString(),
      description: "This month",
      icon: TrendingUp,
      color: "text-green-600 dark:text-green-400",
    },
    {
      title: "Active Tenants",
      value: stats?.tenantCount || 0,
      description: "Monitored tenants",
      icon: CheckCircle,
      color: "text-emerald-600 dark:text-emerald-400",
    },
  ];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold" data-testid="heading-usage-monitoring">Usage & Resource Monitoring</h1>
        <p className="text-sm md:text-base text-muted-foreground">
          Track storage, API usage, and resource consumption across all tenants
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                <Icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="text-2xl font-bold" data-testid={`text-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
                  {stat.value}
                </div>
                <p className="text-xs text-muted-foreground">{stat.description}</p>
                {stat.progress !== undefined && (
                  <Progress value={stat.progress} className="h-2" />
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Tenant Usage Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Tenant Resource Usage
              </CardTitle>
              <CardDescription>Storage and API usage per tenant</CardDescription>
            </div>
            <div className="relative">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search tenants..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 w-full sm:w-[250px]"
                data-testid="input-search-tenants"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead>Clients</TableHead>
                  <TableHead>Invoices</TableHead>
                  <TableHead>Storage Used</TableHead>
                  <TableHead>Storage %</TableHead>
                  <TableHead>API Calls</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTenants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      No tenants found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTenants.map((tenant) => {
                    const storagePercentage = tenant.storageLimit > 0 
                      ? (tenant.storageUsed / tenant.storageLimit) * 100 
                      : 0;
                    const apiPercentage = tenant.apiCallLimit > 0
                      ? (tenant.apiCallsThisMonth / tenant.apiCallLimit) * 100
                      : 0;
                    
                    // Combined status considers both storage and API usage
                    const storageStatus = getStorageStatus(tenant.storageUsed, tenant.storageLimit);
                    const apiStatus = getStorageStatus(tenant.apiCallsThisMonth, tenant.apiCallLimit);
                    
                    // Use worst status between storage and API
                    const worstStatus = [storageStatus, apiStatus].sort((a, b) => {
                      const severity = { destructive: 3, secondary: 2, default: 1, outline: 0 };
                      return (severity[b.variant] || 0) - (severity[a.variant] || 0);
                    })[0];
                    
                    const StatusIcon = worstStatus.icon;

                    return (
                      <TableRow key={tenant.tenantId} data-testid={`row-tenant-${tenant.tenantId}`}>
                        <TableCell className="font-medium" data-testid={`text-tenant-name-${tenant.tenantId}`}>
                          {tenant.tenantName}
                        </TableCell>
                        <TableCell data-testid={`text-users-${tenant.tenantId}`}>
                          {tenant.userCount}
                        </TableCell>
                        <TableCell data-testid={`text-clients-${tenant.tenantId}`}>
                          {tenant.clientCount}
                        </TableCell>
                        <TableCell data-testid={`text-invoices-${tenant.tenantId}`}>
                          {tenant.invoiceCount}
                        </TableCell>
                        <TableCell data-testid={`text-storage-${tenant.tenantId}`}>
                          <div className="space-y-1">
                            <div className="text-sm font-medium">
                              {formatBytes(tenant.storageUsed)}
                              {tenant.storageLimit > 0 && (
                                <> / {formatBytes(tenant.storageLimit)}</>
                              )}
                            </div>
                            {tenant.storageLimit > 0 && (
                              <Progress value={storagePercentage} className="h-2" />
                            )}
                          </div>
                        </TableCell>
                        <TableCell data-testid={`text-storage-percentage-${tenant.tenantId}`}>
                          {tenant.storageLimit > 0 ? (
                            <span className={storagePercentage >= 90 ? "text-destructive font-semibold" : ""}>
                              {storagePercentage.toFixed(1)}%
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-xs">No quota</span>
                          )}
                        </TableCell>
                        <TableCell data-testid={`text-api-calls-${tenant.tenantId}`}>
                          <div className="space-y-1">
                            <div className="text-sm font-medium">
                              {tenant.apiCallsThisMonth.toLocaleString()}
                              {tenant.apiCallLimit > 0 && (
                                <> / {tenant.apiCallLimit.toLocaleString()}</>
                              )}
                            </div>
                            {tenant.apiCallLimit > 0 && (
                              <div className="flex items-center gap-2">
                                <Progress value={apiPercentage} className="h-2 flex-1" />
                                <span className={`text-xs ${apiPercentage >= 90 ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                                  {apiPercentage.toFixed(0)}%
                                </span>
                              </div>
                            )}
                            {tenant.apiCallLimit === 0 && (
                              <span className="text-muted-foreground text-xs">No API limit</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={worstStatus.variant} className="gap-1">
                            <StatusIcon className="h-3 w-3" />
                            {worstStatus.label}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
