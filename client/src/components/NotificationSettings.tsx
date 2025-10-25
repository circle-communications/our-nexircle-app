import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Bell, BellOff, Smartphone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { notificationService } from "@/lib/notifications";

export function NotificationSettings() {
  const [isSupported, setIsSupported] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    checkNotificationSupport();
    checkSubscriptionStatus();
  }, []);

  const checkNotificationSupport = async () => {
    const supported = notificationService.isSupported();
    setIsSupported(supported);
    if (supported) {
      const currentPermission = notificationService.getPermissionStatus();
      setPermission(currentPermission);
    }
  };

  const checkSubscriptionStatus = async () => {
    const subscription = await notificationService.getSubscription();
    setIsSubscribed(!!subscription);
  };

  const handleEnableNotifications = async () => {
    setIsLoading(true);
    try {
      // Initialize service worker
      const initialized = await notificationService.initialize();
      if (!initialized) {
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to initialize notifications",
        });
        return;
      }

      // Request permission
      const permission = await notificationService.requestPermission();
      setPermission(permission);

      if (permission === 'granted') {
        // Subscribe to push notifications
        const subscription = await notificationService.subscribe();
        if (subscription) {
          setIsSubscribed(true);
          
          // Show a test notification
          await notificationService.showLocalNotification(
            'Notifications Enabled!',
            {
              body: "You'll now receive updates about your deliveries",
              tag: 'welcome-notification',
            }
          );

          toast({
            title: "Notifications Enabled",
            description: "You'll receive updates about your deliveries",
          });

          // TODO: Send subscription to backend to store it
          // await fetch('/api/notifications/subscribe', {
          //   method: 'POST',
          //   headers: { 'Content-Type': 'application/json' },
          //   body: JSON.stringify(subscription),
          // });
        }
      } else {
        toast({
          variant: "destructive",
          title: "Permission Denied",
          description: "Please enable notifications in your browser settings",
        });
      }
    } catch (error) {
      console.error('Error enabling notifications:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to enable notifications",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisableNotifications = async () => {
    setIsLoading(true);
    try {
      const success = await notificationService.unsubscribe();
      if (success) {
        setIsSubscribed(false);
        toast({
          title: "Notifications Disabled",
          description: "You won't receive delivery updates anymore",
        });

        // TODO: Remove subscription from backend
        // await fetch('/api/notifications/unsubscribe', {
        //   method: 'POST',
        // });
      }
    } catch (error) {
      console.error('Error disabling notifications:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to disable notifications",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggle = (checked: boolean) => {
    if (checked) {
      handleEnableNotifications();
    } else {
      handleDisableNotifications();
    }
  };

  if (!isSupported) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BellOff className="w-5 h-5" />
            Push Notifications
          </CardTitle>
          <CardDescription>
            Your browser doesn't support push notifications
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            To receive delivery updates, please use a modern browser that supports push notifications
            (Chrome, Firefox, Edge, Safari).
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="w-5 h-5" />
          Push Notifications
        </CardTitle>
        <CardDescription>
          Get real-time updates about your delivery status changes
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5 text-muted-foreground" />
            <div>
              <Label htmlFor="notifications-toggle" className="font-medium">
                Enable Notifications
              </Label>
              <p className="text-sm text-muted-foreground">
                {isSubscribed 
                  ? "You'll receive delivery updates" 
                  : "Turn on to receive delivery alerts"}
              </p>
            </div>
          </div>
          <Switch
            id="notifications-toggle"
            checked={isSubscribed && permission === 'granted'}
            onCheckedChange={handleToggle}
            disabled={isLoading}
            data-testid="switch-notifications"
          />
        </div>

        {permission === 'denied' && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
            <p className="text-sm text-destructive">
              Notifications are blocked. Please enable them in your browser settings.
            </p>
          </div>
        )}

        {isSubscribed && permission === 'granted' && (
          <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
            <p className="text-sm text-primary">
              ✓ You'll receive notifications when:
            </p>
            <ul className="text-sm text-muted-foreground mt-2 ml-4 space-y-1">
              <li>• Delivery is dispatched</li>
              <li>• Delivery is out for delivery</li>
              <li>• Delivery is completed</li>
              <li>• Delivery status changes</li>
            </ul>
          </div>
        )}

        {!isSubscribed && permission === 'granted' && (
          <Button
            onClick={handleEnableNotifications}
            disabled={isLoading}
            className="w-full"
            data-testid="button-enable-notifications"
          >
            <Bell className="w-4 h-4 mr-2" />
            Enable Notifications
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
