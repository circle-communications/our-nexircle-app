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
import { getCurrencySymbol } from "@/lib/currency";

interface CreditNoteRow {
  id: string;
  creditNoteNumber: string;
  clientId: string;
  clientName: string | null;
  creditNoteDate: string;
  total: string;
  status: string;
}

export default function CreditNotes() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("creditNoteDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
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
    queryKey: ["/api/credit-notes/paginated", page, perPage, searchQuery, sortBy, sortOrder, statusFilter, dateRange],
    queryFn: async () => {
      const response = await fetch(`/api/credit-notes/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Failed to fetch credit notes");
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
      await apiRequest("DELETE", `/api/credit-notes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/credit-notes/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/credit-notes"] });
      toast({
        title: "Success",
        description: "Credit note deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete credit note",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/credit-notes/bulk-delete", { ids });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/credit-notes/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/credit-notes"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: `${data.deletedCount} credit note(s) deleted successfully`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete credit notes",
        variant: "destructive",
      });
    },
  });

  const statusChangeMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PATCH", `/api/credit-notes/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/credit-notes/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/credit-notes"] });
      toast({
        title: "Success",
        description: "Credit note status updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update credit note status",
        variant: "destructive",
      });
    },
  });

  const columns: ColumnDef<CreditNoteRow>[] = [
    {
      key: "creditNoteNumber",
      label: "Credit Note #",
      sortable: true,
      render: (value, row) => (
        <Link href={`/credit-notes/${row.id}`}>
          <span className="font-medium hover:text-primary cursor-pointer" data-testid={`link-credit-note-${value}`}>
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
      key: "creditNoteDate",
      label: "Issue Date",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "total",
      label: "Credit Amount",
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
      render: (value) => <StatusBadge status={value} type="creditNote" />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => (
        <RowActionsDropdown
          actions={[
            createEditAction(() => setLocation(`/credit-notes/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "credit note"),
            ...(row.status === "draft" ? [
              createStatusChangeAction("Mark as Issued", () => 
                statusChangeMutation.mutate({ id: row.id, status: "issued" })
              ),
            ] : []),
            ...(row.status === "issued" ? [
              createStatusChangeAction("Mark as Applied", () => 
                statusChangeMutation.mutate({ id: row.id, status: "applied" })
              ),
            ] : []),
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

  const creditNoteStatsMapper = (stats: any) => [
    { label: "Total Credit Notes", value: stats.total || 0 },
    { label: "Draft", value: stats.draft || 0 },
    { label: "Issued", value: stats.issued || 0 },
    { label: "Applied", value: stats.applied || 0 },
  ];

  return (
    <div className="space-y-6">
      <ModuleHeader
        title="Credit Notes"
        description="Create and manage your credit notes"
        createButtonText="Create Credit Note"
        createButtonLink="/credit-notes/new"
        showAnalytics={true}
        analyticsEndpoint="/api/credit-notes/stats"
        analyticsMapper={creditNoteStatsMapper}
        exportEndpoint="/api/credit-notes/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Credit Note Date"
      />

      <div className="flex items-center justify-between gap-4">
        <Tabs value={statusFilter} onValueChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }} className="flex-1">
          <TabsList>
            <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
            <TabsTrigger value="draft" data-testid="tab-draft">Draft</TabsTrigger>
            <TabsTrigger value="issued" data-testid="tab-issued">Issued</TabsTrigger>
            <TabsTrigger value="applied" data-testid="tab-applied">Applied</TabsTrigger>
            <TabsTrigger value="cancelled" data-testid="tab-cancelled">Cancelled</TabsTrigger>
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
        emptyMessage="No credit notes found. Create your first credit note to get started."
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
