import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  CreditCard, 
  Shield,
  CheckCircle2,
  AlertCircle,
  Zap,
  Clock
} from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";

interface AutopayEnrollment {
  id: string;
  status: string;
  paymentMethod: string;
  lastFourDigits: string;
  cardBrand: string;
  maxAmount: string | null;
  enrolledAt: string;
  lastChargeAt: string | null;
  lastChargeAmount: string | null;
}

export default function PortalAutopay() {
  const { toast } = useToast();
  const [showEnrollDialog, setShowEnrollDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [maxAmount, setMaxAmount] = useState("");

  const { data: enrollment, isLoading } = useQuery<AutopayEnrollment | null>({
    queryKey: ["/api/portal/autopay"],
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/portal/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const enrollMutation = useMutation({
    mutationFn: async (data: { maxAmount?: string }) => {
      const response = await apiRequest("POST", "/api/portal/autopay/enroll", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        queryClient.invalidateQueries({ queryKey: ["/api/portal/autopay"] });
        setShowEnrollDialog(false);
        toast({ title: "Autopay enabled", description: "Your automatic payments have been set up" });
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to set up autopay", variant: "destructive" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("DELETE", "/api/portal/autopay");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/portal/autopay"] });
      setShowCancelDialog(false);
      toast({ title: "Autopay cancelled", description: "Automatic payments have been disabled" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to cancel autopay", variant: "destructive" });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async (paused: boolean) => {
      const response = await apiRequest("PATCH", "/api/portal/autopay", {
        status: paused ? "paused" : "active"
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/portal/autopay"] });
      toast({ title: "Status updated" });
    },
  });

  const handleEnroll = () => {
    enrollMutation.mutate({ maxAmount: maxAmount || undefined });
  };

  const isEnrolled = enrollment && enrollment.status !== "cancelled";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Automatic Payments</h1>
          <p className="text-muted-foreground">Set up automatic payment for your invoices</p>
        </div>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center h-48">
            <p className="text-muted-foreground">Loading...</p>
          </CardContent>
        </Card>
      ) : isEnrolled ? (
        <>
          <Alert>
            <CheckCircle2 className="h-4 w-4" />
            <AlertTitle>Autopay is Active</AlertTitle>
            <AlertDescription>
              Your invoices will be automatically paid using your saved payment method.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Payment Method
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-8 bg-muted rounded flex items-center justify-center">
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-medium">
                      {enrollment.cardBrand} ending in {enrollment.lastFourDigits}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Enrolled on {new Date(enrollment.enrolledAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <Badge variant={enrollment.status === "active" ? "default" : "secondary"}>
                  {enrollment.status}
                </Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Autopay Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Autopay Status</p>
                  <p className="text-sm text-muted-foreground">
                    {enrollment.status === "active" ? "Payments will be processed automatically" : "Autopay is currently paused"}
                  </p>
                </div>
                <Switch
                  checked={enrollment.status === "active"}
                  onCheckedChange={(checked) => pauseMutation.mutate(!checked)}
                  data-testid="switch-autopay-status"
                />
              </div>

              {enrollment.maxAmount && (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Maximum Amount</p>
                    <p className="text-sm text-muted-foreground">
                      Invoices above this amount will require manual payment
                    </p>
                  </div>
                  <p className="font-semibold">
                    {currencySymbol}{parseFloat(enrollment.maxAmount).toFixed(2)}
                  </p>
                </div>
              )}

              {enrollment.lastChargeAt && (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">Last Payment</p>
                    <p className="text-sm text-muted-foreground">
                      {new Date(enrollment.lastChargeAt).toLocaleDateString()}
                    </p>
                  </div>
                  <p className="font-semibold text-green-600">
                    {currencySymbol}{parseFloat(enrollment.lastChargeAmount || "0").toFixed(2)}
                  </p>
                </div>
              )}

              <div className="pt-4 border-t">
                <Button variant="destructive" onClick={() => setShowCancelDialog(true)} data-testid="button-cancel-autopay">
                  Cancel Autopay
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader className="text-center">
                <Zap className="w-8 h-8 mx-auto text-yellow-500" />
                <CardTitle className="text-lg">Never Miss a Payment</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground text-center">
                  Invoices are paid automatically on their due date
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="text-center">
                <Clock className="w-8 h-8 mx-auto text-blue-500" />
                <CardTitle className="text-lg">Save Time</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground text-center">
                  No need to manually process each payment
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="text-center">
                <Shield className="w-8 h-8 mx-auto text-green-500" />
                <CardTitle className="text-lg">Secure & Safe</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground text-center">
                  Your payment information is securely stored
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Set Up Autopay</CardTitle>
              <CardDescription>
                Enable automatic payments for your invoices
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>How it works</AlertTitle>
                  <AlertDescription>
                    When you enable autopay, we'll automatically charge your saved payment method when invoices are due. You'll receive an email notification before each charge.
                  </AlertDescription>
                </Alert>

                <Button onClick={() => setShowEnrollDialog(true)} className="w-full" data-testid="button-enable-autopay">
                  <CreditCard className="w-4 h-4 mr-2" />
                  Enable Autopay
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={showEnrollDialog} onOpenChange={setShowEnrollDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Set Up Autopay</DialogTitle>
            <DialogDescription>
              You'll be redirected to securely add your payment method
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Maximum Payment Amount (Optional)</Label>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">{currencySymbol}</span>
                <Input
                  type="number"
                  value={maxAmount}
                  onChange={(e) => setMaxAmount(e.target.value)}
                  placeholder="No limit"
                  data-testid="input-max-amount"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Leave empty for no limit. Invoices exceeding this amount will require manual payment.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEnrollDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleEnroll} disabled={enrollMutation.isPending} data-testid="button-confirm-enroll">
              {enrollMutation.isPending ? "Setting up..." : "Continue to Payment Setup"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Autopay?</DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel automatic payments? You'll need to manually pay future invoices.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>
              Keep Autopay
            </Button>
            <Button
              variant="destructive"
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending}
              data-testid="button-confirm-cancel"
            >
              {cancelMutation.isPending ? "Cancelling..." : "Yes, Cancel Autopay"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
