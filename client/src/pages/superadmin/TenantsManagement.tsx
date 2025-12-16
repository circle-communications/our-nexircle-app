import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useSuperAdminAuth } from "@/hooks/use-super-admin-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Helper function to safely parse numeric values
function safeParseNumber(value: string | number | undefined | null): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? 0 : parsed;
}
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { 
  Eye, 
  Ban, 
  CheckCircle, 
  Trash2, 
  Search,
  Filter,
  RefreshCw,
  TrendingUp,
  Building2,
  Users,
  FileText,
  DollarSign,
  Calendar,
  Activity,
  ArrowUpDown,
  Zap
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const PLATFORM_CURRENCY_SYMBOL = "$";

interface Tenant {
  id: string;
  name: string;
  subdomain: string;
  status: "trial" | "active" | "suspended" | "cancelled";
  subscriptionTier: "free" | "starter" | "professional" | "enterprise";
  trialEndsAt: string | null;
  createdAt: string;
  lastActivityAt: string | null;
  totalUsers: number;
  totalInvoices: number;
  totalRevenue: string;
}

interface TenantUsage {
  storageUsedMB: number;
  apiCallsThisMonth: number;
  activeUsers: number;
}

interface Enquiry {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  phone: string | null;
  website: string | null;
  industry: string | null;
  companySize: string | null;
  country: string | null;
  status: string;
  source: string | null;
  expectedRevenue: string | null;
  notes: string | null;
  convertedAt: string | null;
  createdAt: string;
}

interface TenantDetails {
  tenant: Tenant;
  usage: TenantUsage;
  enquiry?: Enquiry | null;
}

interface SubscriptionPlan {
  id: string;
  name: string;
  displayName: string;
  description: string | null;
  monthlyPrice: string;
  annualPrice: string | null;
  features: Record<string, any>;
  limits: Record<string, any>;
  isActive: boolean;
  sortOrder: number;
}

export default function TenantsManagement() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading: authLoading } = useSuperAdminAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedTenant, setSelectedTenant] = useState<TenantDetails | null>(null);
  const [suspendingTenant, setSuspendingTenant] = useState<string | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [deletingTenant, setDeletingTenant] = useState<string | null>(null);
  const [changingPlanTenant, setChangingPlanTenant] = useState<Tenant | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [prorationMode, setProrationMode] = useState<"immediate" | "next_billing_cycle" | "custom_date">("immediate");
  const [effectiveDate, setEffectiveDate] = useState<string>("");
  const [planChangeNotes, setPlanChangeNotes] = useState<string>("");

  const { data: tenants = [], isLoading, refetch } = useQuery<Tenant[]>({
    queryKey: ["/api/superadmin/tenants"],
    enabled: isAuthenticated && !authLoading, // Only fetch when authenticated
  });

  const { data: tenantDetails } = useQuery<TenantDetails>({
    queryKey: ["/api/superadmin/tenants", selectedTenant?.tenant.id],
    enabled: !!selectedTenant,
  });

  const { data: plans = [] } = useQuery<SubscriptionPlan[]>({
    queryKey: ["/api/superadmin/plans"],
    enabled: isAuthenticated && !authLoading,
  });

  const changePlanMutation = useMutation({
    mutationFn: async ({ id, planId, prorationMode, effectiveDate, notes }: {
      id: string;
      planId: string;
      prorationMode: "immediate" | "next_billing_cycle" | "custom_date";
      effectiveDate?: string;
      notes?: string;
    }) => {
      return apiRequest("PUT", `/api/superadmin/tenants/${id}/plan`, {
        planId,
        prorationMode,
        effectiveDate,
        notes,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/tenants"] });
      setChangingPlanTenant(null);
      setSelectedPlanId("");
      setProrationMode("immediate");
      setEffectiveDate("");
      setPlanChangeNotes("");
      toast({
        title: "Plan updated",
        description: prorationMode === "immediate" 
          ? "The tenant's plan has been changed successfully."
          : "The plan change has been scheduled.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to change tenant plan.",
        variant: "destructive",
      });
    },
  });

  const suspendMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) => {
      return apiRequest("POST", `/api/superadmin/tenants/${id}/suspend`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/tenants"] });
      setSuspendingTenant(null);
      setSuspendReason("");
      toast({
        title: "Tenant suspended",
        description: "The tenant has been suspended successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to suspend tenant.",
        variant: "destructive",
      });
    },
  });

  const activateMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("POST", `/api/superadmin/tenants/${id}/activate`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/tenants"] });
      toast({
        title: "Tenant activated",
        description: "The tenant has been activated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to activate tenant.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/superadmin/tenants/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/tenants"] });
      setDeletingTenant(null);
      toast({
        title: "Tenant deleted",
        description: "The tenant has been permanently deleted.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete tenant.",
        variant: "destructive",
      });
    },
  });

  const filteredTenants = tenants.filter((tenant) => {
    const matchesSearch = 
      tenant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tenant.subdomain.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || tenant.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
      trial: "secondary",
      active: "default",
      suspended: "outline",
      cancelled: "destructive",
    };
    return <Badge variant={variants[status] || "default"}>{status}</Badge>;
  };

  const getTierBadge = (tier: string) => {
    return <Badge variant="outline">{tier}</Badge>;
  };

  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-muted-foreground">Loading tenants...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">Tenants Management</h1>
          <p className="text-muted-foreground">
            View and manage all platform tenants
          </p>
        </div>
        <Button onClick={() => refetch()} variant="outline" data-testid="button-refresh">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <CardTitle>All Tenants ({filteredTenants.length})</CardTitle>
              <CardDescription>Manage tenant accounts and subscriptions</CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search tenants..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-64"
                  data-testid="input-search"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40" data-testid="select-status-filter">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="trial">Trial</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Users</TableHead>
                  <TableHead>Revenue</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Last Activity</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTenants.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                      No tenants found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTenants.map((tenant) => (
                    <TableRow key={tenant.id} data-testid={`row-tenant-${tenant.id}`}>
                      <TableCell>
                        <HoverCard>
                          <HoverCardTrigger asChild>
                            <div className="cursor-pointer hover:opacity-80 transition-opacity">
                              <div className="font-medium text-primary underline-offset-4 hover:underline" data-testid={`text-tenant-name-${tenant.id}`}>
                                {tenant.name}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {tenant.subdomain}.app.com
                              </div>
                            </div>
                          </HoverCardTrigger>
                          <HoverCardContent className="w-80" align="start">
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <Building2 className="h-5 w-5 text-primary" />
                                <div>
                                  <h4 className="font-semibold">{tenant.name}</h4>
                                  <p className="text-sm text-muted-foreground">{tenant.subdomain}.app.com</p>
                                </div>
                              </div>
                              <Separator />
                              <div className="grid grid-cols-2 gap-3 text-sm">
                                <div className="flex items-center gap-2">
                                  <Users className="h-4 w-4 text-muted-foreground" />
                                  <div>
                                    <p className="text-muted-foreground">Users</p>
                                    <p className="font-medium">{tenant.totalUsers || 0}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <FileText className="h-4 w-4 text-muted-foreground" />
                                  <div>
                                    <p className="text-muted-foreground">Invoices</p>
                                    <p className="font-medium">{tenant.totalInvoices || 0}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <DollarSign className="h-4 w-4 text-muted-foreground" />
                                  <div>
                                    <p className="text-muted-foreground">Revenue</p>
                                    <p className="font-medium">{PLATFORM_CURRENCY_SYMBOL}{safeParseNumber(tenant.totalRevenue).toLocaleString()}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Calendar className="h-4 w-4 text-muted-foreground" />
                                  <div>
                                    <p className="text-muted-foreground">Created</p>
                                    <p className="font-medium">{formatDistanceToNow(new Date(tenant.createdAt), { addSuffix: true })}</p>
                                  </div>
                                </div>
                              </div>
                              <Separator />
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Activity className="h-4 w-4 text-muted-foreground" />
                                  <span className="text-sm text-muted-foreground">Status</span>
                                </div>
                                {getStatusBadge(tenant.status)}
                              </div>
                              {tenant.trialEndsAt && tenant.status === 'trial' && (
                                <p className="text-xs text-muted-foreground">
                                  Trial ends {formatDistanceToNow(new Date(tenant.trialEndsAt), { addSuffix: true })}
                                </p>
                              )}
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="w-full"
                                onClick={() => {
                                  const details: TenantDetails = {
                                    tenant,
                                    usage: {
                                      storageUsedMB: 0,
                                      apiCallsThisMonth: 0,
                                      activeUsers: 0,
                                    },
                                  };
                                  setSelectedTenant(details);
                                }}
                                data-testid={`button-quick-view-${tenant.id}`}
                              >
                                <Eye className="h-4 w-4 mr-2" />
                                View Full Details
                              </Button>
                            </div>
                          </HoverCardContent>
                        </HoverCard>
                      </TableCell>
                      <TableCell>{getStatusBadge(tenant.status)}</TableCell>
                      <TableCell>{getTierBadge(tenant.subscriptionTier)}</TableCell>
                      <TableCell data-testid={`text-users-${tenant.id}`}>{tenant.totalUsers || 0}</TableCell>
                      <TableCell data-testid={`text-revenue-${tenant.id}`}>
                        {PLATFORM_CURRENCY_SYMBOL}{safeParseNumber(tenant.totalRevenue).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        {formatDistanceToNow(new Date(tenant.createdAt), { addSuffix: true })}
                      </TableCell>
                      <TableCell>
                        {tenant.lastActivityAt 
                          ? formatDistanceToNow(new Date(tenant.lastActivityAt), { addSuffix: true })
                          : "Never"
                        }
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              const details: TenantDetails = {
                                tenant,
                                usage: {
                                  storageUsedMB: 0,
                                  apiCallsThisMonth: 0,
                                  activeUsers: 0,
                                },
                              };
                              setSelectedTenant(details);
                            }}
                            data-testid={`button-view-${tenant.id}`}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setChangingPlanTenant(tenant);
                              setSelectedPlanId("");
                            }}
                            data-testid={`button-change-plan-${tenant.id}`}
                            title="Change Plan"
                          >
                            <ArrowUpDown className="h-4 w-4" />
                          </Button>
                          {tenant.status !== "suspended" ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setSuspendingTenant(tenant.id)}
                              data-testid={`button-suspend-${tenant.id}`}
                            >
                              <Ban className="h-4 w-4" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => activateMutation.mutate(tenant.id)}
                              data-testid={`button-activate-${tenant.id}`}
                            >
                              <CheckCircle className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeletingTenant(tenant.id)}
                            data-testid={`button-delete-${tenant.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* View Tenant Details Dialog */}
      <Dialog open={!!selectedTenant} onOpenChange={() => setSelectedTenant(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="dialog-tenant-details">
          <DialogHeader>
            <DialogTitle>Tenant Details</DialogTitle>
            <DialogDescription>
              View detailed information about this tenant
            </DialogDescription>
          </DialogHeader>
          {selectedTenant && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Tenant Name</Label>
                  <div className="font-medium mt-1">{selectedTenant.tenant.name}</div>
                </div>
                <div>
                  <Label>Subdomain</Label>
                  <div className="font-medium mt-1">{selectedTenant.tenant.subdomain}</div>
                </div>
                <div>
                  <Label>Status</Label>
                  <div className="mt-1">{getStatusBadge(selectedTenant.tenant.status)}</div>
                </div>
                <div>
                  <Label>Subscription Tier</Label>
                  <div className="mt-1">{getTierBadge(selectedTenant.tenant.subscriptionTier)}</div>
                </div>
                {selectedTenant.tenant.trialEndsAt && (
                  <div>
                    <Label>Trial Ends</Label>
                    <div className="font-medium mt-1">
                      {formatDistanceToNow(new Date(selectedTenant.tenant.trialEndsAt), { addSuffix: true })}
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t pt-4">
                <h4 className="font-semibold mb-3">Usage Statistics</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        Active Users
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">{tenantDetails?.usage.activeUsers || 0}</div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        Storage Used
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {tenantDetails?.usage.storageUsedMB || 0} MB
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">
                        API Calls (Month)
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold">
                        {(tenantDetails?.usage.apiCallsThisMonth || 0).toLocaleString()}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>

              <div className="border-t pt-4">
                <h4 className="font-semibold mb-3">Financial Overview</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Total Invoices</span>
                    <span className="font-medium">{selectedTenant.tenant.totalInvoices || 0}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Total Revenue</span>
                    <span className="font-medium">
                      {PLATFORM_CURRENCY_SYMBOL}{safeParseNumber(selectedTenant.tenant.totalRevenue).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              {tenantDetails?.enquiry && (
                <div className="border-t pt-4">
                  <h4 className="font-semibold mb-3">Original Enquiry Details</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label className="text-muted-foreground">Contact Name</Label>
                      <div className="font-medium mt-1">{tenantDetails.enquiry.contactName}</div>
                    </div>
                    <div>
                      <Label className="text-muted-foreground">Email</Label>
                      <div className="font-medium mt-1">{tenantDetails.enquiry.email}</div>
                    </div>
                    {tenantDetails.enquiry.phone && (
                      <div>
                        <Label className="text-muted-foreground">Phone</Label>
                        <div className="font-medium mt-1">{tenantDetails.enquiry.phone}</div>
                      </div>
                    )}
                    {tenantDetails.enquiry.website && (
                      <div>
                        <Label className="text-muted-foreground">Website</Label>
                        <div className="font-medium mt-1">{tenantDetails.enquiry.website}</div>
                      </div>
                    )}
                    {tenantDetails.enquiry.industry && (
                      <div>
                        <Label className="text-muted-foreground">Industry</Label>
                        <div className="font-medium mt-1">{tenantDetails.enquiry.industry}</div>
                      </div>
                    )}
                    {tenantDetails.enquiry.companySize && (
                      <div>
                        <Label className="text-muted-foreground">Company Size</Label>
                        <div className="font-medium mt-1">{tenantDetails.enquiry.companySize}</div>
                      </div>
                    )}
                    {tenantDetails.enquiry.country && (
                      <div>
                        <Label className="text-muted-foreground">Country</Label>
                        <div className="font-medium mt-1">{tenantDetails.enquiry.country}</div>
                      </div>
                    )}
                    {tenantDetails.enquiry.source && (
                      <div>
                        <Label className="text-muted-foreground">Lead Source</Label>
                        <div className="font-medium mt-1 capitalize">{tenantDetails.enquiry.source}</div>
                      </div>
                    )}
                    {tenantDetails.enquiry.expectedRevenue && (
                      <div>
                        <Label className="text-muted-foreground">Expected Revenue</Label>
                        <div className="font-medium mt-1">
                          {PLATFORM_CURRENCY_SYMBOL}{safeParseNumber(tenantDetails.enquiry.expectedRevenue).toLocaleString()}
                        </div>
                      </div>
                    )}
                    {tenantDetails.enquiry.convertedAt && (
                      <div>
                        <Label className="text-muted-foreground">Converted</Label>
                        <div className="font-medium mt-1">
                          {formatDistanceToNow(new Date(tenantDetails.enquiry.convertedAt), { addSuffix: true })}
                        </div>
                      </div>
                    )}
                  </div>
                  {tenantDetails.enquiry.notes && (
                    <div className="mt-4">
                      <Label className="text-muted-foreground">Notes</Label>
                      <div className="font-medium mt-1 text-sm">{tenantDetails.enquiry.notes}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Suspend Tenant Dialog */}
      <Dialog open={!!suspendingTenant} onOpenChange={() => {
        setSuspendingTenant(null);
        setSuspendReason("");
      }}>
        <DialogContent data-testid="dialog-suspend-tenant">
          <DialogHeader>
            <DialogTitle>Suspend Tenant</DialogTitle>
            <DialogDescription>
              This will prevent the tenant from accessing their account. You can reactivate it later.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor="suspend-reason">Reason (optional)</Label>
            <Textarea
              id="suspend-reason"
              placeholder="Enter the reason for suspension..."
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              className="mt-2"
              data-testid="textarea-suspend-reason"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setSuspendingTenant(null);
                setSuspendReason("");
              }}
              data-testid="button-cancel-suspend"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (suspendingTenant) {
                  suspendMutation.mutate({ id: suspendingTenant, reason: suspendReason });
                }
              }}
              disabled={suspendMutation.isPending}
              data-testid="button-confirm-suspend"
            >
              {suspendMutation.isPending ? "Suspending..." : "Suspend Tenant"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Plan Dialog */}
      <Dialog open={!!changingPlanTenant} onOpenChange={() => {
        setChangingPlanTenant(null);
        setSelectedPlanId("");
        setProrationMode("immediate");
        setEffectiveDate("");
        setPlanChangeNotes("");
      }}>
        <DialogContent className="max-w-2xl" data-testid="dialog-change-plan">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-primary" />
              Change Subscription Plan
            </DialogTitle>
            <DialogDescription>
              {changingPlanTenant && (
                <>Update the subscription plan for <strong>{changingPlanTenant.name}</strong></>
              )}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6">
            {changingPlanTenant && (
              <div className="p-3 rounded-lg bg-muted/50 border">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Current Plan</p>
                    <p className="font-semibold">{changingPlanTenant.subscriptionTier || "No Plan"}</p>
                  </div>
                  <Badge variant="outline">{changingPlanTenant.status}</Badge>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <Label>Select New Plan</Label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                      selectedPlanId === plan.id 
                        ? "border-primary bg-primary/5" 
                        : "border-border hover:border-primary/50"
                    }`}
                    onClick={() => setSelectedPlanId(plan.id)}
                    data-testid={`plan-option-${plan.id}`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="font-semibold">{plan.displayName}</h4>
                        <p className="text-sm text-muted-foreground">{plan.description}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">${parseFloat(plan.monthlyPrice).toFixed(0)}</p>
                        <p className="text-xs text-muted-foreground">/month</p>
                      </div>
                    </div>
                    <div className="mt-2 pt-2 border-t text-xs text-muted-foreground">
                      <span>{plan.limits?.maxUsers || "Unlimited"} users</span>
                      <span className="mx-2">·</span>
                      <span>{plan.limits?.maxInvoices || "Unlimited"} invoices</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            <div className="space-y-3">
              <Label>When should the change take effect?</Label>
              <RadioGroup 
                value={prorationMode} 
                onValueChange={(v) => setProrationMode(v as typeof prorationMode)}
                className="space-y-2"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="immediate" id="immediate" />
                  <Label htmlFor="immediate" className="font-normal cursor-pointer">
                    Immediately (pro-rate current billing cycle)
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="next_billing_cycle" id="next_billing_cycle" />
                  <Label htmlFor="next_billing_cycle" className="font-normal cursor-pointer">
                    Start of next billing cycle
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="custom_date" id="custom_date" />
                  <Label htmlFor="custom_date" className="font-normal cursor-pointer">
                    Custom date
                  </Label>
                </div>
              </RadioGroup>
              
              {prorationMode === "custom_date" && (
                <div className="ml-6">
                  <Input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    data-testid="input-effective-date"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="plan-notes">Notes (optional)</Label>
              <Textarea
                id="plan-notes"
                placeholder="Add any notes about this plan change..."
                value={planChangeNotes}
                onChange={(e) => setPlanChangeNotes(e.target.value)}
                rows={2}
                data-testid="textarea-plan-notes"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setChangingPlanTenant(null);
                setSelectedPlanId("");
                setProrationMode("immediate");
                setEffectiveDate("");
                setPlanChangeNotes("");
              }}
              data-testid="button-cancel-change-plan"
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (changingPlanTenant && selectedPlanId) {
                  changePlanMutation.mutate({
                    id: changingPlanTenant.id,
                    planId: selectedPlanId,
                    prorationMode,
                    effectiveDate: prorationMode === "custom_date" ? effectiveDate : undefined,
                    notes: planChangeNotes || undefined,
                  });
                }
              }}
              disabled={!selectedPlanId || changePlanMutation.isPending || (prorationMode === "custom_date" && !effectiveDate)}
              data-testid="button-confirm-change-plan"
            >
              {changePlanMutation.isPending ? "Updating..." : "Update Plan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Tenant Alert */}
      <AlertDialog open={!!deletingTenant} onOpenChange={() => setDeletingTenant(null)}>
        <AlertDialogContent data-testid="dialog-delete-tenant">
          <AlertDialogHeader>
            <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the tenant
              and all associated data, including users, invoices, and settings.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (deletingTenant) {
                  deleteMutation.mutate(deletingTenant);
                }
              }}
              className="bg-destructive hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
