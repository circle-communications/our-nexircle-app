import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, ResponsiveContainer } from "recharts";
import { Award } from "lucide-react";

interface TopClientsLeaderboardProps {
  clients: Array<{
    clientId: string;
    clientName: string;
    totalRevenue: number;
    invoiceCount: number;
    monthlyRevenue?: number[];
  }>;
  currencySymbol: string;
}

export default function TopClientsLeaderboard({ clients, currencySymbol }: TopClientsLeaderboardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-primary" />
          <CardTitle className="text-base">Top Revenue Clients</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {clients.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">
            No client data available
          </p>
        ) : (
          <div className="space-y-3">
            {clients.slice(0, 5).map((client, index) => {
              const chartData = client.monthlyRevenue?.map((value, idx) => ({ idx, value })) || [];
              const hasPositiveTrend = client.monthlyRevenue && client.monthlyRevenue.length >= 2
                ? client.monthlyRevenue[client.monthlyRevenue.length - 1] > client.monthlyRevenue[0]
                : true;
              
              return (
                <div 
                  key={client.clientId} 
                  className="flex items-center justify-between gap-3 py-2 border-b last:border-0"
                >
                  <div className="flex items-center gap-3 flex-1">
                    <div className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold">
                      {index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{client.clientName}</p>
                      <p className="text-xs text-muted-foreground">
                        {client.invoiceCount} invoice{client.invoiceCount !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    {client.monthlyRevenue && client.monthlyRevenue.length > 0 && (
                      <div className="w-16 h-8">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={chartData}>
                            <Line 
                              type="monotone" 
                              dataKey="value" 
                              stroke={hasPositiveTrend ? "hsl(var(--chart-3))" : "hsl(var(--chart-1))"}
                              strokeWidth={1.5}
                              dot={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                    <p className="font-semibold text-sm whitespace-nowrap">
                      {currencySymbol}{client.totalRevenue.toLocaleString()}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
