import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, TrendingUp, TrendingDown, Loader2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

interface AnalyticsData {
  summary: {
    totalRevenue: string;
    totalExpenses: string;
    netProfit: string;
  };
  topClients: Array<{
    clientId: string;
    clientName: string;
    revenue: string;
  }>;
  expenseBreakdown: Array<{
    category: string;
    totalAmount: string;
  }>;
}

export default function Reports() {
  const { data: analytics, isLoading } = useQuery<AnalyticsData>({
    queryKey: ["/api/reports/analytics"],
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[500px]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!analytics) {
    return null;
  }

  const totalRevenue = parseFloat(analytics.summary.totalRevenue);
  const totalExpenses = parseFloat(analytics.summary.totalExpenses);
  const netProfit = parseFloat(analytics.summary.netProfit);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Reports & Analytics</h1>
          <p className="text-muted-foreground">Business insights and financial overview</p>
        </div>
        <Button data-testid="button-export-report">
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-muted-foreground">Total Revenue</p>
              <TrendingUp className="w-5 h-5 text-status-online" />
            </div>
            <div className="text-3xl font-bold" data-testid="text-total-revenue">
              ${totalRevenue.toLocaleString()}
            </div>
            <p className="text-sm text-muted-foreground mt-2">From paid invoices</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-muted-foreground">Total Expenses</p>
              <TrendingDown className="w-5 h-5 text-destructive" />
            </div>
            <div className="text-3xl font-bold" data-testid="text-total-expenses">
              ${totalExpenses.toLocaleString()}
            </div>
            <p className="text-sm text-muted-foreground mt-2">All recorded expenses</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-muted-foreground">Net Profit</p>
              {netProfit >= 0 ? (
                <TrendingUp className="w-5 h-5 text-status-online" />
              ) : (
                <TrendingDown className="w-5 h-5 text-destructive" />
              )}
            </div>
            <div
              className={`text-3xl font-bold ${
                netProfit >= 0 ? "text-status-online" : "text-destructive"
              }`}
              data-testid="text-net-profit"
            >
              {netProfit >= 0 ? "$" : "-$"}{Math.abs(netProfit).toLocaleString()}
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              Revenue minus expenses
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Top Clients by Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            {analytics.topClients.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No revenue data available yet. Create paid invoices to see top clients.
              </p>
            ) : (
              <div className="space-y-4">
                {analytics.topClients.map((client, index) => (
                  <div key={client.clientId} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-sm font-semibold">
                        {index + 1}
                      </div>
                      <span className="font-medium" data-testid={`text-client-name-${index}`}>
                        {client.clientName}
                      </span>
                    </div>
                    <span className="font-semibold" data-testid={`text-client-revenue-${index}`}>
                      ${parseFloat(client.revenue).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Expenses by Category</CardTitle>
          </CardHeader>
          <CardContent>
            {analytics.expenseBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No expense data available yet. Record expenses to see breakdown.
              </p>
            ) : (
              <div className="space-y-4">
                {analytics.expenseBreakdown.map((item) => {
                  const percentage = totalExpenses > 0
                    ? (parseFloat(item.totalAmount) / totalExpenses) * 100
                    : 0;
                  
                  return (
                    <div key={item.category}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium" data-testid={`text-category-${item.category}`}>
                          {item.category}
                        </span>
                        <span className="text-sm font-semibold" data-testid={`text-category-amount-${item.category}`}>
                          ${parseFloat(item.totalAmount).toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-destructive"
                          style={{
                            width: `${percentage}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
