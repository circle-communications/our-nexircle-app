import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { 
  Plus, 
  Edit, 
  Trash2,
  Check,
  X
} from "lucide-react";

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
  createdAt: string;
}

const planSchema = z.object({
  name: z.string().min(1, "Plan name is required"),
  displayName: z.string().min(1, "Display name is required"),
  description: z.string().optional(),
  monthlyPrice: z.coerce.number().min(0, "Price must be positive"),
  annualPrice: z.coerce.number().optional(),
  maxUsers: z.coerce.number().min(1, "Must allow at least 1 user"),
  maxInvoices: z.coerce.number().min(1, "Must allow at least 1 invoice"),
  maxStorage: z.coerce.number().min(1, "Must allow at least 1 GB"),
  isActive: z.boolean(),
  sortOrder: z.coerce.number(),
});

type PlanFormData = z.infer<typeof planSchema>;

export default function PlansManagement() {
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);

  const form = useForm<PlanFormData>({
    resolver: zodResolver(planSchema),
    defaultValues: {
      name: "",
      displayName: "",
      description: "",
      monthlyPrice: 0,
      annualPrice: 0,
      maxUsers: 5,
      maxInvoices: 100,
      maxStorage: 10,
      isActive: true,
      sortOrder: 0,
    },
  });

  const { data: plans = [], isLoading } = useQuery<SubscriptionPlan[]>({
    queryKey: ["/api/superadmin/plans"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: PlanFormData) => {
      const planData = {
        ...data,
        limits: {
          maxUsers: data.maxUsers,
          maxInvoices: data.maxInvoices,
          maxStorage: data.maxStorage,
        },
        features: {
          recurring: true,
          estimates: true,
          payments: true,
          expenses: true,
        },
      };
      return apiRequest("/api/superadmin/plans", {
        method: "POST",
        body: JSON.stringify(planData),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/plans"] });
      setIsCreateDialogOpen(false);
      form.reset();
      toast({
        title: "Plan created",
        description: "New subscription plan has been created successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create plan.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: PlanFormData }) => {
      const planData = {
        ...data,
        limits: {
          maxUsers: data.maxUsers,
          maxInvoices: data.maxInvoices,
          maxStorage: data.maxStorage,
        },
        features: {
          recurring: true,
          estimates: true,
          payments: true,
          expenses: true,
        },
      };
      return apiRequest(`/api/superadmin/plans/${id}`, {
        method: "PUT",
        body: JSON.stringify(planData),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/plans"] });
      setEditingPlan(null);
      form.reset();
      toast({
        title: "Plan updated",
        description: "Subscription plan has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update plan.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest(`/api/superadmin/plans/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/plans"] });
      toast({
        title: "Plan deleted",
        description: "Subscription plan has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete plan.",
        variant: "destructive",
      });
    },
  });

  const handleEdit = (plan: SubscriptionPlan) => {
    setEditingPlan(plan);
    form.reset({
      name: plan.name,
      displayName: plan.displayName,
      description: plan.description || "",
      monthlyPrice: parseFloat(plan.monthlyPrice),
      annualPrice: plan.annualPrice ? parseFloat(plan.annualPrice) : 0,
      maxUsers: plan.limits?.maxUsers || 5,
      maxInvoices: plan.limits?.maxInvoices || 100,
      maxStorage: plan.limits?.maxStorage || 10,
      isActive: plan.isActive,
      sortOrder: plan.sortOrder,
    });
  };

  const onSubmit = (data: PlanFormData) => {
    if (editingPlan) {
      updateMutation.mutate({ id: editingPlan.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-muted-foreground">Loading subscription plans...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold" data-testid="text-page-title">Subscription Plans</h1>
          <p className="text-muted-foreground">
            Manage pricing tiers and plan features
          </p>
        </div>
        <Button onClick={() => {
          setEditingPlan(null);
          form.reset();
          setIsCreateDialogOpen(true);
        }} data-testid="button-new-plan">
          <Plus className="h-4 w-4 mr-2" />
          New Plan
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <Card key={plan.id} className={!plan.isActive ? "opacity-60" : ""} data-testid={`card-plan-${plan.id}`}>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    {plan.displayName}
                    {!plan.isActive && <Badge variant="secondary">Inactive</Badge>}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {plan.description || "No description"}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold">
                    ${parseFloat(plan.monthlyPrice).toFixed(0)}
                  </span>
                  <span className="text-muted-foreground">/month</span>
                </div>
                {plan.annualPrice && parseFloat(plan.annualPrice) > 0 && (
                  <div className="text-sm text-muted-foreground mt-1">
                    ${parseFloat(plan.annualPrice).toFixed(0)}/year (save {
                      Math.round((1 - parseFloat(plan.annualPrice) / (parseFloat(plan.monthlyPrice) * 12)) * 100)
                    }%)
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-4 border-t">
                <div className="text-sm font-medium">Limits</div>
                <div className="space-y-1 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Users</span>
                    <span>{plan.limits?.maxUsers || "Unlimited"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Invoices</span>
                    <span>{plan.limits?.maxInvoices || "Unlimited"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Storage</span>
                    <span>{plan.limits?.maxStorage || "Unlimited"} GB</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => handleEdit(plan)}
                  data-testid={`button-edit-${plan.id}`}
                >
                  <Edit className="h-4 w-4 mr-2" />
                  Edit
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => deleteMutation.mutate(plan.id)}
                  data-testid={`button-delete-${plan.id}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create/Edit Plan Dialog */}
      <Dialog
        open={isCreateDialogOpen || !!editingPlan}
        onOpenChange={(open) => {
          if (!open) {
            setIsCreateDialogOpen(false);
            setEditingPlan(null);
            form.reset();
          }
        }}
      >
        <DialogContent className="max-w-2xl" data-testid="dialog-plan-form">
          <DialogHeader>
            <DialogTitle>{editingPlan ? "Edit Plan" : "Create Plan"}</DialogTitle>
            <DialogDescription>
              {editingPlan ? "Update subscription plan details" : "Add a new subscription plan"}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plan Name (ID)*</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="starter" data-testid="input-plan-name" />
                      </FormControl>
                      <FormDescription>Lowercase, no spaces</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="displayName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Display Name*</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Starter" data-testid="input-display-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} rows={2} data-testid="textarea-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="monthlyPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Monthly Price ($)*</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} data-testid="input-monthly-price" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="annualPrice"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Annual Price ($)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} data-testid="input-annual-price" />
                      </FormControl>
                      <FormDescription>Optional discount</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="border-t pt-4">
                <h4 className="font-medium mb-3">Plan Limits</h4>
                <div className="grid grid-cols-3 gap-4">
                  <FormField
                    control={form.control}
                    name="maxUsers"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Max Users*</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} data-testid="input-max-users" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="maxInvoices"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Max Invoices*</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} data-testid="input-max-invoices" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="maxStorage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Max Storage (GB)*</FormLabel>
                        <FormControl>
                          <Input type="number" {...field} data-testid="input-max-storage" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between border-t pt-4">
                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-2">
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="switch-is-active"
                        />
                      </FormControl>
                      <FormLabel className="!mt-0">Active Plan</FormLabel>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="sortOrder"
                  render={({ field }) => (
                    <FormItem className="w-32">
                      <FormLabel>Sort Order</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} data-testid="input-sort-order" />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsCreateDialogOpen(false);
                    setEditingPlan(null);
                    form.reset();
                  }}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Saving..."
                    : editingPlan
                    ? "Update Plan"
                    : "Create Plan"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
