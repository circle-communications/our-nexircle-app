import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Search,
  Filter,
  Shield,
  User,
  Building2,
  Settings,
  AlertTriangle,
  CheckCircle,
  Loader2,
  Eye
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AuditLog {
  id: string;
  adminUserId: string;
  adminUserEmail?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  tenantId?: string;
  tenantName?: string;
  description: string;
  changes?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: string;
}

export default function AuditLogs() {
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [resourceFilter, setResourceFilter] = useState<string>("all");
  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  // Fetch audit logs
  const { data: logs = [], isLoading } = useQuery<AuditLog[]>({
    queryKey: ["/api/superadmin/audit-logs"],
  });

  // Filter logs
  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      log.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.adminUserEmail?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.tenantName?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesAction = actionFilter === "all" || log.action === actionFilter;
    const matchesResource = resourceFilter === "all" || log.resourceType === resourceFilter;

    return matchesSearch && matchesAction && matchesResource;
  });

  const getActionBadge = (action: string) => {
    const actionMap: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; icon: any }> = {
      tenant_created: { variant: "default", icon: CheckCircle },
      tenant_suspended: { variant: "destructive", icon: AlertTriangle },
      tenant_activated: { variant: "default", icon: CheckCircle },
      tenant_deleted: { variant: "destructive", icon: AlertTriangle },
      tenant_plan_changed: { variant: "secondary", icon: Settings },
      enquiry_created: { variant: "secondary", icon: FileText },
      enquiry_converted: { variant: "default", icon: CheckCircle },
      plan_created: { variant: "secondary", icon: Settings },
      plan_updated: { variant: "secondary", icon: Settings },
      plan_deleted: { variant: "destructive", icon: AlertTriangle },
    };

    const config = actionMap[action] || { variant: "outline" as const, icon: Shield };
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="gap-1 text-xs" data-testid={`badge-action-${action}`}>
        <Icon className="h-3 w-3" />
        {action.replace(/_/g, " ").toUpperCase()}
      </Badge>
    );
  };

  const getResourceIcon = (resourceType: string) => {
    const iconMap: Record<string, any> = {
      tenant: Building2,
      user: User,
      enquiry: FileText,
      plan: Settings,
      invoice: FileText,
    };

    const Icon = iconMap[resourceType] || Shield;
    return <Icon className="h-4 w-4 text-muted-foreground" />;
  };

  const getUniqueActions = () => {
    const actions = new Set(logs.map(log => log.action));
    return Array.from(actions).sort();
  };

  const getUniqueResourceTypes = () => {
    const types = new Set(logs.map(log => log.resourceType));
    return Array.from(types).sort();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold" data-testid="heading-audit-logs">Platform Audit Logs</h1>
        <p className="text-sm md:text-base text-muted-foreground">
          Track all super admin actions and platform-wide activity
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Actions</CardTitle>
            <Shield className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-actions">{logs.length}</div>
            <p className="text-xs text-muted-foreground">All time</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Actions</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-recent-actions">
              {logs.filter(log => {
                const logDate = new Date(log.createdAt);
                const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
                return logDate > oneDayAgo;
              }).length}
            </div>
            <p className="text-xs text-muted-foreground">Last 24 hours</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Action Types</CardTitle>
            <Settings className="h-4 w-4 text-purple-600 dark:text-purple-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-action-types">
              {getUniqueActions().length}
            </div>
            <p className="text-xs text-muted-foreground">Unique actions</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Resource Types</CardTitle>
            <FileText className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-resource-types">
              {getUniqueResourceTypes().length}
            </div>
            <p className="text-xs text-muted-foreground">Monitored resources</p>
          </CardContent>
        </Card>
      </div>

      {/* Audit Logs Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Activity Log
              </CardTitle>
              <CardDescription>Detailed audit trail of all platform operations</CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search logs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 w-[200px]"
                  data-testid="input-search-logs"
                />
              </div>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="w-[180px]" data-testid="select-action-filter">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="All Actions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  {getUniqueActions().map((action) => (
                    <SelectItem key={action} value={action}>
                      {action.replace(/_/g, " ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={resourceFilter} onValueChange={setResourceFilter}>
                <SelectTrigger className="w-[150px]" data-testid="select-resource-filter">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="All Resources" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Resources</SelectItem>
                  {getUniqueResourceTypes().map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Resource</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Admin User</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead className="text-right">Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No audit logs found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLogs.map((log) => (
                    <TableRow key={log.id} data-testid={`row-log-${log.id}`}>
                      <TableCell className="text-xs text-muted-foreground" data-testid={`text-timestamp-${log.id}`}>
                        {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                      </TableCell>
                      <TableCell>{getActionBadge(log.action)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {getResourceIcon(log.resourceType)}
                          <span className="text-sm capitalize">{log.resourceType}</span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs truncate" data-testid={`text-description-${log.id}`}>
                        {log.description}
                      </TableCell>
                      <TableCell className="text-sm" data-testid={`text-admin-${log.id}`}>
                        {log.adminUserEmail || "Unknown"}
                      </TableCell>
                      <TableCell className="text-sm" data-testid={`text-tenant-${log.id}`}>
                        {log.tenantName || "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="text-primary hover:underline inline-flex items-center gap-1"
                          data-testid={`button-view-details-${log.id}`}
                        >
                          <Eye className="h-4 w-4" />
                          View
                        </button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Log Details Dialog */}
      {selectedLog && (
        <Dialog open={true} onOpenChange={() => setSelectedLog(null)}>
          <DialogContent className="max-w-2xl" data-testid="dialog-log-details">
            <DialogHeader>
              <DialogTitle>Audit Log Details</DialogTitle>
              <DialogDescription>
                Complete information about this audit event
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Action</p>
                  <div className="mt-1">{getActionBadge(selectedLog.action)}</div>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Resource Type</p>
                  <p className="mt-1 capitalize">{selectedLog.resourceType}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Timestamp</p>
                  <p className="mt-1 text-sm">{new Date(selectedLog.createdAt).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Admin User</p>
                  <p className="mt-1 text-sm">{selectedLog.adminUserEmail || "Unknown"}</p>
                </div>
                {selectedLog.tenantName && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Tenant</p>
                    <p className="mt-1 text-sm">{selectedLog.tenantName}</p>
                  </div>
                )}
                {selectedLog.resourceId && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Resource ID</p>
                    <p className="mt-1 text-sm font-mono text-xs">{selectedLog.resourceId}</p>
                  </div>
                )}
              </div>
              
              <div>
                <p className="text-sm font-medium text-muted-foreground">Description</p>
                <p className="mt-1 text-sm">{selectedLog.description}</p>
              </div>

              {selectedLog.changes && (() => {
                try {
                  const parsed = JSON.parse(selectedLog.changes);
                  const formatted = JSON.stringify(parsed, null, 2);
                  return (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Changes</p>
                      <pre className="mt-1 text-xs bg-muted p-3 rounded-md overflow-x-auto whitespace-pre-wrap">
                        {formatted}
                      </pre>
                    </div>
                  );
                } catch (e) {
                  // Structured formatter for malformed JSON
                  const formatMalformedData = (str: string): string => {
                    const lines: string[] = [];
                    
                    // Try to parse as partial JSON by removing trailing garbage
                    let workingStr = str.trim();
                    for (let i = workingStr.length; i > 0; i--) {
                      try {
                        const partial = JSON.parse(workingStr.substring(0, i));
                        // Successfully parsed partial JSON - format it
                        const formatted = JSON.stringify(partial, null, 2);
                        lines.push("Recovered partial data:");
                        lines.push(formatted);
                        if (i < workingStr.length) {
                          lines.push("\nUnparseable remainder:");
                          lines.push(workingStr.substring(i));
                        }
                        return lines.join('\n');
                      } catch {
                        continue;
                      }
                    }
                    
                    // If partial parsing failed, extract key-value patterns
                    const fieldPattern = /["']?(\w+)["']?\s*[:=]\s*["']?([^,}\]"']+)["']?/g;
                    let match;
                    const fields: string[] = [];
                    while ((match = fieldPattern.exec(str)) !== null) {
                      fields.push(`${match[1]}: ${match[2].trim()}`);
                    }
                    
                    if (fields.length > 0) {
                      return `Extracted fields:\n${fields.join('\n')}\n\nRaw data:\n${str}`;
                    }
                    
                    return `Raw data (no structure detected):\n${str}`;
                  };
                  
                  return (
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">Changes</p>
                      <div className="mt-1 p-3 bg-muted rounded-md space-y-2">
                        <p className="text-xs text-orange-600 dark:text-orange-400 font-medium">
                          ⚠️ Malformed JSON - showing recovered data
                        </p>
                        <pre className="text-xs text-muted-foreground whitespace-pre-wrap break-all">
                          {formatMalformedData(selectedLog.changes)}
                        </pre>
                      </div>
                    </div>
                  );
                }
              })()}

              <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                {selectedLog.ipAddress && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">IP Address</p>
                    <p className="mt-1 text-sm font-mono">{selectedLog.ipAddress}</p>
                  </div>
                )}
                {selectedLog.userAgent && (
                  <div className="col-span-2">
                    <p className="text-sm font-medium text-muted-foreground">User Agent</p>
                    <p className="mt-1 text-xs text-muted-foreground break-all">{selectedLog.userAgent}</p>
                  </div>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
