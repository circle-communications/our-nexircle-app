import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Package } from "lucide-react";
import ModuleHeader from "@/components/ModuleHeader";
import { AdvancedDataTable, ColumnDef } from "@/components/AdvancedDataTable";
import RowActionsDropdown, { createEditAction, createDeleteAction } from "@/components/RowActionsDropdown";
import { BulkImportDialog } from "@/components/BulkImportDialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { itemStatsMapper } from "@/lib/statsMappers";
import { getCurrencySymbol } from "@/lib/currency";

interface ItemRow {
  id: string;
  name: string;
  sku: string;
  category: string;
  unitCost: string;
  taxRate: string;
  description: string | null;
}

export default function Items() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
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
    queryKey: ["/api/items/paginated", page, perPage, searchQuery, sortBy, sortOrder],
    queryFn: async () => {
      const response = await fetch(`/api/items/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch items");
      return response.json();
    },
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/items/paginated"] });
      queryClient.invalidateQueries({ queryKey: ["/api/items"] });
      toast({
        title: "Success",
        description: "Item deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete item",
        variant: "destructive",
      });
    },
  });

  const columns: ColumnDef<ItemRow>[] = [
    {
      key: "name",
      label: "Item Name",
      sortable: true,
      render: (value, row) => (
        <Link href={`/items/${row.id}`}>
          <span className="font-semibold hover:text-primary cursor-pointer" data-testid={`link-item-${value}`}>
            {value}
          </span>
        </Link>
      ),
    },
    {
      key: "sku",
      label: "SKU",
      sortable: true,
    },
    {
      key: "category",
      label: "Category",
      sortable: true,
    },
    {
      key: "unitCost",
      label: "Unit Price",
      sortable: true,
      render: (value) => `${currencySymbol}${parseFloat(value).toLocaleString()}`,
    },
    {
      key: "taxRate",
      label: "Tax Rate",
      sortable: true,
      render: (value) => `${value}%`,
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
            createEditAction(() => setLocation(`/items/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "item"),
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
        title="Items"
        description="Manage your products and services catalog"
        createButtonText="Add Item"
        createButtonLink="/items/new"
        showAnalytics={true}
        analyticsEndpoint="/api/items/stats"
        analyticsMapper={itemStatsMapper}
        analyticsCurrencySymbol={currencySymbol}
        exportEndpoint="/api/items/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Created Date"
        onImportClick={() => setImportDialogOpen(true)}
        importButtonText="Import"
      />

      <BulkImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        type="items"
        onSuccess={() => {
          toast({
            title: "Import Complete",
            description: "Items have been imported successfully.",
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
        emptyMessage="No items found. Create your first product or service item to use in invoices and estimates."
        showPagination={true}
        showSearch={true}
        showFilters={true}
      />
    </div>
  );
}
