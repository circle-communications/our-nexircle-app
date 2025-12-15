import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { DateRange } from "react-day-picker";
import { DollarSign, Repeat, ShoppingCart, Eye, Edit, Trash2 } from "lucide-react";
import { useLocation, Link } from "wouter";
import ModuleHeader from "@/components/ModuleHeader";
import { AdvancedDataTable, ColumnDef, QuickFilter, RowAction } from "@/components/AdvancedDataTable";
import { DateRangePicker } from "@/components/DateRangePicker";
import RowActionsDropdown, { createEditAction, createDeleteAction } from "@/components/RowActionsDropdown";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { expenseStatsMapper } from "@/lib/statsMappers";
import { getCurrencySymbol } from "@/lib/currency";
import { Button } from "@/components/ui/button";

interface ExpenseRow {
  id: string;
  category: string;
  amount: string;
  expenseDate: string;
  vendor: string | null;
  description: string | null;
}

export default function Expenses() {
  console.log("🔍 REAL Expenses.tsx loaded - button should render!");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("expenseDate");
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
    queryKey: ["/api/expenses/paginated", page, perPage, searchQuery, sortBy, sortOrder, dateRange],
    queryFn: async () => {
      const response = await fetch(`/api/expenses/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch expenses");
      return response.json();
    },
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/expenses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expenses/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      toast({
        title: "Success",
        description: "Expense deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete expense",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/expenses/bulk-delete", { ids });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/expenses/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: `${data.deletedCount} expense(s) deleted successfully`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete expenses",
        variant: "destructive",
      });
    },
  });

  const columns: ColumnDef<ExpenseRow>[] = [
    {
      key: "category",
      label: "Category",
      sortable: true,
      filterable: true,
      filterOptions: [
        { label: "Office Supplies", value: "Office Supplies" },
        { label: "Travel", value: "Travel" },
        { label: "Marketing", value: "Marketing" },
        { label: "Utilities", value: "Utilities" },
        { label: "Software", value: "Software" },
        { label: "Other", value: "Other" },
      ],
      render: (value, row) => (
        <Link href={`/expenses/${row.id}`}>
          <span className="font-semibold hover:text-primary cursor-pointer" data-testid={`link-expense-${row.id}`}>
            {value}
          </span>
        </Link>
      ),
    },
    {
      key: "vendor",
      label: "Vendor",
      sortable: true,
      render: (value) => value || "—",
    },
    {
      key: "expenseDate",
      label: "Expense Date",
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
      key: "description",
      label: "Description",
      sortable: false,
      render: (value) => value ? (value.length > 50 ? value.substring(0, 50) + "..." : value) : "—",
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => (
        <RowActionsDropdown
          actions={[
            createEditAction(() => setLocation(`/expenses/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "expense"),
          ]}
          rowId={row.id}
        />
      ),
    },
  ];

  // Quick filter buttons
  const quickFilters: QuickFilter[] = [
    {
      label: "Travel",
      icon: <ShoppingCart className="w-4 h-4" />,
      filters: [{ field: "category", operator: "eq", value: "Travel" }],
    },
    {
      label: "Marketing",
      icon: <DollarSign className="w-4 h-4" />,
      filters: [{ field: "category", operator: "eq", value: "Marketing" }],
    },
  ];

  // Inline row actions
  const rowActions: RowAction<ExpenseRow>[] = [
    {
      label: "View",
      icon: <Eye className="w-4 h-4" />,
      onClick: (row) => setLocation(`/expenses/${row.id}`),
      variant: "ghost",
    },
    {
      label: "Edit",
      icon: <Edit className="w-4 h-4" />,
      onClick: (row) => setLocation(`/expenses/${row.id}/edit`),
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
      <div className="mb-4">
        <Button 
          variant="default" 
          size="lg"
          onClick={() => setLocation("/recurring-expenses")}
          data-testid="button-recurring-expenses"
          className="w-full bg-primary text-primary-foreground"
        >
          <Repeat className="mr-2 h-4 w-4" />
          🔴 TEST: Go to Recurring Expenses
        </Button>
      </div>

      <ModuleHeader
        title="Expenses"
        description="Track your business expenses"
        createButtonText="Record Expense"
        createButtonLink="/expenses/new"
        showAnalytics={true}
        analyticsEndpoint="/api/expenses/stats"
        analyticsMapper={expenseStatsMapper}
        analyticsCurrencySymbol={currencySymbol}
        exportEndpoint="/api/expenses/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Expense Date"
      />

      <DateRangePicker
        dateRange={dateRange}
        onDateRangeChange={(range) => {
          setDateRange(range);
          setPage(1);
        }}
      />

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
        emptyMessage="No expenses recorded. Start tracking your business expenses for better financial management."
        showPagination={true}
        showSearch={true}
        showFilters={true}
        enableBulkSelect={true}
        quickFilters={quickFilters}
        rowActions={rowActions}
        filters={filters}
        onFilterChange={setFilters}
        selectedRows={selectedRows}
        onSelectionChange={setSelectedRows}
        getRowId={(row) => row.id}
        onBulkDelete={(ids) => bulkDeleteMutation.mutate(ids)}
      />
    </div>
  );
}
