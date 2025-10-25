import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DateRange } from "react-day-picker";
import { Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import ModuleHeader from "@/components/ModuleHeader";
import { AdvancedDataTable, ColumnDef } from "@/components/AdvancedDataTable";
import { DateRangePicker } from "@/components/DateRangePicker";

interface RecurringInvoiceRow {
  id: string;
  clientId: string;
  clientName: string | null;
  frequency: string;
  startDate: string;
  nextInvoiceDate: string;
  isActive: boolean;
}

export default function RecurringInvoices() {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("nextInvoiceDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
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
    queryKey: ["/api/recurring-invoices/paginated", page, perPage, searchQuery, sortBy, sortOrder, dateRange],
    queryFn: async () => {
      const response = await fetch(`/api/recurring-invoices/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch recurring invoices");
      return response.json();
    },
  });

  const columns: ColumnDef<RecurringInvoiceRow>[] = [
    {
      key: "clientName",
      label: "Client",
      sortable: true,
      render: (value) => value || "—",
    },
    {
      key: "frequency",
      label: "Frequency",
      sortable: true,
      render: (value) => value.charAt(0).toUpperCase() + value.slice(1),
    },
    {
      key: "startDate",
      label: "Start Date",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "nextInvoiceDate",
      label: "Next Invoice",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "isActive",
      label: "Status",
      sortable: true,
      render: (value) => (
        <Badge variant={value ? "default" : "secondary"}>
          {value ? "Active" : "Paused"}
        </Badge>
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
        description="Automate your regular invoicing with scheduled invoices"
        createButtonText="New Recurring Invoice"
        createButtonLink="/recurring-invoices/new"
        showAnalytics={true}
        exportEndpoint="/api/recurring-invoices/export"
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
        emptyMessage="No recurring invoices yet. Set up recurring invoices to automatically generate invoices at regular intervals."
        showPagination={true}
        showSearch={true}
        showFilters={true}
      />
    </div>
  );
}
