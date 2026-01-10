import { useEffect, useState } from "react";
import { useLocation, Link, useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ArrowLeft, FileCheck, Download, Check, X, Loader2, Building2, Mail, Phone, Calendar } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { getCurrencySymbol } from "@/lib/currency";
import { queryClient } from "@/lib/queryClient";

interface EstimateWithItems {
  estimate: {
    id: string;
    estimateNumber: string;
    clientId: string;
    estimateDate: string;
    validUntil: string;
    status: string;
    subtotal: string;
    discount: string;
    taxAmount: string;
    total: string;
    currency: string;
    reference: string | null;
    terms: string | null;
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
  companySettings: {
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    zipCode: string | null;
    country: string | null;
    logoUrl: string | null;
  } | null;
}

export default function PortalEstimateDetail() {
  const params = useParams();
  const [, setLocation] = useLocation();
  const [clientId, setClientId] = useState<string | null>(null);
  const { toast } = useToast();
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);

  useEffect(() => {
    const storedClientId = sessionStorage.getItem("portalClientId");
    
    if (!storedClientId) {
      setLocation("/client-portal/login");
      return;
    }

    setClientId(storedClientId);
  }, [setLocation]);

  const { data, isLoading, refetch } = useQuery<EstimateWithItems>({
    queryKey: ["/api/portal/estimates", params.id],
    enabled: !!clientId && !!params.id,
    retry: false,
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/portal/estimates/${params.id}/approve`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to approve estimate");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Estimate Approved", description: "The estimate has been approved successfully." });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["/api/portal/estimates"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to approve estimate", variant: "destructive" });
    },
  });

  const declineMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/portal/estimates/${params.id}/decline`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to decline estimate");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Estimate Declined", description: "The estimate has been declined." });
      refetch();
      queryClient.invalidateQueries({ queryKey: ["/api/portal/estimates"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to decline estimate", variant: "destructive" });
    },
  });

