import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { X, AlertTriangle, Info, AlertCircle, CheckCircle, Bell, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface Notification {
  id: string;
  type: 'warning' | 'info' | 'error' | 'success';
  title: string;
  message: string;
  action?: { label: string; href: string };
  dismissible: boolean;
}

const DISMISSED_NOTIFICATIONS_KEY = 'dismissed_notifications';

export default function DashboardNotifications() {
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    const saved = localStorage.getItem(DISMISSED_NOTIFICATIONS_KEY);
    return saved ? JSON.parse(saved) : [];
  });
  const [showDialog, setShowDialog] = useState(false);

  const { data: notifications = [], isLoading } = useQuery<Notification[]>({
    queryKey: ["/api/dashboard/notifications"],
    refetchInterval: 60000,
  });

  useEffect(() => {
    localStorage.setItem(DISMISSED_NOTIFICATIONS_KEY, JSON.stringify(dismissedIds));
  }, [dismissedIds]);

  const activeNotifications = notifications.filter(n => !dismissedIds.includes(n.id));
  const criticalNotifications = activeNotifications.filter(n => n.type === 'error' || (n.type === 'warning' && !n.dismissible));
  const regularNotifications = activeNotifications.filter(n => n.type !== 'error' && (n.type !== 'warning' || n.dismissible));

  useEffect(() => {
    if (criticalNotifications.length > 0) {
      setShowDialog(true);
    }
  }, [criticalNotifications.length]);

  const handleDismiss = (id: string) => {
    setDismissedIds(prev => [...prev, id]);
  };

  const getIcon = (type: Notification['type']) => {
    switch (type) {
      case 'error':
        return <AlertCircle className="h-5 w-5 text-destructive" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-orange-500" />;
      case 'info':
        return <Info className="h-5 w-5 text-blue-500" />;
      case 'success':
        return <CheckCircle className="h-5 w-5 text-green-500" />;
    }
  };

  const getBgColor = (type: Notification['type']) => {
    switch (type) {
      case 'error':
        return 'bg-destructive/10 border-destructive/20';
      case 'warning':
        return 'bg-orange-500/10 border-orange-500/20';
      case 'info':
        return 'bg-blue-500/10 border-blue-500/20';
      case 'success':
        return 'bg-green-500/10 border-green-500/20';
    }
  };

  if (isLoading || activeNotifications.length === 0) {
    return null;
  }

  return (
    <>
      {regularNotifications.length > 0 && (
        <div className="space-y-3 mb-6" data-testid="dashboard-notifications">
          {regularNotifications.map((notification) => (
            <Card
              key={notification.id}
              className={cn("border", getBgColor(notification.type))}
              data-testid={`notification-${notification.id}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 mt-0.5">
                    {getIcon(notification.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-sm" data-testid={`notification-title-${notification.id}`}>
                      {notification.title}
                    </h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      {notification.message}
                    </p>
                    {notification.action && (
                      <Link href={notification.action.href}>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="p-0 h-auto mt-2 text-primary hover:text-primary/80"
                          data-testid={`notification-action-${notification.id}`}
                        >
                          {notification.action.label}
                          <ChevronRight className="h-4 w-4 ml-1" />
                        </Button>
                      </Link>
                    )}
                  </div>
                  {notification.dismissible && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 flex-shrink-0"
                      onClick={() => handleDismiss(notification.id)}
                      data-testid={`notification-dismiss-${notification.id}`}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showDialog && criticalNotifications.length > 0} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-destructive" />
              Important Notifications
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {criticalNotifications.map((notification) => (
              <div
                key={notification.id}
                className={cn("p-4 rounded-lg border", getBgColor(notification.type))}
                data-testid={`critical-notification-${notification.id}`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 mt-0.5">
                    {getIcon(notification.type)}
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-sm">{notification.title}</h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      {notification.message}
                    </p>
                    {notification.action && (
                      <Link href={notification.action.href}>
                        <Button
                          variant="default"
                          size="sm"
                          className="mt-3"
                          onClick={() => setShowDialog(false)}
                          data-testid={`critical-notification-action-${notification.id}`}
                        >
                          {notification.action.label}
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end mt-4">
            <Button
              variant="outline"
              onClick={() => setShowDialog(false)}
              data-testid="close-critical-notifications"
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
