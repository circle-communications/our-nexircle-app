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
  Receipt, 
  Download,
  Calendar,
  AlertCircle,
  CheckCircle2,
  TrendingUp
} from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";
import type { Invoice, Expense } from "@shared/schema";

type TaxPeriod = "q1" | "q2" | "q3" | "q4" | "annual" | "custom";

export default function TaxSummaryReport() {
  const [year, setYear] = useState(() => new Date().getFullYear().toString());
  const [period, setPeriod] = useState<TaxPeriod>("annual");
  const [startDate, setStartDate] = useState(() => `${new Date().getFullYear()}-01-01`);
  const [endDate, setEndDate] = useState(() => `${new Date().getFullYear()}-12-31`);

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

  const isLoading = loadingInvoices || loadingExpenses;

  const getPeriodDates = () => {
    const y = parseInt(year);
    switch (period) {
      case "q1":
        return { start: new Date(y, 0, 1), end: new Date(y, 2, 31) };
      case "q2":
        return { start: new Date(y, 3, 1), end: new Date(y, 5, 30) };
      case "q3":
        return { start: new Date(y, 6, 1), end: new Date(y, 8, 30) };
      case "q4":
        return { start: new Date(y, 9, 1), end: new Date(y, 11, 31) };
      case "annual":
        return { start: new Date(y, 0, 1), end: new Date(y, 11, 31) };
      case "custom":
        return { start: new Date(startDate), end: new Date(endDate) };
      default:
        return { start: new Date(), end: new Date() };
    }
  };

  const { start, end } = getPeriodDates();

  const filteredInvoices = invoices.filter(inv => {
    const date = new Date(inv.invoiceDate);
    return date >= start && date <= end;
  });

  const filteredExpenses = expenses.filter(exp => {
    const date = new Date(exp.expenseDate);
    return date >= start && date <= end;
  });

  const taxCollected = filteredInvoices.reduce((sum, inv) => 
    sum + parseFloat(inv.taxAmount || "0"), 0);

  const taxPaid = filteredExpenses.reduce((sum, exp) => 
    sum + parseFloat((exp as any).taxAmount || "0"), 0);

  const netTaxLiability = taxCollected - taxPaid;

  const invoicesByTaxRate = filteredInvoices.reduce((acc, inv) => {
    const taxRate = "Standard Rate";
    if (!acc[taxRate]) {
      acc[taxRate] = { count: 0, subtotal: 0, tax: 0 };
    }
    acc[taxRate].count++;
    acc[taxRate].subtotal += parseFloat(inv.subtotal);
    acc[taxRate].tax += parseFloat(inv.taxAmount || "0");
    return acc;
  }, {} as Record<string, { count: number; subtotal: number; tax: number }>);

  const expensesByTaxType = filteredExpenses.reduce((acc, exp) => {
    const type = exp.category || "Other";
    if (!acc[type]) {
      acc[type] = { count: 0, amount: 0, tax: 0 };
    }
    acc[type].count++;
    acc[type].amount += parseFloat(exp.amount);
    acc[type].tax += parseFloat((exp as any).taxAmount || "0");
    return acc;
  }, {} as Record<string, { count: number; amount: number; tax: number }>);

  const handleExport = () => {
    const data = {
      period: `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`,
      taxCollected,
      taxPaid,
      netTaxLiability,
      invoicesByTaxRate,
      expensesByTaxType
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tax-summary-${year}-${period}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentYears = [];
  const currentYear = new Date().getFullYear();
  for (let i = currentYear; i >= currentYear - 5; i--) {
    currentYears.push(i.toString());
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-state">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading tax data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Tax Summary Report</h1>
          <p className="text-muted-foreground">Tax collected vs owed for filing purposes</p>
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
            Tax Period
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            <div className="space-y-2">
              <Label>Year</Label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger data-testid="select-year">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {currentYears.map(y => (
                    <SelectItem key={y} value={y}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Period</Label>
              <Select value={period} onValueChange={(v) => setPeriod(v as TaxPeriod)}>
                <SelectTrigger data-testid="select-period">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="q1">Q1 (Jan-Mar)</SelectItem>
                  <SelectItem value="q2">Q2 (Apr-Jun)</SelectItem>
                  <SelectItem value="q3">Q3 (Jul-Sep)</SelectItem>
                  <SelectItem value="q4">Q4 (Oct-Dec)</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                  <SelectItem value="custom">Custom Range</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {period === "custom" && (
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

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Tax Collected</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="text-tax-collected">
              {currencySymbol}{taxCollected.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">From {filteredInvoices.length} invoices</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Tax Paid (Input Tax)</CardTitle>
            <Receipt className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600" data-testid="text-tax-paid">
              {currencySymbol}{taxPaid.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">From {filteredExpenses.length} expenses</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Net Tax Liability</CardTitle>
            {netTaxLiability >= 0 ? (
              <AlertCircle className="h-4 w-4 text-orange-500" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            )}
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${netTaxLiability >= 0 ? "text-orange-600" : "text-green-600"}`} data-testid="text-net-liability">
              {currencySymbol}{Math.abs(netTaxLiability).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              {netTaxLiability >= 0 ? "Amount owed to tax authority" : "Tax credit/refund due"}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tax Collected (Output Tax)</CardTitle>
            <CardDescription>Tax charged on sales invoices</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tax Rate</TableHead>
                  <TableHead className="text-right">Invoices</TableHead>
                  <TableHead className="text-right">Taxable Amount</TableHead>
                  <TableHead className="text-right">Tax Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(invoicesByTaxRate).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      No invoices in this period
                    </TableCell>
                  </TableRow>
                ) : (
                  Object.entries(invoicesByTaxRate).map(([rate, data]) => (
                    <TableRow key={rate}>
                      <TableCell className="font-medium">{rate}</TableCell>
                      <TableCell className="text-right">{data.count}</TableCell>
                      <TableCell className="text-right">{currencySymbol}{data.subtotal.toFixed(2)}</TableCell>
                      <TableCell className="text-right text-green-600">
                        {currencySymbol}{data.tax.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
                <TableRow className="font-bold border-t-2">
                  <TableCell colSpan={3}>Total Tax Collected</TableCell>
                  <TableCell className="text-right text-green-600">
                    {currencySymbol}{taxCollected.toFixed(2)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tax Paid (Input Tax)</CardTitle>
            <CardDescription>Tax paid on business expenses</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Count</TableHead>
                  <TableHead className="text-right">Expense Amount</TableHead>
                  <TableHead className="text-right">Tax Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {Object.entries(expensesByTaxType).length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground">
                      No expenses in this period
                    </TableCell>
                  </TableRow>
                ) : (
                  Object.entries(expensesByTaxType)
                    .sort((a, b) => b[1].tax - a[1].tax)
                    .map(([type, data]) => (
                      <TableRow key={type}>
                        <TableCell className="font-medium">{type}</TableCell>
                        <TableCell className="text-right">{data.count}</TableCell>
                        <TableCell className="text-right">{currencySymbol}{data.amount.toFixed(2)}</TableCell>
                        <TableCell className="text-right text-blue-600">
                          {currencySymbol}{data.tax.toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))
                )}
                <TableRow className="font-bold border-t-2">
                  <TableCell colSpan={3}>Total Tax Paid</TableCell>
                  <TableCell className="text-right text-blue-600">
                    {currencySymbol}{taxPaid.toFixed(2)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tax Calculation Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Output Tax (Collected from Sales)</TableCell>
                <TableCell className="text-right text-green-600">
                  {currencySymbol}{taxCollected.toFixed(2)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Less: Input Tax (Paid on Purchases)</TableCell>
                <TableCell className="text-right text-blue-600">
                  ({currencySymbol}{taxPaid.toFixed(2)})
                </TableCell>
              </TableRow>
              <TableRow className="font-bold text-lg border-t-2">
                <TableCell>
                  {netTaxLiability >= 0 ? "Tax Payable to Authority" : "Tax Refund Due"}
                </TableCell>
                <TableCell className={`text-right ${netTaxLiability >= 0 ? "text-orange-600" : "text-green-600"}`}>
                  {currencySymbol}{Math.abs(netTaxLiability).toFixed(2)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
          
          <div className="mt-4 p-4 bg-muted rounded-md">
            <p className="text-sm text-muted-foreground">
              {netTaxLiability >= 0 ? (
                <>This amount should be remitted to the tax authority by the filing deadline.</>
              ) : (
                <>You have a tax credit that may be refunded or carried forward to the next period.</>
              )}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
