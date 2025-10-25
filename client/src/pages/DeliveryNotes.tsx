import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, Package, Truck, Loader2, Camera, PenTool, MapPin, CheckCircle } from "lucide-react";
import { Link } from "wouter";
import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import type { DeliveryNote, Client, DeliveryProof } from "@shared/schema";
import StatusBadge from "@/components/StatusBadge";
import EmptyState from "@/components/EmptyState";

interface EnrichedDeliveryNote extends DeliveryNote {
  clientName: string;
  hasPhotos: boolean;
  hasSignature: boolean;
  hasGPS: boolean;
  proofCount: number;
}

export default function DeliveryNotes() {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [enrichedNotes, setEnrichedNotes] = useState<EnrichedDeliveryNote[]>([]);

  const { data: deliveryNotes = [], isLoading: loadingNotes } = useQuery<DeliveryNote[]>({
    queryKey: ["/api/delivery-notes"],
  });

  const { data: clients = [], isLoading: loadingClients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const isLoading = loadingNotes || loadingClients;

  // Fetch proofs for each delivery note and enrich data
  useEffect(() => {
    let isCancelled = false;

    async function enrichNotesWithProofs() {
      // Handle empty case - clear enriched notes immediately
      if (deliveryNotes.length === 0) {
        if (!isCancelled) {
          setEnrichedNotes([]);
        }
        return;
      }

      const enriched = await Promise.all(
        deliveryNotes.map(async (note) => {
          const client = clients.find(c => c.id === note.clientId);
          
          // Fetch proofs for this delivery note
          let hasPhotos = false;
          let hasSignature = false;
          let hasGPS = false;
          let proofCount = 0;

          try {
            const proofsResponse = await fetch(`/api/delivery-notes/${note.id}/proofs`);
            if (proofsResponse.ok) {
              const proofs: DeliveryProof[] = await proofsResponse.json();
              proofCount = proofs.length;
              hasPhotos = proofs.some(p => p.proofType === "photo");
              hasSignature = proofs.some(p => p.proofType === "signature");
              hasGPS = proofs.some(p => p.gpsLat && p.gpsLng) || !!(note.gpsLat && note.gpsLng);
            }
          } catch (error) {
            console.error('Failed to fetch proofs for note:', note.id);
          }

          return {
            ...note,
            clientName: client?.name || "Unknown Client",
            hasPhotos,
            hasSignature,
            hasGPS,
            proofCount,
          };
        })
      );

      // Only update state if this effect hasn't been cancelled
      if (!isCancelled) {
        setEnrichedNotes(enriched);
      }
    }

    enrichNotesWithProofs();

    // Cleanup function to cancel stale updates
    return () => {
      isCancelled = true;
    };
  }, [deliveryNotes, clients]);

  const filteredNotes = enrichedNotes.filter((note) => {
    const matchesSearch =
      note.deliveryNoteNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      note.clientName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = activeTab === "all" || note.status === activeTab;
    return matchesSearch && matchesTab;
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[500px]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Delivery Notes</h1>
          <p className="text-muted-foreground">Track and manage product deliveries</p>
        </div>
        <Link href="/delivery-notes/new">
          <Button data-testid="button-create-delivery-note">
            <Plus className="w-4 h-4 mr-2" />
            Create Delivery Note
          </Button>
        </Link>
      </div>

      <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="Search delivery notes..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-delivery-notes"
          />
        </div>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full md:w-auto">
          <TabsList>
            <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
            <TabsTrigger value="draft" data-testid="tab-draft">Draft</TabsTrigger>
            <TabsTrigger value="dispatched" data-testid="tab-dispatched">Dispatched</TabsTrigger>
            <TabsTrigger value="out_for_delivery" data-testid="tab-out-for-delivery">Out for Delivery</TabsTrigger>
            <TabsTrigger value="delivered" data-testid="tab-delivered">Delivered</TabsTrigger>
            <TabsTrigger value="returned" data-testid="tab-returned">Returned</TabsTrigger>
            <TabsTrigger value="cancelled" data-testid="tab-cancelled">Cancelled</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {filteredNotes.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No delivery notes found"
          description="Create your first delivery note to track shipments."
          actionLabel="Create Delivery Note"
          onAction={() => window.location.href = "/delivery-notes/new"}
        />
      ) : (
        <div className="space-y-3">
          {filteredNotes.map((note) => (
            <Card key={note.id} className="hover-elevate active-elevate-2" data-testid={`card-delivery-note-${note.deliveryNoteNumber}`}>
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1">
                    <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary">
                      <Package className="w-6 h-6" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <Link href={`/delivery-notes/${note.id}`}>
                          <h3 className="font-semibold hover:text-primary" data-testid={`text-delivery-note-number-${note.deliveryNoteNumber}`}>{note.deliveryNoteNumber}</h3>
                        </Link>
                        <StatusBadge status={note.status} type="delivery" />
                      </div>
                      <p className="text-sm text-muted-foreground mb-2" data-testid={`text-client-name-${note.deliveryNoteNumber}`}>{note.clientName}</p>
                      <div className="flex items-center gap-4 flex-wrap">
                        <span className="text-xs text-muted-foreground">
                          Delivery: {new Date(note.deliveryDate).toLocaleDateString()}
                        </span>
                        {note.trackingNumber && (
                          <span className="text-xs text-muted-foreground">
                            Tracking: {note.trackingNumber}
                          </span>
                        )}
                      </div>
                      {note.proofCount > 0 && (
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          {note.hasPhotos && (
                            <Badge variant="secondary" className="text-xs gap-1" data-testid={`badge-has-photos-${note.deliveryNoteNumber}`}>
                              <Camera className="w-3 h-3" />
                              Photo
                            </Badge>
                          )}
                          {note.hasSignature && (
                            <Badge variant="secondary" className="text-xs gap-1" data-testid={`badge-has-signature-${note.deliveryNoteNumber}`}>
                              <PenTool className="w-3 h-3" />
                              Signature
                            </Badge>
                          )}
                          {note.hasGPS && (
                            <Badge variant="secondary" className="text-xs gap-1" data-testid={`badge-has-gps-${note.deliveryNoteNumber}`}>
                              <MapPin className="w-3 h-3" />
                              GPS
                            </Badge>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground mb-1">Status</p>
                      <p className="text-sm font-medium capitalize">{note.status.replace('_', ' ')}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" data-testid={`button-view-${note.deliveryNoteNumber}`}>
                        <Truck className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
