import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ArrowLeft, User, Edit, Mail, Phone, Building2, MapPin, FileText, CreditCard, Lock, Unlock, Copy, CheckCircle2 } from "lucide-react";
import { Link, useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import type { Client, Invoice } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { getCurrencySymbol } from "@/lib/currency";
import { useState } from "react";

export default function ClientDetail() {
  const params = useParams();
  const { toast } = useToast();
  const [copiedLink, setCopiedLink] = useState(false);
  const [magicLink, setMagicLink] = useState<string | null>(null);

  const { data: client, isLoading } = useQuery<Client>({
    queryKey: ["/api/clients", params.id],
  });

  const { data: invoices = [] } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
    select: (data) => data.filter((inv: Invoice) => inv.clientId === params.id),
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const enablePortalMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/clients/${params.id}/enable-portal`, {
        email: client?.email,
      });
      return res.json();
    },
    onSuccess: (data) => {
      setMagicLink(data.magicLink);
      toast({
        title: "Portal Access Enabled",
        description: "Customer portal access has been enabled for this client.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/clients", params.id] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const disablePortalMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/clients/${params.id}/disable-portal`, {});
      return res.json();
    },
    onSuccess: () => {
      setMagicLink(null);
      toast({
        title: "Portal Access Disabled",
        description: "Customer portal access has been disabled for this client.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/clients", params.id] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const copyMagicLink = () => {
    if (magicLink) {
      navigator.clipboard.writeText(magicLink);
      setCopiedLink(true);
      toast({
        title: "Link Copied",
        description: "Magic link has been copied to clipboard.",
      });
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <User className="h-16 w-16 text-muted-foreground" />
        <p className="text-lg text-muted-foreground">Client not found</p>
        <Link href="/clients">
          <Button variant="outline" data-testid="button-back-to-clients">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Clients
          </Button>
        </Link>
      </div>
    );
  }

  const totalRevenue = invoices
    .filter((inv) => inv.status === "paid")
    .reduce((sum, inv) => sum + parseFloat(inv.total || "0"), 0);

  const outstandingAmount = invoices
    .filter((inv) => inv.status !== "paid" && inv.status !== "draft")
    .reduce((sum, inv) => sum + parseFloat(inv.amountDue || "0"), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/clients">
            <Button variant="outline" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold" data-testid="text-client-name">{client.name}</h1>
            <p className="text-sm md:text-base text-muted-foreground">{client.company}</p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link href={`/clients/${client.id}/ledger`}>
            <Button variant="outline" data-testid="button-view-ledger">
              <FileText className="mr-2 h-4 w-4" />
              View Ledger
            </Button>
          </Link>
          <Link href={`/clients/${client.id}/edit`}>
            <Button data-testid="button-edit-client">
              <Edit className="mr-2 h-4 w-4" />
              Edit Client
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Stats Cards */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Invoices</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-invoices">{invoices.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-revenue">
              {currencySymbol}{totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Outstanding</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive" data-testid="text-outstanding">
              {currencySymbol}{outstandingAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Customer Portal Access */}
      <Card data-testid="card-customer-portal">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Customer Portal Access</CardTitle>
            {client.portalEnabled ? (
              <Badge variant="outline" className="bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300">
                <CheckCircle2 className="w-3 h-3 mr-1" />
                Enabled
              </Badge>
            ) : (
              <Badge variant="secondary">
                <Lock className="w-3 h-3 mr-1" />
                Disabled
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {client.portalEnabled ? (
            <>
              <p className="text-sm text-muted-foreground">
                This client has access to the customer portal. They can view invoices, estimates, and approve documents.
              </p>
              
              {client.portalLastAccessed && (
                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <p className="text-sm text-muted-foreground">Last Accessed</p>
                    <p className="font-medium">
                      {new Date(client.portalLastAccessed).toLocaleDateString()} at {new Date(client.portalLastAccessed).toLocaleTimeString()}
                    </p>
                  </div>
                </div>
              )}

              {magicLink && (
                <div className="p-3 rounded-lg bg-muted">
                  <p className="text-sm font-medium mb-2">Portal Access Link:</p>
                  <div className="flex items-center gap-2">
                    <code className="text-xs bg-background p-2 rounded flex-1 truncate">
                      {magicLink}
                    </code>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={copyMagicLink}
                      data-testid="button-copy-link"
                    >
                      {copiedLink ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Share this link with your client to grant them portal access.
                  </p>
                </div>
              )}

              <div className="flex gap-2">
                {!magicLink && (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => enablePortalMutation.mutate()}
                    disabled={enablePortalMutation.isPending}
                    data-testid="button-regenerate-link"
                  >
                    <Unlock className="w-4 h-4 mr-2" />
                    {enablePortalMutation.isPending ? "Generating..." : "Generate New Link"}
                  </Button>
                )}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="button-disable-portal"
                    >
                      <Lock className="w-4 h-4 mr-2" />
                      Disable Portal Access
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Disable Portal Access</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to disable portal access for {client.name}? 
                        They will no longer be able to view invoices and estimates through the portal.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => disablePortalMutation.mutate()}
                        disabled={disablePortalMutation.isPending}
                        className="bg-destructive hover:bg-destructive/90"
                      >
                        {disablePortalMutation.isPending ? "Disabling..." : "Disable"}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Enable portal access to allow this client to view their invoices, estimates, and approve documents through a secure portal.
              </p>
              <Button
                variant="default"
                size="sm"
                onClick={() => enablePortalMutation.mutate()}
                disabled={enablePortalMutation.isPending || !client.email}
                data-testid="button-enable-portal"
              >
                <Unlock className="w-4 h-4 mr-2" />
                {enablePortalMutation.isPending ? "Enabling..." : "Enable Portal Access"}
              </Button>
              {!client.email && (
                <p className="text-xs text-destructive">
                  Client must have an email address to enable portal access.
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Contact Information */}
        <Card>
          <CardHeader>
            <CardTitle>Contact Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Email</p>
                <p className="font-medium" data-testid="text-email">{client.email}</p>
              </div>
            </div>

            {client.phone && (
              <div className="flex items-start gap-3">
                <Phone className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p className="font-medium" data-testid="text-phone">{client.phone}</p>
                </div>
              </div>
            )}

            {client.company && (
              <div className="flex items-start gap-3">
                <Building2 className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">Company</p>
                  <p className="font-medium" data-testid="text-company">{client.company}</p>
                </div>
              </div>
            )}

            {client.gstNumber && (
              <div className="flex items-start gap-3">
                <FileText className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">GST Number</p>
                  <p className="font-medium" data-testid="text-gst-number">{client.gstNumber}</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Address Information */}
        <Card>
          <CardHeader>
            <CardTitle>Address</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {client.billingAddress && (
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">Billing Address</p>
                  <p className="font-medium whitespace-pre-wrap" data-testid="text-billing-address">{client.billingAddress}</p>
                </div>
              </div>
            )}

            {client.shippingAddress && (
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">Shipping Address</p>
                  <p className="font-medium whitespace-pre-wrap" data-testid="text-shipping-address">{client.shippingAddress}</p>
                </div>
              </div>
            )}

            {(client.city || client.state || client.zipCode) && (
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">City, State, ZIP</p>
                  <p className="font-medium" data-testid="text-location">
                    {[client.city, client.state, client.zipCode].filter(Boolean).join(", ")}
                  </p>
                </div>
              </div>
            )}

            {client.country && (
              <div className="flex items-start gap-3">
                <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm text-muted-foreground">Country</p>
                  <p className="font-medium" data-testid="text-country">{client.country}</p>
                </div>
              </div>
            )}

            {!client.billingAddress && !client.shippingAddress && !client.city && !client.state && !client.zipCode && !client.country && (
              <p className="text-sm text-muted-foreground">No address information available</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Invoices */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">No invoices found for this client</p>
          ) : (
            <div className="space-y-3">
              {invoices.slice(0, 10).map((invoice) => (
                <Link key={invoice.id} href={`/invoices/${invoice.id}`}>
                  <div className="flex items-center justify-between p-3 rounded-lg border hover-elevate active-elevate-2 cursor-pointer" data-testid={`invoice-${invoice.id}`}>
                    <div className="flex items-center gap-3">
                      <FileText className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{invoice.invoiceNumber}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(invoice.invoiceDate).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{currencySymbol}{parseFloat(invoice.total).toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground capitalize">{invoice.status}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
