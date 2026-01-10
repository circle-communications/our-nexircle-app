import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Shield, 
  AlertTriangle, 
  Activity, 
  Clock, 
  User, 
  FileText, 
  Check, 
  Loader2,
  Search,
  RefreshCw,
  XCircle,
  CheckCircle2,
  AlertCircle,
  Eye
} from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { TenantAuditLog, AnomalyAlert } from "@shared/schema";
import { format } from "date-fns";

interface AuditStats {
  totalLogs: number;
  todayLogs: number;
  weekLogs: number;
  actionCounts: Record<string, number>;
  totalAnomalies: number;
  unresolvedAnomalies: number;
  criticalAnomalies: number;
  highAnomalies: number;
}

function getSeverityColor(severity: string) {
  switch (severity) {
    case "critical": return "destructive";
    case "high": return "destructive";
    case "medium": return "secondary";
    case "low": return "outline";
    default: return "outline";
  }
}

function getActionIcon(action: string) {
  switch (action) {
    case "create": return <FileText className="h-4 w-4 text-green-500" />;
    case "update": return <Activity className="h-4 w-4 text-blue-500" />;
    case "delete": return <XCircle className="h-4 w-4 text-red-500" />;
    case "login": return <User className="h-4 w-4 text-purple-500" />;
    case "logout": return <User className="h-4 w-4 text-gray-500" />;
    case "export": return <FileText className="h-4 w-4 text-orange-500" />;
    case "send_email": return <FileText className="h-4 w-4 text-cyan-500" />;
    default: return <Activity className="h-4 w-4" />;
  }
}

