import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { CheckCircle2 } from "lucide-react";

interface PaymentReliabilityDonutProps {
  data: {
    excellent: number;
    good: number;
    fair: number;
    poor: number;
  };
}

const RELIABILITY_CONFIG = [
  { key: 'excellent', label: 'Excellent', color: 'hsl(var(--chart-3))', description: '≥90% paid, ≤30d' },
  { key: 'good', label: 'Good', color: 'hsl(var(--chart-2))', description: '70-90% paid, ≤45d' },
  { key: 'fair', label: 'Fair', color: 'hsl(var(--chart-4))', description: '50-70% paid' },
  { key: 'poor', label: 'Poor', color: 'hsl(var(--chart-1))', description: '<50% paid' }
];

export default function PaymentReliabilityDonut({ data }: PaymentReliabilityDonutProps) {
  const chartData = RELIABILITY_CONFIG.map(config => ({
    name: config.label,
    value: data[config.key as keyof typeof data],
    color: config.color,
    description: config.description
  })).filter(item => item.value > 0);

  const total = Object.values(data).reduce((sum, val) => sum + val, 0);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-chart-3" />
          <CardTitle className="text-base">Payment Reliability</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {total === 0 ? (
          <p className="text-center text-muted-foreground py-12">
            No reliability data available
          </p>
        ) : (
          <div className="flex flex-col lg:flex-row items-center gap-6">
            <div className="w-full lg:w-1/2">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload[0]) return null;
                      const data = payload[0].payload;
                      return (
                        <div className="bg-card border rounded-md p-3 shadow-lg">
                          <p className="font-semibold text-sm mb-1">{data.name}</p>
                          <p className="text-xs text-muted-foreground mb-2">{data.description}</p>
                          <div className="flex justify-between gap-4 text-sm">
                            <span className="text-muted-foreground">Clients:</span>
                            <span className="font-medium">{data.value}</span>
                          </div>
                          <div className="flex justify-between gap-4 text-sm">
                            <span className="text-muted-foreground">Share:</span>
                            <span className="font-medium">
                              {((data.value / total) * 100).toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            
            <div className="space-y-3 w-full lg:w-1/2">
              {RELIABILITY_CONFIG.map((config) => {
                const value = data[config.key as keyof typeof data];
                if (value === 0) return null;
                return (
                  <div key={config.key} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded" 
                        style={{ backgroundColor: config.color }}
                      />
                      <div>
                        <p className="text-sm font-medium">{config.label}</p>
                        <p className="text-xs text-muted-foreground">{config.description}</p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold">{value}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
