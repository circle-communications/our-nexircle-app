import { Card, CardContent } from "@/components/ui/card";
import { LucideIcon, TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { AreaChart, Area, ResponsiveContainer, Tooltip } from "recharts";
import AnimatedCounter from "./AnimatedCounter";

interface EnhancedKPICardProps {
  title: string;
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  icon: LucideIcon;
  iconColor?: string;
  iconBgColor?: string;
  trend?: {
    value: number;
    label?: string;
  };
  sparklineData?: number[];
  gradientId?: string;
  delay?: number;
}

export default function EnhancedKPICard({
  title,
  value,
  prefix = "",
  suffix = "",
  decimals = 0,
  icon: Icon,
  iconColor = "text-primary",
  iconBgColor = "bg-primary/10",
  trend,
  sparklineData,
  gradientId = "gradient",
  delay = 0,
}: EnhancedKPICardProps) {
  const chartData = sparklineData?.map((val, index) => ({ index, value: val })) || [];
  const hasPositiveTrend = trend ? trend.value >= 0 : 
    (sparklineData && sparklineData.length >= 2 
      ? sparklineData[sparklineData.length - 1] >= sparklineData[0]
      : true);

  const uniqueGradientId = `${gradientId}-${title.replace(/\s+/g, '-').toLowerCase()}`;

  return (
    <Card 
      className="hover-lift overflow-visible group"
      style={{ animationDelay: `${delay}ms` }}
    >
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-3">
              <div className={`flex items-center justify-center w-11 h-11 rounded-xl ${iconBgColor} transition-transform duration-300 group-hover:scale-110`}>
                <Icon className={`w-5 h-5 ${iconColor}`} />
              </div>
              <p className="text-sm font-medium text-muted-foreground truncate">{title}</p>
            </div>
            
            <div className="text-3xl font-bold tracking-tight mb-2" data-testid={`kpi-${title.toLowerCase().replace(/\s+/g, '-')}`}>
              <AnimatedCounter
                value={value}
                prefix={prefix}
                suffix={suffix}
                decimals={decimals}
                duration={1800}
              />
            </div>

            {trend && (
              <div className={`flex items-center gap-1.5 text-sm font-medium ${hasPositiveTrend ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
                {hasPositiveTrend ? (
                  <ArrowUpRight className="w-4 h-4" />
                ) : (
                  <ArrowDownRight className="w-4 h-4" />
                )}
                <span>{Math.abs(trend.value).toFixed(1)}%</span>
                {trend.label && (
                  <span className="text-muted-foreground font-normal">{trend.label}</span>
                )}
              </div>
            )}
          </div>

          {sparklineData && sparklineData.length > 1 && (
            <div className="w-28 h-16 -mr-2">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id={uniqueGradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop 
                        offset="0%" 
                        stopColor={hasPositiveTrend ? "hsl(var(--chart-2))" : "hsl(var(--chart-5))"} 
                        stopOpacity={0.4} 
                      />
                      <stop 
                        offset="100%" 
                        stopColor={hasPositiveTrend ? "hsl(var(--chart-2))" : "hsl(var(--chart-5))"} 
                        stopOpacity={0} 
                      />
                    </linearGradient>
                  </defs>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    formatter={(val: number) => [`${prefix}${val.toLocaleString()}${suffix}`, ""]}
                    labelFormatter={() => ""}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={hasPositiveTrend ? "hsl(var(--chart-2))" : "hsl(var(--chart-5))"}
                    strokeWidth={2}
                    fill={`url(#${uniqueGradientId})`}
                    animationDuration={1500}
                    animationEasing="ease-out"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
