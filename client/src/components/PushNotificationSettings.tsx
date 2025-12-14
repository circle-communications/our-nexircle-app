import { usePushNotifications } from '@/hooks/use-push-notifications';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Bell, BellOff, Loader2, AlertCircle, Smartphone } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function PushNotificationSettings() {
  const {
    isSupported,
    isSubscribed,
    permission,
    isLoading,
    error,
    subscribe,
    unsubscribe,
  } = usePushNotifications();

  const handleToggle = async (checked: boolean) => {
    if (checked) {
      await subscribe();
    } else {
      await unsubscribe();
    }
  };

  if (!isSupported) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Push Notifications
          </CardTitle>
          <CardDescription>
            Get notified about payments, invoice updates, and more
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Push notifications are not supported in this browser. Try using Chrome, Edge, or Safari on a mobile device.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bell className="h-5 w-5" />
          Push Notifications
        </CardTitle>
        <CardDescription>
          Get notified about payments, invoice updates, and more on your device
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {permission === 'denied' && (
          <Alert>
            <BellOff className="h-4 w-4" />
            <AlertDescription>
              Notifications are blocked. Please enable them in your browser settings to receive updates.
            </AlertDescription>
          </Alert>
        )}

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="push-notifications" className="text-base">
              Enable push notifications
            </Label>
            <p className="text-sm text-muted-foreground">
              Receive instant updates about payments and invoices
            </p>
          </div>
          {isLoading ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Switch
              id="push-notifications"
              checked={isSubscribed}
              onCheckedChange={handleToggle}
              disabled={permission === 'denied'}
              data-testid="switch-push-notifications"
            />
          )}
        </div>

        {isSubscribed && (
          <div className="pt-4 border-t">
            <h4 className="text-sm font-medium mb-3">Notification types</h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="notify-payments" className="text-sm font-normal">
                  Payment received
                </Label>
                <Switch id="notify-payments" defaultChecked data-testid="switch-notify-payments" />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="notify-overdue" className="text-sm font-normal">
                  Invoice overdue
                </Label>
                <Switch id="notify-overdue" defaultChecked data-testid="switch-notify-overdue" />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="notify-estimates" className="text-sm font-normal">
                  Estimate accepted/rejected
                </Label>
                <Switch id="notify-estimates" defaultChecked data-testid="switch-notify-estimates" />
              </div>
            </div>
          </div>
        )}

        <div className="pt-4 border-t">
          <div className="flex items-start gap-3 text-sm text-muted-foreground">
            <Smartphone className="h-4 w-4 mt-0.5 flex-shrink-0" />
            <p>
              For the best experience, install Nexircle as an app on your device.
              This enables offline access and faster loading.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
