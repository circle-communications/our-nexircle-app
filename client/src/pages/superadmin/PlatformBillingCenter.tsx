import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";
import {
  DollarSign,
  CheckCircle,
  Clock,
  XCircle,
  Search,
  Filter,
  TrendingUp,
  Receipt,
  Loader2,
  Calendar
} from "lucide-react";

const PLATFORM_CURRENCY_SYMBOL = "$";

// Helper function to safely parse numeric values
function safeParseNumber(value: string | number | undefined | null): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'number') return value;
  const parsed = parseFloat(value);
  return isNaN(parsed) ? 0 : parsed;
}

interface PlatformInvoice {
  id: string;
  tenantId: string;
  tenantName: string;
  invoiceNumber: string;
  amount: string;
  status: string;
  dueDate: string;
  issuedDate: string;
  paidDate?: string;
  paidAmount?: string;
  description?: string;
  createdAt: string;
}

interface BillingStats {
  totalRevenue: string | number;
  pendingRevenue: string | number;
  paidInvoices: number;
  unpaidInvoices: number;
  overdueInvoices: number;
}

export default function PlatformBillingCenter() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [markPaidDialog, setMarkPaidDialog] = useState<{ open: boolean; invoice?: PlatformInvoice }>({
    open: false,
  });
  const [paidAmount, setPaidAmount] = useState("");

  // Fetch billing statistics
  const { data: stats, isLoading: statsLoading } = useQuery<BillingStats>({
    queryKey: ["/api/superadmin/billing/stats"],
  });

  // Fetch platform invoices
  const { data: invoices = [], isLoading: invoicesLoading } = useQuery<PlatformInvoice[]>({
    queryKey: ["/api/superadmin/platform-invoices"],
  });

  // Mark invoice as paid mutation
  const markPaidMutation = useMutation({
    mutationFn: async ({ invoiceId, amount }: { invoiceId: string; amount: string }) => {
      const response = await apiRequest("POST", `/api/superadmin/platform-invoices/${invoiceId}/mark-paid`, {
        paidAmount: amount,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/platform-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/billing/stats"] });
      toast({
        title: "Invoice Marked as Paid",
        description: "The invoice has been successfully marked as paid.",
      });
      setMarkPaidDialog({ open: false });
      setPaidAmount("");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to mark invoice as paid",
        variant: "destructive",
      });
    },
  });

  // Filter invoices
  const filteredInvoices = invoices.filter((invoice) => {
    const matchesSearch = 
      invoice.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      invoice.tenantName.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = 
      statusFilter === "all" || invoice.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string; icon: any }> = {
      paid: { variant: "default", label: "Paid", icon: CheckCircle },
      pending: { variant: "secondary", label: "Pending", icon: Clock },
      overdue: { variant: "destructive", label: "Overdue", icon: XCircle },
      cancelled: { variant: "outline", label: "Cancelled", icon: XCircle },
    };

    const config = variants[status] || variants.pending;
    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="gap-1" data-testid={`badge-status-${status}`}>
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  };

  const handleMarkPaid = (invoice: PlatformInvoice) => {
    setPaidAmount(invoice.amount);
    setMarkPaidDialog({ open: true, invoice });
  };

  const confirmMarkPaid = () => {
    if (!markPaidDialog.invoice || !paidAmount) return;

    // Locale-aware normalization using rightmost-separator heuristic
    const trimmed = paidAmount.trim();
    let normalized = trimmed;
    
    const lastCommaPos = trimmed.lastIndexOf(',');
    const lastPeriodPos = trimmed.lastIndexOf('.');
    
    // Special case: if rightmost separator is followed by exactly 3 digits at end, it's thousands (not decimal)
    // Examples: "1,000" or "1.000" → thousands separators
    const endsWithThreeDigits = /[.,]\d{3}$/.test(trimmed);
    
    if (endsWithThreeDigits) {
      // Thousands separator only → remove all separators
      normalized = trimmed.replace(/[.,]/g, '');
    } else if (lastCommaPos > lastPeriodPos) {
      // Rightmost separator is comma → European decimal (period for thousands, comma for decimal)
      // Examples: "1.234,56" → "1234.56" or "100,25" → "100.25"
      normalized = trimmed.replace(/\./g, '').replace(',', '.');
    } else if (lastPeriodPos > lastCommaPos) {
      // Rightmost separator is period → US/International decimal (comma for thousands, period for decimal)
      // Examples: "1,234.56" → "1234.56" or "100.50" → "100.50"
      normalized = trimmed.replace(/,/g, '');
    }
    // If no separators, normalized stays as trimmed
    
    const amount = Number(normalized);
    const isValidNumber = Number.isFinite(amount) && /^\d+(\.\d+)?$/.test(normalized);
    
    if (!isValidNumber || amount <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid positive number (e.g., 100, 1,200.50, 100.25, or 100,25)",
        variant: "destructive",
      });
      return;
    }

    const invoiceAmount = safeParseNumber(markPaidDialog.invoice.amount);
    if (amount > invoiceAmount * 1.1) {
      toast({
        title: "Amount Too High",
        description: `Amount cannot exceed invoice amount (${invoiceAmount.toLocaleString()}) by more than 10%`,
        variant: "destructive",
      });
      return;
    }

    markPaidMutation.mutate({
      invoiceId: markPaidDialog.invoice.id,
      amount: amount.toString(),
    });
  };

  if (statsLoading || invoicesLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const statCards = [
    {
      title: "Total Revenue",
      value: `${PLATFORM_CURRENCY_SYMBOL}${safeParseNumber(stats?.totalRevenue).toLocaleString()}`,
      description: "All-time platform revenue",
      icon: DollarSign,
      color: "text-green-600 dark:text-green-400",
    },
    {
      title: "Pending Revenue",
      value: `${PLATFORM_CURRENCY_SYMBOL}${safeParseNumber(stats?.pendingRevenue).toLocaleString()}`,
      description: "Awaiting payment",
      icon: Clock,
      color: "text-orange-600 dark:text-orange-400",
    },
    {
      title: "Paid Invoices",
      value: stats?.paidInvoices || 0,
      description: `${stats?.unpaidInvoices || 0} unpaid`,
      icon: CheckCircle,
      color: "text-blue-600 dark:text-blue-400",
    },
    {
      title: "Overdue",
      value: stats?.overdueInvoices || 0,
      description: "Requires attention",
      icon: XCircle,
      color: "text-red-600 dark:text-red-400",
    },
  ];

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold" data-testid="heading-billing-center">Platform Billing Center</h1>
        <p className="text-sm md:text-base text-muted-foreground">
          Manage platform invoices and track revenue across all tenants
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title}>
              <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{stat.title}</CardTitle>
                <Icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold" data-testid={`text-${stat.title.toLowerCase().replace(/\s+/g, '-')}`}>
                  {stat.value}
                </div>
                <p className="text-xs text-muted-foreground">{stat.description}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Invoices Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5" />
                Platform Invoices
              </CardTitle>
              <CardDescription>All invoices issued to tenants</CardDescription>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search invoices..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 w-full sm:w-[250px]"
                  data-testid="input-search-invoices"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[150px]" data-testid="select-status-filter">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Paid Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      No invoices found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredInvoices.map((invoice) => (
                    <TableRow key={invoice.id} data-testid={`row-invoice-${invoice.id}`}>
                      <TableCell className="font-medium" data-testid={`text-invoice-number-${invoice.id}`}>
                        {invoice.invoiceNumber}
                      </TableCell>
                      <TableCell data-testid={`text-tenant-${invoice.id}`}>
                        {invoice.tenantName}
                      </TableCell>
                      <TableCell className="font-semibold" data-testid={`text-amount-${invoice.id}`}>
                        {PLATFORM_CURRENCY_SYMBOL}{safeParseNumber(invoice.amount).toLocaleString()}
                      </TableCell>
                      <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                      <TableCell>
                        {formatDistanceToNow(new Date(invoice.issuedDate), { addSuffix: true })}
                      </TableCell>
                      <TableCell>
                        {formatDistanceToNow(new Date(invoice.dueDate), { addSuffix: true })}
                      </TableCell>
                      <TableCell>
                        {invoice.paidDate ? (
                          <span className="text-sm text-muted-foreground">
                            {formatDistanceToNow(new Date(invoice.paidDate), { addSuffix: true })}
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {invoice.status !== "paid" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleMarkPaid(invoice)}
                            data-testid={`button-mark-paid-${invoice.id}`}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Mark Paid
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Mark as Paid Dialog */}
      <Dialog open={markPaidDialog.open} onOpenChange={(open) => setMarkPaidDialog({ open })}>
        <DialogContent data-testid="dialog-mark-paid">
          <DialogHeader>
            <DialogTitle>Mark Invoice as Paid</DialogTitle>
            <DialogDescription>
              Confirm payment details for invoice {markPaidDialog.invoice?.invoiceNumber}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="tenant">Tenant</Label>
              <Input
                id="tenant"
                value={markPaidDialog.invoice?.tenantName || ""}
                disabled
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="amount">Paid Amount ($)</Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                placeholder="Enter paid amount"
                data-testid="input-paid-amount"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setMarkPaidDialog({ open: false })}
              data-testid="button-cancel-mark-paid"
            >
              Cancel
            </Button>
            <Button
              onClick={confirmMarkPaid}
              disabled={markPaidMutation.isPending || !paidAmount}
              data-testid="button-confirm-mark-paid"
            >
              {markPaidMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
