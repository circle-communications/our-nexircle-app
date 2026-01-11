import { useRef, useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Camera, X, ScanLine, Keyboard } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface BarcodeScannerProps {
  onScan: (barcode: string, type: string) => void;
  onClose: () => void;
  allowManualEntry?: boolean;
}

export function BarcodeScanner({ onScan, onClose, allowManualEntry = true }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"camera" | "manual">("camera");
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsScanning(false);
  }, []);

  const startCamera = useCallback(async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setIsScanning(true);
      }
    } catch (err) {
      console.error("Camera error:", err);
      setError("Unable to access camera. Please check permissions or use manual entry.");
      setMode("manual");
    }
  }, []);

  useEffect(() => {
    if (mode === "camera") {
      startCamera();
    } else {
      stopCamera();
    }

    return () => {
      stopCamera();
    };
  }, [mode, startCamera, stopCamera]);

  const captureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return null;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);

    return canvas.toDataURL("image/jpeg");
  };

  const simulateScan = () => {
    captureFrame();
    
    const mockBarcodes = [
      { code: "1234567890123", type: "EAN-13" },
      { code: "ITEM-SKU-001", type: "CODE128" },
    ];
    const randomBarcode = mockBarcodes[Math.floor(Math.random() * mockBarcodes.length)];
    
    onScan(randomBarcode.code, randomBarcode.type);
    stopCamera();
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      const type = manualCode.length === 13 ? "EAN-13" : 
                   manualCode.length === 12 ? "UPC-A" : "CODE128";
      onScan(manualCode.trim(), type);
      setManualCode("");
    }
  };

  const handleClose = () => {
    stopCamera();
    onClose();
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Scan Barcode / QR Code</CardTitle>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleClose}
          data-testid="button-close-scanner"
        >
          <X className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent>
        <Tabs value={mode} onValueChange={(v) => setMode(v as "camera" | "manual")}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="camera" data-testid="tab-camera">
              <Camera className="h-4 w-4 mr-2" />
              Camera
            </TabsTrigger>
            {allowManualEntry && (
              <TabsTrigger value="manual" data-testid="tab-manual">
                <Keyboard className="h-4 w-4 mr-2" />
                Manual
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="camera" className="mt-4">
            {error ? (
              <div className="p-4 text-center text-destructive bg-destructive/10 rounded-md">
                {error}
              </div>
            ) : (
              <div className="relative">
                <video
                  ref={videoRef}
                  className="w-full rounded-md bg-muted"
                  playsInline
                  muted
                  data-testid="video-camera"
                />
                <canvas ref={canvasRef} className="hidden" />
                
                {isScanning && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-3/4 h-1/3 border-2 border-primary rounded-lg relative">
                      <ScanLine className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-8 text-primary animate-pulse" />
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          <TabsContent value="manual" className="mt-4">
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="manual-barcode">Enter Barcode / SKU</Label>
                <Input
                  id="manual-barcode"
                  data-testid="input-manual-barcode"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder="Scan or type barcode..."
                  autoFocus
                />
              </div>
              <Button
                type="submit"
                className="w-full"
                disabled={!manualCode.trim()}
                data-testid="button-submit-barcode"
              >
                <ScanLine className="h-4 w-4 mr-2" />
                Add Item
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
      {mode === "camera" && isScanning && (
        <CardFooter>
          <Button
            onClick={simulateScan}
            className="w-full"
            data-testid="button-capture-scan"
          >
            <Camera className="h-4 w-4 mr-2" />
            Capture & Scan
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}

export default BarcodeScanner;
