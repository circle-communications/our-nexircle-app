import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Package, MapPin, Calendar, CheckCircle, Clock, Truck, XCircle } from "lucide-react";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import StatusBadge from "@/components/StatusBadge";
import type { DeliveryNote, DeliveryEvent } from "@shared/schema";

export default function PublicTracking() {
  const params = useParams();
  const qrToken = params.token;

  // Public endpoint to fetch delivery note by QR token
  const { data, isLoading, error } = useQuery<{ deliveryNote: DeliveryNote; events: DeliveryEvent[] }>({
    queryKey: ["/api/track", qrToken],
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          <p className="mt-4 text-muted-foreground">Loading delivery information...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <XCircle className="w-5 h-5 text-destructive" />
              Tracking Not Found
            </CardTitle>
            <CardDescription>
              The delivery tracking information you're looking for could not be found or has expired.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const { deliveryNote, events } = data;

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "draft":
        return <Clock className="w-5 h-5" />;
      case "dispatched":
        return <Package className="w-5 h-5" />;
      case "out_for_delivery":
        return <Truck className="w-5 h-5" />;
      case "delivered":
        return <CheckCircle className="w-5 h-5" />;
      case "returned":
      case "cancelled":
        return <XCircle className="w-5 h-5" />;
      default:
        return <Clock className="w-5 h-5" />;
    }
  };

  const getStatusMessage = (status: string) => {
    switch (status) {
      case "draft":
        return "Your delivery is being prepared";
      case "dispatched":
        return "Your delivery has been dispatched";
      case "out_for_delivery":
        return "Your delivery is on the way";
      case "delivered":
        return "Your delivery has been completed";
      case "returned":
        return "Delivery was returned";
      case "cancelled":
        return "Delivery was cancelled";
      default:
        return "Delivery status unknown";
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container max-w-4xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Track Your Delivery</h1>
              <p className="text-muted-foreground mt-1">
                Delivery Note #{deliveryNote.deliveryNoteNumber}
              </p>
            </div>
            <StatusBadge status={deliveryNote.status} type="delivery" />
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container max-w-4xl mx-auto px-4 py-8 space-y-6">
        {/* Status Card */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex-shrink-0">
                {getStatusIcon(deliveryNote.status)}
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-lg">{getStatusMessage(deliveryNote.status)}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Last updated: {new Date(deliveryNote.updatedAt || deliveryNote.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Delivery Details */}
        <Card>
          <CardHeader>
            <CardTitle>Delivery Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Delivery Date</p>
                  <p className="text-sm text-muted-foreground">
                    {new Date(deliveryNote.deliveryDate).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Delivery Address</p>
                  <p className="text-sm text-muted-foreground">
                    {deliveryNote.deliveryAddress}
                  </p>
                </div>
              </div>
            </div>
            {deliveryNote.trackingNumber && (
              <div className="flex items-start gap-3">
                <Package className="w-5 h-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-medium">Tracking Number</p>
                  <p className="text-sm text-muted-foreground font-mono">
                    {deliveryNote.trackingNumber}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Timeline */}
        {events.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Delivery Timeline</CardTitle>
              <CardDescription>Track the progress of your delivery</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {events.map((event, index) => (
                  <div key={event.id} className="flex gap-4" data-testid={`timeline-event-${index}`}>
                    <div className="flex flex-col items-center">
                      <div className={`w-2 h-2 rounded-full ${index === 0 ? 'bg-primary' : 'bg-muted'}`}></div>
                      {index < events.length - 1 && (
                        <div className="w-0.5 h-full bg-border mt-1"></div>
                      )}
                    </div>
                    <div className="flex-1 pb-4">
                      <p className="font-medium capitalize">
                        {event.eventType.replace('_', ' ')}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(event.timestamp).toLocaleString()}
                      </p>
                      {event.remarks && (
                        <p className="text-sm text-muted-foreground mt-1">{event.remarks}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <div className="text-center text-sm text-muted-foreground pt-8">
          <p>Need help? Contact customer support</p>
          <p className="mt-1">Powered by SmartInvoice</p>
        </div>
      </div>
    </div>
  );
}
