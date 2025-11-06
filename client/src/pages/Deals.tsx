import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Eye, Trash2, Edit, TrendingUp, Check, X, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import EmptyState from "@/components/EmptyState";
import KPICard from "@/components/KPICard";
import ModuleHeader from "@/components/ModuleHeader";

type DealStage = "lead" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
type DealPriority = "low" | "medium" | "high";

interface Deal {
  id: string;
  dealName: string;
  clientId: string;
  stage: DealStage;
  dealValue: string;
  probability: number | null;
  priority: DealPriority;
  expectedCloseDate: string | null;
  actualCloseDate: string | null;
  source: string | null;
  assignedTo: string | null;
  description: string | null;
  notes: string | null;
  lostReason: string | null;
  createdAt: string;
  updatedAt: string;
  clientName: string;
  assignedToName?: string;
}

interface DealStats {
  total: number;
  wonDeals: number;
  lostDeals: number;
  totalValue: string;
  wonValue: string;
  avgDealValue: string;
}

interface Client {
  id: string;
  name: string;
  email: string;
}

const dealFormSchema = z.object({
  dealName: z.string().min(1, "Deal name is required"),
  clientId: z.string().min(1, "Client is required"),
  dealValue: z.string().min(1, "Deal value is required"),
  probability: z.coerce.number().min(0).max(100).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
  expectedCloseDate: z.string().optional(),
  source: z.string().optional(),
  description: z.string().optional(),
  notes: z.string().optional(),
});

type DealFormData = z.infer<typeof dealFormSchema>;

const stageConfig = {
  lead: { label: "Lead", color: "default" as const },
  qualified: { label: "Qualified", color: "secondary" as const },
  proposal: { label: "Proposal", color: "default" as const },
  negotiation: { label: "Negotiation", color: "secondary" as const },
  won: { label: "Won", color: "default" as const },
  lost: { label: "Lost", color: "destructive" as const },
};

const priorityConfig = {
  low: { label: "Low", color: "secondary" as const },
  medium: { label: "Medium", color: "default" as const },
  high: { label: "High", color: "destructive" as const },
};

