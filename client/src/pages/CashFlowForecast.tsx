import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
  ArrowUp,
  ArrowDown,
  Wallet
} from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";
import type { Invoice, RecurringInvoice, Payment } from "@shared/schema";

type ForecastPeriod = "3months" | "6months" | "12months";

interface MonthlyForecast {
  month: string;
  expectedIncome: number;
  recurringIncome: number;
  expectedExpenses: number;
  netCashFlow: number;
  runningBalance: number;
}

export default function CashFlowForecast() {
  const [forecastPeriod, setForecastPeriod] = useState<ForecastPeriod>("6months");
  const [startingBalance, setStartingBalance] = useState(0);

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const { data: invoices = [], isLoading: loadingInvoices } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const { data: recurringInvoices = [], isLoading: loadingRecurring } = useQuery<RecurringInvoice[]>({
    queryKey: ["/api/recurring-invoices"],
  });

  const { data: payments = [], isLoading: loadingPayments } = useQuery<Payment[]>({
    queryKey: ["/api/payments"],
  });

  const isLoading = loadingInvoices || loadingRecurring || loadingPayments;

  const getMonthsCount = () => {
    switch (forecastPeriod) {
      case "3months": return 3;
      case "6months": return 6;
      case "12months": return 12;
      default: return 6;
    }
  };

  const generateForecast = (): MonthlyForecast[] => {
    const months = getMonthsCount();
    const forecast: MonthlyForecast[] = [];
    const now = new Date();
    let runningBalance = startingBalance;

    const unpaidInvoices = invoices.filter(inv => 
      inv.status === "sent" || inv.status === "overdue" || inv.status === "partially_paid"
    );

    const activeRecurring = recurringInvoices.filter(r => (r as any).status === "active");

    for (let i = 0; i < months; i++) {
      const monthDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const monthName = monthDate.toLocaleDateString("en-US", { month: "short", year: "numeric" });
      
      let expectedIncome = 0;
      if (i === 0) {
        expectedIncome = unpaidInvoices.reduce((sum, inv) => {
          const dueDate = new Date(inv.dueDate);
          if (dueDate.getMonth() === monthDate.getMonth() && dueDate.getFullYear() === monthDate.getFullYear()) {
            return sum + parseFloat(inv.amountDue);
          }
          return sum;
        }, 0);
      } else if (i === 1) {
        expectedIncome = unpaidInvoices.reduce((sum, inv) => {
          const dueDate = new Date(inv.dueDate);
          if (dueDate > monthDate) {
            return sum + parseFloat(inv.amountDue) * 0.8;
          }
          return sum;
        }, 0);
      }

      const recurringIncome = activeRecurring.reduce((sum, rec) => {
        const frequency = rec.frequency;
        let monthlyAmount = parseFloat(rec.total);
        
        if (frequency === "yearly") monthlyAmount /= 12;
        else if (frequency === "quarterly") monthlyAmount /= 3;
        else if (frequency === "weekly") monthlyAmount *= 4;
        else if (frequency === "bi_weekly") monthlyAmount *= 2;
        
        return sum + monthlyAmount;
      }, 0);

      const averageMonthlyExpenses = 0;

      const netCashFlow = expectedIncome + recurringIncome - averageMonthlyExpenses;
      runningBalance += netCashFlow;

      forecast.push({
        month: monthName,
        expectedIncome,
        recurringIncome,
        expectedExpenses: averageMonthlyExpenses,
        netCashFlow,
        runningBalance
      });
    }

    return forecast;
  };

  const forecast = generateForecast();
  
  const totalExpectedIncome = forecast.reduce((sum, f) => sum + f.expectedIncome + f.recurringIncome, 0);
  const totalExpectedExpenses = forecast.reduce((sum, f) => sum + f.expectedExpenses, 0);
  const totalNetCashFlow = totalExpectedIncome - totalExpectedExpenses;
  const endingBalance = forecast[forecast.length - 1]?.runningBalance || startingBalance;

  const handleExport = () => {
    const data = {
      period: forecastPeriod,
      startingBalance,
      forecast,
      summary: {
        totalExpectedIncome,
        totalExpectedExpenses,
        totalNetCashFlow,
        endingBalance
      }
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cash-flow-forecast-${forecastPeriod}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="loading-state">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading forecast data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Cash Flow Forecast</h1>
          <p className="text-muted-foreground">Predict future cash flow based on recurring invoices</p>
        </div>
        <Button onClick={handleExport} data-testid="button-export">
          <Download className="w-4 h-4 mr-2" />
          Export Forecast
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Forecast Settings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">Forecast Period</label>
              <Select value={forecastPeriod} onValueChange={(v) => setForecastPeriod(v as ForecastPeriod)}>
                <SelectTrigger data-testid="select-forecast-period">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3months">3 Months</SelectItem>
                  <SelectItem value="6months">6 Months</SelectItem>
                  <SelectItem value="12months">12 Months</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Current Cash Balance</label>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">{currencySymbol}</span>
                <input
                  type="number"
                  value={startingBalance}
                  onChange={(e) => setStartingBalance(parseFloat(e.target.value) || 0)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors"
                  data-testid="input-starting-balance"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Expected Income</CardTitle>
            <ArrowUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="text-expected-income">
              {currencySymbol}{totalExpectedIncome.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">Next {getMonthsCount()} months</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Expected Expenses</CardTitle>
            <ArrowDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600" data-testid="text-expected-expenses">
              {currencySymbol}{totalExpectedExpenses.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">Next {getMonthsCount()} months</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Net Cash Flow</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totalNetCashFlow >= 0 ? "text-green-600" : "text-red-600"}`} data-testid="text-net-cash-flow">
              {currencySymbol}{totalNetCashFlow.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">Projected change</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Ending Balance</CardTitle>
            <Wallet className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${endingBalance >= 0 ? "text-blue-600" : "text-red-600"}`} data-testid="text-ending-balance">
              {currencySymbol}{endingBalance.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">Projected ending</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Monthly Forecast</CardTitle>
          <CardDescription>Projected cash flow by month</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Expected Income</TableHead>
                <TableHead className="text-right">Recurring Income</TableHead>
                <TableHead className="text-right">Expenses</TableHead>
                <TableHead className="text-right">Net Cash Flow</TableHead>
                <TableHead className="text-right">Running Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="bg-muted/50">
                <TableCell className="font-medium">Starting Balance</TableCell>
                <TableCell colSpan={4}></TableCell>
                <TableCell className="text-right font-medium">
                  {currencySymbol}{startingBalance.toFixed(2)}
                </TableCell>
              </TableRow>
              {forecast.map((month, index) => (
                <TableRow key={month.month} data-testid={`row-month-${index}`}>
                  <TableCell className="font-medium">{month.month}</TableCell>
                  <TableCell className="text-right text-green-600">
                    {currencySymbol}{month.expectedIncome.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right text-green-600">
                    {currencySymbol}{month.recurringIncome.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right text-red-600">
                    ({currencySymbol}{month.expectedExpenses.toFixed(2)})
                  </TableCell>
                  <TableCell className={`text-right font-medium ${month.netCashFlow >= 0 ? "text-green-600" : "text-red-600"}`}>
                    {month.netCashFlow >= 0 ? "+" : ""}{currencySymbol}{month.netCashFlow.toFixed(2)}
                  </TableCell>
                  <TableCell className={`text-right font-medium ${month.runningBalance >= 0 ? "text-blue-600" : "text-red-600"}`}>
                    {currencySymbol}{month.runningBalance.toFixed(2)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recurring Income Sources</CardTitle>
          <CardDescription>Active recurring invoices contributing to forecast</CardDescription>
        </CardHeader>
        <CardContent>
          {recurringInvoices.filter(r => (r as any).status === "active").length === 0 ? (
            <p className="text-center py-4 text-muted-foreground">
              No active recurring invoices
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Frequency</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Monthly Equivalent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recurringInvoices
                  .filter(r => (r as any).status === "active")
                  .map((recurring) => {
                    const monthlyAmount = (() => {
                      const total = parseFloat(recurring.total);
                      switch (recurring.frequency) {
                        case "yearly": return total / 12;
                        case "quarterly": return total / 3;
                        case "weekly": return total * 4;
                        case "bi_weekly": return total * 2;
                        default: return total;
                      }
                    })();
                    
                    return (
                      <TableRow key={recurring.id}>
                        <TableCell className="font-medium">{recurring.clientId}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {recurring.frequency}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          {currencySymbol}{parseFloat(recurring.total).toFixed(2)}
                        </TableCell>
                        <TableCell className="text-right text-green-600">
                          {currencySymbol}{monthlyAmount.toFixed(2)}/mo
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
