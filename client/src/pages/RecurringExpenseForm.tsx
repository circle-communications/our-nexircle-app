import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { InsertRecurringExpense } from "@shared/schema";

export default function RecurringExpenseForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const recurringExpenseId = params.id;
  const isEditMode = !!recurringExpenseId;

  const [formData, setFormData] = useState<InsertRecurringExpense>({
    category: "",
    vendor: "",
    amount: "0.00",
    frequency: "monthly",
    startDate: new Date(),
    endDate: undefined,
    nextExpenseDate: new Date(),
    isActive: true,
    description: "",
    billNumber: "",
  });

  const { data: existingRecurringExpense } = useQuery<any>({
    queryKey: ["/api/recurring-expenses", recurringExpenseId],
    enabled: isEditMode,
  });

  useEffect(() => {
    if (existingRecurringExpense && isEditMode) {
      setFormData({
        category: existingRecurringExpense.category,
        vendor: existingRecurringExpense.vendor,
        amount: existingRecurringExpense.amount,
        frequency: existingRecurringExpense.frequency,
        startDate: new Date(existingRecurringExpense.startDate),
        endDate: existingRecurringExpense.endDate ? new Date(existingRecurringExpense.endDate) : undefined,
        nextExpenseDate: new Date(existingRecurringExpense.nextExpenseDate),
        isActive: existingRecurringExpense.isActive,
        description: existingRecurringExpense.description || "",
        billNumber: existingRecurringExpense.billNumber || "",
      });
    }
  }, [existingRecurringExpense, isEditMode]);

  const saveRecurringExpenseMutation = useMutation({
    mutationFn: async (data: InsertRecurringExpense) => {
      if (isEditMode) {
        const response = await apiRequest("PUT", `/api/recurring-expenses/${recurringExpenseId}`, data);
        return response.json();
      } else {
        const response = await fetch("/api/recurring-expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error("Failed to create recurring expense");
        return response.json();
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-expenses"] });
      toast({
        title: isEditMode ? "Recurring expense updated" : "Recurring expense created",
        description: `Recurring expense ${data.recurringNumber} has been ${isEditMode ? "updated" : "created"} successfully.`,
      });
      setLocation("/recurring-expenses");
    },
    onError: () => {
      toast({
        title: "Error",
        description: `Failed to ${isEditMode ? "update" : "create"} recurring expense. Please try again.`,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveRecurringExpenseMutation.mutate(formData);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.type === "date" ? new Date(e.target.value) : e.target.value;
    setFormData({ ...formData, [e.target.name]: value });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/recurring-expenses">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-semibold">{isEditMode ? "Edit Recurring Expense" : "Create Recurring Expense"}</h1>
          <p className="text-muted-foreground">{isEditMode ? "Update recurring expense details" : "Set up a new recurring expense"}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Recurring Expense Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Category *</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData({ ...formData, category: value })}
                >
                  <SelectTrigger data-testid="select-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="software">Software & Subscriptions</SelectItem>
                    <SelectItem value="office">Office Supplies</SelectItem>
                    <SelectItem value="marketing">Marketing & Advertising</SelectItem>
                    <SelectItem value="utilities">Utilities</SelectItem>
                    <SelectItem value="travel">Travel & Transportation</SelectItem>
                    <SelectItem value="equipment">Equipment</SelectItem>
                    <SelectItem value="professional">Professional Services</SelectItem>
                    <SelectItem value="rent">Rent & Lease</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="vendor">Vendor / Supplier *</Label>
                <Input
                  id="vendor"
                  name="vendor"
                  value={formData.vendor}
                  onChange={handleChange}
                  placeholder="Adobe Inc"
                  required
                  data-testid="input-vendor"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="amount">Amount *</Label>
                <Input
                  id="amount"
                  name="amount"
                  type="number"
                  value={formData.amount}
                  onChange={handleChange}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                  required
                  data-testid="input-amount"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="frequency">Frequency *</Label>
                <Select
                  value={formData.frequency}
                  onValueChange={(value: any) => setFormData({ ...formData, frequency: value })}
                >
                  <SelectTrigger data-testid="select-frequency">
                    <SelectValue placeholder="Select frequency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">Daily</SelectItem>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="biweekly">Bi-weekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="startDate">Start Date *</Label>
                <Input
                  id="startDate"
                  name="startDate"
                  type="date"
                  value={formData.startDate instanceof Date ? formData.startDate.toISOString().split("T")[0] : ""}
                  onChange={handleChange}
                  required
                  data-testid="input-start-date"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="nextExpenseDate">Next Expense Date *</Label>
                <Input
                  id="nextExpenseDate"
                  name="nextExpenseDate"
                  type="date"
                  value={formData.nextExpenseDate instanceof Date ? formData.nextExpenseDate.toISOString().split("T")[0] : ""}
                  onChange={handleChange}
                  required
                  data-testid="input-next-expense-date"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endDate">End Date (Optional)</Label>
                <Input
                  id="endDate"
                  name="endDate"
                  type="date"
                  value={formData.endDate instanceof Date ? formData.endDate.toISOString().split("T")[0] : ""}
                  onChange={(e) => setFormData({ ...formData, endDate: e.target.value ? new Date(e.target.value) : undefined })}
                  data-testid="input-end-date"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="billNumber">Bill / Invoice Number</Label>
              <Input
                id="billNumber"
                name="billNumber"
                value={formData.billNumber || ""}
                onChange={handleChange}
                placeholder="Receipt or invoice number"
                data-testid="input-bill-number"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                value={formData.description || ""}
                onChange={handleChange}
                placeholder="Creative Cloud subscription"
                rows={3}
                data-testid="input-description"
              />
            </div>

            <div className="flex items-center gap-3">
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                data-testid="switch-is-active"
              />
              <Label htmlFor="isActive" className="cursor-pointer">
                {formData.isActive ? "Active (expense will be generated automatically)" : "Paused (expense generation suspended)"}
              </Label>
            </div>

            <div className="flex justify-end gap-3 pt-6 border-t">
              <Link href="/recurring-expenses">
                <Button variant="outline" type="button" data-testid="button-cancel">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={saveRecurringExpenseMutation.isPending} data-testid="button-submit">
                {saveRecurringExpenseMutation.isPending ? (isEditMode ? "Updating..." : "Creating...") : (isEditMode ? "Update" : "Create")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
