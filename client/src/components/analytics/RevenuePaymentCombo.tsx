import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { TrendingUp, DollarSign } from "lucide-react";

interface RevenuePaymentComboProps {
  data: Array<{
    month: string;
    revenue: number;
    payments: number;
    averagePaymentTime: number;
  }>;
  currencySymbol: string;
}

export default function RevenuePaymentCombo({ data, currencySymbol }: RevenuePaymentComboProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-chart-2" />
          <CardTitle className="text-base">Revenue & Payment Trends</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">
            No trend data available
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={data}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="month" 
                tickFormatter={(value) => {
                  const [year, month] = value.split('-');
                  return `${month}/${year.slice(2)}`;
                }}
                className="text-xs"
              />
              <YAxis 
                yAxisId="left"
                className="text-xs"
                tickFormatter={(value) => `${currencySymbol}${value >= 1000 ? `${(value/1000).toFixed(0)}k` : value}`}
              />
              <YAxis 
                yAxisId="right" 
                orientation="right"
                className="text-xs"
                tickFormatter={(value) => `${value}d`}
              />
              <Tooltip 
                content={({ active, payload }) => {
                  if (!active || !payload) return null;
                  return (
                    <div className="bg-card border rounded-md p-3 shadow-lg">
                      <p className="font-semibold text-sm mb-2">{payload[0]?.payload.month}</p>
                      {payload.map((entry: any, index: number) => (
                        <div key={index} className="flex items-center gap-2 text-sm">
                          <div 
                            className="w-3 h-3 rounded" 
                            style={{ backgroundColor: entry.color }}
                          />
                          <span className="text-muted-foreground">{entry.name}:</span>
                          <span className="font-medium">
                            {entry.name.includes('Time') 
                              ? `${entry.value}d`
                              : `${currencySymbol}${entry.value.toLocaleString()}`
                            }
                          </span>
                        </div>
                      ))}
                    </div>
                  );
                }}
              />
              <Legend />
              <Bar 
                yAxisId="left"
                dataKey="revenue" 
                name="Revenue"
                fill="hsl(var(--chart-2))"
                radius={[4, 4, 0, 0]}
              />
              <Line 
                yAxisId="right"
                type="monotone" 
                dataKey="averagePaymentTime" 
                name="Avg Payment Time"
                stroke="hsl(var(--chart-4))"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}
