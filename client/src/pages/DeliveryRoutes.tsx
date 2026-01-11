import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Route, MapPin, Plus, Navigation, Truck, Clock, CheckCircle, Play, Trash2, Settings } from "lucide-react";
import type { DeliveryNote } from "@shared/schema";

interface DeliveryRoute {
  id: string;
  routeName: string;
  routeDate: string;
  status: "planning" | "optimized" | "in_progress" | "completed" | "cancelled";
  assignedDriverId: string | null;
  driverName: string | null;
  vehicleNumber: string | null;
  startAddress: string | null;
  totalDistance: string | null;
  totalDuration: number | null;
  totalStops: number;
  completedStops: number;
}

export default function DeliveryRoutes() {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split("T")[0]);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showAddDeliveriesDialog, setShowAddDeliveriesDialog] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState<DeliveryRoute | null>(null);
  const [selectedDeliveries, setSelectedDeliveries] = useState<string[]>([]);
  const [newRoute, setNewRoute] = useState({
    routeName: "",
    routeDate: new Date().toISOString().split("T")[0],
    driverName: "",
    vehicleNumber: "",
    startAddress: "",
  });

  const { data: routes = [], isLoading } = useQuery<DeliveryRoute[]>({
    queryKey: ["/api/delivery-routes"],
  });

  const { data: users = [] } = useQuery<any[]>({
    queryKey: ["/api/users"],
  });

  const { data: availableDeliveries = [] } = useQuery<DeliveryNote[]>({
    queryKey: ["/api/delivery-routes/available", selectedDate],
    enabled: showAddDeliveriesDialog,
  });

  const createRouteMutation = useMutation({
    mutationFn: async (data: typeof newRoute) => {
      const response = await apiRequest("POST", "/api/delivery-routes", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-routes"] });
      setShowCreateDialog(false);
      setNewRoute({
        routeName: "",
        routeDate: new Date().toISOString().split("T")[0],
        driverName: "",
        vehicleNumber: "",
        startAddress: "",
      });
      toast({ title: "Route created", description: "New delivery route has been created" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create route", variant: "destructive" });
    },
  });

  const addDeliveriesMutation = useMutation({
    mutationFn: async ({ routeId, deliveryNoteIds }: { routeId: string; deliveryNoteIds: string[] }) => {
      const response = await apiRequest("POST", `/api/delivery-routes/${routeId}/add-deliveries`, { deliveryNoteIds });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-routes"] });
      setShowAddDeliveriesDialog(false);
      setSelectedDeliveries([]);
      toast({ title: "Deliveries added", description: "Deliveries have been added to the route" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add deliveries", variant: "destructive" });
    },
  });

  const optimizeRouteMutation = useMutation({
    mutationFn: async (routeId: string) => {
      const response = await apiRequest("POST", `/api/delivery-routes/${routeId}/optimize`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-routes"] });
      toast({ title: "Route optimized", description: "Delivery sequence has been optimized by location" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to optimize route", variant: "destructive" });
    },
  });

  const deleteRouteMutation = useMutation({
    mutationFn: async (routeId: string) => {
      await apiRequest("DELETE", `/api/delivery-routes/${routeId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-routes"] });
      toast({ title: "Route deleted", description: "Delivery route has been deleted" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete route", variant: "destructive" });
    },
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      planning: { variant: "outline", label: "Planning" },
      optimized: { variant: "secondary", label: "Optimized" },
      in_progress: { variant: "default", label: "In Progress" },
      completed: { variant: "secondary", label: "Completed" },
      cancelled: { variant: "destructive", label: "Cancelled" },
    };
    const { variant, label } = variants[status] || { variant: "outline", label: status };
    return <Badge variant={variant}>{label}</Badge>;
  };

  const handleAddDeliveries = (route: DeliveryRoute) => {
    setSelectedRoute(route);
    setShowAddDeliveriesDialog(true);
  };

  const toggleDeliverySelection = (id: string) => {
    setSelectedDeliveries(prev =>
      prev.includes(id) ? prev.filter(d => d !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Delivery Route Planning</h1>
          <p className="text-muted-foreground">Optimize delivery routes by grouping stops by location</p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)} data-testid="button-create-route">
          <Plus className="w-4 h-4 mr-2" />
          Create Route
        </Button>
      </div>

      <div className="flex gap-4 items-center">
        <Label htmlFor="filter-date">Filter by Date:</Label>
        <Input
          id="filter-date"
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          className="w-auto"
          data-testid="input-filter-date"
        />
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Loading routes...</div>
      ) : routes.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Route className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No delivery routes</h3>
            <p className="text-muted-foreground mb-4">Create a route to start optimizing your deliveries</p>
            <Button onClick={() => setShowCreateDialog(true)} data-testid="button-create-route-empty">
              <Plus className="w-4 h-4 mr-2" />
              Create Route
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {routes.map((route) => (
            <Card key={route.id} data-testid={`card-route-${route.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">{route.routeName}</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {new Date(route.routeDate).toLocaleDateString()}
                    </p>
                  </div>
                  {getStatusBadge(route.status)}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex items-center gap-2">
                    <Truck className="w-4 h-4 text-muted-foreground" />
                    <span>{route.driverName || "Unassigned"}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    <span>{route.totalStops} stops</span>
                  </div>
                  {route.totalDistance && (
                    <div className="flex items-center gap-2">
                      <Navigation className="w-4 h-4 text-muted-foreground" />
                      <span>{parseFloat(route.totalDistance).toFixed(1)} km</span>
                    </div>
                  )}
                  {route.totalDuration && (
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-muted-foreground" />
                      <span>{Math.round(route.totalDuration / 60)} min</span>
                    </div>
                  )}
                </div>

                {route.totalStops > 0 && (
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">
                      {route.completedStops} / {route.totalStops} completed
                    </span>
                    <div className="flex-1 bg-muted rounded-full h-2">
                      <div
                        className="bg-primary rounded-full h-2 transition-all"
                        style={{ width: `${(route.completedStops / route.totalStops) * 100}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex gap-2 flex-wrap">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleAddDeliveries(route)}
                    data-testid={`button-add-deliveries-${route.id}`}
                  >
                    <Plus className="w-3 h-3 mr-1" />
                    Add
                  </Button>
                  {route.totalStops > 1 && route.status === "planning" && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => optimizeRouteMutation.mutate(route.id)}
                      disabled={optimizeRouteMutation.isPending}
                      data-testid={`button-optimize-${route.id}`}
                    >
                      <Settings className="w-3 h-3 mr-1" />
                      Optimize
                    </Button>
                  )}
                  {route.status === "optimized" && (
                    <Button size="sm" data-testid={`button-start-${route.id}`}>
                      <Play className="w-3 h-3 mr-1" />
                      Start
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => deleteRouteMutation.mutate(route.id)}
                    data-testid={`button-delete-${route.id}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Delivery Route</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="route-name">Route Name</Label>
              <Input
                id="route-name"
                value={newRoute.routeName}
                onChange={(e) => setNewRoute({ ...newRoute, routeName: e.target.value })}
                placeholder="e.g., Morning Route - North Zone"
                data-testid="input-route-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="route-date">Date</Label>
              <Input
                id="route-date"
                type="date"
                value={newRoute.routeDate}
                onChange={(e) => setNewRoute({ ...newRoute, routeDate: e.target.value })}
                data-testid="input-route-date"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="driver-name">Driver</Label>
              <Input
                id="driver-name"
                value={newRoute.driverName}
                onChange={(e) => setNewRoute({ ...newRoute, driverName: e.target.value })}
                placeholder="Driver name"
                data-testid="input-driver-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="vehicle">Vehicle Number</Label>
              <Input
                id="vehicle"
                value={newRoute.vehicleNumber}
                onChange={(e) => setNewRoute({ ...newRoute, vehicleNumber: e.target.value })}
                placeholder="Vehicle number"
                data-testid="input-vehicle"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="start-address">Starting Point</Label>
              <Input
                id="start-address"
                value={newRoute.startAddress}
                onChange={(e) => setNewRoute({ ...newRoute, startAddress: e.target.value })}
                placeholder="Warehouse or depot address"
                data-testid="input-start-address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => createRouteMutation.mutate(newRoute)}
              disabled={!newRoute.routeName || createRouteMutation.isPending}
              data-testid="button-save-route"
            >
              Create Route
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddDeliveriesDialog} onOpenChange={setShowAddDeliveriesDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Deliveries to Route</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {availableDeliveries.length === 0 ? (
              <p className="text-center py-4 text-muted-foreground">
                No deliveries available for this date
              </p>
            ) : (
              availableDeliveries.map((delivery) => (
                <div
                  key={delivery.id}
                  className="flex items-start gap-3 p-3 border rounded-md hover-elevate cursor-pointer"
                  onClick={() => toggleDeliverySelection(delivery.id)}
                  data-testid={`checkbox-delivery-${delivery.id}`}
                >
                  <Checkbox
                    checked={selectedDeliveries.includes(delivery.id)}
                    onCheckedChange={() => toggleDeliverySelection(delivery.id)}
                  />
                  <div className="flex-1">
                    <div className="font-medium">{delivery.deliveryNoteNumber}</div>
                    <div className="text-sm text-muted-foreground">{delivery.deliveryAddress}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Contact: {delivery.contactPerson || "N/A"} | {delivery.contactPhone || "N/A"}
                    </div>
                  </div>
                  <Badge variant="outline">{delivery.status}</Badge>
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDeliveriesDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => selectedRoute && addDeliveriesMutation.mutate({
                routeId: selectedRoute.id,
                deliveryNoteIds: selectedDeliveries,
              })}
              disabled={selectedDeliveries.length === 0 || addDeliveriesMutation.isPending}
              data-testid="button-confirm-add-deliveries"
            >
              Add {selectedDeliveries.length} Deliveries
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
