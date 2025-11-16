import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lightbulb, TrendingUp, AlertTriangle, CheckCircle, DollarSign } from "lucide-react";

interface InsightItem {
  type: "success" | "warning" | "info" | "tip";
  title: string;
  description: string;
  value?: string;
}

interface SmartInsightsProps {
  insights?: InsightItem[];
}

const defaultInsights: InsightItem[] = [
  {
    type: "success",
    title: "Strong Collection Rate",
    description: "Your average payment time is 15 days, better than industry average of 30 days",
  },
  {
    type: "tip",
    title: "Revenue Growth Opportunity",
    description: "3 clients haven't been invoiced in over 60 days. Consider reaching out",
    value: "3 clients",
  },
  {
    type: "info",
    title: "Cash Flow Forecast",
    description: "Based on current trends, you're on track for $12,500 in revenue this month",
    value: "$12,500",
  },
];

const getInsightIcon = (type: string) => {
  switch (type) {
    case "success":
      return CheckCircle;
    case "warning":
      return AlertTriangle;
    case "tip":
      return Lightbulb;
    default:
      return TrendingUp;
  }
};

const getInsightColor = (type: string) => {
  switch (type) {
    case "success":
      return "text-green-600 dark:text-green-400";
    case "warning":
      return "text-orange-600 dark:text-orange-400";
    case "tip":
      return "text-blue-600 dark:text-blue-400";
    default:
      return "text-primary";
  }
};

export default function SmartInsights({ insights = defaultInsights }: SmartInsightsProps) {
  return (
    <Card className="hover-elevate">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-yellow-500" />
            Smart Insights
          </CardTitle>
          <Badge variant="secondary" className="text-xs">AI-Powered</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {insights.map((insight, index) => {
          const Icon = getInsightIcon(insight.type);
          return (
            <div
              key={index}
              className="flex gap-3 p-3 rounded-lg bg-muted/50 hover-elevate"
              data-testid={`insight-${index}`}
            >
              <div className={`flex-shrink-0 ${getInsightColor(insight.type)}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="text-sm font-semibold">{insight.title}</h4>
                  {insight.value && (
                    <Badge variant="outline" className="text-xs">
                      {insight.value}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{insight.description}</p>
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
