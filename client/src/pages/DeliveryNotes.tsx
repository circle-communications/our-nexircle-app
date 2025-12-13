import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { DateRange } from "react-day-picker";
import { Package } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import ModuleHeader from "@/components/ModuleHeader";
import { AdvancedDataTable, ColumnDef } from "@/components/AdvancedDataTable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DateRangePicker } from "@/components/DateRangePicker";
import RowActionsDropdown, { createEditAction, createDeleteAction, createStatusChangeAction } from "@/components/RowActionsDropdown";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { deliveryNoteStatsMapper } from "@/lib/statsMappers";

interface DeliveryNoteRow {
  id: string;
  deliveryNoteNumber: string;
  clientId: string;
  clientName: string | null;
  deliveryDate: string;
  status: string;
  trackingNumber: string | null;
  contactPerson: string | null;
}

export default function DeliveryNotes() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("deliveryDate");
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
    queryKey: ["/api/delivery-notes/paginated", page, perPage, searchQuery, sortBy, sortOrder, statusFilter, dateRange],
    queryFn: async () => {
      const response = await fetch(`/api/delivery-notes/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch delivery notes");
      return response.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/delivery-notes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes"] });
      toast({
        title: "Success",
        description: "Delivery note deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete delivery note",
        variant: "destructive",
      });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const response = await apiRequest("POST", "/api/delivery-notes/bulk-delete", { ids });
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes"] });
      setSelectedRows(new Set());
      toast({
        title: "Success",
        description: `${data.deletedCount} delivery note(s) deleted successfully`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete delivery notes",
        variant: "destructive",
      });
    },
  });

  const statusChangeMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      await apiRequest("PATCH", `/api/delivery-notes/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes"] });
      toast({
        title: "Success",
        description: "Delivery note status updated successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update delivery note status",
        variant: "destructive",
      });
    },
  });

  const columns: ColumnDef<DeliveryNoteRow>[] = [
    {
      key: "deliveryNoteNumber",
      label: "Delivery #",
      sortable: true,
      render: (value, row) => (
        <Link href={`/delivery-notes/${row.id}`}>
          <span className="font-semibold hover:text-primary cursor-pointer" data-testid={`link-delivery-note-${value}`}>
            {value}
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
      key: "deliveryDate",
      label: "Delivery Date",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "trackingNumber",
      label: "Tracking Number",
      sortable: false,
      render: (value) => value || "—",
    },
    {
      key: "contactPerson",
      label: "Contact",
      sortable: false,
      render: (value) => value || "—",
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (value) => <StatusBadge status={value} type="delivery" />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => {
        const statusActions = [];
        
        // Add status change options based on current status
        if (row.status === "draft") {
          statusActions.push(
            createStatusChangeAction("Mark as Dispatched", () => 
              statusChangeMutation.mutate({ id: row.id, status: "dispatched" })
            )
          );
        } else if (row.status === "dispatched") {
          statusActions.push(
            createStatusChangeAction("Mark as Out for Delivery", () => 
              statusChangeMutation.mutate({ id: row.id, status: "out_for_delivery" })
            )
          );
        } else if (row.status === "out_for_delivery") {
          statusActions.push(
            createStatusChangeAction("Mark as Delivered", () => 
              statusChangeMutation.mutate({ id: row.id, status: "delivered" })
            ),
            createStatusChangeAction("Mark as Returned", () => 
              statusChangeMutation.mutate({ id: row.id, status: "returned" })
            )
          );
        }
        
        // Add cancel option for non-final statuses
        if (!["delivered", "returned", "cancelled"].includes(row.status)) {
          statusActions.push(
            createStatusChangeAction("Cancel Delivery", () => 
              statusChangeMutation.mutate({ id: row.id, status: "cancelled" })
            )
          );
        }
        
        return (
          <RowActionsDropdown
            actions={[
              createEditAction(() => setLocation(`/delivery-notes/${row.id}/edit`)),
              ...statusActions,
              createDeleteAction(() => deleteMutation.mutate(row.id), "delivery note"),
            ]}
            rowId={row.id}
          />
        );
      },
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
        title="Delivery Notes"
        description="Track and manage product deliveries"
        createButtonText="Create Delivery Note"
        createButtonLink="/delivery-notes/new"
        showAnalytics={true}
        analyticsEndpoint="/api/delivery-notes/stats"
        analyticsMapper={deliveryNoteStatsMapper}
        exportEndpoint="/api/delivery-notes/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Delivery Date"
      />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={statusFilter} onValueChange={(value) => {
          setStatusFilter(value);
          setPage(1);
        }} className="flex-1 overflow-x-auto">
          <TabsList className="inline-flex h-auto flex-wrap gap-1 p-1">
            <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
            <TabsTrigger value="draft" data-testid="tab-draft">Draft</TabsTrigger>
            <TabsTrigger value="dispatched" data-testid="tab-dispatched">Dispatched</TabsTrigger>
            <TabsTrigger value="out_for_delivery" data-testid="tab-out-for-delivery">Out for Delivery</TabsTrigger>
            <TabsTrigger value="delivered" data-testid="tab-delivered">Delivered</TabsTrigger>
            <TabsTrigger value="returned" data-testid="tab-returned">Returned</TabsTrigger>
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
        emptyMessage="No delivery notes found. Create your first delivery note to track shipments."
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
