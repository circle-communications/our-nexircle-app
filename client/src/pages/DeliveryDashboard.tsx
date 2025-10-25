import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Package, Truck, CheckCircle, Clock, TrendingUp, MapPin, Users } from "lucide-react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import StatusBadge from "@/components/StatusBadge";
import type { DeliveryNote, User } from "@shared/schema";

interface DeliveryStats {
  total: number;
  draft: number;
  dispatched: number;
  outForDelivery: number;
  delivered: number;
  returned: number;
  cancelled: number;
  deliveredToday: number;
  deliveredThisWeek: number;
  pendingDeliveries: number;
  onTimeDeliveryRate: number;
}

export default function DeliveryDashboard() {
  const { data: deliveries = [], isLoading } = useQuery<DeliveryNote[]>({
    queryKey: ["/api/delivery-notes"],
  });

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const calculateStats = (): DeliveryStats => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(today);
    weekAgo.setDate(weekAgo.getDate() - 7);

    const stats: DeliveryStats = {
      total: deliveries.length,
      draft: 0,
      dispatched: 0,
      outForDelivery: 0,
      delivered: 0,
      returned: 0,
      cancelled: 0,
      deliveredToday: 0,
      deliveredThisWeek: 0,
      pendingDeliveries: 0,
      onTimeDeliveryRate: 0,
    };

    let onTimeCount = 0;
    let totalCompleted = 0;

    deliveries.forEach((delivery) => {
      // Status counts
      switch (delivery.status) {
        case "draft":
          stats.draft++;
          break;
        case "dispatched":
          stats.dispatched++;
          stats.pendingDeliveries++;
          break;
        case "out_for_delivery":
          stats.outForDelivery++;
          stats.pendingDeliveries++;
          break;
        case "delivered":
          stats.delivered++;
          totalCompleted++;
          
          // Check if delivered today
          const updatedAt = new Date(delivery.updatedAt || delivery.createdAt);
          if (updatedAt >= today) {
            stats.deliveredToday++;
          }
          if (updatedAt >= weekAgo) {
            stats.deliveredThisWeek++;
          }

          // Check if on-time (delivered on or before delivery date)
          const deliveryDate = new Date(delivery.deliveryDate);
          if (updatedAt <= deliveryDate) {
            onTimeCount++;
          }
          break;
        case "returned":
          stats.returned++;
          totalCompleted++;
          break;
        case "cancelled":
          stats.cancelled++;
          break;
      }
    });

    // Calculate on-time delivery rate
    stats.onTimeDeliveryRate = totalCompleted > 0 
      ? Math.round((onTimeCount / totalCompleted) * 100) 
      : 0;

    return stats;
  };

  const stats = calculateStats();

  const getRecentDeliveries = () => {
    return deliveries
      .filter(d => d.status === "out_for_delivery" || d.status === "dispatched")
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  };

  const getDriverStats = () => {
    const driverMap = new Map<string, { name: string; assigned: number; delivered: number }>();

    deliveries.forEach((delivery) => {
      if (delivery.assignedTo) {
        const driver = users.find(u => u.id === delivery.assignedTo);
        if (!driverMap.has(delivery.assignedTo)) {
          driverMap.set(delivery.assignedTo, {
            name: driver?.username || "Unknown Driver",
            assigned: 0,
            delivered: 0,
          });
        }

        const driverStats = driverMap.get(delivery.assignedTo)!;
        driverStats.assigned++;
        if (delivery.status === "delivered") {
          driverStats.delivered++;
        }
      }
    });

    return Array.from(driverMap.values()).sort((a, b) => b.assigned - a.assigned);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="mt-4 text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const recentDeliveries = getRecentDeliveries();
  const driverStats = getDriverStats();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Delivery Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Real-time overview of your delivery operations
          </p>
        </div>
        <Link href="/delivery-notes/new">
          <Button data-testid="button-create-delivery">
            <Package className="w-4 h-4 mr-2" />
            New Delivery
          </Button>
        </Link>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Deliveries</CardTitle>
            <Package className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="stat-total-deliveries">{stats.total}</div>
            <p className="text-xs text-muted-foreground mt-1">All time</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Deliveries</CardTitle>
            <Truck className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="stat-pending-deliveries">{stats.pendingDeliveries}</div>
            <p className="text-xs text-muted-foreground mt-1">In transit</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">On-Time Rate</CardTitle>
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="stat-ontime-rate">{stats.onTimeDeliveryRate}%</div>
            <p className="text-xs text-muted-foreground mt-1">Completed deliveries</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Delivered Today</CardTitle>
            <CheckCircle className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="stat-delivered-today">{stats.deliveredToday}</div>
            <p className="text-xs text-muted-foreground mt-1">{stats.deliveredThisWeek} this week</p>
          </CardContent>
        </Card>
      </div>

      {/* Status Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Status Breakdown</CardTitle>
          <CardDescription>Current distribution of delivery statuses</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="flex flex-col items-center p-4 border rounded-lg">
              <Clock className="w-8 h-8 text-muted-foreground mb-2" />
              <p className="text-2xl font-bold">{stats.draft}</p>
              <p className="text-sm text-muted-foreground">Draft</p>
            </div>
            <div className="flex flex-col items-center p-4 border rounded-lg">
              <Package className="w-8 h-8 text-muted-foreground mb-2" />
              <p className="text-2xl font-bold">{stats.dispatched}</p>
              <p className="text-sm text-muted-foreground">Dispatched</p>
            </div>
            <div className="flex flex-col items-center p-4 border rounded-lg">
              <Truck className="w-8 h-8 text-muted-foreground mb-2" />
              <p className="text-2xl font-bold">{stats.outForDelivery}</p>
              <p className="text-sm text-muted-foreground">Out for Delivery</p>
            </div>
            <div className="flex flex-col items-center p-4 border rounded-lg">
              <CheckCircle className="w-8 h-8 text-muted-foreground mb-2" />
              <p className="text-2xl font-bold">{stats.delivered}</p>
              <p className="text-sm text-muted-foreground">Delivered</p>
            </div>
            <div className="flex flex-col items-center p-4 border rounded-lg">
              <MapPin className="w-8 h-8 text-muted-foreground mb-2" />
              <p className="text-2xl font-bold">{stats.returned}</p>
              <p className="text-sm text-muted-foreground">Returned</p>
            </div>
            <div className="flex flex-col items-center p-4 border rounded-lg">
              <Clock className="w-8 h-8 text-muted-foreground mb-2" />
              <p className="text-2xl font-bold">{stats.cancelled}</p>
              <p className="text-sm text-muted-foreground">Cancelled</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Deliveries */}
        <Card>
          <CardHeader>
            <CardTitle>Active Deliveries</CardTitle>
            <CardDescription>Currently in progress</CardDescription>
          </CardHeader>
          <CardContent>
            {recentDeliveries.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No active deliveries
              </div>
            ) : (
              <div className="space-y-3">
                {recentDeliveries.map((delivery) => (
                  <Link
                    key={delivery.id}
                    href={`/delivery-notes/${delivery.id}`}
                  >
                    <div 
                      className="flex items-center justify-between p-3 border rounded-lg hover-elevate cursor-pointer"
                      data-testid={`delivery-${delivery.id}`}
                    >
                      <div className="flex-1">
                        <p className="font-medium">{delivery.deliveryNoteNumber}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(delivery.deliveryDate).toLocaleDateString()}
                        </p>
                      </div>
                      <StatusBadge status={delivery.status} type="delivery" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Driver Performance */}
        <Card>
          <CardHeader>
            <CardTitle>Driver Performance</CardTitle>
            <CardDescription>Top performing drivers</CardDescription>
          </CardHeader>
          <CardContent>
            {driverStats.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No driver assignments yet
              </div>
            ) : (
              <div className="space-y-3">
                {driverStats.slice(0, 5).map((driver, index) => (
                  <div 
                    key={index} 
                    className="flex items-center justify-between p-3 border rounded-lg"
                    data-testid={`driver-${index}`}
                  >
                    <div className="flex items-center gap-3">
                      <Users className="w-8 h-8 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{driver.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {driver.assigned} assigned, {driver.delivered} delivered
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium">
                        {driver.assigned > 0 
                          ? Math.round((driver.delivered / driver.assigned) * 100) 
                          : 0}%
                      </p>
                      <p className="text-xs text-muted-foreground">Success rate</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
