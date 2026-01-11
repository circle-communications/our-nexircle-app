import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useQuery } from "@tanstack/react-query";
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Download,
  Calendar,
  FileText
} from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";
import type { Invoice, Expense, Payment } from "@shared/schema";

type DateRange = "this_month" | "last_month" | "this_quarter" | "last_quarter" | "this_year" | "last_year" | "custom";

export default function ProfitLossStatement() {
  const [dateRange, setDateRange] = useState<DateRange>("this_month");
  const [startDate, setStartDate] = useState(() => {
    const date = new Date();
    date.setDate(1);
    return date.toISOString().split("T")[0];
  });
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split("T")[0]);

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const { data: invoices = [], isLoading: loadingInvoices } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: expenses = [], isLoading: loadingExpenses } = useQuery<Expense[]>({
    queryKey: ["/api/expenses"],
  });

  const { data: payments = [], isLoading: loadingPayments } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
  });

  const isLoading = loadingInvoices || loadingExpenses || loadingPayments;

  const getDateRangeValues = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    
    switch (dateRange) {
      case "this_month":
        return {
          start: new Date(year, month, 1),
          end: new Date(year, month + 1, 0)
        };
      case "last_month":
        return {
          start: new Date(year, month - 1, 1),
          end: new Date(year, month, 0)
        };
      case "this_quarter":
        const qStart = Math.floor(month / 3) * 3;
        return {
          start: new Date(year, qStart, 1),
          end: new Date(year, qStart + 3, 0)
        };
      case "last_quarter":
        const lqStart = Math.floor(month / 3) * 3 - 3;
        return {
          start: new Date(year, lqStart, 1),
          end: new Date(year, lqStart + 3, 0)
        };
      case "this_year":
        return {
          start: new Date(year, 0, 1),
          end: new Date(year, 11, 31)
        };
      case "last_year":
        return {
          start: new Date(year - 1, 0, 1),
          end: new Date(year - 1, 11, 31)
        };
      case "custom":
        return {
          start: new Date(startDate),
          end: new Date(endDate)
        };
      default:
        return { start: new Date(), end: new Date() };
    }
  };

  const { start, end } = getDateRangeValues();

  const filteredInvoices = invoices.filter(inv => {
    const date = new Date(inv.invoiceDate);
    return date >= start && date <= end && inv.status === "paid";
  });

  const filteredExpenses = expenses.filter(exp => {
    const date = new Date(exp.expenseDate);
    return date >= start && date <= end;
  });

  const filteredPayments = payments.filter(pay => {
    const date = new Date(pay.paymentDate);
    return date >= start && date <= end;
  });

  const totalRevenue = filteredPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
  
  const expensesByCategory = filteredExpenses.reduce((acc, exp) => {
    const category = exp.category || "Uncategorized";
    acc[category] = (acc[category] || 0) + parseFloat(exp.amount);
    return acc;
  }, {} as Record<string, number>);

  const totalExpenses = filteredExpenses.reduce((sum, e) => sum + parseFloat(e.amount), 0);
  const grossProfit = totalRevenue;
  const netProfit = grossProfit - totalExpenses;
  const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

  const handleExport = () => {
    const data = {
      period: `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`,
      revenue: totalRevenue,
      expenses: totalExpenses,
      netProfit,
      expensesByCategory
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `profit-loss-${start.toISOString().split("T")[0]}-${end.toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-state">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading financial data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Profit & Loss Statement</h1>
          <p className="text-muted-foreground">Track revenue and expenses over time</p>
        </div>
        <Button onClick={handleExport} data-testid="button-export">
          <Download className="w-4 h-4 mr-2" />
          Export Report
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Report Period
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <Label>Date Range</Label>
              <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRange)}>
                <SelectTrigger data-testid="select-date-range">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="this_month">This Month</SelectItem>
                  <SelectItem value="last_month">Last Month</SelectItem>
                  <SelectItem value="this_quarter">This Quarter</SelectItem>
                  <SelectItem value="last_quarter">Last Quarter</SelectItem>
                  <SelectItem value="this_year">This Year</SelectItem>
                  <SelectItem value="last_year">Last Year</SelectItem>
                  <SelectItem value="custom">Custom Range</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {dateRange === "custom" && (
              <>
                <div className="space-y-2">
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    data-testid="input-start-date"
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Date</Label>
                  <Input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    data-testid="input-end-date"
                  />
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="text-total-revenue">
              {currencySymbol}{totalRevenue.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">{filteredPayments.length} payments received</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600" data-testid="text-total-expenses">
              {currencySymbol}{totalExpenses.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">{filteredExpenses.length} expenses</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Net Profit</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${netProfit >= 0 ? "text-green-600" : "text-red-600"}`} data-testid="text-net-profit">
              {currencySymbol}{netProfit.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              {netProfit >= 0 ? "Profit" : "Loss"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Profit Margin</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${profitMargin >= 0 ? "text-green-600" : "text-red-600"}`} data-testid="text-profit-margin">
              {profitMargin.toFixed(1)}%
            </div>
            <p className="text-xs text-muted-foreground">Of total revenue</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Revenue</CardTitle>
            <CardDescription>Income from paid invoices</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell className="font-medium">Invoice Payments</TableCell>
                  <TableCell className="text-right text-green-600">
                    {currencySymbol}{totalRevenue.toFixed(2)}
                  </TableCell>
                </TableRow>
                <TableRow className="font-bold border-t-2">
                  <TableCell>Total Revenue</TableCell>
                  <TableCell className="text-right text-green-600">
                    {currencySymbol}{totalRevenue.toFixed(2)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Expenses by Category</CardTitle>
            <CardDescription>Breakdown of business expenses</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(expensesByCategory).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={2} className="text-center text-muted-foreground">
                      No expenses in this period
                    </TableCell>
                  </TableRow>
                ) : (
                  Object.entries(expensesByCategory)
                    .sort((a, b) => b[1] - a[1])
                    .map(([category, amount]) => (
                      <TableRow key={category}>
                        <TableCell className="font-medium">{category}</TableCell>
                        <TableCell className="text-right text-red-600">
                          {currencySymbol}{amount.toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))
                )}
                <TableRow className="font-bold border-t-2">
                  <TableCell>Total Expenses</TableCell>
                  <TableCell className="text-right text-red-600">
                    {currencySymbol}{totalExpenses.toFixed(2)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Gross Revenue</TableCell>
                <TableCell className="text-right text-green-600">
                  {currencySymbol}{grossProfit.toFixed(2)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Less: Operating Expenses</TableCell>
                <TableCell className="text-right text-red-600">
                  ({currencySymbol}{totalExpenses.toFixed(2)})
                </TableCell>
              </TableRow>
              <TableRow className="font-bold text-lg border-t-2">
                <TableCell>Net Profit / (Loss)</TableCell>
                <TableCell className={`text-right ${netProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {currencySymbol}{netProfit.toFixed(2)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