  const handleDownloadPDF = async () => {
    try {
      setIsDownloadingPDF(true);
      const response = await fetch(`/api/portal/estimates/${params.id}/pdf`, {
        method: "GET",
        credentials: "include",
      });
      
      if (!response.ok) throw new Error("Failed to generate PDF");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `estimate-${data?.estimate.estimateNumber || params.id}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({ title: "Success", description: "Estimate PDF downloaded successfully" });
    } catch (error) {
      toast({ title: "Error", description: "Failed to generate PDF", variant: "destructive" });
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      draft: "secondary",
      sent: "default",
      approved: "outline",
      declined: "destructive",
      expired: "destructive",
      converted: "outline",
    };

    const labels: Record<string, string> = {
      draft: "Draft",
      sent: "Pending Review",
      approved: "Approved",
      declined: "Declined",
      expired: "Expired",
      converted: "Converted to Invoice",
    };

    return (
      <Badge variant={variants[status] || "default"} data-testid={`badge-status-${status}`}>
        {labels[status] || status}
      </Badge>
    );
  };

  if (!clientId || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Loading estimate...</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <FileCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Estimate not found</p>
          <Link href="/client-portal/estimates">
            <Button variant="ghost" className="mt-4">Back to Estimates</Button>
          </Link>
        </div>
      </div>
    );
  }

  const { estimate, items, companySettings } = data;
  const currencySymbol = getCurrencySymbol(estimate.currency || "USD");
  const canRespond = estimate.status === "sent";
  const isExpired = new Date(estimate.validUntil) < new Date() && estimate.status === "sent";

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-5xl mx-auto p-4 md:p-6">
        <div className="mb-6">
          <Link href="/client-portal/estimates">
            <Button variant="ghost" size="sm" data-testid="button-back">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Estimates
            </Button>
          </Link>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-estimate-number">
              Estimate {estimate.estimateNumber}
            </h1>
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              {getStatusBadge(estimate.status)}
              <span className="text-sm text-muted-foreground">
                Valid until: {format(new Date(estimate.validUntil), "MMM dd, yyyy")}
              </span>
              {isExpired && <Badge variant="destructive">Expired</Badge>}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button 
              onClick={handleDownloadPDF} 
              variant="outline" 
              disabled={isDownloadingPDF}
              data-testid="button-download-pdf"
            >
              {isDownloadingPDF ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-2 h-4 w-4" />
              )}
              Download PDF
            </Button>
            {canRespond && !isExpired && (
              <>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button data-testid="button-approve" disabled={approveMutation.isPending}>
                      {approveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                      Approve
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Approve Estimate</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to approve this estimate? This will notify the business that you've accepted their proposal.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => approveMutation.mutate()}>Approve</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" data-testid="button-decline" disabled={declineMutation.isPending}>
                      {declineMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <X className="mr-2 h-4 w-4" />}
                      Decline
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Decline Estimate</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to decline this estimate? This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => declineMutation.mutate()} className="bg-destructive hover:bg-destructive/90">Decline</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </>
            )}
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2 mb-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5" />
                From
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {companySettings ? (
                <>
                  <p className="font-semibold">{companySettings.name}</p>
                  {companySettings.address && <p className="text-sm text-muted-foreground">{companySettings.address}</p>}
                  {(companySettings.city || companySettings.state || companySettings.zipCode) && (
                    <p className="text-sm text-muted-foreground">
                      {[companySettings.city, companySettings.state, companySettings.zipCode].filter(Boolean).join(", ")}
                    </p>
                  )}
                  {companySettings.email && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Mail className="h-3 w-3" /> {companySettings.email}
                    </p>
                  )}
                  {companySettings.phone && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Phone className="h-3 w-3" /> {companySettings.phone}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-muted-foreground">Company information not available</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Estimate Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Estimate Date</span>
                <span className="text-sm font-medium">{format(new Date(estimate.estimateDate), "MMM dd, yyyy")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Valid Until</span>
                <span className="text-sm font-medium">{format(new Date(estimate.validUntil), "MMM dd, yyyy")}</span>
              </div>
              {estimate.reference && (
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Reference</span>
                  <span className="text-sm font-medium">{estimate.reference}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Line Items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px]">
                <thead className="border-b">
                  <tr className="text-left text-sm text-muted-foreground">
                    <th className="pb-3">Item</th>
                    <th className="pb-3 text-right">Qty</th>
                    <th className="pb-3 text-right">Rate</th>
                    <th className="pb-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {items.map((item) => (
                    <tr key={item.id} className="text-sm" data-testid={`row-item-${item.id}`}>
                      <td className="py-3">
                        <p className="font-medium">{item.itemName}</p>
                        {item.description && <p className="text-xs text-muted-foreground mt-1">{item.description}</p>}
                      </td>
                      <td className="py-3 text-right">{parseFloat(item.quantity).toLocaleString()}</td>
                      <td className="py-3 text-right">{currencySymbol}{parseFloat(item.rate).toLocaleString()}</td>
                      <td className="py-3 text-right font-medium">{currencySymbol}{parseFloat(item.amount).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Separator className="my-4" />

            <div className="space-y-2 max-w-xs ml-auto">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">{currencySymbol}{parseFloat(estimate.subtotal).toLocaleString()}</span>
              </div>
              {parseFloat(estimate.discount) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Discount</span>
                  <span className="font-medium text-green-600">-{currencySymbol}{parseFloat(estimate.discount).toLocaleString()}</span>
                </div>
              )}
              {parseFloat(estimate.taxAmount) > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax</span>
                  <span className="font-medium">{currencySymbol}{parseFloat(estimate.taxAmount).toLocaleString()}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span>{currencySymbol}{parseFloat(estimate.total).toLocaleString()}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {estimate.notes && (
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{estimate.notes}</p>
            </CardContent>
          </Card>
        )}

        {estimate.terms && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Terms & Conditions</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap">{estimate.terms}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
