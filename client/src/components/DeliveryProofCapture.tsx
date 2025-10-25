import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Camera, MapPin, PenTool, Upload, X } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface DeliveryProofCaptureProps {
  deliveryNoteId: string;
  onSuccess?: () => void;
}

export function DeliveryProofCapture({ deliveryNoteId, onSuccess }: DeliveryProofCaptureProps) {
  const { toast } = useToast();
  const [proofType, setProofType] = useState<"photo" | "signature" | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [signature, setSignature] = useState<string>("");
  const [gpsLocation, setGpsLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const captureGPS = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setGpsLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          toast({
            title: "GPS Location Captured",
            description: `Lat: ${position.coords.latitude.toFixed(6)}, Lng: ${position.coords.longitude.toFixed(6)}`,
          });
        },
        (error) => {
          toast({
            variant: "destructive",
            title: "GPS Error",
            description: "Unable to get location. Please enable location services.",
          });
        }
      );
    } else {
      toast({
        variant: "destructive",
        title: "GPS Not Supported",
        description: "Your browser doesn't support geolocation.",
      });
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setIsDrawing(true);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = "touches" in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = "touches" in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = "touches" in e ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = "touches" in e ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      setSignature(canvas.toDataURL());
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setSignature("");
      }
    }
  };

  useEffect(() => {
    if (proofType === "signature" && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [proofType]);

  const handleSubmit = async () => {
    if (!proofType) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Please select a proof type",
      });
      return;
    }

    if (proofType === "photo" && !photoPreview) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Please upload a photo",
      });
      return;
    }

    if (proofType === "signature" && !signature) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Please provide a signature",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: any = {
        proofType,
        remarks,
      };

      if (gpsLocation) {
        payload.gpsLat = gpsLocation.lat;
        payload.gpsLng = gpsLocation.lng;
      }

      if (proofType === "photo" && photoPreview) {
        payload.photoData = photoPreview; // Send base64 data URL
      } else if (proofType === "signature" && signature) {
        payload.signature = signature; // Send base64 data URL
      }

      await apiRequest("POST", `/api/delivery-notes/${deliveryNoteId}/proof`, payload);

      toast({
        title: "Proof Added",
        description: "Delivery proof has been recorded successfully",
      });

      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes", deliveryNoteId] });
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes", deliveryNoteId, "proofs"] });

      setProofType(null);
      setPhotoFile(null);
      setPhotoPreview(null);
      setSignature("");
      setRemarks("");
      setGpsLocation(null);
      clearSignature();

      if (onSuccess) onSuccess();
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to add delivery proof",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add Delivery Proof</CardTitle>
        <CardDescription>Upload photo or capture signature as proof of delivery</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!proofType && (
          <div className="grid grid-cols-2 gap-4">
            <Button
              variant="outline"
              className="h-24 flex flex-col gap-2"
              onClick={() => setProofType("photo")}
              data-testid="button-select-photo"
            >
              <Camera className="w-8 h-8" />
              <span>Photo</span>
            </Button>
            <Button
              variant="outline"
              className="h-24 flex flex-col gap-2"
              onClick={() => setProofType("signature")}
              data-testid="button-select-signature"
            >
              <PenTool className="w-8 h-8" />
              <span>Signature</span>
            </Button>
          </div>
        )}

        {proofType === "photo" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Upload Photo</Label>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setProofType(null);
                  setPhotoFile(null);
                  setPhotoPreview(null);
                }}
                data-testid="button-cancel-photo"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelect}
              data-testid="input-photo-file"
            />
            {photoPreview && (
              <div className="border rounded-lg p-4">
                <img
                  src={photoPreview}
                  alt="Preview"
                  className="w-full max-h-64 object-contain"
                  data-testid="img-photo-preview"
                />
              </div>
            )}
          </div>
        )}

        {proofType === "signature" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label>Digital Signature</Label>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSignature}
                  data-testid="button-clear-signature"
                >
                  Clear
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setProofType(null);
                    clearSignature();
                  }}
                  data-testid="button-cancel-signature"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
            <canvas
              ref={canvasRef}
              width={400}
              height={200}
              className="border rounded-lg w-full cursor-crosshair bg-white"
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
              data-testid="canvas-signature"
            />
            <p className="text-sm text-muted-foreground">Draw your signature above</p>
          </div>
        )}

        {proofType && (
          <>
            <div className="space-y-2">
              <Label htmlFor="remarks">Remarks (Optional)</Label>
              <Textarea
                id="remarks"
                placeholder="Add any notes about the delivery..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                data-testid="input-proof-remarks"
              />
            </div>

            <div className="space-y-2">
              <Label>GPS Location</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={captureGPS}
                  disabled={!!gpsLocation}
                  data-testid="button-capture-gps"
                >
                  <MapPin className="w-4 h-4 mr-2" />
                  {gpsLocation ? "Location Captured" : "Capture Location"}
                </Button>
                {gpsLocation && (
                  <span className="text-sm text-muted-foreground" data-testid="text-gps-location">
                    {gpsLocation.lat.toFixed(6)}, {gpsLocation.lng.toFixed(6)}
                  </span>
                )}
              </div>
            </div>

            <Button
              className="w-full"
              onClick={handleSubmit}
              disabled={isSubmitting}
              data-testid="button-submit-proof"
            >
              <Upload className="w-4 h-4 mr-2" />
              {isSubmitting ? "Submitting..." : "Submit Proof"}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
