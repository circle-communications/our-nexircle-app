import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  CreditCard, 
  DollarSign, 
  Clock, 
  AlertTriangle, 
  ArrowRight,
  Users,
  FileText,
  Search
} from "lucide-react";
import { Link } from "wouter";
import { getCurrencySymbol } from "@/lib/currency";
import type { CreditNote, Invoice } from "@shared/schema";

interface ClientCreditBalance {
  clientId: string;
  clientName: string;
  available: string;
  creditCount: number;
}

export default function CreditBalanceDashboard() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [showApplyDialog, setShowApplyDialog] = useState(false);
  const [selectedCredit, setSelectedCredit] = useState<CreditNote | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<string>("");
  const [applyAmount, setApplyAmount] = useState<string>("");

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const { data: clientBalances = [], isLoading: balancesLoading } = useQuery<ClientCreditBalance[]>({
    queryKey: ["/api/credits/balances"],
  });

  const { data: availableCredits = [], isLoading: creditsLoading } = useQuery<CreditNote[]>({
    queryKey: ["/api/credits/available"],
  });

  const { data: expiringCredits = [] } = useQuery<CreditNote[]>({
    queryKey: ["/api/credits/expiring", { days: 30 }],
  });

  const { data: invoices = [] } = useQuery<Invoice[]>({
    queryKey: ["/api/invoices"],
  });

  const applyCreditMutation = useMutation({
    mutationFn: async (data: { creditNoteId: string; invoiceId: string; amount: string }) => {
      const response = await apiRequest("POST", "/api/credits/apply", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/credits/balances"] });
      queryClient.invalidateQueries({ queryKey: ["/api/credits/available"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setShowApplyDialog(false);
      setSelectedCredit(null);
      setSelectedInvoice("");
      setApplyAmount("");
      toast({ title: "Credit applied", description: "Credit has been applied to the invoice" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to apply credit", variant: "destructive" });
    },
  });

  const totalAvailable = clientBalances.reduce((sum, b) => sum + parseFloat(b.available), 0);
  const totalCredits = availableCredits.length;
  const clientsWithCredits = clientBalances.length;
  const expiringCount = expiringCredits.length;

  const filteredBalances = clientBalances.filter(b =>
    b.clientName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleApplyCredit = (credit: CreditNote) => {
    setSelectedCredit(credit);
    setApplyAmount(credit.remainingAmount || credit.total);
    setShowApplyDialog(true);
  };

  const getOutstandingInvoices = () => {
    if (!selectedCredit) return [];
    return invoices.filter(inv => 
      inv.clientId === selectedCredit.clientId && 
      (inv.status === 'sent' || inv.status === 'partially_paid' || inv.status === 'overdue')
    );
  };

  const getReasonLabel = (reasonType: string | null) => {
    const reasons: Record<string, string> = {
      refund: "Refund",
      discount: "Discount",
      pricing_error: "Pricing Error",
      quality_issue: "Quality Issue",
      return: "Return",
      duplicate_billing: "Duplicate Billing",
      promotional: "Promotional",
      goodwill: "Goodwill",
      other: "Other",
    };
    return reasons[reasonType || "other"] || "Other";
  };

  const isExpiringSoon = (expiresAt: Date | null) => {
    if (!expiresAt) return false;
    const daysUntilExpiry = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    return daysUntilExpiry <= 30 && daysUntilExpiry > 0;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Credit Balance Dashboard</h1>
          <p className="text-muted-foreground">Track and manage credit notes across all clients</p>
        </div>
        <Link href="/credit-notes/new">
          <Button data-testid="button-new-credit-note">
            <CreditCard className="w-4 h-4 mr-2" />
            New Credit Note
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Total Available</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-available">
              {currencySymbol}{totalAvailable.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">Across all clients</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Active Credits</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-active-credits">{totalCredits}</div>
            <p className="text-xs text-muted-foreground">Credit notes available</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Clients with Credits</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-clients-count">{clientsWithCredits}</div>
            <p className="text-xs text-muted-foreground">Have available credits</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 gap-2">
            <CardTitle className="text-sm font-medium">Expiring Soon</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-expiring-count">{expiringCount}</div>
            <p className="text-xs text-muted-foreground">Within 30 days</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Credit Balance by Client</CardTitle>
            <CardDescription>Available credits for each client</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-4">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search clients..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                  data-testid="input-search-clients"
                />
              </div>
            </div>
            {balancesLoading ? (
              <p className="text-center py-4 text-muted-foreground">Loading...</p>
            ) : filteredBalances.length === 0 ? (
              <p className="text-center py-4 text-muted-foreground">No clients with available credits</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Client</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead className="text-center">Credits</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBalances.map((balance) => (
                    <TableRow key={balance.clientId} data-testid={`row-client-${balance.clientId}`}>
                      <TableCell className="font-medium">{balance.clientName}</TableCell>
                      <TableCell className="text-right font-semibold text-green-600">
                        {currencySymbol}{balance.available}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">{balance.creditCount}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Available Credit Notes</CardTitle>
            <CardDescription>Credits ready to apply</CardDescription>
          </CardHeader>
          <CardContent>
            {creditsLoading ? (
              <p className="text-center py-4 text-muted-foreground">Loading...</p>
            ) : availableCredits.length === 0 ? (
              <p className="text-center py-4 text-muted-foreground">No available credits</p>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {availableCredits.slice(0, 10).map((credit) => (
                  <div
                    key={credit.id}
                    className="flex items-center justify-between p-3 border rounded-md"
                    data-testid={`credit-${credit.id}`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{credit.creditNoteNumber}</span>
                        <Badge variant="outline" className="text-xs">
                          {getReasonLabel(credit.reasonType)}
                        </Badge>
                        {isExpiringSoon(credit.expiresAt) && (
                          <Badge variant="destructive" className="text-xs">
                            <AlertTriangle className="w-3 h-3 mr-1" />
                            Expiring
                          </Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {currencySymbol}{credit.remainingAmount || credit.total} available
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleApplyCredit(credit)}
                      data-testid={`button-apply-${credit.id}`}
                    >
                      Apply
                      <ArrowRight className="w-3 h-3 ml-1" />
                    </Button>
                  </div>
                ))}
                {availableCredits.length > 10 && (
                  <Link href="/credit-notes">
                    <Button variant="ghost" className="w-full">
                      View all {availableCredits.length} credits
                    </Button>
                  </Link>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {expiringCredits.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
              Expiring Credits (Next 30 Days)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Credit Note</TableHead>
                  <TableHead>Client</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead className="text-right">Available</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expiringCredits.map((credit) => (
                  <TableRow key={credit.id} data-testid={`expiring-${credit.id}`}>
                    <TableCell className="font-medium">{credit.creditNoteNumber}</TableCell>
                    <TableCell>{credit.clientId}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{getReasonLabel(credit.reasonType)}</Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {currencySymbol}{credit.remainingAmount || credit.total}
                    </TableCell>
                    <TableCell>
                      {credit.expiresAt 
                        ? new Date(credit.expiresAt).toLocaleDateString()
                        : "No expiry"}
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleApplyCredit(credit)}
                      >
                        Apply Now
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Dialog open={showApplyDialog} onOpenChange={setShowApplyDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Apply Credit to Invoice</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Credit Note</Label>
              <p className="text-sm font-medium">{selectedCredit?.creditNoteNumber}</p>
              <p className="text-xs text-muted-foreground">
                Available: {currencySymbol}{selectedCredit?.remainingAmount || selectedCredit?.total}
              </p>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="invoice">Select Invoice</Label>
              <Select value={selectedInvoice} onValueChange={setSelectedInvoice}>
                <SelectTrigger data-testid="select-invoice">
                  <SelectValue placeholder="Select an invoice" />
                </SelectTrigger>
                <SelectContent>
                  {getOutstandingInvoices().map((invoice) => (
                    <SelectItem key={invoice.id} value={invoice.id}>
                      {invoice.invoiceNumber} - {currencySymbol}
                      {(parseFloat(invoice.total) - parseFloat(invoice.amountPaid || "0")).toFixed(2)} outstanding
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {getOutstandingInvoices().length === 0 && (
                <p className="text-xs text-muted-foreground">No outstanding invoices for this client</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="amount">Amount to Apply</Label>
              <Input
                id="amount"
                type="number"
                value={applyAmount}
                onChange={(e) => setApplyAmount(e.target.value)}
                placeholder="0.00"
                step="0.01"
                data-testid="input-apply-amount"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApplyDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (selectedCredit && selectedInvoice && applyAmount) {
                  applyCreditMutation.mutate({
                    creditNoteId: selectedCredit.id,
                    invoiceId: selectedInvoice,
                    amount: applyAmount,
                  });
                }
              }}
              disabled={!selectedInvoice || !applyAmount || applyCreditMutation.isPending}
              data-testid="button-confirm-apply"
            >
              {applyCreditMutation.isPending ? "Applying..." : "Apply Credit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
