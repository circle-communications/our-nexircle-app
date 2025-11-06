import React from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { ArrowLeft, Edit, Trash2, Plus, FileText, Calendar, DollarSign } from "lucide-react";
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
import { queryClient } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type DealStage = "lead" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
type ActivityType = "call" | "email" | "meeting" | "note" | "task";

interface DealDetails {
  deal: {
    id: string;
    dealName: string;
    clientId: string;
    stage: DealStage;
    dealValue: string;
    probability: number | null;
    priority: string;
    expectedCloseDate: string | null;
    actualCloseDate: string | null;
    source: string | null;
    assignedTo: string | null;
    description: string | null;
    notes: string | null;
    lostReason: string | null;
    createdAt: string;
    updatedAt: string;
  };
  client: {
    id: string;
    name: string;
    email: string;
  } | null;
  activities: Array<{
    id: string;
    dealId: string;
    activityType: ActivityType;
    subject: string;
    description: string | null;
    activityDate: string;
    createdBy: string | null;
    createdAt: string;
  }>;
  items: Array<{
    id: string;
    dealId: string;
    itemName: string;
    description: string | null;
    quantity: string;
    unitPrice: string;
    amount: string;
    createdAt: string;
  }>;
}

const activityFormSchema = z.object({
  activityType: z.enum(["call", "email", "meeting", "note", "task"]),
  subject: z.string().min(1, "Subject is required"),
  description: z.string().optional(),
  activityDate: z.string().min(1, "Date is required"),
});

const itemFormSchema = z.object({
  itemName: z.string().min(1, "Item name is required"),
  description: z.string().optional(),
  quantity: z.string().min(1, "Quantity is required"),
  unitPrice: z.string().min(1, "Unit price is required"),
});

type ActivityFormData = z.infer<typeof activityFormSchema>;
type ItemFormData = z.infer<typeof itemFormSchema>;

const stageConfig = {
  lead: { label: "Lead", color: "default" as const },
  qualified: { label: "Qualified", color: "secondary" as const },
  proposal: { label: "Proposal", color: "default" as const },
  negotiation: { label: "Negotiation", color: "secondary" as const },
  won: { label: "Won", color: "default" as const },
  lost: { label: "Lost", color: "destructive" as const },
};

