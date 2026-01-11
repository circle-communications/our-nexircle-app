import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Car, Plus, Edit, Trash2, MapPin, Route, Calculator, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { getCurrencySymbol } from "@/lib/currency";
import { format } from "date-fns";

interface MileageEntry {
  id: string;
  travelDate: string;
  origin: string;
  destination: string;
  distance: string;
  distanceUnit: string;
  ratePerUnit: string;
  totalAmount: string;
  purpose: string | null;
  vehicleType: string | null;
  isRoundTrip: boolean;
  expenseId: string | null;
  createdAt: string;
}

interface MileageStats {
  totalDistance: string;
  totalAmount: string;
  count: number;
}

export default function MileageTracker() {
  const { toast } = useToast();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<MileageEntry | null>(null);
  const [formData, setFormData] = useState({
    travelDate: format(new Date(), "yyyy-MM-dd"),
    origin: "",
    destination: "",
    distance: "",
    distanceUnit: "km",
    ratePerUnit: "0.50",
    purpose: "",
    vehicleType: "car",
    isRoundTrip: false,
    createExpense: true,
  });

  const { data: entries = [], isLoading } = useQuery<MileageEntry[]>({
    queryKey: ["/api/mileage-entries"],
  });

  const { data: stats } = useQuery<MileageStats>({
    queryKey: ["/api/mileage-entries/stats"],
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const calculateTotal = () => {
    const distance = parseFloat(formData.distance) || 0;
    const rate = parseFloat(formData.ratePerUnit) || 0;
    const effectiveDistance = formData.isRoundTrip ? distance * 2 : distance;
    return (effectiveDistance * rate).toFixed(2);
  };

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/mileage-entries", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mileage-entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mileage-entries/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      setIsDialogOpen(false);
      resetForm();
      toast({ title: "Success", description: "Mileage entry created successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create mileage entry", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiRequest("PUT", `/api/mileage-entries/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mileage-entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mileage-entries/stats"] });
      setIsDialogOpen(false);
      setEditingEntry(null);
      resetForm();
      toast({ title: "Success", description: "Mileage entry updated successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update mileage entry", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/mileage-entries/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/mileage-entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/mileage-entries/stats"] });
      toast({ title: "Success", description: "Mileage entry deleted successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete mileage entry", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      travelDate: format(new Date(), "yyyy-MM-dd"),
      origin: "",
      destination: "",
      distance: "",
      distanceUnit: "km",
      ratePerUnit: "0.50",
      purpose: "",
      vehicleType: "car",
      isRoundTrip: false,
      createExpense: true,
    });
  };

  const openEditDialog = (entry: MileageEntry) => {
    setEditingEntry(entry);
    setFormData({
      travelDate: format(new Date(entry.travelDate), "yyyy-MM-dd"),
      origin: entry.origin,
      destination: entry.destination,
      distance: entry.distance,
      distanceUnit: entry.distanceUnit,
      ratePerUnit: entry.ratePerUnit,
      purpose: entry.purpose || "",
      vehicleType: entry.vehicleType || "car",
      isRoundTrip: entry.isRoundTrip,
      createExpense: false,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      ...formData,
      travelDate: new Date(formData.travelDate).toISOString(),
      totalAmount: calculateTotal(),
    };

    if (editingEntry) {
      updateMutation.mutate({ id: editingEntry.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const thisMonthCount = entries.filter(e => {
    const date = new Date(e.travelDate);
    const now = new Date();
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  }).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
        <div className="flex-1">
          <h1 className="text-2xl md:text-4xl font-bold tracking-tight mb-2" data-testid="text-module-title">
            Mileage Tracker
          </h1>
          <p className="text-base text-muted-foreground" data-testid="text-module-description">
            Track business travel mileage and calculate reimbursements
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingEntry(null);
            resetForm();
            setIsDialogOpen(true);
          }}
          data-testid="button-new-mileage"
        >
          <Plus className="w-4 h-4 mr-2" />
          New Entry
        </Button>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Route className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Distance</p>
                <p className="text-2xl font-bold">{parseFloat(stats?.totalDistance || "0").toLocaleString()} km</p>
                <p className="text-xs text-muted-foreground">All recorded trips</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-500/10 rounded-lg">
                <Calculator className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Reimbursement</p>
                <p className="text-2xl font-bold">{currencySymbol}{parseFloat(stats?.totalAmount || "0").toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                <p className="text-xs text-muted-foreground">Based on mileage rate</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <Car className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Entries</p>
                <p className="text-2xl font-bold">{stats?.count || 0}</p>
                <p className="text-xs text-muted-foreground">Mileage records</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500/10 rounded-lg">
                <Calendar className="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">This Month</p>
                <p className="text-2xl font-bold">{thisMonthCount}</p>
                <p className="text-xs text-muted-foreground">Current month entries</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Mileage Entries</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="text-center py-12">
              <Car className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">No mileage entries</h3>
              <p className="text-muted-foreground mb-4">Start tracking your business mileage to calculate reimbursements.</p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Mileage Entry
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Route</TableHead>
                  <TableHead>Distance</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead>Expense</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => {
                  const displayDistance = entry.isRoundTrip ? 
                    `${parseFloat(entry.distance) * 2} ${entry.distanceUnit}` :
                    `${entry.distance} ${entry.distanceUnit}`;
                  
                  return (
                    <TableRow key={entry.id}>
                      <TableCell>{format(new Date(entry.travelDate), "MMM d, yyyy")}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-muted-foreground" />
                          <span>{entry.origin}</span>
                          <Route className="w-4 h-4 text-muted-foreground" />
                          <span>{entry.destination}</span>
                          {entry.isRoundTrip && (
                            <Badge variant="secondary" className="ml-1">Round Trip</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <span className="font-medium">{displayDistance}</span>
                          {entry.isRoundTrip && (
                            <span className="text-xs text-muted-foreground ml-1">
                              ({entry.distance} x 2)
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-primary">
                          {currencySymbol}{parseFloat(entry.totalAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </TableCell>
                      <TableCell>{entry.purpose || "-"}</TableCell>
                      <TableCell>
                        {entry.expenseId ? (
                          <Link href={`/expenses/${entry.expenseId}`}>
                            <Badge variant="outline" className="hover-elevate cursor-pointer">View</Badge>
                          </Link>
                        ) : (
                          <Badge variant="secondary">Not linked</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="icon" variant="ghost" onClick={() => openEditDialog(entry)}>
                            <Edit className="w-4 h-4" />
                          </Button>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            onClick={() => {
                              if (confirm("Are you sure you want to delete this mileage entry?")) {
                                deleteMutation.mutate(entry.id);
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle>{editingEntry ? "Edit Mileage Entry" : "New Mileage Entry"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="travelDate">Travel Date *</Label>
                <Input
                  id="travelDate"
                  type="date"
                  value={formData.travelDate}
                  onChange={(e) => setFormData({ ...formData, travelDate: e.target.value })}
                  required
                  data-testid="input-travel-date"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vehicleType">Vehicle Type</Label>
                <Select
                  value={formData.vehicleType}
                  onValueChange={(value) => setFormData({ ...formData, vehicleType: value })}
                >
                  <SelectTrigger data-testid="select-vehicle-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="car">Car</SelectItem>
                    <SelectItem value="motorcycle">Motorcycle</SelectItem>
                    <SelectItem value="bicycle">Bicycle</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="origin">Origin *</Label>
                <Input
                  id="origin"
                  value={formData.origin}
                  onChange={(e) => setFormData({ ...formData, origin: e.target.value })}
                  placeholder="Start location"
                  required
                  data-testid="input-origin"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="destination">Destination *</Label>
                <Input
                  id="destination"
                  value={formData.destination}
                  onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                  placeholder="End location"
                  required
                  data-testid="input-destination"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="distance">Distance *</Label>
                <Input
                  id="distance"
                  type="number"
                  step="0.1"
                  min="0"
                  value={formData.distance}
                  onChange={(e) => setFormData({ ...formData, distance: e.target.value })}
                  placeholder="0"
                  required
                  data-testid="input-distance"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="distanceUnit">Unit</Label>
                <Select
                  value={formData.distanceUnit}
                  onValueChange={(value) => setFormData({ ...formData, distanceUnit: value })}
                >
                  <SelectTrigger data-testid="select-distance-unit">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="km">Kilometers</SelectItem>
                    <SelectItem value="mi">Miles</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="ratePerUnit">Rate per {formData.distanceUnit}</Label>
                <Input
                  id="ratePerUnit"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.ratePerUnit}
                  onChange={(e) => setFormData({ ...formData, ratePerUnit: e.target.value })}
                  placeholder="0.50"
                  data-testid="input-rate"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="purpose">Purpose / Notes</Label>
              <Textarea
                id="purpose"
                value={formData.purpose}
                onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                placeholder="Business meeting, client visit, etc."
                rows={2}
                data-testid="input-purpose"
              />
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="space-y-0.5">
                <Label htmlFor="isRoundTrip">Round Trip</Label>
                <p className="text-sm text-muted-foreground">Double the distance for return journey</p>
              </div>
              <Switch
                id="isRoundTrip"
                checked={formData.isRoundTrip}
                onCheckedChange={(checked) => setFormData({ ...formData, isRoundTrip: checked })}
                data-testid="switch-round-trip"
              />
            </div>

            {!editingEntry && (
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="space-y-0.5">
                  <Label htmlFor="createExpense">Create Expense</Label>
                  <p className="text-sm text-muted-foreground">Automatically create an expense record</p>
                </div>
                <Switch
                  id="createExpense"
                  checked={formData.createExpense}
                  onCheckedChange={(checked) => setFormData({ ...formData, createExpense: checked })}
                  data-testid="switch-create-expense"
                />
              </div>
            )}

            <Card className="bg-primary/5 border-primary/20">
              <CardContent className="pt-4">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm text-muted-foreground">Calculated Amount</p>
                    <p className="text-xs text-muted-foreground">
                      {formData.isRoundTrip ? `${formData.distance} x 2` : formData.distance} {formData.distanceUnit} x {currencySymbol}{formData.ratePerUnit}
                    </p>
                  </div>
                  <p className="text-2xl font-bold text-primary">
                    {currencySymbol}{calculateTotal()}
                  </p>
                </div>
              </CardContent>
            </Card>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-mileage">
                {createMutation.isPending || updateMutation.isPending ? "Saving..." : "Save Entry"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