export default function Deals() {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [dealToDelete, setDealToDelete] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"pipeline" | "list">("pipeline");

  const { data: deals = [], isLoading } = useQuery<Deal[]>({
    queryKey: ["/api/deals"],
  });

  const { data: stats } = useQuery<DealStats>({
    queryKey: ["/api/deals/stats"],
  });

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const form = useForm<DealFormData>({
    resolver: zodResolver(dealFormSchema),
    defaultValues: {
      dealName: "",
      clientId: "",
      dealValue: "",
      probability: 50,
      priority: "medium",
      expectedCloseDate: "",
      source: "",
      description: "",
      notes: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: DealFormData) => {
      const res = await fetch("/api/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...data, items: [] }),
      });
      if (!res.ok) throw new Error("Failed to create deal");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/deals/stats"] });
      toast({
        title: "Deal created",
        description: "Deal has been created successfully.",
      });
      setCreateDialogOpen(false);
      form.reset();
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to create deal. Please try again.",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/deals/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete deal");
      return res.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/deals/stats"] });
      toast({
        title: "Deal deleted",
        description: "Deal has been deleted successfully.",
      });
      setDeleteDialogOpen(false);
      setDealToDelete(null);
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete deal. Please try again.",
      });
    },
  });

  const updateStageMutation = useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: DealStage }) => {
      const res = await fetch(`/api/deals/${id}/stage`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ stage }),
      });
      if (!res.ok) throw new Error("Failed to update deal stage");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/deals/stats"] });
      toast({
        title: "Deal updated",
        description: "Deal stage has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to update deal stage. Please try again.",
      });
    },
  });

  const convertToEstimateMutation = useMutation({
    mutationFn: async (dealId: string) => {
      const res = await fetch(`/api/deals/${dealId}/convert-to-estimate`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to convert deal to estimate");
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimates"] });
      toast({
        title: "Converted to estimate",
        description: `Deal has been converted to estimate ${data.estimateNumber}.`,
      });
      navigate(`/estimates/${data.id}`);
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to convert deal to estimate. Please try again.",
      });
    },
  });

  const onSubmit = (data: DealFormData) => {
    createMutation.mutate(data);
  };

  const handleDeleteConfirm = () => {
    if (dealToDelete) {
      deleteMutation.mutate(dealToDelete);
    }
  };

  const groupedDeals = (deals || []).reduce((acc, deal) => {
    if (!acc[deal.stage]) {
      acc[deal.stage] = [];
    }
    acc[deal.stage].push(deal);
    return acc;
  }, {} as Record<DealStage, Deal[]>);

  const stages: DealStage[] = ["lead", "qualified", "proposal", "negotiation", "won", "lost"];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Deals & Opportunities</h1>
          <p className="text-muted-foreground mt-1">
            Track your sales pipeline and manage deals from lead to close
          </p>
        </div>
        <Button onClick={() => setCreateDialogOpen(true)} data-testid="button-create-deal">
          <Plus className="w-4 h-4 mr-2" />
          New Deal
        </Button>
      </div>

      {stats && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <KPICard
            title="Total Deals"
            value={stats.total.toString()}
            icon={TrendingUp}
            data-testid="kpi-total-deals"
          />
          <KPICard
            title="Won Deals"
            value={stats.wonDeals.toString()}
            icon={Check}
            data-testid="kpi-won-deals"
          />
          <KPICard
            title="Total Value"
            value={`$${parseFloat(stats.totalValue).toLocaleString()}`}
            icon={TrendingUp}
            data-testid="kpi-total-value"
          />
          <KPICard
            title="Won Value"
            value={`$${parseFloat(stats.wonValue).toLocaleString()}`}
            icon={Check}
            data-testid="kpi-won-value"
          />
        </div>
      )}

      <div className="flex gap-2">
        <Button
          variant={viewMode === "pipeline" ? "default" : "outline"}
          onClick={() => setViewMode("pipeline")}
          data-testid="button-pipeline-view"
        >
          Pipeline View
        </Button>
        <Button
          variant={viewMode === "list" ? "default" : "outline"}
          onClick={() => setViewMode("list")}
          data-testid="button-list-view"
        >
          List View
        </Button>
      </div>

      {deals.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No deals yet"
          description="Start tracking your sales opportunities by creating your first deal"
          actionLabel="Create Deal"
          onAction={() => setCreateDialogOpen(true)}
        />
      ) : viewMode === "pipeline" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {stages.map((stage) => (
            <div key={stage} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">
                  {stageConfig[stage].label}
                </h3>
                <Badge variant={stageConfig[stage].color as any}>
                  {groupedDeals[stage]?.length || 0}
                </Badge>
              </div>
              <div className="space-y-2">
                {groupedDeals[stage]?.map((deal) => (
                  <Card key={deal.id} className="hover-elevate" data-testid={`card-deal-${deal.id}`}>
                    <CardHeader className="p-4 pb-2">
                      <CardTitle className="text-sm font-medium line-clamp-2">
                        {deal.dealName}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-4 pt-0 space-y-2">
                      <div className="text-xs text-muted-foreground">
                        {deal.clientName}
                      </div>
                      <div className="font-semibold text-primary">
                        ${parseFloat(deal.dealValue).toLocaleString()}
                      </div>
                      {deal.probability !== null && (
                        <div className="text-xs">
                          <span className="text-muted-foreground">Probability:</span> {deal.probability}%
                        </div>
                      )}
                      <Badge variant={priorityConfig[deal.priority].color as any} className="text-xs">
                        {priorityConfig[deal.priority].label}
                      </Badge>
                      <div className="flex gap-1 pt-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => navigate(`/deals/${deal.id}`)}
                          data-testid={`button-view-deal-${deal.id}`}
                        >
                          <Eye className="w-3 h-3" />
                        </Button>
                        {deal.stage !== "won" && deal.stage !== "lost" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => convertToEstimateMutation.mutate(deal.id)}
                            disabled={convertToEstimateMutation.isPending}
                            data-testid={`button-convert-${deal.id}`}
                          >
                            <FileText className="w-3 h-3" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setDealToDelete(deal.id);
                            setDeleteDialogOpen(true);
                          }}
                          data-testid={`button-delete-deal-${deal.id}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {deals.map((deal) => (
            <Card key={deal.id} className="hover-elevate" data-testid={`card-deal-${deal.id}`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3">
                      <h3 className="font-semibold">{deal.dealName}</h3>
                      <Badge variant={stageConfig[deal.stage].color as any}>
                        {stageConfig[deal.stage].label}
                      </Badge>
                      <Badge variant={priorityConfig[deal.priority].color as any}>
                        {priorityConfig[deal.priority].label}
                      </Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      {deal.clientName} • ${parseFloat(deal.dealValue).toLocaleString()}
                      {deal.probability !== null && ` • ${deal.probability}% probability`}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/deals/${deal.id}`)}
                      data-testid={`button-view-deal-${deal.id}`}
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      View
                    </Button>
                    {deal.stage !== "won" && deal.stage !== "lost" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => convertToEstimateMutation.mutate(deal.id)}
                        disabled={convertToEstimateMutation.isPending}
                        data-testid={`button-convert-${deal.id}`}
                      >
                        <FileText className="w-4 h-4 mr-2" />
                        Convert to Estimate
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setDealToDelete(deal.id);
                        setDeleteDialogOpen(true);
                      }}
                      data-testid={`button-delete-deal-${deal.id}`}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Delete
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="dialog-create-deal">
          <DialogHeader>
            <DialogTitle>Create New Deal</DialogTitle>
            <DialogDescription>
              Add a new sales opportunity to your pipeline
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dealName">Deal Name *</Label>
                <Input
                  id="dealName"
                  {...form.register("dealName")}
                  placeholder="Q4 Enterprise Deal"
                  data-testid="input-deal-name"
                />
                {form.formState.errors.dealName && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.dealName.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="clientId">Client *</Label>
                <Select
                  value={form.watch("clientId")}
                  onValueChange={(value) => form.setValue("clientId", value)}
                >
                  <SelectTrigger data-testid="select-client">
                    <SelectValue placeholder="Select client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((client) => (
                      <SelectItem key={client.id} value={client.id}>
                        {client.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.clientId && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.clientId.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="dealValue">Deal Value ($) *</Label>
                <Input
                  id="dealValue"
                  type="number"
                  step="0.01"
                  {...form.register("dealValue")}
                  placeholder="50000.00"
                  data-testid="input-deal-value"
                />
                {form.formState.errors.dealValue && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.dealValue.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="probability">Probability (%)</Label>
                <Input
                  id="probability"
                  type="number"
                  min="0"
                  max="100"
                  {...form.register("probability")}
                  placeholder="50"
                  data-testid="input-probability"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <Select
                  value={form.watch("priority")}
                  onValueChange={(value) => form.setValue("priority", value as DealPriority)}
                >
                  <SelectTrigger data-testid="select-priority">
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="expectedCloseDate">Expected Close Date</Label>
                <Input
                  id="expectedCloseDate"
                  type="date"
                  {...form.register("expectedCloseDate")}
                  data-testid="input-close-date"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="source">Source</Label>
              <Input
                id="source"
                {...form.register("source")}
                placeholder="Website, Referral, Cold Call, etc."
                data-testid="input-source"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                {...form.register("description")}
                placeholder="Brief description of the deal..."
                rows={3}
                data-testid="textarea-description"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                {...form.register("notes")}
                placeholder="Additional notes..."
                rows={3}
                data-testid="textarea-notes"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateDialogOpen(false)}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending}
                data-testid="button-submit-deal"
              >
                {createMutation.isPending ? "Creating..." : "Create Deal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent data-testid="dialog-delete-deal">
          <DialogHeader>
            <DialogTitle>Delete Deal</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this deal? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              data-testid="button-cancel-delete"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
