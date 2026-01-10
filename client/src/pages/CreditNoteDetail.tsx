import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, FileText, Edit, Download, Trash2 } from "lucide-react";
import { Link, useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import StatusBadge from "@/components/StatusBadge";
import { Loader2 } from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";
import { useState } from "react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface CreditNoteWithItems {
  creditNote: {
    id: string;
    creditNoteNumber: string;
    clientId: string;
    invoiceId: string | null;
    creditNoteDate: string;
    status: string;
    subtotal: string;
    discount: string;
    taxAmount: string;
    total: string;
    currency: string;
    reason: string | null;
    reference: string | null;
    notes: string | null;
  };
  items: {
    id: string;
    itemName: string;
    description: string | null;
    quantity: string;
    rate: string;
    discount: string;
    taxRate: string;
    amount: string;
  }[];
  client: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    company: string | null;
    billingAddress: string | null;
  } | null;
}

export default function CreditNoteDetail() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const { data, isLoading } = useQuery<CreditNoteWithItems>({
    queryKey: ["/api/credit-notes", params.id],
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol(data?.creditNote.currency || (companySettings as any)?.currency || "USD");

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/credit-notes/${params.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/credit-notes"] });
      toast({
        title: "Success",
        description: "Credit note deleted successfully",
      });
      setLocation("/credit-notes");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete credit note",
        variant: "destructive",
      });
    },
  });

  const handleDownloadPDF = async () => {
    try {
      setIsDownloadingPDF(true);
      const response = await fetch(`/api/credit-notes/${params.id}/generate-pdf`, {
        method: "POST",
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Failed to generate PDF");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `credit-note-${data?.creditNote.creditNoteNumber || params.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Success",
        description: "Credit note PDF downloaded successfully",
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

  const handleDelete = () => {
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    deleteMutation.mutate();
    setIsDeleteDialogOpen(false);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" data-testid="loader-credit-note-detail" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <FileText className="h-16 w-16 text-muted-foreground" />
        <p className="text-lg text-muted-foreground" data-testid="text-not-found">Credit note not found</p>
        <Link href="/credit-notes">
          <Button variant="outline" data-testid="button-back-to-credit-notes">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Credit Notes
          </Button>
        </Link>
      </div>
    );
  }

  const { creditNote, items, client } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <Link href="/credit-notes">
            <Button variant="outline" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-credit-note-number">{creditNote.creditNoteNumber}</h1>
            <p className="text-sm md:text-base text-muted-foreground">Credit Note Details</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handleDownloadPDF} variant="outline" disabled={isDownloadingPDF} data-testid="button-download-pdf">
            {isDownloadingPDF ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Download PDF
          </Button>
          <Button onClick={handleDelete} variant="outline" data-testid="button-delete">
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </Button>
          <Link href={`/credit-notes/${params.id}/edit`}>
            <Button data-testid="button-edit">
              <Edit className="mr-2 h-4 w-4" />
              Edit Credit Note
            </Button>
          </Link>
        </div>
      </div>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Credit Note</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this credit note? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} data-testid="button-confirm-delete">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Credit Note Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-muted-foreground">Status</p>
                <StatusBadge status={creditNote.status as any} type="creditNote" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Issue Date</p>
                <p className="font-medium" data-testid="text-issue-date">{new Date(creditNote.creditNoteDate).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Reference</p>
                <p className="font-medium" data-testid="text-reference">{creditNote.reference || "—"}</p>
              </div>
            </div>
            {creditNote.reason && (
              <div>
                <p className="text-sm text-muted-foreground">Reason for Credit</p>
                <p className="text-sm" data-testid="text-reason">{creditNote.reason}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Client Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {client ? (
              <>
                <div>
                  <p className="text-sm text-muted-foreground">Name</p>
                  <p className="font-medium" data-testid="text-client-name">{client.name}</p>
                </div>
                {client.company && (
                  <div>
                    <p className="text-sm text-muted-foreground">Company</p>
                    <p className="font-medium" data-testid="text-client-company">{client.company}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p className="font-medium" data-testid="text-client-email">{client.email}</p>
                </div>
                {client.phone && (
                  <div>
                    <p className="text-sm text-muted-foreground">Phone</p>
                    <p className="font-medium" data-testid="text-client-phone">{client.phone}</p>
                  </div>
                )}
                {client.billingAddress && (
                  <div>
                    <p className="text-sm text-muted-foreground">Billing Address</p>
                    <p className="font-medium" data-testid="text-client-address">{client.billingAddress}</p>
                  </div>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">No client information</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Line Items</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b">
                  <tr className="text-left text-sm text-muted-foreground">
                    <th className="pb-2">Item</th>
                    <th className="pb-2 text-right">Quantity</th>
                    <th className="pb-2 text-right">Rate</th>
                    <th className="pb-2 text-right">Discount</th>
                    <th className="pb-2 text-right">Tax</th>
                    <th className="pb-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((item) => (
                    <tr key={item.id} className="text-sm" data-testid={`row-item-${item.id}`}>
                      <td className="py-3">
                        <p className="font-medium">{item.itemName}</p>
                        {item.description && (
                          <p className="text-xs text-muted-foreground">{item.description}</p>
                        )}
                      </td>
                      <td className="py-3 text-right">{parseFloat(item.quantity).toLocaleString()}</td>
                      <td className="py-3 text-right">{currencySymbol}{parseFloat(item.rate).toLocaleString()}</td>
                      <td className="py-3 text-right">{currencySymbol}{parseFloat(item.discount).toLocaleString()}</td>
                      <td className="py-3 text-right">{parseFloat(item.taxRate)}%</td>
                      <td className="py-3 text-right font-medium">{currencySymbol}{parseFloat(item.amount).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Separator />

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal:</span>
                <span className="font-medium" data-testid="text-subtotal">{currencySymbol}{parseFloat(creditNote.subtotal).toLocaleString()}</span>
              </div>
              {parseFloat(creditNote.discount) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Discount:</span>
                  <span className="font-medium" data-testid="text-discount">-{currencySymbol}{parseFloat(creditNote.discount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Tax:</span>
                <span className="font-medium" data-testid="text-tax">{currencySymbol}{parseFloat(creditNote.taxAmount).toLocaleString()}</span>
              </div>
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Credit Amount:</span>
                <span data-testid="text-total">{currencySymbol}{parseFloat(creditNote.total).toLocaleString()}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {creditNote.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Additional Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Notes</p>
              <p className="text-sm" data-testid="text-notes">{creditNote.notes}</p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
