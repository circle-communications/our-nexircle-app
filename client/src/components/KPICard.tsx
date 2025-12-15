import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";
import { LineChart, Line, ResponsiveContainer } from "recharts";

interface KPICardProps {
  title: string;
  value: string | number;
  prefix?: string;
  suffix?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    positive: boolean;
  };
  comparison?: {
    percentage: number;
    label?: string;
  };
  sparklineData?: number[];
}

export default function KPICard({ title, value, prefix = "", suffix = "", icon: Icon, trend, comparison, sparklineData }: KPICardProps) {
  const chartData = sparklineData?.map((value, index) => ({ index, value })) || [];
  const hasPositiveTrend = sparklineData && sparklineData.length >= 2 
    ? sparklineData[sparklineData.length - 1] > sparklineData[0]
    : comparison?.percentage ?? (trend?.positive ?? true);

  const showComparison = comparison && comparison.percentage !== 0;
  const isPositive = comparison ? comparison.percentage > 0 : trend?.positive;

  return (
    <Card className="hover-elevate">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <Icon className="w-5 h-5 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="flex items-end justify-between gap-4">
          <div className="flex-1">
            <div className="text-3xl font-bold" data-testid={`kpi-${title.toLowerCase().replace(/\s+/g, '-')}`}>{prefix}{typeof value === 'number' ? value.toLocaleString() : value}{suffix}</div>
            {showComparison && (
              <div className={`flex items-center gap-1 mt-2 text-sm font-medium ${isPositive ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
                {isPositive ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                <span>{Math.abs(comparison.percentage).toFixed(1)}% {comparison.label || "vs last month"}</span>
              </div>
            )}
            {trend && !showComparison && (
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
