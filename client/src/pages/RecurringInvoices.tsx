import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { DateRange } from "react-day-picker";
import StatusBadge from "@/components/StatusBadge";
import { AdvancedDataTable, ColumnDef } from "@/components/AdvancedDataTable";
import ModuleHeader from "@/components/ModuleHeader";
import { DateRangePicker } from "@/components/DateRangePicker";
import RowActionsDropdown, { createEditAction, createDeleteAction, createStatusChangeAction } from "@/components/RowActionsDropdown";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { recurringInvoiceStatsMapper } from "@/lib/statsMappers";
import { getCurrencySymbol } from "@/lib/currency";

interface RecurringInvoiceRow {
  id: string;
  recurringNumber: string;
  clientId: string;
  clientName: string | null;
  frequency: string;
  startDate: string;
  nextInvoiceDate: string;
  subtotal: string;
  taxAmount: string;
  total: string;
  isActive: boolean;
  isPaused: boolean;
  pausedAt: string | null;
  pausedReason: string | null;
  skippedDates: string[] | null;
}

export default function RecurringInvoices() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("nextInvoiceDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange | undefined>();
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());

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
      params.set("isActive", statusFilter === "active" ? "true" : "false");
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
    queryKey: ["/api/recurring-invoices/paginated", page, perPage, searchQuery, sortBy, sortOrder, statusFilter, dateRange],
    queryFn: async () => {
      const response = await fetch(`/api/recurring-invoices/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to fetch recurring invoices");
      }
      return response.json();
    },
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/recurring-invoices/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      toast({
        title: "Success",
        description: "Recurring invoice deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete recurring invoice",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/recurring-invoices/bulk-delete", { ids });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: `${data.deletedCount} recurring invoice(s) deleted successfully`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete recurring invoices",
        variant: "destructive",
      });
    },
  });

  const statusChangeMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      await apiRequest("PATCH", `/api/recurring-invoices/${id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      toast({
        title: "Success",
        description: "Recurring invoice status updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update recurring invoice status",
        variant: "destructive",
      });
    },
  });

  const pauseMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      await apiRequest("POST", `/api/recurring-invoices/${id}/pause`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      toast({
        title: "Success",
        description: "Recurring invoice paused successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to pause recurring invoice",
        variant: "destructive",
      });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("POST", `/api/recurring-invoices/${id}/resume`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      toast({
        title: "Success",
        description: "Recurring invoice resumed successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to resume recurring invoice",
        variant: "destructive",
      });
    },
  });

  const skipNextMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("POST", `/api/recurring-invoices/${id}/skip-next`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      toast({
        title: "Success",
        description: "Next occurrence skipped successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to skip next occurrence",
        variant: "destructive",
      });
    },
  });

  const columns: ColumnDef<RecurringInvoiceRow>[] = [
    {
      key: "recurringNumber",
      label: "Recurring #",
      sortable: true,
      render: (value, row) => (
        <Link href={`/recurring-invoices/${row.id}`}>
          <span className="font-medium hover:text-primary cursor-pointer" data-testid={`link-recurring-${value}`}>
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
      key: "frequency",
      label: "Frequency",
      sortable: true,
      render: (value) => (
        <span className="capitalize">{value}</span>
      ),
    },
    {
      key: "nextInvoiceDate",
      label: "Next Invoice",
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
          {currencySymbol}{parseFloat(value || "0").toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
          {currencySymbol}{parseFloat(value || "0").toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
          {currencySymbol}{parseFloat(value || "0").toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: "isActive",
      label: "Status",
      sortable: true,
      render: (value, row) => {
        if (row.isPaused) {
          return <StatusBadge status="paused" type="recurring" />;
        }
        if (!value) {
          return <StatusBadge status="cancelled" type="recurring" />;
        }
        return <StatusBadge status="active" type="recurring" />;
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => (
        <RowActionsDropdown
          actions={[
            createEditAction(() => setLocation(`/recurring-invoices/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "recurring invoice"),
            ...(row.isPaused ? [
              createStatusChangeAction("Resume", () => resumeMutation.mutate(row.id)),
            ] : [
              createStatusChangeAction("Pause", () => pauseMutation.mutate({ id: row.id })),
            ]),
            ...(row.isActive && !row.isPaused ? [
              createStatusChangeAction("Skip Next", () => skipNextMutation.mutate(row.id)),
            ] : []),
            ...(row.isActive ? [
              createStatusChangeAction("Deactivate", () => 
                statusChangeMutation.mutate({ id: row.id, isActive: false })
              ),
            ] : [
              createStatusChangeAction("Activate", () => 
                statusChangeMutation.mutate({ id: row.id, isActive: true })
              ),
            ]),
          ]}
          rowId={row.id}
        />
      ),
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
        title="Recurring Invoices"
        description="Create and manage your recurring invoices"
        createButtonText="Create Recurring Invoice"
        createButtonLink="/recurring-invoices/new"
        showAnalytics={true}
        analyticsEndpoint="/api/recurring-invoices/stats"
        analyticsMapper={recurringInvoiceStatsMapper}
        analyticsCurrencySymbol={currencySymbol}
        exportEndpoint="/api/recurring-invoices/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Next Invoice Date"
      />

      <div className="flex items-center justify-between gap-4">
        <Tabs value={statusFilter} onValueChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }} className="flex-1">
          <TabsList>
            <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
            <TabsTrigger value="active" data-testid="tab-active">Active</TabsTrigger>
            <TabsTrigger value="paused" data-testid="tab-paused">Paused</TabsTrigger>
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
        emptyMessage="No recurring invoices found. Create your first recurring invoice to get started."
        showPagination={true}
        showSearch={true}
        showFilters={true}
        enableBulkSelect={true}
        selectedRows={selectedRows}
        onSelectionChange={setSelectedRows}
        getRowId={(row) => row.id}
        onBulkDelete={(ids) => bulkDeleteMutation.mutate(ids)}
      />
    </div>
  );
}
