import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Mail } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface SendEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentType: "invoice" | "estimate";
  documentId: string;
  documentNumber: string;
  defaultEmail?: string;
  defaultSubject?: string;
}

export function SendEmailDialog({
  open,
  onOpenChange,
  documentType,
  documentId,
  documentNumber,
  defaultEmail = "",
  defaultSubject = "",
}: SendEmailDialogProps) {
  const { toast } = useToast();
  const [formData, setFormData] = useState({
    to: defaultEmail,
    subject: defaultSubject || `${documentType === "invoice" ? "Invoice" : "Estimate"} ${documentNumber}`,
    message: "",
  });

  // Reset form when dialog opens with fresh default values
  useEffect(() => {
    if (open) {
      setFormData({
        to: defaultEmail,
        subject: defaultSubject || `${documentType === "invoice" ? "Invoice" : "Estimate"} ${documentNumber}`,
        message: "",
      });
    }
  }, [open, defaultEmail, defaultSubject, documentType, documentNumber]);

  const sendEmailMutation = useMutation({
    mutationFn: async () => {
      const endpoint = documentType === "invoice" 
        ? `/api/invoices/${documentId}/send-email`
        : `/api/estimates/${documentId}/send-email`;
      
      return await apiRequest("POST", endpoint, formData);
    },
    onSuccess: () => {
      toast({
        title: "Email sent",
        description: `${documentType === "invoice" ? "Invoice" : "Estimate"} has been sent successfully.`,
      });
      onOpenChange(false);
      setFormData({ to: "", subject: "", message: "" });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send email. Please check your email configuration in Settings.",
        variant: "destructive",
      });
    },
  });

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.to || !formData.subject) {
      toast({
        title: "Validation Error",
        description: "Email address and subject are required.",
        variant: "destructive",
      });
      return;
    }

    sendEmailMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="dialog-send-email">
        <DialogHeader>
          <DialogTitle>
            <Mail className="w-5 h-5 inline mr-2" />
            Send {documentType === "invoice" ? "Invoice" : "Estimate"} via Email
          </DialogTitle>
          <DialogDescription>
            Send {documentNumber} as a PDF attachment to the recipient's email.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSend}>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="to">Recipient Email</Label>
              <Input
                id="to"
                type="email"
                data-testid="input-email-to"
                placeholder="client@example.com"
                value={formData.to}
                onChange={(e) => setFormData({ ...formData, to: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                data-testid="input-email-subject"
                placeholder="Invoice #INV-001"
                value={formData.subject}
                onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="message">Message (Optional)</Label>
              <Textarea
                id="message"
                data-testid="textarea-email-message"
                placeholder="Add a personalized message..."
                rows={4}
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              />
              <p className="text-sm text-muted-foreground">
                The PDF will be automatically attached to the email.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={sendEmailMutation.isPending}
              data-testid="button-cancel-email"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={sendEmailMutation.isPending}
              data-testid="button-send-email"
            >
              {sendEmailMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Mail className="w-4 h-4 mr-2" />
                  Send Email
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
