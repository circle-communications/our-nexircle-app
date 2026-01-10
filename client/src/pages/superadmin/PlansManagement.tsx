import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { superAdminFetch } from "@/hooks/use-super-admin-auth";
import { 
  Plus, 
  Edit, 
  Trash2,
  Check,
  X,
  Users,
  FileText,
  HardDrive,
  Crown,
  Zap,
  Building2,
  Star,
  Copy,
  Eye,
  Archive
} from "lucide-react";

interface SubscriptionPlan {
  id: string;
  name: string;
  displayName: string;
  description: string | null;
  tier: string;
  pricingModel: string;
  monthlyPrice: string;
  yearlyPrice: string | null;
  yearlyDiscount: number | null;
  currency: string;
  pricePerUser: string | null;
  includedUsers: number;
  pricingTiers: string | null;
  usageMetric: string | null;
  usageUnitPrice: string | null;
  includedUsage: number;
  trialDays: number;
  trialIncludesAllFeatures: boolean;
  features: Record<string, boolean> | string | null;
  limits: Record<string, number> | string | null;
  supportLevel: string;
  overageCharges: Record<string, number> | string | null;
  allowOverage: boolean;
  isActive: boolean;
  isPublic: boolean;
  requiresContact: boolean;
  sortOrder: number;
  badge: string | null;
  color: string | null;
  createdAt: string;
}

interface PlanFeatureDefinition {
  id: string;
  key: string;
  name: string;
  description: string | null;
  category: string | null;
  sortOrder: number;
}

const planSchema = z.object({
  name: z.string().min(1, "Plan name is required"),
  displayName: z.string().min(1, "Display name is required"),
  description: z.string().optional(),
  tier: z.enum(["free", "starter", "standard", "professional", "premium", "enterprise"]),
  pricingModel: z.enum(["flat", "per_user", "tiered", "usage"]),
  monthlyPrice: z.coerce.number().min(0, "Price must be positive"),
  yearlyPrice: z.coerce.number().optional(),
  yearlyDiscount: z.coerce.number().min(0).max(100).optional(),
  currency: z.string().default("USD"),
  pricePerUser: z.coerce.number().optional(),
  includedUsers: z.coerce.number().min(1, "Must include at least 1 user"),
  trialDays: z.coerce.number().min(0),
  supportLevel: z.enum(["community", "email", "priority", "dedicated"]),
  maxUsers: z.coerce.number().min(-1),
  maxInvoices: z.coerce.number().min(-1),
  maxClients: z.coerce.number().min(-1),
  maxStorage: z.coerce.number().min(-1),
  allowOverage: z.boolean(),
  isActive: z.boolean(),
  isPublic: z.boolean(),
  requiresContact: z.boolean(),
  sortOrder: z.coerce.number(),
  badge: z.string().optional(),
  color: z.string().optional(),
});

type PlanFormData = z.infer<typeof planSchema>;

const TIER_COLORS: Record<string, string> = {
  free: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
  starter: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  standard: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  professional: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  premium: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  enterprise: "bg-rose-100 text-rose-800 dark:bg-rose-900 dark:text-rose-200",
};

const TIER_ICONS: Record<string, typeof Crown> = {
  free: FileText,
  starter: Zap,
  standard: Star,
  professional: Crown,
  premium: Crown,
  enterprise: Building2,
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  INR: '₹',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  CAD: 'C$',
};

function getCurrencySymbol(currency: string): string {
  return CURRENCY_SYMBOLS[currency] || currency + ' ';
}

function parseJsonField<T>(value: T | string | null): T | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value;
}

