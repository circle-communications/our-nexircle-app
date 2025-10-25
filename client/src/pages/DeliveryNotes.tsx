import { Link } from "wouter";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Package } from "lucide-react";
import StatusBadge from "@/components/StatusBadge";
import ModuleHeader from "@/components/ModuleHeader";
import { AdvancedDataTable, ColumnDef } from "@/components/AdvancedDataTable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("deliveryDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [statusFilter, setStatusFilter] = useState<string>("all");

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
      params.set("filters", JSON.stringify([
        { field: "status", operator: "eq", value: statusFilter }
      ]));
    }
    
    return params.toString();
  };

  const { data, isLoading } = useQuery({
    queryKey: ["/api/delivery-notes/paginated", page, perPage, searchQuery, sortBy, sortOrder, statusFilter],
    queryFn: async () => {
      const response = await fetch(`/api/delivery-notes/paginated?${buildQueryParams()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch delivery notes");
      return response.json();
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
        exportEndpoint="/api/delivery-notes/export"
      />

      <Tabs value={statusFilter} onValueChange={(value) => {
        setStatusFilter(value);
        setPage(1);
      }} className="w-full">
        <TabsList>
          <TabsTrigger value="all" data-testid="tab-all">All</TabsTrigger>
          <TabsTrigger value="draft" data-testid="tab-draft">Draft</TabsTrigger>
          <TabsTrigger value="dispatched" data-testid="tab-dispatched">Dispatched</TabsTrigger>
          <TabsTrigger value="out_for_delivery" data-testid="tab-out-for-delivery">Out for Delivery</TabsTrigger>
          <TabsTrigger value="delivered" data-testid="tab-delivered">Delivered</TabsTrigger>
          <TabsTrigger value="returned" data-testid="tab-returned">Returned</TabsTrigger>
        </TabsList>
      </Tabs>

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
        emptyMessage="No delivery notes found. Create your first delivery note to track shipments."
        showPagination={true}
        showSearch={true}
        showFilters={true}
      />
    </div>
  );
}
