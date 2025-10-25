import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DateRange } from "react-day-picker";
import { DollarSign } from "lucide-react";
import ModuleHeader from "@/components/ModuleHeader";
import { AdvancedDataTable, ColumnDef } from "@/components/AdvancedDataTable";
import { DateRangePicker } from "@/components/DateRangePicker";

interface ExpenseRow {
  id: string;
  category: string;
  amount: string;
  expenseDate: string;
  vendor: string | null;
  description: string | null;
}

export default function Expenses() {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("expenseDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [dateRange, setDateRange] = useState<DateRange | undefined>();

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

  const { data, isLoading } = useQuery({
    queryKey: ["/api/expenses/paginated", page, perPage, searchQuery, sortBy, sortOrder, dateRange],
    queryFn: async () => {
      const response = await fetch(`/api/expenses/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch expenses");
      return response.json();
    },
  });

  const columns: ColumnDef<ExpenseRow>[] = [
    {
      key: "category",
      label: "Category",
      sortable: true,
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
      render: (value) => `$${parseFloat(value).toLocaleString()}`,
    },
    {
      key: "description",
      label: "Description",
      sortable: false,
      render: (value) => value ? (value.length > 50 ? value.substring(0, 50) + "..." : value) : "—",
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
        title="Expenses"
        description="Track your business expenses"
        createButtonText="Record Expense"
        createButtonLink="/expenses/new"
        showAnalytics={true}
        exportEndpoint="/api/expenses/export"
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
        emptyMessage="No expenses recorded. Start tracking your business expenses for better financial management."
        showPagination={true}
        showSearch={true}
        showFilters={true}
      />
    </div>
  );
}
