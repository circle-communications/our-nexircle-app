import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "wouter";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DateRange } from "react-day-picker";
import StatusBadge from "@/components/StatusBadge";
import { AdvancedDataTable, ColumnDef } from "@/components/AdvancedDataTable";
import ModuleHeader from "@/components/ModuleHeader";
import { DateRangePicker } from "@/components/DateRangePicker";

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
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("estimateDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [statusFilter, setStatusFilter] = useState<string>("all");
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

  const { data, isLoading } = useQuery({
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
          ${parseFloat(value || '0').toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
          ${parseFloat(value || '0').toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
          ${parseFloat(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (value) => <StatusBadge status={value} type="estimate" />,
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
        exportEndpoint="/api/estimates/export"
      />

      <div className="flex items-center justify-between gap-4">
        <Tabs value={statusFilter} onValueChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }} className="flex-1">
          <TabsList>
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
        emptyMessage="No estimates found. Create your first estimate to get started."
        showPagination={true}
        showSearch={true}
        showFilters={true}
      />
    </div>
  );
}
