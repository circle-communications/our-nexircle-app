import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { DateRange } from "react-day-picker";
import { useLocation, Link } from "wouter";
import ModuleHeader from "@/components/ModuleHeader";
import { AdvancedDataTable, ColumnDef, QuickFilter, RowAction } from "@/components/AdvancedDataTable";
import { DateRangePicker } from "@/components/DateRangePicker";
import RowActionsDropdown, { createEditAction, createDeleteAction } from "@/components/RowActionsDropdown";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { paymentStatsMapper } from "@/lib/statsMappers";
import { getCurrencySymbol } from "@/lib/currency";
import { CreditCard, DollarSign, Eye, Edit, Trash2 } from "lucide-react";

interface PaymentRow {
  id: string;
  invoiceId: string;
  invoiceNumber: string | null;
  clientName: string | null;
  paymentDate: string;
  amount: string;
  paymentMethod: string;
  reference: string | null;
}

export default function Payments() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("paymentDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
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
    
    if (dateRange?.from) {
      params.set("dateFrom", dateRange.from.toISOString());
    }
    if (dateRange?.to) {
      params.set("dateTo", dateRange.to.toISOString());
    }
    
    return params.toString();
  };

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["/api/payments/paginated", page, perPage, searchQuery, sortBy, sortOrder, dateRange],
    queryFn: async () => {
      const response = await fetch(`/api/payments/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch payments");
      return response.json();
    },
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/payments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payments/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      toast({
        title: "Success",
        description: "Payment deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete payment",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/payments/bulk-delete", { ids });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/payments/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: `${data.deletedCount} payment(s) deleted successfully`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete payments",
        variant: "destructive",
      });
    },
  });

  const columns: ColumnDef<PaymentRow>[] = [
    {
      key: "invoiceNumber",
      label: "Invoice",
      sortable: true,
      render: (value, row) => (
        <Link href={`/payments/${row.id}`}>
          <span className="font-semibold hover:text-primary cursor-pointer" data-testid={`link-payment-${row.id}`}>
            {value || "—"}
          </span>
        </Link>
      ),
    },
    {
      key: "clientName",
      label: "Client",
      sortable: true,
      render: (value) => value || "—",
    },
    {
      key: "paymentDate",
      label: "Payment Date",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "amount",
      label: "Amount",
      sortable: true,
      render: (value) => `${currencySymbol}${parseFloat(value).toLocaleString()}`,
    },
    {
      key: "paymentMethod",
      label: "Method",
      sortable: true,
      filterable: true,
      filterOptions: [
        { label: "Cash", value: "cash" },
        { label: "Credit Card", value: "credit_card" },
        { label: "Bank Transfer", value: "bank_transfer" },
        { label: "Check", value: "check" },
      ],
      render: (value) => value.replace("_", " ").toUpperCase(),
    },
    {
      key: "reference",
      label: "Reference",
      sortable: false,
      render: (value) => value || "—",
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => (
        <RowActionsDropdown
          actions={[
            createEditAction(() => setLocation(`/payments/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "payment"),
          ]}
          rowId={row.id}
        />
      ),
    },
  ];

  // Quick filter buttons
  const quickFilters: QuickFilter[] = [
    {
      label: "Credit Card",
      icon: <CreditCard className="w-4 h-4" />,
      filters: [{ field: "paymentMethod", operator: "eq", value: "credit_card" }],
    },
    {
      label: "Bank Transfer",
      icon: <DollarSign className="w-4 h-4" />,
      filters: [{ field: "paymentMethod", operator: "eq", value: "bank_transfer" }],
    },
  ];

  // Inline row actions
  const rowActions: RowAction<PaymentRow>[] = [
    {
      label: "View",
      icon: <Eye className="w-4 h-4" />,
      onClick: (row) => setLocation(`/payments/${row.id}`),
      variant: "ghost",
    },
    {
      label: "Edit",
      icon: <Edit className="w-4 h-4" />,
      onClick: (row) => setLocation(`/payments/${row.id}/edit`),
      variant: "ghost",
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
        title="Payments"
        description="Track and manage payment receipts"
        createButtonText="Record Payment"
        createButtonLink="/payments/new"
        showAnalytics={true}
        analyticsEndpoint="/api/payments/stats"
        analyticsMapper={paymentStatsMapper}
        analyticsCurrencySymbol={currencySymbol}
        exportEndpoint="/api/payments/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Payment Date"
      />

      <div className="flex justify-end">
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
        emptyMessage="No payments recorded. Record payments received from your clients to track invoice status."
        showPagination={true}
        showSearch={true}
        showFilters={true}
        enableBulkSelect={true}
        selectedRows={selectedRows}
        quickFilters={quickFilters}
        rowActions={rowActions}
        filters={filters}
        onFilterChange={setFilters}
        onSelectionChange={setSelectedRows}
        getRowId={(row) => row.id}
        onBulkDelete={(ids) => bulkDeleteMutation.mutate(ids)}
      />
    </div>
  );
}
