import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Settings } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

export interface DashboardPreferences {
  widgets: {
    revenue: boolean;
    invoices: boolean;
    paidInvoices: boolean;
    pendingPayment: boolean;
    totalDeliveries: boolean;
    pendingDeliveries: boolean;
    completedDeliveries: boolean;
    deliveredToday: boolean;
  };
  quickActions: {
    createInvoice: boolean;
    createDelivery: boolean;
    addClient: boolean;
    addItem: boolean;
  };
  recentSections: {
    recentInvoices: boolean;
    activeDeliveries: boolean;
  };
}

export const defaultPreferences: DashboardPreferences = {
  widgets: {
    revenue: true,
    invoices: true,
    paidInvoices: true,
    pendingPayment: true,
    totalDeliveries: true,
    pendingDeliveries: true,
    completedDeliveries: true,
    deliveredToday: true,
  },
  quickActions: {
    createInvoice: true,
    createDelivery: true,
    addClient: true,
    addItem: true,
  },
  recentSections: {
    recentInvoices: true,
    activeDeliveries: true,
  },
};

interface DashboardSettingsProps {
  preferences: DashboardPreferences;
  onPreferencesChange: (preferences: DashboardPreferences) => void;
}

export default function DashboardSettings({ preferences, onPreferencesChange }: DashboardSettingsProps) {
  const [open, setOpen] = useState(false);

  const handleToggle = (category: keyof DashboardPreferences, key: string, value: boolean) => {
    onPreferencesChange({
      ...preferences,
      [category]: {
        ...preferences[category],
        [key]: value,
      },
    });
  };

  const handleResetToDefault = () => {
    onPreferencesChange(defaultPreferences);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" data-testid="button-dashboard-settings">
          <Settings className="w-4 h-4 mr-2" />
          Customize Dashboard
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Dashboard Customization</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">KPI Widgets</h3>
                  <p className="text-xs text-muted-foreground">Show/hide metric cards</p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between" data-testid="toggle-revenue">
                    <Label htmlFor="revenue" className="cursor-pointer">Total Revenue</Label>
                    <Switch
                      id="revenue"
                      checked={preferences.widgets.revenue}
                      onCheckedChange={(checked) => handleToggle('widgets', 'revenue', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-invoices">
                    <Label htmlFor="invoices" className="cursor-pointer">Total Invoices</Label>
                    <Switch
                      id="invoices"
                      checked={preferences.widgets.invoices}
                      onCheckedChange={(checked) => handleToggle('widgets', 'invoices', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-paid-invoices">
                    <Label htmlFor="paidInvoices" className="cursor-pointer">Paid Invoices</Label>
                    <Switch
                      id="paidInvoices"
                      checked={preferences.widgets.paidInvoices}
                      onCheckedChange={(checked) => handleToggle('widgets', 'paidInvoices', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-pending-payment">
                    <Label htmlFor="pendingPayment" className="cursor-pointer">Pending Payment</Label>
                    <Switch
                      id="pendingPayment"
                      checked={preferences.widgets.pendingPayment}
                      onCheckedChange={(checked) => handleToggle('widgets', 'pendingPayment', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-total-deliveries">
                    <Label htmlFor="totalDeliveries" className="cursor-pointer">Total Deliveries</Label>
                    <Switch
                      id="totalDeliveries"
                      checked={preferences.widgets.totalDeliveries}
                      onCheckedChange={(checked) => handleToggle('widgets', 'totalDeliveries', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-pending-deliveries">
                    <Label htmlFor="pendingDeliveries" className="cursor-pointer">Pending Deliveries</Label>
                    <Switch
                      id="pendingDeliveries"
                      checked={preferences.widgets.pendingDeliveries}
                      onCheckedChange={(checked) => handleToggle('widgets', 'pendingDeliveries', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-completed-deliveries">
                    <Label htmlFor="completedDeliveries" className="cursor-pointer">Completed Deliveries</Label>
                    <Switch
                      id="completedDeliveries"
                      checked={preferences.widgets.completedDeliveries}
                      onCheckedChange={(checked) => handleToggle('widgets', 'completedDeliveries', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-delivered-today">
                    <Label htmlFor="deliveredToday" className="cursor-pointer">Delivered Today</Label>
                    <Switch
                      id="deliveredToday"
                      checked={preferences.widgets.deliveredToday}
                      onCheckedChange={(checked) => handleToggle('widgets', 'deliveredToday', checked)}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Quick Actions</h3>
                  <p className="text-xs text-muted-foreground">Show/hide action buttons</p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between" data-testid="toggle-create-invoice">
                    <Label htmlFor="createInvoice" className="cursor-pointer">Create Invoice</Label>
                    <Switch
                      id="createInvoice"
                      checked={preferences.quickActions.createInvoice}
                      onCheckedChange={(checked) => handleToggle('quickActions', 'createInvoice', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-create-delivery">
                    <Label htmlFor="createDelivery" className="cursor-pointer">Create Delivery</Label>
                    <Switch
                      id="createDelivery"
                      checked={preferences.quickActions.createDelivery}
                      onCheckedChange={(checked) => handleToggle('quickActions', 'createDelivery', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-add-client">
                    <Label htmlFor="addClient" className="cursor-pointer">Add Client</Label>
                    <Switch
                      id="addClient"
                      checked={preferences.quickActions.addClient}
                      onCheckedChange={(checked) => handleToggle('quickActions', 'addClient', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-add-item">
                    <Label htmlFor="addItem" className="cursor-pointer">Add Item</Label>
                    <Switch
                      id="addItem"
                      checked={preferences.quickActions.addItem}
                      onCheckedChange={(checked) => handleToggle('quickActions', 'addItem', checked)}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Recent Activity</h3>
                  <p className="text-xs text-muted-foreground">Show/hide recent sections</p>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between" data-testid="toggle-recent-invoices">
                    <Label htmlFor="recentInvoices" className="cursor-pointer">Recent Invoices</Label>
                    <Switch
                      id="recentInvoices"
                      checked={preferences.recentSections.recentInvoices}
                      onCheckedChange={(checked) => handleToggle('recentSections', 'recentInvoices', checked)}
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="toggle-active-deliveries">
                    <Label htmlFor="activeDeliveries" className="cursor-pointer">Active Deliveries</Label>
                    <Switch
                      id="activeDeliveries"
                      checked={preferences.recentSections.activeDeliveries}
                      onCheckedChange={(checked) => handleToggle('recentSections', 'activeDeliveries', checked)}
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-between gap-2">
            <Button
              variant="outline"
              onClick={handleResetToDefault}
              data-testid="button-reset-dashboard"
            >
              Reset to Default
            </Button>
            <Button
              onClick={() => setOpen(false)}
              data-testid="button-close-settings"
            >
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
