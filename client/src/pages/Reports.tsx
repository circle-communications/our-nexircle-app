import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Download, TrendingUp, TrendingDown } from "lucide-react";

export default function Reports() {
  //todo: remove mock functionality
  const summaryData = {
    totalRevenue: 45231,
    totalExpenses: 12450,
    netProfit: 32781,
    topClients: [
      { name: "Acme Corporation", revenue: 15000 },
      { name: "Tech Solutions Inc", revenue: 12000 },
      { name: "Design Studio LLC", revenue: 8500 },
    ],
    categoryBreakdown: [
      { category: "Web Design", revenue: 18000 },
      { category: "SEO Services", revenue: 12000 },
      { category: "Hosting", revenue: 8000 },
      { category: "Consulting", revenue: 7231 },
    ],
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Reports</h1>
          <p className="text-muted-foreground">Business analytics and insights</p>
        </div>
        <Button data-testid="button-export-report">
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Filter Options</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="startDate">Start Date</Label>
            <Input
              id="startDate"
              type="date"
              defaultValue="2024-01-01"
              data-testid="input-start-date"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="endDate">End Date</Label>
            <Input
              id="endDate"
              type="date"
              defaultValue="2024-01-31"
              data-testid="input-end-date"
            />
          </div>
          <div className="flex items-end">
            <Button className="w-full" data-testid="button-apply-filter">
              Apply Filter
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-muted-foreground">Total Revenue</p>
              <TrendingUp className="w-5 h-5 text-status-online" />
            </div>
            <div className="text-3xl font-bold" data-testid="text-total-revenue">
              ${summaryData.totalRevenue.toLocaleString()}
            </div>
            <p className="text-sm text-status-online mt-2">+12.5% from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-muted-foreground">Total Expenses</p>
              <TrendingDown className="w-5 h-5 text-destructive" />
            </div>
            <div className="text-3xl font-bold" data-testid="text-total-expenses">
              ${summaryData.totalExpenses.toLocaleString()}
            </div>
            <p className="text-sm text-muted-foreground mt-2">-5.2% from last month</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-medium text-muted-foreground">Net Profit</p>
              <TrendingUp className="w-5 h-5 text-status-online" />
            </div>
            <div className="text-3xl font-bold" data-testid="text-net-profit">
              ${summaryData.netProfit.toLocaleString()}
            </div>
            <p className="text-sm text-status-online mt-2">+18.3% from last month</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Top Clients by Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {summaryData.topClients.map((client, index) => (
                <div key={client.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary text-sm font-semibold">
                      {index + 1}
                    </div>
                    <span className="font-medium">{client.name}</span>
                  </div>
                  <span className="font-semibold">${client.revenue.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Revenue by Category</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {summaryData.categoryBreakdown.map((item) => (
                <div key={item.category}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">{item.category}</span>
                    <span className="text-sm font-semibold">
                      ${item.revenue.toLocaleString()}
                    </span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary"
                      style={{
                        width: `${(item.revenue / summaryData.totalRevenue) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
