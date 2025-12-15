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
import { estimateStatsMapper } from "@/lib/statsMappers";
import { getCurrencySymbol } from "@/lib/currency";
import { CheckCircle2, Clock, XCircle, Eye, Edit, Trash2 } from "lucide-react";

interface EstimateRow {
  id: string;
  estimateNumber: string;
  clientId: string;
  clientName: string | null;
  estimateDate: string;
  validUntil: string;
  subtotal: string;
  taxAmount: string;
  total: string;
  status: string;
}

export default function Estimates() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("estimateDate");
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
    queryKey: ["/api/estimates/paginated", page, perPage, searchQuery, sortBy, sortOrder, statusFilter, dateRange],
    queryFn: async () => {
      const response = await fetch(`/api/estimates/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to fetch estimates");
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
      await apiRequest("DELETE", `/api/estimates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/estimates/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimates"] });
      toast({
        title: "Success",
        description: "Estimate deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete estimate",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/estimates/bulk-delete", { ids });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/estimates/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimates"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: `${data.deletedCount} estimate(s) deleted successfully`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete estimates",
        variant: "destructive",
      });
    },
  });

  const statusChangeMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PATCH", `/api/estimates/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/estimates/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimates"] });
      toast({
        title: "Success",
        description: "Estimate status updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update estimate status",
        variant: "destructive",
      });
    },
  });

  const bulkSendMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/estimates/bulk-send", { ids });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/estimates/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimates"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: data.message || `Sent ${data.successCount} estimate(s)`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send estimates",
        variant: "destructive",
      });
    },
  });

  const bulkStatusUpdateMutation = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: string }) => {
      const response = await apiRequest("POST", "/api/estimates/bulk-status-update", { ids, status });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/estimates/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/estimates"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: data.message || `Updated ${data.updatedCount} estimate(s)`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update estimate status",
        variant: "destructive",
      });
    },
  });

  const estimateStatusOptions = [
    { label: "Draft", value: "draft" },
    { label: "Sent", value: "sent" },
    { label: "Accepted", value: "accepted" },
    { label: "Rejected", value: "rejected" },
    { label: "Expired", value: "expired" },
  ];

  const columns: ColumnDef<EstimateRow>[] = [
    {
      key: "estimateNumber",
      label: "Estimate #",
      sortable: true,
      render: (value, row) => (
        <Link href={`/estimates/${row.id}`}>
          <span className="font-medium hover:text-primary cursor-pointer" data-testid={`link-estimate-${value}`}>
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
      key: "estimateDate",
      label: "Issue Date",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "validUntil",
      label: "Valid Until",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "subtotal",
      label: "Subtotal",
      sortable: true,
      align: "right",
      render: (value) => (
        <span className="text-muted-foreground">
          {currencySymbol}{parseFloat(value || '0').toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: "taxAmount",
      label: "Tax",
      sortable: true,
      align: "right",
      render: (value) => (
        <span className="text-muted-foreground">
          {currencySymbol}{parseFloat(value || '0').toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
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
      key: "status",
      label: "Status",
      sortable: true,
      filterable: true,
      filterOptions: [
        { label: "Draft", value: "draft" },
        { label: "Sent", value: "sent" },
        { label: "Accepted", value: "accepted" },
        { label: "Rejected", value: "rejected" },
      ],
      render: (value) => <StatusBadge status={value} type="estimate" />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => (
        <RowActionsDropdown
          actions={[
            createEditAction(() => setLocation(`/estimates/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "estimate"),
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
      label: "Accepted",
      icon: <CheckCircle2 className="w-4 h-4" />,
      filters: [{ field: "status", operator: "eq", value: "accepted" }],
    },
    {
      label: "Pending",
      icon: <Clock className="w-4 h-4" />,
      filters: [{ field: "status", operator: "eq", value: "sent" }],
    },
    {
      label: "Rejected",
      icon: <XCircle className="w-4 h-4" />,
      filters: [{ field: "status", operator: "eq", value: "rejected" }],
    },
  ];

  // Inline row actions
  const rowActions: RowAction<EstimateRow>[] = [
    {
      label: "View",
      icon: <Eye className="w-4 h-4" />,
      onClick: (row) => setLocation(`/estimates/${row.id}`),
      variant: "ghost",
    },
    {
      label: "Edit",
      icon: <Edit className="w-4 h-4" />,
      onClick: (row) => setLocation(`/estimates/${row.id}/edit`),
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
        title="Estimates"
        description="Create and manage your estimates"
        createButtonText="Create Estimate"
        createButtonLink="/estimates/new"
        showAnalytics={true}
        analyticsEndpoint="/api/estimates/stats"
        analyticsMapper={estimateStatsMapper}
        analyticsCurrencySymbol={currencySymbol}
        exportEndpoint="/api/estimates/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Estimate Date"
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={statusFilter} onValueChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }} className="flex-1 overflow-x-auto">
          <TabsList className="inline-flex h-auto flex-wrap gap-1 p-1">
            <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
            <TabsTrigger value="draft" data-testid="tab-draft">Draft</TabsTrigger>
            <TabsTrigger value="sent" data-testid="tab-sent">Sent</TabsTrigger>
            <TabsTrigger value="accepted" data-testid="tab-accepted">Accepted</TabsTrigger>
            <TabsTrigger value="rejected" data-testid="tab-rejected">Rejected</TabsTrigger>
            <TabsTrigger value="converted" data-testid="tab-converted">Converted</TabsTrigger>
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
        emptyMessage="No estimates found. Create your first estimate to get started."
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
        bulkStatusOptions={estimateStatusOptions}
        quickFilters={quickFilters}
        rowActions={rowActions}
        filters={filters}
        onFilterChange={setFilters}
      />
    </div>
  );
}
