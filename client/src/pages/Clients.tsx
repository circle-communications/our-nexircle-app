import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { AdvancedDataTable, ColumnDef, QuickFilter, RowAction } from "@/components/AdvancedDataTable";
import ModuleHeader from "@/components/ModuleHeader";
import RowActionsDropdown, { createEditAction, createDeleteAction } from "@/components/RowActionsDropdown";
import { BulkImportDialog } from "@/components/BulkImportDialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { clientStatsMapper } from "@/lib/statsMappers";
import { getCurrencySymbol } from "@/lib/currency";
import { Building2, Mail, Eye, Edit, Trash2 } from "lucide-react";

interface ClientRow {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  country: string | null;
  taxId: string | null;
}

export default function Clients() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [filters, setFilters] = useState<any[]>([]);
  const [importDialogOpen, setImportDialogOpen] = useState(false);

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
    
    return params.toString();
  };

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["/api/clients/paginated", page, perPage, searchQuery, sortBy, sortOrder],
    queryFn: async () => {
      const response = await fetch(`/api/clients/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch clients");
      return response.json();
    },
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/clients/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      toast({
        title: "Success",
        description: "Client deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete client",
        variant: "destructive",
      });
    },
  });

  const columns: ColumnDef<ClientRow>[] = [
    {
      key: "name",
      label: "Client Name",
      sortable: true,
      render: (value, row) => (
        <Link href={`/clients/${row.id}`}>
          <span className="font-semibold hover:text-primary cursor-pointer" data-testid={`link-client-${row.id}`}>
            {value}
          </span>
        </Link>
      ),
    },
    {
      key: "company",
      label: "Company",
      sortable: true,
      render: (value) => (
        <span className="text-muted-foreground">{value || "—"}</span>
      ),
    },
    {
      key: "email",
      label: "Email",
      sortable: true,
      render: (value) => (
        <span className="text-muted-foreground">{value}</span>
      ),
    },
    {
      key: "phone",
      label: "Phone",
      sortable: false,
      render: (value) => (
        <span className="text-muted-foreground">{value || "—"}</span>
      ),
    },
    {
      key: "city",
      label: "Location",
      sortable: true,
      render: (value, row) => (
        <span className="text-muted-foreground">
          {value && row.country ? `${value}, ${row.country}` : value || row.country || "—"}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => (
        <RowActionsDropdown
          actions={[
            createEditAction(() => setLocation(`/clients/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "client"),
          ]}
          rowId={row.id}
        />
      ),
    },
  ];

  // Quick filter buttons
  const quickFilters: QuickFilter[] = [
    {
      label: "Has Company",
      icon: <Building2 className="w-4 h-4" />,
      filters: [{ field: "company", operator: "notEmpty", value: "" }],
    },
    {
      label: "Has Email",
      icon: <Mail className="w-4 h-4" />,
      filters: [{ field: "email", operator: "notEmpty", value: "" }],
    },
  ];

  // Inline row actions
  const rowActions: RowAction<ClientRow>[] = [
    {
      label: "View",
      icon: <Eye className="w-4 h-4" />,
      onClick: (row) => setLocation(`/clients/${row.id}`),
      variant: "ghost",
    },
    {
      label: "Edit",
      icon: <Edit className="w-4 h-4" />,
      onClick: (row) => setLocation(`/clients/${row.id}/edit`),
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
        title="Clients"
        description="Manage your client relationships"
        createButtonText="Add Client"
        createButtonLink="/clients/new"
        showAnalytics={true}
        analyticsEndpoint="/api/clients/stats"
        analyticsMapper={clientStatsMapper}
        analyticsCurrencySymbol={currencySymbol}
        exportEndpoint="/api/clients/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Created Date"
        onImportClick={() => setImportDialogOpen(true)}
        importButtonText="Import"
      />

      <BulkImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        type="clients"
        onSuccess={() => {
          toast({
            title: "Import Complete",
            description: "Clients have been imported successfully.",
          });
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
        emptyMessage="No clients found. Create your first client to start managing invoices and estimates."
        showPagination={true}
        showSearch={true}
        showFilters={true}
        quickFilters={quickFilters}
        rowActions={rowActions}
        filters={filters}
        onFilterChange={setFilters}
      />
    </div>
  );
}