export default function PlansManagement() {
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [selectedFeatures, setSelectedFeatures] = useState<Record<string, boolean>>({});
  const [billingView, setBillingView] = useState<"monthly" | "yearly">("monthly");

  const form = useForm<PlanFormData>({
    resolver: zodResolver(planSchema),
    defaultValues: {
      name: "",
      displayName: "",
      description: "",
      tier: "standard",
      pricingModel: "flat",
      monthlyPrice: 0,
      yearlyPrice: 0,
      yearlyDiscount: 0,
      currency: "USD",
      pricePerUser: 0,
      includedUsers: 1,
      trialDays: 15,
      supportLevel: "email",
      maxUsers: 5,
      maxInvoices: 100,
      maxClients: 50,
      maxStorage: 10,
      allowOverage: false,
      isActive: true,
      isPublic: true,
      requiresContact: false,
      sortOrder: 0,
      badge: "",
      color: "",
    },
  });

  const { data: plans = [], isLoading } = useQuery<SubscriptionPlan[]>({
    queryKey: ["/api/superadmin/plans"],
    queryFn: () => superAdminFetch("/api/superadmin/plans"),
  });

  const { data: featureDefinitions = [] } = useQuery<PlanFeatureDefinition[]>({
    queryKey: ["/api/superadmin/plan-features"],
    queryFn: () => superAdminFetch("/api/superadmin/plan-features"),
  });

  const createMutation = useMutation({
    mutationFn: async (data: PlanFormData) => {
      const planData = {
        ...data,
        features: selectedFeatures,
        limits: {
          max_users: data.maxUsers,
          max_invoices: data.maxInvoices,
          max_clients: data.maxClients,
          storage_gb: data.maxStorage,
        },
      };
      return superAdminFetch("/api/superadmin/plans", {
        method: "POST",
        body: JSON.stringify(planData),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/plans"] });
      setIsCreateDialogOpen(false);
      form.reset();
      setSelectedFeatures({});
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
        features: selectedFeatures,
        limits: {
          max_users: data.maxUsers,
          max_invoices: data.maxInvoices,
          max_clients: data.maxClients,
          storage_gb: data.maxStorage,
        },
      };
      return superAdminFetch(`/api/superadmin/plans/${id}`, {
        method: "PUT",
        body: JSON.stringify(planData),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/plans"] });
      setEditingPlan(null);
      form.reset();
      setSelectedFeatures({});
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
      return superAdminFetch(`/api/superadmin/plans/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/plans"] });
      toast({
        title: "Plan archived",
        description: "Subscription plan has been archived.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to archive plan.",
        variant: "destructive",
      });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: async (plan: SubscriptionPlan) => {
      const planData = {
        name: `${plan.name}-copy`,
        displayName: `${plan.displayName} (Copy)`,
        description: plan.description,
        tier: plan.tier,
        pricingModel: plan.pricingModel,
        monthlyPrice: parseFloat(plan.monthlyPrice),
        yearlyPrice: plan.yearlyPrice ? parseFloat(plan.yearlyPrice) : undefined,
        yearlyDiscount: plan.yearlyDiscount || 0,
        currency: plan.currency,
        pricePerUser: plan.pricePerUser ? parseFloat(plan.pricePerUser) : null,
        includedUsers: plan.includedUsers,
        pricingTiers: plan.pricingTiers ? parseJsonField(plan.pricingTiers) : null,
        usageMetric: plan.usageMetric,
        usageUnitPrice: plan.usageUnitPrice ? parseFloat(plan.usageUnitPrice) : null,
        includedUsage: plan.includedUsage || 0,
        trialDays: plan.trialDays,
        trialIncludesAllFeatures: plan.trialIncludesAllFeatures,
        supportLevel: plan.supportLevel,
        features: parseJsonField(plan.features) || {},
        limits: parseJsonField(plan.limits) || {},
        overageCharges: plan.overageCharges ? parseJsonField(plan.overageCharges) : null,
        allowOverage: plan.allowOverage,
        isActive: false,
        isPublic: false,
        requiresContact: plan.requiresContact,
        sortOrder: plan.sortOrder + 1,
        badge: null,
        color: plan.color,
      };
      return superAdminFetch("/api/superadmin/plans", {
        method: "POST",
        body: JSON.stringify(planData),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/plans"] });
      toast({
        title: "Plan duplicated",
        description: "Plan has been copied. Edit it to customize.",
      });
    },
  });

  const handleEdit = (plan: SubscriptionPlan) => {
    const features = parseJsonField<Record<string, boolean>>(plan.features) || {};
    const limits = parseJsonField<Record<string, number>>(plan.limits) || {};
    
    setEditingPlan(plan);
    setSelectedFeatures(features);
    form.reset({
      name: plan.name,
      displayName: plan.displayName,
      description: plan.description || "",
      tier: plan.tier as any,
      pricingModel: plan.pricingModel as any,
      monthlyPrice: parseFloat(plan.monthlyPrice),
      yearlyPrice: plan.yearlyPrice ? parseFloat(plan.yearlyPrice) : 0,
      yearlyDiscount: plan.yearlyDiscount || 0,
      currency: plan.currency,
      pricePerUser: plan.pricePerUser ? parseFloat(plan.pricePerUser) : 0,
      includedUsers: plan.includedUsers,
      trialDays: plan.trialDays,
      supportLevel: plan.supportLevel as any,
      maxUsers: limits.max_users ?? 5,
      maxInvoices: limits.max_invoices ?? 100,
      maxClients: limits.max_clients ?? 50,
      maxStorage: limits.storage_gb ?? 10,
      allowOverage: plan.allowOverage,
      isActive: plan.isActive,
      isPublic: plan.isPublic,
      requiresContact: plan.requiresContact,
      sortOrder: plan.sortOrder,
      badge: plan.badge || "",
      color: plan.color || "",
    });
  };

  const onSubmit = (data: PlanFormData) => {
    if (editingPlan) {
      updateMutation.mutate({ id: editingPlan.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const openCreateDialog = () => {
    form.reset();
    setSelectedFeatures({});
    setIsCreateDialogOpen(true);
  };

  const sortedPlans = [...plans].sort((a, b) => a.sortOrder - b.sortOrder);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-muted-foreground">Loading subscription plans...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-page-title">Subscription Plans</h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Configure pricing models, features, and usage limits
          </p>
        </div>
        <Button onClick={openCreateDialog} data-testid="button-create-plan">
          <Plus className="h-4 w-4 mr-2" />
          Create Plan
        </Button>
      </div>

      <Tabs defaultValue="cards" className="w-full">
        <TabsList>
          <TabsTrigger value="cards">Plan Cards</TabsTrigger>
          <TabsTrigger value="comparison">Comparison Table</TabsTrigger>
        </TabsList>

        <TabsContent value="cards" className="mt-4">
          <div className="flex items-center justify-center gap-2 mb-6">
            <Button 
              variant={billingView === "monthly" ? "default" : "outline"} 
              size="sm"
              onClick={() => setBillingView("monthly")}
            >
              Monthly
            </Button>
            <Button 
              variant={billingView === "yearly" ? "default" : "outline"} 
              size="sm"
              onClick={() => setBillingView("yearly")}
            >
              Yearly
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {sortedPlans.map((plan) => {
              const TierIcon = TIER_ICONS[plan.tier] || Star;
              const features = parseJsonField<Record<string, boolean>>(plan.features) || {};
              const limits = parseJsonField<Record<string, number>>(plan.limits) || {};
              const price = billingView === "yearly" && plan.yearlyPrice 
                ? parseFloat(plan.yearlyPrice) / 12 
                : parseFloat(plan.monthlyPrice);
              
              return (
                <Card 
                  key={plan.id} 
                  className={`relative ${!plan.isActive ? 'opacity-60' : ''} ${plan.badge ? 'ring-2 ring-primary' : ''}`}
                  data-testid={`card-plan-${plan.id}`}
                >
                  {plan.badge && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                      <Badge variant="default" className="shadow-lg">
                        {plan.badge}
                      </Badge>
                    </div>
                  )}
                  
                  <CardHeader className="text-center pb-2">
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <TierIcon className="h-5 w-5" style={{ color: plan.color || undefined }} />
                      <Badge className={TIER_COLORS[plan.tier] || ""}>
                        {plan.tier}
                      </Badge>
                    </div>
                    <CardTitle>{plan.displayName}</CardTitle>
                    <CardDescription className="min-h-[40px]">
                      {plan.description || "No description"}
                    </CardDescription>
                  </CardHeader>
                  
                  <CardContent className="text-center">
                    <div className="mb-4">
                      <span className="text-4xl font-bold">{getCurrencySymbol(plan.currency)}{price.toLocaleString()}</span>
                      <span className="text-muted-foreground">/mo</span>
                      {billingView === "yearly" && plan.yearlyDiscount && plan.yearlyDiscount > 0 && (
                        <Badge variant="secondary" className="ml-2">
                          Save {plan.yearlyDiscount}%
                        </Badge>
                      )}
                    </div>
                    
                    <div className="text-sm text-muted-foreground mb-4">
                      {plan.pricingModel === "per_user" && (
                        <span>+{getCurrencySymbol(plan.currency)}{plan.pricePerUser}/user after {plan.includedUsers}</span>
                      )}
                      {plan.pricingModel === "flat" && (
                        <span>Up to {plan.includedUsers} users included</span>
                      )}
                    </div>

                    <Separator className="my-4" />

                    <div className="space-y-2 text-left text-sm">
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <span>{limits.max_users === -1 ? 'Unlimited' : (limits.max_users ?? plan.includedUsers)} Users</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span>{limits.max_invoices === -1 ? 'Unlimited' : (limits.max_invoices ?? 'N/A')} Invoices</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <HardDrive className="h-4 w-4 text-muted-foreground" />
                        <span>{limits.storage_gb === -1 ? 'Unlimited' : (limits.storage_gb ?? 'N/A')} GB Storage</span>
                      </div>
                    </div>

                    <Separator className="my-4" />

                    <div className="space-y-1 text-left text-sm">
                      {Object.entries(features).slice(0, 5).map(([key, enabled]) => (
                        <div key={key} className="flex items-center gap-2">
                          {enabled ? (
                            <Check className="h-4 w-4 text-green-600" />
                          ) : (
                            <X className="h-4 w-4 text-muted-foreground" />
                          )}
                          <span className={enabled ? "" : "text-muted-foreground"}>
                            {key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                          </span>
                        </div>
                      ))}
                    </div>
                  </CardContent>

                  <CardFooter className="flex flex-col gap-2">
                    <div className="flex items-center gap-1 w-full">
                      <Badge variant={plan.isActive ? "default" : "secondary"}>
                        {plan.isActive ? "Active" : "Inactive"}
                      </Badge>
                      {!plan.isPublic && (
                        <Badge variant="outline">Hidden</Badge>
                      )}
                      {plan.requiresContact && (
                        <Badge variant="outline">Sales Only</Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1 w-full">
                      <Button size="sm" variant="ghost" onClick={() => handleEdit(plan)} data-testid={`button-edit-plan-${plan.id}`}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => duplicateMutation.mutate(plan)} data-testid={`button-duplicate-plan-${plan.id}`}>
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button 
                        size="sm" 
                        variant="ghost" 
                        onClick={() => {
                          if (confirm("Archive this plan? Existing subscribers will keep it.")) {
                            deleteMutation.mutate(plan.id);
                          }
                        }}
                        data-testid={`button-archive-plan-${plan.id}`}
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="comparison" className="mt-4">
          <Card>
            <CardContent className="p-0">
              <ScrollArea className="w-full">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-4 font-medium">Feature</th>
                      {sortedPlans.filter(p => p.isPublic).map(plan => (
                        <th key={plan.id} className="text-center p-4 font-medium min-w-[120px]">
                          {plan.displayName}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b bg-muted/50">
                      <td className="p-4 font-medium">Price (Monthly)</td>
                      {sortedPlans.filter(p => p.isPublic).map(plan => (
                        <td key={plan.id} className="text-center p-4 font-bold">
                          {getCurrencySymbol(plan.currency)}{parseFloat(plan.monthlyPrice).toLocaleString()}
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b">
                      <td className="p-4">Max Users</td>
                      {sortedPlans.filter(p => p.isPublic).map(plan => {
                        const limits = parseJsonField<Record<string, number>>(plan.limits) || {};
                        return (
                          <td key={plan.id} className="text-center p-4">
                            {limits.max_users === -1 ? 'Unlimited' : limits.max_users}
                          </td>
                        );
                      })}
                    </tr>
                    <tr className="border-b">
                      <td className="p-4">Max Invoices</td>
                      {sortedPlans.filter(p => p.isPublic).map(plan => {
                        const limits = parseJsonField<Record<string, number>>(plan.limits) || {};
                        return (
                          <td key={plan.id} className="text-center p-4">
                            {limits.max_invoices === -1 ? 'Unlimited' : limits.max_invoices}
                          </td>
                        );
                      })}
                    </tr>
                    <tr className="border-b">
                      <td className="p-4">Storage</td>
                      {sortedPlans.filter(p => p.isPublic).map(plan => {
                        const limits = parseJsonField<Record<string, number>>(plan.limits) || {};
                        return (
                          <td key={plan.id} className="text-center p-4">
                            {limits.storage_gb === -1 ? 'Unlimited' : `${limits.storage_gb} GB`}
                          </td>
                        );
                      })}
                    </tr>
                    <tr className="border-b">
                      <td className="p-4">Support Level</td>
                      {sortedPlans.filter(p => p.isPublic).map(plan => (
                        <td key={plan.id} className="text-center p-4 capitalize">
                          {plan.supportLevel}
                        </td>
                      ))}
                    </tr>
                    {featureDefinitions.map(feature => (
                      <tr key={feature.key} className="border-b">
                        <td className="p-4">{feature.name}</td>
                        {sortedPlans.filter(p => p.isPublic).map(plan => {
                          const features = parseJsonField<Record<string, boolean>>(plan.features) || {};
                          const hasFeature = features[feature.key];
                          return (
                            <td key={plan.id} className="text-center p-4">
                              {hasFeature ? (
                                <Check className="h-5 w-5 text-green-600 mx-auto" />
                              ) : (
                                <X className="h-5 w-5 text-muted-foreground mx-auto" />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isCreateDialogOpen || !!editingPlan} onOpenChange={(open) => {
        if (!open) {
          setIsCreateDialogOpen(false);
          setEditingPlan(null);
          form.reset();
          setSelectedFeatures({});
        }
      }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingPlan ? "Edit Plan" : "Create New Plan"}</DialogTitle>
            <DialogDescription>
              Configure the pricing model, features, and limits for this subscription plan.
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <Tabs defaultValue="basic" className="w-full">
                <TabsList className="grid w-full grid-cols-4">
                  <TabsTrigger value="basic">Basic</TabsTrigger>
                  <TabsTrigger value="pricing">Pricing</TabsTrigger>
                  <TabsTrigger value="limits">Limits</TabsTrigger>
                  <TabsTrigger value="features">Features</TabsTrigger>
                </TabsList>

                <TabsContent value="basic" className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Internal Name</FormLabel>
                          <FormControl>
                            <Input placeholder="professional" {...field} />
                          </FormControl>
                          <FormDescription>Used in code and URLs</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="displayName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Display Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Professional" {...field} />
                          </FormControl>
                          <FormDescription>Shown to customers</FormDescription>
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
                          <Textarea placeholder="Advanced features for growing businesses" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="tier"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tier</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select tier" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="free">Free</SelectItem>
                              <SelectItem value="starter">Starter</SelectItem>
                              <SelectItem value="standard">Standard</SelectItem>
                              <SelectItem value="professional">Professional</SelectItem>
                              <SelectItem value="premium">Premium</SelectItem>
                              <SelectItem value="enterprise">Enterprise</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="supportLevel"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Support Level</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select support" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="community">Community</SelectItem>
                              <SelectItem value="email">Email</SelectItem>
                              <SelectItem value="priority">Priority</SelectItem>
                              <SelectItem value="dedicated">Dedicated</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="badge"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Badge</FormLabel>
                          <FormControl>
                            <Input placeholder="Most Popular" {...field} />
                          </FormControl>
                          <FormDescription>Highlight badge text</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="sortOrder"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sort Order</FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="isActive"
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2">
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <FormLabel className="!mt-0">Active</FormLabel>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="isPublic"
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2">
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <FormLabel className="!mt-0">Public</FormLabel>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="requiresContact"
                      render={({ field }) => (
                        <FormItem className="flex items-center gap-2">
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <FormLabel className="!mt-0">Sales Only</FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>
                </TabsContent>

                <TabsContent value="pricing" className="space-y-4 mt-4">
                  <FormField
                    control={form.control}
                    name="pricingModel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Pricing Model</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select model" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="flat">Flat Rate</SelectItem>
                            <SelectItem value="per_user">Per User</SelectItem>
                            <SelectItem value="tiered">Tiered</SelectItem>
                            <SelectItem value="usage">Usage-Based</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          Flat = fixed price, Per User = price per user, Tiered = volume pricing
                        </FormDescription>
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
                          <FormLabel>Monthly Price ($)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="yearlyPrice"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Yearly Price ($)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.01" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="yearlyDiscount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Yearly Discount (%)</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" max="100" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="trialDays"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Trial Days</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  {form.watch("pricingModel") === "per_user" && (
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="pricePerUser"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Price Per Additional User ($)</FormLabel>
                            <FormControl>
                              <Input type="number" step="0.01" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="includedUsers"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Included Users</FormLabel>
                            <FormControl>
                              <Input type="number" min="1" {...field} />
                            </FormControl>
                            <FormDescription>Users included in base price</FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}

                  <FormField
                    control={form.control}
                    name="allowOverage"
                    render={({ field }) => (
                      <FormItem className="flex items-center gap-2">
                        <FormControl>
                          <Switch checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="!mt-0">Allow Overage Charges</FormLabel>
                        <FormDescription className="!mt-0 ml-2">
                          Charge extra when limits are exceeded
                        </FormDescription>
                      </FormItem>
                    )}
                  />
                </TabsContent>

                <TabsContent value="limits" className="space-y-4 mt-4">
                  <p className="text-sm text-muted-foreground">
                    Set -1 for unlimited. These limits define what customers can use on this plan.
                  </p>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="maxUsers"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Max Users</FormLabel>
                          <FormControl>
                            <Input type="number" min="-1" {...field} />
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
                          <FormLabel>Max Invoices</FormLabel>
                          <FormControl>
                            <Input type="number" min="-1" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="maxClients"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Max Clients</FormLabel>
                          <FormControl>
                            <Input type="number" min="-1" {...field} />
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
                          <FormLabel>Storage (GB)</FormLabel>
                          <FormControl>
                            <Input type="number" min="-1" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </TabsContent>

                <TabsContent value="features" className="space-y-4 mt-4">
                  <p className="text-sm text-muted-foreground">
                    Toggle features available on this plan.
                  </p>
                  
                  <div className="grid grid-cols-2 gap-3">
                    {featureDefinitions.map(feature => (
                      <div key={feature.key} className="flex items-center gap-2 p-2 rounded border">
                        <Switch
                          checked={selectedFeatures[feature.key] || false}
                          onCheckedChange={(checked) => {
                            setSelectedFeatures(prev => ({
                              ...prev,
                              [feature.key]: checked
                            }));
                          }}
                        />
                        <div>
                          <div className="text-sm font-medium">{feature.name}</div>
                          {feature.description && (
                            <div className="text-xs text-muted-foreground">{feature.description}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => {
                  setIsCreateDialogOpen(false);
                  setEditingPlan(null);
                  form.reset();
                  setSelectedFeatures({});
                }}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-save-plan"
                >
                  {editingPlan ? "Update Plan" : "Create Plan"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
