import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from "recharts";
import { Users } from "lucide-react";

interface ClientTierStackedBarProps {
  data: Array<{
    tier: string;
    count: number;
    revenue: number;
    percentage: number;
  }>;
  currencySymbol: string;
}

const TIER_COLORS = {
  'VIP': 'hsl(var(--chart-5))',
  'Regular': 'hsl(var(--chart-2))',
  'Occasional': 'hsl(var(--chart-3))'
};

export default function ClientTierStackedBar({ data, currencySymbol }: ClientTierStackedBarProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-5 h-5 text-chart-2" />
          <CardTitle className="text-base">Client Segments</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">
            No segmentation data available
          </p>
        ) : (
          <div className="space-y-4">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(value) => `${value}%`}
                  className="text-xs"
                />
                <YAxis 
                  type="category"
                  dataKey="tier" 
                  className="text-xs font-medium"
                />
                <Tooltip 
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload[0]) return null;
                    const data = payload[0].payload;
                    return (
                      <div className="bg-card border rounded-md p-3 shadow-lg">
                        <p className="font-semibold text-sm mb-2">{data.tier} Tier</p>
                        <div className="space-y-1 text-sm">
                          <div className="flex justify-between gap-4">
                            <span className="text-muted-foreground">Clients:</span>
                            <span className="font-medium">{data.count}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-muted-foreground">Revenue:</span>
                            <span className="font-medium">{currencySymbol}{data.revenue.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-muted-foreground">Share:</span>
                            <span className="font-medium">{data.percentage}%</span>
                          </div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="percentage" radius={[0, 4, 4, 0]}>
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={TIER_COLORS[entry.tier as keyof typeof TIER_COLORS] || 'hsl(var(--chart-1))'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            
            <div className="grid grid-cols-3 gap-3">
              {data.map((tier) => (
                <div key={tier.tier} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded" 
                      style={{ backgroundColor: TIER_COLORS[tier.tier as keyof typeof TIER_COLORS] }}
                    />
                    <p className="text-xs font-medium">{tier.tier}</p>
                  </div>
                  <p className="text-lg font-bold">{tier.count}</p>
                  <p className="text-xs text-muted-foreground">
                    {currencySymbol}{(tier.revenue / 1000).toFixed(1)}k
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
