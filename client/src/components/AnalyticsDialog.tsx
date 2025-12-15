import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { 
  BarChart3, 
  DollarSign, 
  FileText, 
  TrendingUp, 
  TrendingDown,
  Users,
  Package,
  Loader2,
  CheckCircle,
  Clock,
  XCircle,
  Calendar
} from "lucide-react";

interface StatCard {
  title: string;
  value: string | number;
  icon: any;
  trend?: {
    value: string;
    positive: boolean;
  };
  subtitle?: string;
}

interface AnalyticsDialogProps {
  moduleName: string;
  apiEndpoint: string;
  statsMapper: (data: any, currencySymbol?: string) => StatCard[];
  currencySymbol?: string;
  buttonVariant?: "default" | "outline" | "ghost";
  buttonSize?: "default" | "sm" | "lg" | "icon";
}

export default function AnalyticsDialog({
  moduleName,
  apiEndpoint,
  statsMapper,
  currencySymbol = "$",
  buttonVariant = "outline",
  buttonSize = "default",
}: AnalyticsDialogProps) {
  const [open, setOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: [apiEndpoint],
    enabled: open,
  });

  const stats = data ? statsMapper(data, currencySymbol) : [];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button 
          variant={buttonVariant} 
          size={buttonSize} 
          data-testid={`button-analytics-${moduleName.toLowerCase().replace(/\s+/g, '-')}`}
        >
          <BarChart3 className="h-4 w-4 mr-2" />
          <span className="hidden sm:inline">Analytics</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            {moduleName} Analytics
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-6 py-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {stats.map((stat, index) => {
                const Icon = stat.icon;
                return (
                  <Card key={index} className="hover-elevate">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between mb-4">
                        <p className="text-sm font-medium text-muted-foreground">
                          {stat.title}
                        </p>
                        <Icon className="w-5 h-5 text-primary" />
                      </div>
                      <div className="text-3xl font-bold mb-2" data-testid={`stat-${index}`}>
                        {stat.value}
                      </div>
                      {stat.trend && (
                        <div className={`flex items-center gap-1 text-sm ${stat.trend.positive ? 'text-status-online' : 'text-destructive'}`}>
                          {stat.trend.positive ? (
                            <TrendingUp className="w-4 h-4" />
                          ) : (
                            <TrendingDown className="w-4 h-4" />
                          )}
                          <span>{stat.trend.value}</span>
                        </div>
                      )}
                      {stat.subtitle && (
                        <p className="text-sm text-muted-foreground mt-2">
                          {stat.subtitle}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Export commonly used icons for stats
export const StatsIcons = {
  DollarSign,
  FileText,
  Users,
  Package,
  CheckCircle,
  Clock,
  XCircle,
  Calendar,
  TrendingUp,
  TrendingDown,
  BarChart3,
};
