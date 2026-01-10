import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Package, MapPin, User, Phone, Calendar, Truck, QrCode, Camera, FileText, CheckCircle, Clock, Download } from "lucide-react";
import { Link, useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import type { DeliveryNote, DeliveryNoteItem, Client, DeliveryQrCode, DeliveryEvent, DeliveryProof } from "@shared/schema";
import StatusBadge from "@/components/StatusBadge";
import { Loader2 } from "lucide-react";
import { DeliveryProofCapture } from "@/components/DeliveryProofCapture";
import { DeliveryMap } from "@/components/DeliveryMap";

export default function DeliveryNoteDetail() {
  const params = useParams();
  const { toast } = useToast();
  const [qrCode, setQrCode] = useState<DeliveryQrCode | null>(null);
  const [events, setEvents] = useState<DeliveryEvent[]>([]);
  const [showProofCapture, setShowProofCapture] = useState(false);
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  const { data, isLoading } = useQuery<{ deliveryNote: DeliveryNote; items: DeliveryNoteItem[] }>({
    queryKey: ["/api/delivery-notes", params.id],
  });

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: proofs = [] } = useQuery<DeliveryProof[]>({
    queryKey: ["/api/delivery-notes", params.id, "proofs"],
  });

  // Generate QR code when page loads
  useEffect(() => {
    if (params.id && !qrCode) {
      fetchOrGenerateQrCode();
    }
  }, [params.id]);

  // Fetch timeline events
  useEffect(() => {
    if (params.id) {
      fetchEvents();
    }
  }, [params.id]);

  const fetchOrGenerateQrCode = async () => {
    try {
      // Try to fetch existing QR code
      let response = await fetch(`/api/delivery-notes/${params.id}/qr`);
      
      if (!response.ok) {
        // Generate new QR code if it doesn't exist
        response = await fetch(`/api/delivery-notes/${params.id}/qr`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (response.ok) {
        const qrData = await response.json();
        setQrCode(qrData);
      }
    } catch (error) {
      console.error('Failed to fetch/generate QR code:', error);
    }
  };

  const fetchEvents = async () => {
    try {
      const response = await fetch(`/api/delivery-notes/${params.id}/events`);
      if (response.ok) {
        const eventsData = await response.json();
        setEvents(eventsData);
      }
    } catch (error) {
      console.error('Failed to fetch events:', error);
    }
  };

  const updateStatusMutation = useMutation({
    mutationFn: async (newStatus: string) => {
      const response = await fetch(`/api/delivery-notes/${params.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!response.ok) {
        throw new Error('Failed to update status');
      }

      // Log status change event
      await fetch(`/api/delivery-notes/${params.id}/event`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: newStatus === 'dispatched' ? 'dispatched' : newStatus === 'delivered' ? 'delivered' : 'status_changed',
          timestamp: new Date().toISOString(),
          remarks: `Status updated to ${newStatus}`,
        }),
      });

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes", params.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes/paginated"] });
      fetchEvents();
      toast({
        title: "Status updated",
        description: "Delivery note status has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update delivery note status.",
        variant: "destructive",
      });
    },
  });

  const handleDownloadPDF = async () => {
    try {
      setIsDownloadingPDF(true);
      const response = await fetch(`/api/delivery-notes/${params.id}/generate-pdf`, {
        method: 'POST',
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Failed to generate PDF");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `delivery-note-${data?.deliveryNote.deliveryNoteNumber || params.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "PDF Downloaded",
        description: "Delivery note has been downloaded successfully.",
      });
    } catch (error) {
      console.error('Failed to download PDF:', error);
      toast({
        title: "Error",
        description: "Failed to generate PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[500px]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-[500px] space-y-4">
        <Package className="w-16 h-16 text-muted-foreground" />
        <h3 className="text-lg font-semibold">Delivery note not found</h3>
        <Link href="/delivery-notes">
          <Button variant="outline">Back to Delivery Notes</Button>
        </Link>
      </div>
    );
  }

  const { deliveryNote, items } = data;
  const client = clients.find(c => c.id === deliveryNote.clientId);

  const getNextStatusActions = () => {
    switch (deliveryNote.status) {
      case 'draft':
        return [{ label: 'Mark as Dispatched', status: 'dispatched', variant: 'default' as const }];
      case 'dispatched':
        return [{ label: 'Out for Delivery', status: 'out_for_delivery', variant: 'default' as const }];
      case 'out_for_delivery':
        return [
          { label: 'Mark as Delivered', status: 'delivered', variant: 'default' as const },
          { label: 'Mark as Returned', status: 'returned', variant: 'outline' as const },
        ];
      default:
        return [];
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/delivery-notes">
            <Button variant="outline" size="icon" data-testid="button-back">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold">{deliveryNote.deliveryNoteNumber}</h1>
            <p className="text-sm md:text-base text-muted-foreground">Delivery note details and tracking</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {getNextStatusActions().map((action) => (
            <Button
              key={action.status}
              variant={action.variant}
              onClick={() => updateStatusMutation.mutate(action.status)}
              disabled={updateStatusMutation.isPending}
              data-testid={`button-status-${action.status}`}
            >
              {action.label}
            </Button>
          ))}
          <Button onClick={handleDownloadPDF} variant="outline" disabled={isDownloadingPDF} data-testid="button-download-pdf">
            {isDownloadingPDF ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Download PDF
          </Button>
          <Link href={`/delivery-notes/${params.id}/edit`}>
            <Button variant="outline" data-testid="button-edit">
              Edit
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Delivery Information</CardTitle>
                <StatusBadge status={deliveryNote.status} type="delivery" />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Client</p>
                  <p className="font-medium" data-testid="text-client">{client?.name || 'Unknown'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Delivery Date</p>
                  <p className="font-medium" data-testid="text-delivery-date">
                    {new Date(deliveryNote.deliveryDate).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <Separator />

              <div>
                <div className="flex items-start gap-2 mb-2">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-1" />
                  <div>
                    <p className="text-sm text-muted-foreground">Delivery Address</p>
                    <p className="font-medium" data-testid="text-delivery-address">{deliveryNote.deliveryAddress}</p>
                  </div>
                </div>
              </div>

              {(deliveryNote.contactPerson || deliveryNote.contactPhone) && (
                <>
                  <Separator />
                  <div className="grid grid-cols-2 gap-4">
                    {deliveryNote.contactPerson && (
                      <div className="flex items-start gap-2">
                        <User className="w-4 h-4 text-muted-foreground mt-1" />
                        <div>
                          <p className="text-sm text-muted-foreground">Contact Person</p>
                          <p className="font-medium">{deliveryNote.contactPerson}</p>
                        </div>
                      </div>
                    )}
                    {deliveryNote.contactPhone && (
                      <div className="flex items-start gap-2">
                        <Phone className="w-4 h-4 text-muted-foreground mt-1" />
                        <div>
                          <p className="text-sm text-muted-foreground">Contact Phone</p>
                          <p className="font-medium">{deliveryNote.contactPhone}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {(deliveryNote.driverName || deliveryNote.vehicleNumber) && (
                <>
                  <Separator />
                  <div className="grid grid-cols-2 gap-4">
                    {deliveryNote.driverName && (
                      <div className="flex items-start gap-2">
                        <Truck className="w-4 h-4 text-muted-foreground mt-1" />
                        <div>
                          <p className="text-sm text-muted-foreground">Driver</p>
                          <p className="font-medium">{deliveryNote.driverName}</p>
                        </div>
                      </div>
                    )}
                    {deliveryNote.vehicleNumber && (
                      <div>
                        <p className="text-sm text-muted-foreground">Vehicle Number</p>
                        <p className="font-medium">{deliveryNote.vehicleNumber}</p>
                      </div>
                    )}
                  </div>
                </>
              )}

              {deliveryNote.notes && (
                <>
                  <Separator />
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Notes</p>
                    <p className="text-sm">{deliveryNote.notes}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {items.map((item, index) => (
                  <div key={index} className="p-4 border rounded-lg" data-testid={`item-${index}`}>
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium">{item.itemName}</p>
                        {item.description && (
                          <p className="text-sm text-muted-foreground">{item.description}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{item.quantityDelivered} {item.unit}</p>
                        <p className="text-sm text-muted-foreground">of {item.quantityOrdered} ordered</p>
                      </div>
                    </div>
                    {item.batchNumber && (
                      <p className="text-sm text-muted-foreground">Batch: {item.batchNumber}</p>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {events.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Delivery Timeline</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {events.map((event, index) => (
                    <div key={event.id} className="flex gap-4" data-testid={`event-${index}`}>
                      <div className="flex flex-col items-center">
                        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-primary/10 text-primary">
                          <Clock className="w-4 h-4" />
                        </div>
                        {index < events.length - 1 && (
                          <div className="w-0.5 flex-1 bg-border mt-2" />
                        )}
                      </div>
                      <div className="flex-1 pb-4">
                        <p className="font-medium capitalize">{event.eventType.replace('_', ' ')}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(event.timestamp).toLocaleString()}
                        </p>
                        {event.remarks && (
                          <p className="text-sm text-muted-foreground mt-1">{event.remarks}</p>
                        )}
                        {event.gpsLat && event.gpsLng && (
                          <p className="text-xs text-muted-foreground mt-1">
                            📍 {event.gpsLat}, {event.gpsLng}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {qrCode && (
            <Card>
              <CardHeader>
                <CardTitle>Tracking QR Code</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center space-y-4">
                <div className="bg-white p-4 rounded-lg">
                  <img 
                    src={qrCode.qrImageUrl || ''} 
                    alt="Delivery QR Code" 
                    className="w-full max-w-[200px]"
                    data-testid="img-qr-code"
                  />
                </div>
                <p className="text-xs text-center text-muted-foreground">
                  Scan to track delivery status
                </p>
                {qrCode.expiresAt && (
                  <p className="text-xs text-center text-muted-foreground">
                    Expires: {new Date(qrCode.expiresAt).toLocaleDateString()}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {showProofCapture ? (
            <DeliveryProofCapture 
              deliveryNoteId={params.id || ""} 
              onSuccess={() => setShowProofCapture(false)}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button 
                  className="w-full" 
                  variant="outline" 
                  onClick={() => setShowProofCapture(true)}
                  data-testid="button-add-proof"
                >
                  <Camera className="w-4 h-4 mr-2" />
                  Add Delivery Proof
                </Button>
                <Button className="w-full" variant="outline" data-testid="button-print">
                  <FileText className="w-4 h-4 mr-2" />
                  Print Delivery Note
                </Button>
                <Button className="w-full" variant="outline" data-testid="button-share-qr">
                  <QrCode className="w-4 h-4 mr-2" />
                  Share QR Code
                </Button>
              </CardContent>
            </Card>
          )}

          {proofs.length > 0 && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Delivery Proofs</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {proofs.map((proof, index) => (
                    <div key={proof.id} className="border rounded-lg p-4" data-testid={`proof-${index}`}>
                      <div className="flex items-center justify-between mb-2">
                        <Badge variant="outline" data-testid={`proof-type-${index}`}>
                          {proof.proofType === "photo" ? "Photo" : "Signature"}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(proof.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {proof.fileUrl && (
                        <img 
                          src={proof.fileUrl} 
                          alt={proof.proofType === "signature" ? "Signature" : "Delivery proof"} 
                          className="w-full border rounded"
                          data-testid={`proof-${proof.proofType}-${index}`}
                        />
                      )}
                      {proof.metadata && (
                        <p className="text-sm mt-2 text-muted-foreground">{proof.metadata}</p>
                      )}
                      {proof.gpsLat && proof.gpsLng && (
                        <p className="text-xs mt-2 text-muted-foreground">
                          📍 {proof.gpsLat}, {proof.gpsLng}
                        </p>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Show map for the latest proof with GPS coordinates */}
              {proofs.find(p => p.gpsLat && p.gpsLng) && (
                <Card>
                  <CardHeader>
                    <CardTitle>Delivery Location</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <DeliveryMap
                      latitude={parseFloat(proofs.find(p => p.gpsLat && p.gpsLng)?.gpsLat || "0")}
                      longitude={parseFloat(proofs.find(p => p.gpsLat && p.gpsLng)?.gpsLng || "0")}
                      title="Delivery Location"
                      description={`Proof captured at ${new Date(proofs.find(p => p.gpsLat && p.gpsLng)?.createdAt || "").toLocaleString()}`}
                    />
                  </CardContent>
                </Card>
              )}
            </>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Statistics</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Total Items</span>
                <span className="font-medium">{deliveryNote.totalItems ?? items.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Status</span>
                <StatusBadge status={deliveryNote.status} type="delivery" />
              </div>
              {deliveryNote.trackingNumber && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Tracking #</span>
                  <span className="font-medium text-sm">{deliveryNote.trackingNumber}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
