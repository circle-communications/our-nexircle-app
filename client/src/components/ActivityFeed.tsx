import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Activity, FileText, DollarSign, UserPlus, Package, CheckCircle } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface ActivityItem {
  id: string;
  type: "invoice" | "payment" | "client" | "expense" | "delivery";
  title: string;
  description: string;
  timestamp: string;
  status?: "success" | "pending" | "warning";
}

interface ActivityFeedProps {
  activities?: ActivityItem[];
  maxItems?: number;
}

const defaultActivities: ActivityItem[] = [];

const getActivityIcon = (type: string) => {
  switch (type) {
    case "invoice":
      return FileText;
    case "payment":
      return DollarSign;
    case "client":
      return UserPlus;
    case "expense":
      return Package;
    case "delivery":
      return CheckCircle;
    default:
      return Activity;
  }
};

const getStatusColor = (status?: string) => {
  switch (status) {
    case "success":
      return "text-green-600 dark:text-green-400 bg-green-500/10";
    case "warning":
      return "text-orange-600 dark:text-orange-400 bg-orange-500/10";
    case "pending":
      return "text-blue-600 dark:text-blue-400 bg-blue-500/10";
    default:
      return "text-muted-foreground bg-muted";
  }
};

export default function ActivityFeed({ activities = defaultActivities, maxItems = 5 }: ActivityFeedProps) {
  const displayActivities = activities.slice(0, maxItems);

  return (
    <Card className="hover-elevate">
      <CardHeader>
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Activity className="w-5 h-5" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        {displayActivities.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground" data-testid="activity-empty-state">
            <Activity className="w-12 h-12 mx-auto mb-3 opacity-20" />
            <p className="text-sm">No recent activity</p>
            <p className="text-xs mt-1">Activity will appear here as you work</p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayActivities.map((activity) => {
            const Icon = getActivityIcon(activity.type);
            return (
              <div
                key={activity.id}
                className="flex gap-3 items-start"
                data-testid={`activity-${activity.id}`}
              >
                <div className={`flex-shrink-0 p-2 rounded-lg ${getStatusColor(activity.status)}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="text-sm font-semibold">{activity.title}</h4>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">{activity.description}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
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
