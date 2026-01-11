import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { 
  Flag, 
  Plus, 
  Trash2, 
  Edit, 
  Loader2,
  Building2,
  Settings2,
  ToggleLeft,
  ToggleRight
} from "lucide-react";
import { superAdminFetch } from "@/hooks/use-super-admin-auth";

interface FeatureDefinition {
  id: string;
  featureKey: string;
  featureName: string;
  description?: string;
  category?: string;
  defaultStatus: "enabled" | "disabled" | "beta" | "enterprise";
  isCore: boolean;
  sortOrder: number;
}

interface TenantFeatureFlag {
  id: string;
  tenantId: string;
  featureKey: string;
  featureName: string;
  status: "enabled" | "disabled" | "beta" | "enterprise";
}

interface Tenant {
  id: string;
  name: string;
  status: string;
}

const statusColors: Record<string, string> = {
  enabled: "bg-green-500",
  disabled: "bg-gray-500",
  beta: "bg-purple-500",
  enterprise: "bg-blue-500",
};

export default function FeatureFlags() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    featureKey: "",
    featureName: "",
    description: "",
    category: "billing",
    defaultStatus: "disabled" as const,
    isCore: false,
  });

  const { data: features, isLoading: featuresLoading } = useQuery<FeatureDefinition[]>({
    queryKey: ["/api/superadmin/feature-definitions"],
    queryFn: async () => {
      const response = await superAdminFetch("/api/superadmin/feature-definitions");
      if (!response.ok) throw new Error("Failed to fetch features");
      return response.json();
    },
  });

  const { data: tenants } = useQuery<Tenant[]>({
    queryKey: ["/api/superadmin/tenants"],
    queryFn: async () => {
      const response = await superAdminFetch("/api/superadmin/tenants");
      if (!response.ok) throw new Error("Failed to fetch tenants");
      return response.json();
    },
  });

  const { data: tenantFlags, isLoading: flagsLoading } = useQuery<TenantFeatureFlag[]>({
    queryKey: ["/api/superadmin/tenants", selectedTenant, "feature-flags"],
    queryFn: async () => {
      if (!selectedTenant) return [];
      const response = await superAdminFetch(`/api/superadmin/tenants/${selectedTenant}/feature-flags`);
      if (!response.ok) throw new Error("Failed to fetch tenant flags");
      return response.json();
    },
    enabled: !!selectedTenant,
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await superAdminFetch("/api/superadmin/feature-definitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error("Failed to create feature");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/feature-definitions"] });
      setShowCreateDialog(false);
      resetForm();
      toast({ title: "Feature created" });
    },
    onError: () => {
      toast({ title: "Failed to create feature", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await superAdminFetch(`/api/superadmin/feature-definitions/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete feature");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/feature-definitions"] });
      toast({ title: "Feature deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete feature", variant: "destructive" });
    },
  });

  const toggleFlagMutation = useMutation({
    mutationFn: async ({ tenantId, featureKey, featureName, status }: { tenantId: string; featureKey: string; featureName: string; status: string }) => {
      const response = await superAdminFetch(`/api/superadmin/tenants/${tenantId}/feature-flags`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ featureKey, featureName, status }),
      });
      if (!response.ok) throw new Error("Failed to update flag");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/tenants", selectedTenant, "feature-flags"] });
      toast({ title: "Feature flag updated" });
    },
    onError: () => {
      toast({ title: "Failed to update flag", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      featureKey: "",
      featureName: "",
      description: "",
      category: "billing",
      defaultStatus: "disabled",
      isCore: false,
    });
  };

  const getTenantFlagStatus = (featureKey: string): string => {
    const flag = tenantFlags?.find(f => f.featureKey === featureKey);
    if (flag) return flag.status;
    const definition = features?.find(f => f.featureKey === featureKey);
    return definition?.defaultStatus || "disabled";
  };

  return (
    <div className="space-y-6" data-testid="page-feature-flags">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Feature Flags</h1>
          <p className="text-muted-foreground">
            Enable or disable features for specific tenants
          </p>
        </div>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-feature">
              <Plus className="h-4 w-4 mr-2" />
              Add Feature
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Feature Definition</DialogTitle>
              <DialogDescription>
                Define a new feature that can be enabled per tenant
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="featureKey">Feature Key</Label>
                <Input
                  id="featureKey"
                  value={formData.featureKey}
                  onChange={(e) => setFormData({ ...formData, featureKey: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                  placeholder="e.g., recurring_invoices"
                  data-testid="input-feature-key"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="featureName">Display Name</Label>
                <Input
                  id="featureName"
                  value={formData.featureName}
                  onChange={(e) => setFormData({ ...formData, featureName: e.target.value })}
                  placeholder="e.g., Recurring Invoices"
                  data-testid="input-feature-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="What does this feature do?"
                  data-testid="input-feature-description"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select 
                    value={formData.category} 
                    onValueChange={(value) => setFormData({ ...formData, category: value })}
                  >
                    <SelectTrigger data-testid="select-feature-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="billing">Billing</SelectItem>
                      <SelectItem value="reporting">Reporting</SelectItem>
                      <SelectItem value="integrations">Integrations</SelectItem>
                      <SelectItem value="advanced">Advanced</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Default Status</Label>
                  <Select 
                    value={formData.defaultStatus} 
                    onValueChange={(value: any) => setFormData({ ...formData, defaultStatus: value })}
                  >
                    <SelectTrigger data-testid="select-default-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="enabled">Enabled</SelectItem>
                      <SelectItem value="disabled">Disabled</SelectItem>
                      <SelectItem value="beta">Beta</SelectItem>
                      <SelectItem value="enterprise">Enterprise</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="isCore"
                  checked={formData.isCore}
                  onCheckedChange={(checked) => setFormData({ ...formData, isCore: checked })}
                />
                <Label htmlFor="isCore">Core Feature (cannot be disabled)</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancel
              </Button>
              <Button 
                onClick={() => createMutation.mutate(formData)}
                disabled={createMutation.isPending || !formData.featureKey || !formData.featureName}
                data-testid="button-save-feature"
              >
                {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Add Feature
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-testid="card-feature-definitions">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Flag className="h-5 w-5" />
              Feature Definitions
            </CardTitle>
            <CardDescription>
              All available features that can be enabled per tenant
            </CardDescription>
          </CardHeader>
          <CardContent>
            {featuresLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : features?.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Settings2 className="h-8 w-8 mx-auto mb-2" />
                <p>No features defined yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {features?.map((feature) => (
                  <div 
                    key={feature.id} 
                    className="flex items-center justify-between gap-4 p-3 border rounded-lg"
                    data-testid={`row-feature-${feature.featureKey}`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{feature.featureName}</span>
                        {feature.isCore && (
                          <Badge variant="secondary" className="text-xs">Core</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">{feature.featureKey}</p>
                      {feature.description && (
                        <p className="text-xs text-muted-foreground mt-1">{feature.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize">
                        {feature.category}
                      </Badge>
                      <div className={`w-3 h-3 rounded-full ${statusColors[feature.defaultStatus]}`} />
                      {!feature.isCore && (
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => deleteMutation.mutate(feature.id)}
                          disabled={deleteMutation.isPending}
                          data-testid={`button-delete-${feature.featureKey}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-tenant-flags">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Tenant Feature Control
            </CardTitle>
            <CardDescription>
              Override feature status for specific tenants
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Select value={selectedTenant || ""} onValueChange={setSelectedTenant}>
                <SelectTrigger data-testid="select-tenant">
                  <SelectValue placeholder="Select a tenant" />
                </SelectTrigger>
                <SelectContent>
                  {tenants?.map((tenant) => (
                    <SelectItem key={tenant.id} value={tenant.id}>
                      {tenant.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {selectedTenant && (
                <>
                  {flagsLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map((i) => (
                        <Skeleton key={i} className="h-12 w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {features?.map((feature) => {
                        const status = getTenantFlagStatus(feature.featureKey);
                        const isEnabled = status === "enabled";
                        return (
                          <div 
                            key={feature.featureKey}
                            className="flex items-center justify-between gap-4 p-3 border rounded-lg"
                            data-testid={`row-tenant-flag-${feature.featureKey}`}
                          >
                            <div>
                              <span className="font-medium">{feature.featureName}</span>
                              <p className="text-xs text-muted-foreground">
                                Default: {feature.defaultStatus}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge 
                                variant={isEnabled ? "default" : "secondary"}
                                className="capitalize"
                              >
                                {status}
                              </Badge>
                              {!feature.isCore && (
                                <Button
                                  size="sm"
                                  variant={isEnabled ? "outline" : "default"}
                                  onClick={() => toggleFlagMutation.mutate({
                                    tenantId: selectedTenant,
                                    featureKey: feature.featureKey,
                                    featureName: feature.featureName,
                                    status: isEnabled ? "disabled" : "enabled",
                                  })}
                                  disabled={toggleFlagMutation.isPending}
                                  data-testid={`button-toggle-${feature.featureKey}`}
                                >
                                  {isEnabled ? (
                                    <><ToggleRight className="h-4 w-4 mr-1" /> Disable</>
                                  ) : (
                                    <><ToggleLeft className="h-4 w-4 mr-1" /> Enable</>
                                  )}
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {!selectedTenant && (
                <div className="text-center py-8 text-muted-foreground">
                  <Building2 className="h-8 w-8 mx-auto mb-2" />
                  <p>Select a tenant to manage feature flags</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
