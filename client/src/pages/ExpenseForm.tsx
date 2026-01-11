import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { useCurrency } from "@/hooks/use-currency";
import type { InsertExpense } from "@shared/schema";

export default function ExpenseForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const expenseId = params.id;
  const isEditMode = !!expenseId;

  const { baseCurrency, currencyOptions, isLoading: isCurrencyLoading } = useCurrency();

  const [formData, setFormData] = useState<any>({
    category: "",
    vendor: "",
    amount: "0.00",
    currency: "",
    exchangeRate: "1",
    expenseDate: new Date(),
    description: "",
    billNumber: "",
    attachment: "",
  });

  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (!isCurrencyLoading && baseCurrency && !initialized && !isEditMode) {
      setFormData((prev: any) => ({ ...prev, currency: baseCurrency }));
      setInitialized(true);
    }
  }, [baseCurrency, initialized, isEditMode, isCurrencyLoading]);

  const { data: existingExpense } = useQuery<any>({
    queryKey: ["/api/expenses", expenseId],
    enabled: isEditMode,
  });

  useEffect(() => {
    if (existingExpense && isEditMode) {
      setFormData({
        category: existingExpense.category,
        vendor: existingExpense.vendor,
        amount: existingExpense.amount,
        currency: existingExpense.currency || baseCurrency,
        exchangeRate: existingExpense.exchangeRate || "1",
        expenseDate: new Date(existingExpense.expenseDate),
        description: existingExpense.description || "",
        billNumber: existingExpense.billNumber || "",
        attachment: existingExpense.attachment || "",
      });
      setInitialized(true);
    }
  }, [existingExpense, isEditMode, baseCurrency]);

  const saveExpenseMutation = useMutation({
    mutationFn: async (data: InsertExpense) => {
      if (isEditMode) {
        const response = await apiRequest("PUT", `/api/expenses/${expenseId}`, data);
        return response.json();
      } else {
        const response = await apiRequest("POST", "/api/expenses", data);
        return response.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({
        title: isEditMode ? "Expense updated" : "Expense recorded",
        description: isEditMode ? "Expense has been updated successfully." : "Expense has been successfully added to your records.",
      });
      setLocation("/expenses");
    },
    onError: () => {
      toast({
        title: "Error",
        description: `Failed to ${isEditMode ? "update" : "record"} expense. Please try again.`,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveExpenseMutation.mutate(formData);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = e.target.type === "date" ? new Date(e.target.value) : e.target.value;
    setFormData({ ...formData, [e.target.name]: value });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/expenses">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold">{isEditMode ? "Edit Expense" : "Record Expense"}</h1>
          <p className="text-sm md:text-base text-muted-foreground">{isEditMode ? "Update expense details" : "Add a new business expense to your records"}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Expense Information</CardTitle>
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
                <Label htmlFor="currency">Currency</Label>
                <Select
                  value={formData.currency || baseCurrency}
                  onValueChange={(value) => setFormData({ ...formData, currency: value })}
                >
                  <SelectTrigger data-testid="select-currency">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {currencyOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {formData.currency && formData.currency !== baseCurrency && (
                <div className="space-y-2">
                  <Label htmlFor="exchangeRate">Exchange Rate (to {baseCurrency})</Label>
                  <Input
                    id="exchangeRate"
                    name="exchangeRate"
                    type="number"
                    value={formData.exchangeRate}
                    onChange={handleChange}
                    placeholder="1.00"
                    step="0.000001"
                    min="0"
                    data-testid="input-exchange-rate"
                  />
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="expenseDate">Date *</Label>
                <Input
                  id="expenseDate"
                  name="expenseDate"
                  type="date"
                  value={formData.expenseDate instanceof Date ? formData.expenseDate.toISOString().split("T")[0] : ""}
                  onChange={handleChange}
                  required
                  data-testid="input-expense-date"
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
              <Label htmlFor="description">Description *</Label>
              <Textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="Creative Cloud subscription for January"
                rows={3}
                required
                data-testid="input-description"
              />
            </div>

            <div className="flex justify-end gap-3 pt-6 border-t">
              <Link href="/expenses">
                <Button variant="outline" type="button" data-testid="button-cancel">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={saveExpenseMutation.isPending} data-testid="button-submit">
                {saveExpenseMutation.isPending ? "Recording..." : "Record Expense"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
