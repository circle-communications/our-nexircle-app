import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useToast } from "@/hooks/use-toast";
import { 
  UserCog, 
  Play, 
  StopCircle, 
  Building2, 
  Clock,
  Shield,
  AlertTriangle,
  Loader2,
  History,
  Eye,
  ExternalLink
} from "lucide-react";
import { superAdminFetch } from "@/hooks/use-super-admin-auth";
import { format, formatDistanceToNow } from "date-fns";

interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  status: string;
}

interface ImpersonationSession {
  id: string;
  superAdminId: string;
  superAdminEmail: string;
  targetTenantId: string;
  targetTenantName: string;
  targetUserId?: string;
  targetUserEmail?: string;
  token: string;
  reason?: string;
  startedAt: string;
  expiresAt: string;
  endedAt?: string;
  isActive: boolean;
  actionsPerformed: number;
}

export default function TenantImpersonation() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showStartDialog, setShowStartDialog] = useState(false);
  const [selectedTenantId, setSelectedTenantId] = useState("");
  const [reason, setReason] = useState("");

  const { data: tenants } = useQuery<Tenant[]>({
    queryKey: ["/api/superadmin/tenants"],
    queryFn: async () => {
      const response = await superAdminFetch("/api/superadmin/tenants");
      if (!response.ok) throw new Error("Failed to fetch tenants");
      return response.json();
    },
  });

  const { data: activeSessions, isLoading: activeLoading } = useQuery<ImpersonationSession[]>({
    queryKey: ["/api/superadmin/impersonation/active"],
    queryFn: async () => {
      const response = await superAdminFetch("/api/superadmin/impersonation/active");
      if (!response.ok) throw new Error("Failed to fetch active sessions");
      return response.json();
    },
  });

  const { data: history, isLoading: historyLoading } = useQuery<ImpersonationSession[]>({
    queryKey: ["/api/superadmin/impersonation/history"],
    queryFn: async () => {
      const response = await superAdminFetch("/api/superadmin/impersonation/history");
      if (!response.ok) throw new Error("Failed to fetch history");
      return response.json();
    },
  });

  const startMutation = useMutation({
    mutationFn: async ({ tenantId, reason }: { tenantId: string; reason: string }) => {
      const response = await superAdminFetch("/api/superadmin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, reason }),
      });
      if (!response.ok) throw new Error("Failed to start impersonation");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/impersonation/active"] });
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/impersonation/history"] });
      setShowStartDialog(false);
      setSelectedTenantId("");
      setReason("");
      toast({ 
        title: "Impersonation started",
        description: `You can now view ${data.tenant.name} as a tenant user`
      });
    },
    onError: () => {
      toast({ title: "Failed to start impersonation", variant: "destructive" });
    },
  });

  const endMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await superAdminFetch(`/api/superadmin/impersonate/${sessionId}/end`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to end impersonation");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/impersonation/active"] });
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/impersonation/history"] });
      toast({ title: "Impersonation session ended" });
    },
    onError: () => {
      toast({ title: "Failed to end impersonation", variant: "destructive" });
    },
  });

  const selectedTenant = tenants?.find(t => t.id === selectedTenantId);

  return (
    <div className="space-y-6" data-testid="page-tenant-impersonation">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tenant Impersonation</h1>
          <p className="text-muted-foreground">
            View the platform as a specific tenant for support purposes
          </p>
        </div>
        <Dialog open={showStartDialog} onOpenChange={setShowStartDialog}>
          <DialogTrigger asChild>
            <Button data-testid="button-start-impersonation">
              <Play className="h-4 w-4 mr-2" />
              Start Impersonation
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Start Impersonation Session</DialogTitle>
              <DialogDescription>
                View the platform as a tenant user for support purposes. All actions will be logged.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertTitle>Security Notice</AlertTitle>
                <AlertDescription>
                  Impersonation sessions are logged and audited. Only use for legitimate support purposes.
                </AlertDescription>
              </Alert>
              <div className="space-y-2">
                <Label>Select Tenant</Label>
                <Select value={selectedTenantId} onValueChange={setSelectedTenantId}>
                  <SelectTrigger data-testid="select-impersonate-tenant">
                    <SelectValue placeholder="Choose a tenant" />
                  </SelectTrigger>
                  <SelectContent>
                    {tenants?.filter(t => t.status === 'active').map((tenant) => (
                      <SelectItem key={tenant.id} value={tenant.id}>
                        {tenant.name} ({tenant.subdomain})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="reason">Reason for Impersonation</Label>
                <Textarea
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe why you need to impersonate this tenant..."
                  rows={3}
                  data-testid="input-impersonation-reason"
                />
              </div>
              {selectedTenant && (
                <div className="p-3 bg-muted rounded-lg">
                  <p className="text-sm font-medium">Selected Tenant Details:</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Name: {selectedTenant.name}<br />
                    Subdomain: {selectedTenant.subdomain}<br />
                    Status: {selectedTenant.status}
                  </p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowStartDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={() => startMutation.mutate({ tenantId: selectedTenantId, reason })}
                disabled={startMutation.isPending || !selectedTenantId || !reason}
                data-testid="button-confirm-impersonation"
              >
                {startMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Start Session
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card data-testid="card-active-sessions">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5" />
            Active Sessions
          </CardTitle>
          <CardDescription>
            Currently active impersonation sessions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {activeLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : activeSessions?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Shield className="h-8 w-8 mx-auto mb-2" />
              <p>No active impersonation sessions</p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeSessions?.map((session) => (
                <div 
                  key={session.id}
                  className="flex items-start justify-between gap-4 p-4 border rounded-lg bg-yellow-50 dark:bg-yellow-950 border-yellow-200 dark:border-yellow-800"
                  data-testid={`row-active-session-${session.id}`}
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Building2 className="h-4 w-4" />
                      <span className="font-medium">{session.targetTenantName}</span>
                      <Badge variant="outline" className="bg-green-100 text-green-800">
                        Active
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <p>Started by: {session.superAdminEmail}</p>
                      <p>Started: {formatDistanceToNow(new Date(session.startedAt), { addSuffix: true })}</p>
                      <p>Expires: {format(new Date(session.expiresAt), "MMM d, yyyy h:mm a")}</p>
                      {session.reason && <p>Reason: {session.reason}</p>}
                      <p>Actions performed: {session.actionsPerformed}</p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => endMutation.mutate(session.id)}
                      disabled={endMutation.isPending}
                      data-testid={`button-end-session-${session.id}`}
                    >
                      {endMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <StopCircle className="h-4 w-4" />
                      )}
                      <span className="ml-1">End</span>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        const tenant = tenants?.find(t => t.id === session.targetTenantId);
                        if (tenant?.subdomain) {
                          window.open(`/?impersonate=${session.token}`, '_blank');
                        }
                      }}
                      data-testid={`button-view-as-tenant-${session.id}`}
                    >
                      <ExternalLink className="h-4 w-4 mr-1" />
                      View
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-session-history">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Session History
          </CardTitle>
          <CardDescription>
            Past impersonation sessions for audit purposes
          </CardDescription>
        </CardHeader>
        <CardContent>
          {historyLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : history?.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Clock className="h-8 w-8 mx-auto mb-2" />
              <p>No impersonation history yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2">Tenant</th>
                    <th className="text-left py-3 px-2">Admin</th>
                    <th className="text-left py-3 px-2">Started</th>
                    <th className="text-left py-3 px-2">Ended</th>
                    <th className="text-left py-3 px-2">Actions</th>
                    <th className="text-left py-3 px-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history?.slice(0, 20).map((session) => (
                    <tr 
                      key={session.id} 
                      className="border-b hover:bg-muted/50"
                      data-testid={`row-history-${session.id}`}
                    >
                      <td className="py-3 px-2 font-medium">{session.targetTenantName}</td>
                      <td className="py-3 px-2 text-sm">{session.superAdminEmail}</td>
                      <td className="py-3 px-2 text-sm">
                        {format(new Date(session.startedAt), "MMM d, h:mm a")}
                      </td>
                      <td className="py-3 px-2 text-sm">
                        {session.endedAt 
                          ? format(new Date(session.endedAt), "MMM d, h:mm a")
                          : "-"
                        }
                      </td>
                      <td className="py-3 px-2 text-sm">{session.actionsPerformed}</td>
                      <td className="py-3 px-2">
                        <Badge variant={session.isActive ? "default" : "secondary"}>
                          {session.isActive ? "Active" : "Ended"}
                        </Badge>
                      </td>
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
