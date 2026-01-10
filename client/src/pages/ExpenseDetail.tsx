import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, FileText, Edit, Download, Receipt } from "lucide-react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { getCurrencySymbol } from "@/lib/currency";

interface Expense {
  id: string;
  expenseDate: string;
  category: string;
  vendor: string;
  amount: string;
  taxAmount: string;
  total: string;
  paymentMethod: string;
  reference: string | null;
  description: string | null;
  notes: string | null;
}

export default function ExpenseDetail() {
  const params = useParams();
  const { toast } = useToast();
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  const { data: expense, isLoading } = useQuery<Expense>({
    queryKey: ["/api/expenses", params.id],
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const handleDownloadPDF = async () => {
    try {
      setIsDownloadingPDF(true);
      const response = await fetch(`/api/expenses/${params.id}/generate-pdf`, {
        method: 'POST',
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Failed to generate PDF");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `expense-${params.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "PDF Downloaded",
        description: "Expense report has been downloaded successfully.",
      });
    } catch (error) {
      console.error('Failed to download PDF:', error);
      toast({
        title: "Error",
        description: "Failed to generate PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!expense) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <FileText className="h-16 w-16 text-muted-foreground" />
        <p className="text-lg text-muted-foreground">Expense not found</p>
        <Link href="/expenses">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Expenses
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Link href="/expenses">
            <Button variant="outline" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Expense Details</h1>
            <p className="text-sm md:text-base text-muted-foreground">{expense.category}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button onClick={handleDownloadPDF} variant="outline" disabled={isDownloadingPDF} data-testid="button-download-pdf">
            {isDownloadingPDF ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Download PDF
          </Button>
          <Link href={`/expenses/${params.id}/edit`}>
            <Button data-testid="button-edit">
              <Edit className="mr-2 h-4 w-4" />
              Edit Expense
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              Expense Information
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <p className="text-sm text-muted-foreground">Amount</p>
                <p className="text-2xl font-bold">{currencySymbol}{parseFloat(expense.amount).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Tax Amount</p>
                <p className="font-medium">{currencySymbol}{parseFloat(expense.taxAmount).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="font-medium">{currencySymbol}{parseFloat(expense.total).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Date</p>
                <p className="font-medium">{new Date(expense.expenseDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Category</p>
                <Badge variant="outline">{expense.category}</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payment Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <p className="text-sm text-muted-foreground">Vendor</p>
              <p className="font-medium">{expense.vendor}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Payment Method</p>
              <Badge variant="outline">{expense.paymentMethod}</Badge>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Reference</p>
              <p className="font-medium">{expense.reference || "—"}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {expense.description && (
        <Card>
          <CardHeader>
            <CardTitle>Description</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{expense.description}</p>
          </CardContent>
        </Card>
      )}

      {expense.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{expense.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