export default function AuditTrail() {
  const { toast } = useToast();
  const [selectedAction, setSelectedAction] = useState<string>("all");
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [selectedAnomaly, setSelectedAnomaly] = useState<AnomalyAlert | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<TenantAuditLog | null>(null);

  const { data: stats, isLoading: statsLoading } = useQuery<AuditStats>({
    queryKey: ["/api/audit-logs/stats"],
  });

  const auditLogsUrl = selectedAction !== "all" 
    ? `/api/audit-logs?action=${selectedAction}` 
    : "/api/audit-logs";
  
  const { data: auditLogs = [], isLoading: logsLoading } = useQuery<TenantAuditLog[]>({
    queryKey: ["/api/audit-logs", selectedAction],
    queryFn: async () => {
      const res = await fetch(auditLogsUrl, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch audit logs");
      return res.json();
    },
  });

  const { data: anomalyAlerts = [], isLoading: alertsLoading } = useQuery<AnomalyAlert[]>({
    queryKey: ["/api/anomaly-alerts"],
  });

  const detectAnomaliesMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/anomaly-alerts/detect");
    },
    onSuccess: (data: any) => {
      toast({
        title: "Anomaly Scan Complete",
        description: `Detected ${data.detected} anomalies`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/anomaly-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs/stats"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to run anomaly detection",
        variant: "destructive",
      });
    },
  });

  const resolveAnomalyMutation = useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes: string }) => {
      return await apiRequest("PATCH", `/api/anomaly-alerts/${id}/resolve`, { notes });
    },
    onSuccess: () => {
      toast({
        title: "Anomaly Resolved",
        description: "The anomaly alert has been marked as resolved",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/anomaly-alerts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs/stats"] });
      setResolveDialogOpen(false);
      setSelectedAnomaly(null);
      setResolutionNotes("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to resolve anomaly alert",
        variant: "destructive",
      });
    },
  });

  const handleResolve = (anomaly: AnomalyAlert) => {
    setSelectedAnomaly(anomaly);
    setResolveDialogOpen(true);
  };

  const handleViewDetails = (log: TenantAuditLog) => {
    setSelectedLog(log);
    setDetailsDialogOpen(true);
  };

  const unresolvedAlerts = anomalyAlerts.filter(a => !a.isResolved);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-page-title">Audit Trail & Security</h1>
          <p className="text-sm md:text-base text-muted-foreground">Monitor activity and detect anomalies</p>
        </div>
        <Button
          onClick={() => detectAnomaliesMutation.mutate()}
          disabled={detectAnomaliesMutation.isPending}
          data-testid="button-run-scan"
        >
          {detectAnomaliesMutation.isPending ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Search className="h-4 w-4 mr-2" />
          )}
          Run Anomaly Scan
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Activity</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-activity">
              {statsLoading ? "-" : stats?.totalLogs || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats?.todayLogs || 0} today, {stats?.weekLogs || 0} this week
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unresolved Alerts</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-unresolved-alerts">
              {statsLoading ? "-" : stats?.unresolvedAnomalies || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats?.criticalAnomalies || 0} critical, {stats?.highAnomalies || 0} high
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Security Status</CardTitle>
            <Shield className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-security-status">
              {(stats?.criticalAnomalies || 0) > 0 ? (
                <span className="text-red-500">At Risk</span>
              ) : (stats?.unresolvedAnomalies || 0) > 0 ? (
                <span className="text-yellow-500">Warning</span>
              ) : (
                <span className="text-green-500">Secure</span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Based on unresolved anomalies
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Anomalies</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-anomalies">
              {statsLoading ? "-" : stats?.totalAnomalies || 0}
            </div>
            <p className="text-xs text-muted-foreground">
              All time detected anomalies
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="anomalies" className="space-y-4">
        <TabsList>
          <TabsTrigger value="anomalies" data-testid="tab-anomalies">
            Anomaly Alerts
            {unresolvedAlerts.length > 0 && (
              <Badge variant="destructive" className="ml-2">{unresolvedAlerts.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="audit-logs" data-testid="tab-audit-logs">Audit Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="anomalies" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Anomaly Alerts</CardTitle>
              <CardDescription>
                Unusual patterns and security concerns detected in your account
              </CardDescription>
            </CardHeader>
            <CardContent>
              {alertsLoading ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : anomalyAlerts.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No anomalies detected</p>
                  <p className="text-sm">Your account activity appears normal</p>
                </div>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-4">
                    {anomalyAlerts.map((alert) => (
                      <Card key={alert.id} className={alert.isResolved ? "opacity-60" : ""}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <Badge variant={getSeverityColor(alert.severity) as any}>
                                  {alert.severity}
                                </Badge>
                                <Badge variant="outline">{alert.anomalyType.replace(/_/g, " ")}</Badge>
                                {alert.isResolved && (
                                  <Badge variant="secondary">
                                    <CheckCircle2 className="h-3 w-3 mr-1" />
                                    Resolved
                                  </Badge>
                                )}
                              </div>
                              <h4 className="font-semibold" data-testid={`text-anomaly-title-${alert.id}`}>
                                {alert.title}
                              </h4>
                              <p className="text-sm text-muted-foreground mt-1">
                                {alert.description}
                              </p>
                              <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {format(new Date(alert.createdAt), "MMM d, yyyy h:mm a")}
                                </span>
                                {alert.relatedResourceType && (
                                  <span>
                                    Related: {alert.relatedResourceType}
                                  </span>
                                )}
                              </div>
                              {alert.resolutionNotes && (
                                <div className="mt-2 p-2 bg-muted rounded text-sm">
                                  <strong>Resolution:</strong> {alert.resolutionNotes}
                                </div>
                              )}
                            </div>
                            {!alert.isResolved && (
                              <Button
                                size="sm"
                                onClick={() => handleResolve(alert)}
                                data-testid={`button-resolve-${alert.id}`}
                              >
                                <Check className="h-4 w-4 mr-1" />
                                Resolve
                              </Button>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit-logs" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <CardTitle>Audit Logs</CardTitle>
                  <CardDescription>Complete activity history for your organization</CardDescription>
                </div>
                <Select value={selectedAction} onValueChange={setSelectedAction}>
                  <SelectTrigger className="w-[180px]" data-testid="select-action-filter">
                    <SelectValue placeholder="Filter by action" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Actions</SelectItem>
                    <SelectItem value="create">Create</SelectItem>
                    <SelectItem value="update">Update</SelectItem>
                    <SelectItem value="delete">Delete</SelectItem>
                    <SelectItem value="login">Login</SelectItem>
                    <SelectItem value="logout">Logout</SelectItem>
                    <SelectItem value="export">Export</SelectItem>
                    <SelectItem value="send_email">Send Email</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              {logsLoading ? (
                <div className="flex items-center justify-center p-8">
                  <Loader2 className="h-8 w-8 animate-spin" />
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No audit logs found</p>
                  <p className="text-sm">Activity will appear here as you use the system</p>
                </div>
              ) : (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-2">
                    {auditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between p-3 border rounded-lg hover-elevate cursor-pointer"
                        onClick={() => handleViewDetails(log)}
                        data-testid={`row-audit-log-${log.id}`}
                      >
                        <div className="flex items-center gap-3">
                          {getActionIcon(log.action)}
                          <div>
                            <div className="font-medium text-sm">{log.description}</div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Badge variant="outline" className="text-xs">
                                {log.action}
                              </Badge>
                              {log.resourceType && (
                                <span>{log.resourceType}</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {format(new Date(log.createdAt), "MMM d, h:mm a")}
                          <Eye className="h-4 w-4 ml-2" />
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={resolveDialogOpen} onOpenChange={setResolveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resolve Anomaly Alert</DialogTitle>
            <DialogDescription>
              Mark this anomaly as resolved and add any notes about the resolution.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {selectedAnomaly && (
              <div className="p-3 bg-muted rounded-lg">
                <div className="font-medium">{selectedAnomaly.title}</div>
                <div className="text-sm text-muted-foreground">{selectedAnomaly.description}</div>
              </div>
            )}
            <Textarea
              placeholder="Add resolution notes (optional)"
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              data-testid="input-resolution-notes"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResolveDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedAnomaly) {
                  resolveAnomalyMutation.mutate({
                    id: selectedAnomaly.id,
                    notes: resolutionNotes,
                  });
                }
              }}
              disabled={resolveAnomalyMutation.isPending}
              data-testid="button-confirm-resolve"
            >
              {resolveAnomalyMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Mark Resolved"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailsDialogOpen} onOpenChange={setDetailsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Action</div>
                  <Badge variant="outline">{selectedLog.action}</Badge>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Resource Type</div>
                  <div>{selectedLog.resourceType || "N/A"}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Timestamp</div>
                  <div>{format(new Date(selectedLog.createdAt), "MMM d, yyyy h:mm:ss a")}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">IP Address</div>
                  <div>{selectedLog.ipAddress || "N/A"}</div>
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">Description</div>
                <div className="p-3 bg-muted rounded">{selectedLog.description}</div>
              </div>
              {selectedLog.changes && (
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-1">Changes</div>
                  <pre className="p-3 bg-muted rounded text-xs overflow-x-auto">
                    {JSON.stringify(JSON.parse(selectedLog.changes), null, 2)}
                  </pre>
                </div>
              )}
              {selectedLog.metadata && (
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-1">Metadata</div>
                  <pre className="p-3 bg-muted rounded text-xs overflow-x-auto">
                    {JSON.stringify(JSON.parse(selectedLog.metadata), null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
