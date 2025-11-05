import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Link as LinkIcon, Copy, Check, QrCode } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";

interface GeneratePaymentLinkDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
  invoiceNumber: string;
  amountDue: string;
  currency: string;
}

export function GeneratePaymentLinkDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  amountDue,
  currency,
}: GeneratePaymentLinkDialogProps) {
  const { toast } = useToast();
  const [provider, setProvider] = useState<string>("stripe");
  const [amount, setAmount] = useState<string>(amountDue);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset form when dialog opens
  useEffect(() => {
    if (open) {
      setProvider("stripe");
      setAmount(amountDue);
      setPaymentUrl(null);
      setCopied(false);
    }
  }, [open, amountDue]);

  const generateLinkMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", `/api/invoices/${invoiceId}/generate-payment-link`, {
        provider,
        amount: parseFloat(amount),
      });
    },
    onSuccess: (data: any) => {
      setPaymentUrl(data.paymentUrl);
      toast({
        title: "Payment link generated",
        description: "Share this link with your customer to collect payment.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || `Failed to generate payment link. Please configure ${provider} in Settings.`,
        variant: "destructive",
      });
    },
  });

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!provider || !amount || parseFloat(amount) <= 0) {
      toast({
        title: "Validation Error",
        description: "Please select a provider and enter a valid amount.",
        variant: "destructive",
      });
      return;
    }

    generateLinkMutation.mutate();
  };

  const handleCopy = async () => {
    if (paymentUrl) {
      await navigator.clipboard.writeText(paymentUrl);
      setCopied(true);
      toast({
        title: "Copied!",
        description: "Payment link copied to clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="dialog-generate-payment-link">
        <DialogHeader>
          <DialogTitle>
            <LinkIcon className="w-5 h-5 inline mr-2" />
            Generate Payment Link
          </DialogTitle>
          <DialogDescription>
            Create a secure payment link for Invoice {invoiceNumber}
          </DialogDescription>
        </DialogHeader>

        {!paymentUrl ? (
          <form onSubmit={handleGenerate}>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="provider">Payment Provider</Label>
                <Select value={provider} onValueChange={setProvider}>
                  <SelectTrigger id="provider" data-testid="select-payment-provider">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="stripe">Stripe</SelectItem>
                    <SelectItem value="paypal">PayPal</SelectItem>
                    <SelectItem value="razorpay">Razorpay</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-sm text-muted-foreground">
                  Configure payment providers in Settings → Integrations
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount ({currency})</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  data-testid="input-payment-amount"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
                <p className="text-sm text-muted-foreground">
                  Amount due: {currency} {amountDue}
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={generateLinkMutation.isPending}
                data-testid="button-cancel-payment-link"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={generateLinkMutation.isPending}
                data-testid="button-generate-payment-link"
              >
                {generateLinkMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <LinkIcon className="w-4 h-4 mr-2" />
                    Generate Link
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <div className="space-y-4 py-4">
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Payment Link</Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopy}
                    data-testid="button-copy-payment-link"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 mr-1" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 mr-1" />
                        Copy
                      </>
                    )}
                  </Button>
                </div>
              </div>
              <div className="p-3 bg-muted rounded-md">
                <p className="text-sm break-all font-mono">{paymentUrl}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                Share this link with your customer via email, SMS, or WhatsApp to collect payment.
              </p>
            </Card>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPaymentUrl(null);
                  setProvider("stripe");
                  setAmount(amountDue);
                }}
                data-testid="button-generate-another"
              >
                Generate Another
              </Button>
              <Button
                type="button"
                onClick={() => onOpenChange(false)}
                data-testid="button-close-payment-link"
              >
                Done
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