export default function DealDetail() {
  const { id } = useParams();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [activityDialogOpen, setActivityDialogOpen] = React.useState(false);
  const [itemDialogOpen, setItemDialogOpen] = React.useState(false);

  const { data: dealDetails, isLoading } = useQuery<DealDetails>({
    queryKey: ["/api/deals", id],
    enabled: !!id,
  });

  const activityForm = useForm<ActivityFormData>({
    resolver: zodResolver(activityFormSchema),
    defaultValues: {
      activityType: "note",
      subject: "",
      description: "",
      activityDate: new Date().toISOString().split("T")[0],
    },
  });

  const itemForm = useForm<ItemFormData>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: {
      itemName: "",
      description: "",
      quantity: "1",
      unitPrice: "0",
    },
  });

  const convertToEstimateMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/deals/${id}/convert-to-estimate`, {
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

  const createActivityMutation = useMutation({
    mutationFn: async (data: ActivityFormData) => {
      const res = await fetch(`/api/deals/${id}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create activity");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals", id] });
      toast({
        title: "Activity added",
        description: "Activity has been added successfully.",
      });
      setActivityDialogOpen(false);
      activityForm.reset();
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to add activity. Please try again.",
      });
    },
  });

  const createItemMutation = useMutation({
    mutationFn: async (data: ItemFormData) => {
      const quantity = parseFloat(data.quantity);
      const unitPrice = parseFloat(data.unitPrice);
      const amount = (quantity * unitPrice).toFixed(2);

      const res = await fetch(`/api/deals/${id}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...data, amount }),
      });
      if (!res.ok) throw new Error("Failed to create item");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals", id] });
      toast({
        title: "Item added",
        description: "Item has been added successfully.",
      });
      setItemDialogOpen(false);
      itemForm.reset();
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to add item. Please try again.",
      });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const res = await fetch(`/api/deals/items/${itemId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete item");
      return res.ok;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals", id] });
      toast({
        title: "Item deleted",
        description: "Item has been deleted successfully.",
      });
    },
    onError: () => {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete item. Please try again.",
      });
    },
  });

  const updateStageMutation = useMutation({
    mutationFn: async (stage: DealStage) => {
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
      queryClient.invalidateQueries({ queryKey: ["/api/deals", id] });
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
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

  const onActivitySubmit = (data: ActivityFormData) => {
    createActivityMutation.mutate(data);
  };

  const onItemSubmit = (data: ItemFormData) => {
    createItemMutation.mutate(data);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!dealDetails) {
    return (
      <div className="p-6">
        <p>Deal not found</p>
      </div>
    );
  }

  const { deal, client, activities, items } = dealDetails;
  const totalValue = items.reduce((sum, item) => sum + parseFloat(item.amount), 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/deals")} data-testid="button-back">
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight">{deal.dealName}</h1>
          <p className="text-muted-foreground mt-1">
            {client?.name} • Created {new Date(deal.createdAt).toLocaleDateString()}
          </p>
        </div>
        <div className="flex gap-2">
          <Select
            value={deal.stage}
            onValueChange={(value) => updateStageMutation.mutate(value as DealStage)}
          >
            <SelectTrigger className="w-40" data-testid="select-stage">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="lead">Lead</SelectItem>
              <SelectItem value="qualified">Qualified</SelectItem>
              <SelectItem value="proposal">Proposal</SelectItem>
              <SelectItem value="negotiation">Negotiation</SelectItem>
              <SelectItem value="won">Won</SelectItem>
              <SelectItem value="lost">Lost</SelectItem>
            </SelectContent>
          </Select>
          {deal.stage !== "won" && deal.stage !== "lost" && (
            <Button
              onClick={() => convertToEstimateMutation.mutate()}
              disabled={convertToEstimateMutation.isPending}
              data-testid="button-convert-estimate"
            >
              <FileText className="w-4 h-4 mr-2" />
              Convert to Estimate
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Deal Value</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${parseFloat(deal.dealValue).toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Probability</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{deal.probability}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">Expected Close</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {deal.expectedCloseDate
                ? new Date(deal.expectedCloseDate).toLocaleDateString()
                : "Not set"}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle>Deal Information</CardTitle>
            <Badge variant={stageConfig[deal.stage].color}>{stageConfig[deal.stage].label}</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {deal.source && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Source</div>
                <div>{deal.source}</div>
              </div>
            )}
            {deal.description && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Description</div>
                <div>{deal.description}</div>
              </div>
            )}
            {deal.notes && (
              <div>
                <div className="text-sm font-medium text-muted-foreground">Notes</div>
                <div className="whitespace-pre-wrap">{deal.notes}</div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Client Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {client ? (
              <>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Name</div>
                  <div>{client.name}</div>
                </div>
                <div>
                  <div className="text-sm font-medium text-muted-foreground">Email</div>
                  <div>{client.email}</div>
                </div>
              </>
            ) : (
              <p className="text-muted-foreground">No client information available</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Deal Items</CardTitle>
          <Button
            size="sm"
            onClick={() => setItemDialogOpen(true)}
            data-testid="button-add-item"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Item
          </Button>
        </CardHeader>
        <CardContent>
          {items.length > 0 ? (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="w-20"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-medium">{item.itemName}</TableCell>
                      <TableCell>{item.description || "-"}</TableCell>
                      <TableCell className="text-right">{parseFloat(item.quantity).toFixed(2)}</TableCell>
                      <TableCell className="text-right">${parseFloat(item.unitPrice).toFixed(2)}</TableCell>
                      <TableCell className="text-right">${parseFloat(item.amount).toFixed(2)}</TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => deleteItemMutation.mutate(item.id)}
                          disabled={deleteItemMutation.isPending}
                          data-testid={`button-delete-item-${item.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell colSpan={4} className="text-right font-semibold">Total</TableCell>
                    <TableCell className="text-right font-semibold">
                      ${totalValue.toFixed(2)}
                    </TableCell>
                    <TableCell></TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </>
          ) : (
            <p className="text-muted-foreground text-center py-8">
              No items added yet. Click "Add Item" to get started.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Activity Timeline</CardTitle>
          <Button
            size="sm"
            onClick={() => setActivityDialogOpen(true)}
            data-testid="button-add-activity"
          >
            <Plus className="w-4 h-4 mr-2" />
            Log Activity
          </Button>
        </CardHeader>
        <CardContent>
          {activities.length > 0 ? (
            <div className="space-y-4">
              {activities.map((activity) => (
                <div key={activity.id} className="border-l-2 border-primary pl-4 pb-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="secondary">{activity.activityType}</Badge>
                    <span className="text-sm text-muted-foreground">
                      {new Date(activity.activityDate).toLocaleDateString()}
                    </span>
                  </div>
                  <div className="font-semibold">{activity.subject}</div>
                  {activity.description && (
                    <div className="text-sm text-muted-foreground mt-1">{activity.description}</div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-muted-foreground text-center py-8">
              No activities logged yet. Click "Log Activity" to add one.
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog open={activityDialogOpen} onOpenChange={setActivityDialogOpen}>
        <DialogContent data-testid="dialog-add-activity">
          <DialogHeader>
            <DialogTitle>Log Activity</DialogTitle>
            <DialogDescription>Record an interaction or note for this deal</DialogDescription>
          </DialogHeader>
          <form onSubmit={activityForm.handleSubmit(onActivitySubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="activityType">Activity Type *</Label>
                <Select
                  value={activityForm.watch("activityType")}
                  onValueChange={(value) =>
                    activityForm.setValue("activityType", value as ActivityType)
                  }
                >
                  <SelectTrigger data-testid="select-activity-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="call">Call</SelectItem>
                    <SelectItem value="email">Email</SelectItem>
                    <SelectItem value="meeting">Meeting</SelectItem>
                    <SelectItem value="note">Note</SelectItem>
                    <SelectItem value="task">Task</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="activityDate">Date *</Label>
                <Input
                  id="activityDate"
                  type="date"
                  {...activityForm.register("activityDate")}
                  data-testid="input-activity-date"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="subject">Subject *</Label>
              <Input
                id="subject"
                {...activityForm.register("subject")}
                placeholder="Brief summary of the activity"
                data-testid="input-subject"
              />
              {activityForm.formState.errors.subject && (
                <p className="text-sm text-destructive">
                  {activityForm.formState.errors.subject.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                {...activityForm.register("description")}
                placeholder="Detailed notes..."
                rows={4}
                data-testid="textarea-activity-description"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setActivityDialogOpen(false)}
                data-testid="button-cancel-activity"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createActivityMutation.isPending}
                data-testid="button-submit-activity"
              >
                {createActivityMutation.isPending ? "Adding..." : "Log Activity"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={itemDialogOpen} onOpenChange={setItemDialogOpen}>
        <DialogContent data-testid="dialog-add-item">
          <DialogHeader>
            <DialogTitle>Add Deal Item</DialogTitle>
            <DialogDescription>Add a product or service to this deal</DialogDescription>
          </DialogHeader>
          <form onSubmit={itemForm.handleSubmit(onItemSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="itemName">Item Name *</Label>
              <Input
                id="itemName"
                {...itemForm.register("itemName")}
                placeholder="Product or service name"
                data-testid="input-item-name"
              />
              {itemForm.formState.errors.itemName && (
                <p className="text-sm text-destructive">
                  {itemForm.formState.errors.itemName.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                {...itemForm.register("description")}
                placeholder="Brief description..."
                rows={2}
                data-testid="textarea-item-description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="quantity">Quantity *</Label>
                <Input
                  id="quantity"
                  type="number"
                  step="0.01"
                  {...itemForm.register("quantity")}
                  data-testid="input-quantity"
                />
                {itemForm.formState.errors.quantity && (
                  <p className="text-sm text-destructive">
                    {itemForm.formState.errors.quantity.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="unitPrice">Unit Price ($) *</Label>
                <Input
                  id="unitPrice"
                  type="number"
                  step="0.01"
                  {...itemForm.register("unitPrice")}
                  data-testid="input-unit-price"
                />
                {itemForm.formState.errors.unitPrice && (
                  <p className="text-sm text-destructive">
                    {itemForm.formState.errors.unitPrice.message}
                  </p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setItemDialogOpen(false)}
                data-testid="button-cancel-item"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createItemMutation.isPending}
                data-testid="button-submit-item"
              >
                {createItemMutation.isPending ? "Adding..." : "Add Item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
