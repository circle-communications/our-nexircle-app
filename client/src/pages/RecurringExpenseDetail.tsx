import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText, Edit, Repeat, Calendar, DollarSign } from "lucide-react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";

interface RecurringExpense {
  id: string;
  recurringNumber: string;
  category: string;
  vendor: string;
  amount: string;
  frequency: string;
  startDate: string;
  endDate: string | null;
  nextExpenseDate: string;
  isActive: boolean;
  description: string | null;
  billNumber: string | null;
}

const frequencyLabels: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  biweekly: "Bi-weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

export default function RecurringExpenseDetail() {
  const params = useParams();

  const { data: recurringExpense, isLoading } = useQuery<RecurringExpense>({
    queryKey: ["/api/recurring-expenses", params.id],
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!recurringExpense) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <FileText className="h-16 w-16 text-muted-foreground" />
        <p className="text-lg text-muted-foreground">Recurring expense not found</p>
        <Link href="/recurring-expenses">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Recurring Expenses
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Link href="/recurring-expenses">
            <Button variant="outline" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Recurring Expense Details</h1>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-sm md:text-base text-muted-foreground">{recurringExpense.recurringNumber}</p>
              <Badge variant={recurringExpense.isActive ? "default" : "secondary"} data-testid="badge-status">
                {recurringExpense.isActive ? "Active" : "Paused"}
              </Badge>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/recurring-expenses/${params.id}/edit`}>
            <Button data-testid="button-edit">
              <Edit className="mr-2 h-4 w-4" />
              Edit
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Repeat className="h-5 w-5" />
              Recurring Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <p className="text-sm text-muted-foreground">Amount</p>
                <p className="text-2xl font-bold">{currencySymbol}{parseFloat(recurringExpense.amount).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Frequency</p>
                <Badge variant="outline">{frequencyLabels[recurringExpense.frequency] || recurringExpense.frequency}</Badge>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Category</p>
                <Badge variant="outline">{recurringExpense.category}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Start Date</p>
              <p className="font-medium">{new Date(recurringExpense.startDate).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Next Expense Date</p>
              <p className="font-medium">{new Date(recurringExpense.nextExpenseDate).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">End Date</p>
              <p className="font-medium">
                {recurringExpense.endDate ? new Date(recurringExpense.endDate).toLocaleDateString() : "No end date"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            Vendor Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Vendor</p>
              <p className="font-medium">{recurringExpense.vendor}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Bill Number</p>
              <p className="font-medium">{recurringExpense.billNumber || "—"}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {recurringExpense.description && (
        <Card>
          <CardHeader>
            <CardTitle>Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{recurringExpense.description}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
