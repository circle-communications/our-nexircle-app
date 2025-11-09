import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import { LineChart, Line, ResponsiveContainer } from "recharts";

interface KPICardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    positive: boolean;
  };
  sparklineData?: number[];
}

export default function KPICard({ title, value, icon: Icon, trend, sparklineData }: KPICardProps) {
  const chartData = sparklineData?.map((value, index) => ({ index, value })) || [];
  const hasPositiveTrend = sparklineData && sparklineData.length >= 2 
    ? sparklineData[sparklineData.length - 1] > sparklineData[0]
    : trend?.positive ?? true;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <Icon className="w-5 h-5 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between gap-4">
          <div className="flex-1">
            <div className="text-3xl font-bold" data-testid={`kpi-${title.toLowerCase().replace(/\s+/g, '-')}`}>{value}</div>
            {trend && (
              <p className={`text-sm mt-1 ${trend.positive ? "text-chart-3" : "text-chart-1"}`}>
                {trend.positive ? "↑" : "↓"} {trend.value}
              </p>
            )}
          </div>
          {sparklineData && sparklineData.length > 0 && (
            <div className="w-24 h-12">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke={hasPositiveTrend ? "hsl(var(--chart-3))" : "hsl(var(--chart-1))"}
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
