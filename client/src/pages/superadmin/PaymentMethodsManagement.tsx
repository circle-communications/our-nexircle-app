import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { superAdminFetch } from "@/hooks/use-super-admin-auth";
import { 
  Plus, 
  Edit, 
  Trash2,
  CreditCard,
  Smartphone,
  Building,
  Loader2,
  Check,
  X,
  GripVertical,
  AlertCircle
} from "lucide-react";

interface PaymentMethod {
  id: string;
  methodKey: string;
  displayName: string;
  stripePaymentMethodType: string | null;
  description: string | null;
  icon: string | null;
  isEnabled: boolean;
  sortOrder: number;
  supportedCurrencies: string[] | null;
  supportedCountries: string[] | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

const paymentMethodSchema = z.object({
  methodKey: z.string().min(1, "Method key is required").regex(/^[a-z_]+$/, "Must be lowercase with underscores only"),
  displayName: z.string().min(1, "Display name is required"),
  stripePaymentMethodType: z.string().optional(),
  description: z.string().optional(),
  icon: z.string().optional(),
  isEnabled: z.boolean().default(true),
  sortOrder: z.coerce.number().default(0),
  supportedCurrencies: z.string().optional(),
  supportedCountries: z.string().optional(),
});

type PaymentMethodFormData = z.infer<typeof paymentMethodSchema>;

const ICON_OPTIONS = [
  { value: "CreditCard", label: "Credit Card", icon: CreditCard },
  { value: "Smartphone", label: "Mobile/Digital Wallet", icon: Smartphone },
  { value: "Building", label: "Bank Transfer", icon: Building },
];

const STRIPE_PAYMENT_TYPES = [
  { value: "card", label: "Card (Visa, Mastercard, etc.)" },
  { value: "google_pay", label: "Google Pay (via Card)" },
  { value: "apple_pay", label: "Apple Pay (via Card)" },
  { value: "sepa_debit", label: "SEPA Debit (EUR)" },
  { value: "ideal", label: "iDEAL (Netherlands)" },
  { value: "bancontact", label: "Bancontact (Belgium)" },
  { value: "upi", label: "UPI (India)" },
  { value: "grabpay", label: "GrabPay (Southeast Asia)" },
  { value: "alipay", label: "Alipay (China)" },
  { value: "wechat_pay", label: "WeChat Pay (China)" },
];

export default function PaymentMethodsManagement() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingMethod, setEditingMethod] = useState<PaymentMethod | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const form = useForm<PaymentMethodFormData>({
    resolver: zodResolver(paymentMethodSchema),
    defaultValues: {
      methodKey: "",
      displayName: "",
      stripePaymentMethodType: "",
      description: "",
      icon: "CreditCard",
      isEnabled: true,
      sortOrder: 0,
      supportedCurrencies: "",
      supportedCountries: "",
    },
  });

  const { data: paymentMethods = [], isLoading } = useQuery<PaymentMethod[]>({
    queryKey: ["/api/superadmin/payment-methods"],
    queryFn: async () => {
      const response = await superAdminFetch("/api/superadmin/payment-methods");
      if (!response.ok) throw new Error("Failed to fetch payment methods");
      return response.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: PaymentMethodFormData) => {
      const response = await superAdminFetch("/api/superadmin/payment-methods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          supportedCurrencies: data.supportedCurrencies ? data.supportedCurrencies.split(",").map(s => s.trim()).filter(Boolean) : null,
          supportedCountries: data.supportedCountries ? data.supportedCountries.split(",").map(s => s.trim()).filter(Boolean) : null,
        }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create payment method");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/payment-methods"] });
      toast({ title: "Payment method created successfully" });
      setIsDialogOpen(false);
      form.reset();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<PaymentMethodFormData> }) => {
      const response = await superAdminFetch(`/api/superadmin/payment-methods/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          supportedCurrencies: data.supportedCurrencies ? data.supportedCurrencies.split(",").map(s => s.trim()).filter(Boolean) : null,
          supportedCountries: data.supportedCountries ? data.supportedCountries.split(",").map(s => s.trim()).filter(Boolean) : null,
        }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to update payment method");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/payment-methods"] });
      toast({ title: "Payment method updated successfully" });
      setIsDialogOpen(false);
      setEditingMethod(null);
      form.reset();
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await superAdminFetch(`/api/superadmin/payment-methods/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to delete payment method");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/payment-methods"] });
      toast({ title: "Payment method deleted successfully" });
      setDeleteConfirmId(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const toggleEnabledMutation = useMutation({
    mutationFn: async ({ id, isEnabled }: { id: string; isEnabled: boolean }) => {
      const response = await superAdminFetch(`/api/superadmin/payment-methods/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isEnabled }),
      });
      if (!response.ok) throw new Error("Failed to update payment method");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/payment-methods"] });
    },
  });

  const openCreateDialog = () => {
    setEditingMethod(null);
    form.reset({
      methodKey: "",
      displayName: "",
      stripePaymentMethodType: "",
      description: "",
      icon: "CreditCard",
      isEnabled: true,
      sortOrder: paymentMethods.length,
      supportedCurrencies: "",
      supportedCountries: "",
    });
    setIsDialogOpen(true);
  };

  // Helper to convert array to comma-separated string for form display
  const arrayToCommaString = (arr: string[] | null): string => {
    return arr ? arr.join(", ") : "";
  };

  const openEditDialog = (method: PaymentMethod) => {
    setEditingMethod(method);
    form.reset({
      methodKey: method.methodKey,
      displayName: method.displayName,
      stripePaymentMethodType: method.stripePaymentMethodType || "",
      description: method.description || "",
      icon: method.icon || "CreditCard",
      isEnabled: method.isEnabled,
      sortOrder: method.sortOrder,
      supportedCurrencies: arrayToCommaString(method.supportedCurrencies),
      supportedCountries: arrayToCommaString(method.supportedCountries),
    });
    setIsDialogOpen(true);
  };

  const onSubmit = (data: PaymentMethodFormData) => {
    if (editingMethod) {
      updateMutation.mutate({ id: editingMethod.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const getIconComponent = (iconName: string | null) => {
    switch (iconName) {
      case "Smartphone": return Smartphone;
      case "Building": return Building;
      default: return CreditCard;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" data-testid="loader-payment-methods" />
      </div>
    );
  }

  const enabledCount = paymentMethods.filter(m => m.isEnabled).length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Payment Methods</h1>
          <p className="text-muted-foreground">
            Configure which payment methods tenants can use for subscription billing
          </p>
        </div>
        <Button onClick={openCreateDialog} data-testid="button-add-payment-method">
          <Plus className="h-4 w-4 mr-2" />
          Add Payment Method
        </Button>
      </div>

      {enabledCount === 0 && (
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <div>
                <p className="font-medium">No payment methods enabled</p>
                <p className="text-sm text-muted-foreground">
                  Tenants cannot upgrade their subscriptions until at least one payment method is enabled.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Configured Payment Methods</CardTitle>
          <CardDescription>
            {paymentMethods.length} payment method{paymentMethods.length !== 1 ? "s" : ""} configured, {enabledCount} enabled
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Payment Method</TableHead>
                <TableHead>Stripe Type</TableHead>
                <TableHead>Currencies</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paymentMethods.map((method, index) => {
                const IconComponent = getIconComponent(method.icon);
                const currencies = method.supportedCurrencies || [];
                return (
                  <TableRow key={method.id} data-testid={`row-payment-method-${method.id}`}>
                    <TableCell className="text-muted-foreground">
                      <GripVertical className="h-4 w-4" />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-md bg-muted">
                          <IconComponent className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-medium" data-testid={`text-method-name-${method.id}`}>{method.displayName}</p>
                          <p className="text-xs text-muted-foreground">{method.methodKey}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-2 py-1 rounded">
                        {method.stripePaymentMethodType || "N/A"}
                      </code>
                    </TableCell>
                    <TableCell>
                      {currencies.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {currencies.slice(0, 3).map((c: string) => (
                            <Badge key={c} variant="outline" className="text-xs">{c}</Badge>
                          ))}
                          {currencies.length > 3 && (
                            <Badge variant="outline" className="text-xs">+{currencies.length - 3}</Badge>
                          )}
                        </div>
                      ) : (
                        <span className="text-muted-foreground text-sm">All</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={method.isEnabled}
                          onCheckedChange={(checked) => toggleEnabledMutation.mutate({ id: method.id, isEnabled: checked })}
                          data-testid={`switch-enabled-${method.id}`}
                        />
                        <Badge variant={method.isEnabled ? "default" : "secondary"}>
                          {method.isEnabled ? "Enabled" : "Disabled"}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditDialog(method)}
                          data-testid={`button-edit-${method.id}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteConfirmId(method.id)}
                          data-testid={`button-delete-${method.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
              {paymentMethods.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No payment methods configured. Click "Add Payment Method" to get started.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingMethod ? "Edit Payment Method" : "Add Payment Method"}</DialogTitle>
            <DialogDescription>
              {editingMethod 
                ? "Update the payment method configuration" 
                : "Add a new payment method for tenant subscription billing"}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="methodKey"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Method Key</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., card, google_pay, upi" 
                        {...field} 
                        disabled={!!editingMethod}
                        data-testid="input-method-key"
                      />
                    </FormControl>
                    <FormDescription>Unique identifier (lowercase, underscores only)</FormDescription>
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
                      <Input placeholder="e.g., Credit/Debit Card" {...field} data-testid="input-display-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="stripePaymentMethodType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Stripe Payment Method Type</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., card, sepa_debit, upi" 
                        {...field} 
                        data-testid="input-stripe-type"
                      />
                    </FormControl>
                    <FormDescription>
                      The Stripe payment_method_type value (see Stripe docs)
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Brief description shown to users" 
                        {...field} 
                        data-testid="input-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="supportedCurrencies"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Supported Currencies</FormLabel>
                      <FormControl>
                        <Input placeholder="USD, EUR, INR" {...field} data-testid="input-currencies" />
                      </FormControl>
                      <FormDescription>Comma-separated, empty = all</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="supportedCountries"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Supported Countries</FormLabel>
                      <FormControl>
                        <Input placeholder="US, IN, DE" {...field} data-testid="input-countries" />
                      </FormControl>
                      <FormDescription>Comma-separated, empty = all</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="sortOrder"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sort Order</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} data-testid="input-sort-order" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isEnabled"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel>Enabled</FormLabel>
                        <FormDescription className="text-xs">
                          Show to tenants
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="switch-is-enabled"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-submit-payment-method"
                >
                  {(createMutation.isPending || updateMutation.isPending) && (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  )}
                  {editingMethod ? "Update" : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Payment Method</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this payment method? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deleteConfirmId && deleteMutation.mutate(deleteConfirmId)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
