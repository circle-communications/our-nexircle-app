import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { DateRange } from "react-day-picker";
import StatusBadge from "@/components/StatusBadge";
import { AdvancedDataTable, ColumnDef, QuickFilter, RowAction } from "@/components/AdvancedDataTable";
import ModuleHeader from "@/components/ModuleHeader";
import { DateRangePicker } from "@/components/DateRangePicker";
import RowActionsDropdown, { createEditAction, createDeleteAction, createStatusChangeAction } from "@/components/RowActionsDropdown";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { invoiceStatsMapper } from "@/lib/statsMappers";
import { getCurrencySymbol } from "@/lib/currency";
import { CheckCircle2, Clock, AlertCircle, Eye, Edit, Trash2, Users, Palette, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";

interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  clientId: string;
  clientName: string | null;
  invoiceDate: string;
  dueDate: string;
  total: string;
  amountPaid: string;
  amountDue: string;
  status: string;
}

export default function Invoices() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("invoiceDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<any[]>([]);

  const buildQueryParams = () => {
    const params = new URLSearchParams();
    params.set("page", page.toString());
    params.set("perPage", perPage.toString());
    
    if (searchQuery) {
      params.set("search", searchQuery);
    }
    
    if (sortBy) {
      params.set("sortBy", sortBy);
      params.set("sortDirection", sortOrder);
    }
    
    if (statusFilter && statusFilter !== "all") {
      params.set("status", statusFilter);
    }
    
    if (dateRange?.from) {
      params.set("dateFrom", dateRange.from.toISOString());
    }
    if (dateRange?.to) {
      params.set("dateTo", dateRange.to.toISOString());
    }
    
    return params.toString();
  };

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["/api/invoices/paginated", page, perPage, searchQuery, sortBy, sortOrder, statusFilter, dateRange],
    queryFn: async () => {
      const response = await fetch(`/api/invoices/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to fetch invoices");
      }
      return response.json();
    },
  });

  // Fetch company settings for currency
  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  // Get currency symbol from company settings
  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/invoices/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({
        title: "Success",
        description: "Invoice deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete invoice",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/invoices/bulk-delete", { ids });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: `${data.deletedCount} invoice(s) deleted successfully`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete invoices",
        variant: "destructive",
      });
    },
  });

  const statusChangeMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PATCH", `/api/invoices/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({
        title: "Success",
        description: "Invoice status updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update invoice status",
        variant: "destructive",
      });
    },
  });

  const applyLateFeeMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("POST", `/api/invoices/${id}/apply-late-fee`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      toast({
        title: "Success",
        description: "Late fee applied successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error?.message || "Failed to apply late fee",
        variant: "destructive",
      });
    },
  });

  const bulkSendMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/invoices/bulk-send", { ids });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: data.message || `Sent ${data.successCount} invoice(s)`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send invoices",
        variant: "destructive",
      });
    },
  });

  const bulkStatusUpdateMutation = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: string }) => {
      const response = await apiRequest("POST", "/api/invoices/bulk-status-update", { ids, status });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: data.message || `Updated ${data.updatedCount} invoice(s)`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update invoice status",
        variant: "destructive",
      });
    },
  });

  const invoiceStatusOptions = [
    { label: "Draft", value: "draft" },
    { label: "Sent", value: "sent" },
    { label: "Paid", value: "paid" },
    { label: "Partially Paid", value: "partially_paid" },
    { label: "Overdue", value: "overdue" },
    { label: "Cancelled", value: "cancelled" },
  ];

  const columns: ColumnDef<InvoiceRow>[] = [
    {
      key: "invoiceNumber",
      label: "Invoice #",
      sortable: true,
      render: (value, row) => (
        <Link href={`/invoices/${row.id}`}>
          <span className="font-medium hover:text-primary cursor-pointer" data-testid={`link-invoice-${value}`}>
            {value}
          </span>
        </Link>
      ),
    },
    {
      key: "clientName",
      label: "Client",
      sortable: false,
      render: (value) => (
        <span className="text-muted-foreground">{value || "—"}</span>
      ),
    },
    {
      key: "invoiceDate",
      label: "Issue Date",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "dueDate",
      label: "Due Date",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "total",
      label: "Total",
      sortable: true,
      align: "right",
      render: (value) => (
        <span className="font-semibold">
          {currencySymbol}{parseFloat(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: "amountPaid",
      label: "Paid",
      sortable: true,
      align: "right",
      render: (value) => (
        <span className="text-muted-foreground">
          {currencySymbol}{parseFloat(value || '0').toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: "amountDue",
      label: "Due",
      sortable: true,
      align: "right",
      render: (value) => (
        <span className={parseFloat(value || '0') > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}>
          {currencySymbol}{parseFloat(value || '0').toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      filterable: true,
      filterOptions: [
        { label: "Draft", value: "draft" },
        { label: "Sent", value: "sent" },
        { label: "Partially Paid", value: "partially_paid" },
        { label: "Paid", value: "paid" },
        { label: "Overdue", value: "overdue" },
      ],
      render: (value) => <StatusBadge status={value} type="invoice" />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => (
        <RowActionsDropdown
          actions={[
            createEditAction(() => setLocation(`/invoices/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "invoice"),
            ...(row.status === "draft" ? [
              createStatusChangeAction("Mark as Sent", () => 
                statusChangeMutation.mutate({ id: row.id, status: "sent" })
              ),
            ] : []),
          ]}
          rowId={row.id}
        />
      ),
    },
  ];

  // Quick filter buttons
  const quickFilters: QuickFilter[] = [
    {
      label: "Paid",
      icon: <CheckCircle2 className="w-4 h-4" />,
      filters: [{ field: "status", operator: "eq", value: "paid" }],
    },
    {
      label: "Pending",
      icon: <Clock className="w-4 h-4" />,
      filters: [{ field: "status", operator: "eq", value: "sent" }],
    },
    {
      label: "Overdue",
      icon: <AlertCircle className="w-4 h-4" />,
      filters: [{ field: "status", operator: "eq", value: "overdue" }],
    },
  ];

  // Inline row actions
  const rowActions: RowAction<InvoiceRow>[] = [
    {
      label: "View",
      icon: <Eye className="w-4 h-4" />,
      onClick: (row) => setLocation(`/invoices/${row.id}`),
      variant: "ghost",
    },
    {
      label: "Edit",
      icon: <Edit className="w-4 h-4" />,
      onClick: (row) => setLocation(`/invoices/${row.id}/edit`),
      variant: "ghost",
    },
    {
      label: "Mark as Sent",
      icon: <CheckCircle2 className="w-4 h-4" />,
      onClick: (row) => statusChangeMutation.mutate({ id: row.id, status: "sent" }),
      variant: "ghost",
      show: (row) => row.status === "draft",
    },
    {
      label: "Apply Late Fee",
      icon: <DollarSign className="w-4 h-4" />,
      onClick: (row) => applyLateFeeMutation.mutate(row.id),
      variant: "ghost",
      show: (row) => row.status === "overdue",
    },
    {
      label: "Delete",
      icon: <Trash2 className="w-4 h-4" />,
      onClick: (row) => deleteMutation.mutate(row.id),
      variant: "ghost",
    },
  ];

  const handleSort = (key: string, order: "asc" | "desc") => {
    setSortBy(key);
    setSortOrder(order);
    setPage(1);
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setPage(1);
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
  };

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage);
    setPage(1);
  };

  const pagination = {
    page: data?.pagination?.page || 1,
    perPage: data?.pagination?.perPage || perPage,
    total: data?.pagination?.total || 0,
    totalPages: data?.pagination?.totalPages || 1,
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        title="Invoices"
        description="Create and manage your invoices"
        createButtonText="Create Invoice"
        createButtonLink="/invoices/new"
        showAnalytics={true}
        analyticsEndpoint="/api/invoices/stats"
        analyticsMapper={invoiceStatsMapper}
        analyticsCurrencySymbol={currencySymbol}
        exportEndpoint="/api/invoices/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Invoice Date"
      />

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setLocation("/invoices/batch")} data-testid="button-batch-invoices">
          <Users className="h-4 w-4 mr-2" />
          Batch Create
        </Button>
        <Button variant="outline" onClick={() => setLocation("/invoices/templates")} data-testid="button-templates">
          <Palette className="h-4 w-4 mr-2" />
          Templates
        </Button>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={statusFilter} onValueChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }} className="flex-1 overflow-x-auto">
          <TabsList className="inline-flex h-auto flex-wrap gap-1 p-1">
            <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
            <TabsTrigger value="draft" data-testid="tab-draft">Draft</TabsTrigger>
            <TabsTrigger value="sent" data-testid="tab-sent">Sent</TabsTrigger>
            <TabsTrigger value="partially_paid" data-testid="tab-partially-paid">Partial</TabsTrigger>
            <TabsTrigger value="paid" data-testid="tab-paid">Paid</TabsTrigger>
            <TabsTrigger value="overdue" data-testid="tab-overdue">Overdue</TabsTrigger>
          </TabsList>
        </Tabs>
        <DateRangePicker
          dateRange={dateRange}
          onDateRangeChange={(range) => {
            setDateRange(range);
            setPage(1);
          }}
        />
      </div>

      <AdvancedDataTable
        columns={columns}
        data={data?.data || []}
        pagination={pagination}
        isLoading={isLoading}
        searchQuery={searchQuery}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onPageChange={handlePageChange}
        onPerPageChange={handlePerPageChange}
        onSearch={handleSearch}
        onSort={handleSort}
        onRefresh={() => refetch()}
        isRefreshing={isFetching && !isLoading}
        emptyMessage="No invoices found. Create your first invoice to get started."
        showPagination={true}
        showSearch={true}
        showFilters={true}
        enableBulkSelect={true}
        selectedRows={selectedRows}
        onSelectionChange={setSelectedRows}
        getRowId={(row) => row.id}
        onBulkDelete={(ids) => bulkDeleteMutation.mutate(ids)}
        onBulkSend={(ids) => bulkSendMutation.mutate(ids)}
        onBulkStatusUpdate={(ids, status) => bulkStatusUpdateMutation.mutate({ ids, status })}
        bulkStatusOptions={invoiceStatusOptions}
        quickFilters={quickFilters}
        rowActions={rowActions}
        filters={filters}
        onFilterChange={setFilters}
      />
    </div>
  );
}
