import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Repeat, DollarSign } from "lucide-react";
import { useLocation, Link } from "wouter";
import ModuleHeader from "@/components/ModuleHeader";
import { AdvancedDataTable, ColumnDef, PaginationState } from "@/components/AdvancedDataTable";
import RowActionsDropdown, { createEditAction, createDeleteAction } from "@/components/RowActionsDropdown";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getCurrencySymbol } from "@/lib/currency";

interface RecurringExpenseRow {
  id: string;
  category: string;
  vendor: string | null;
  amount: string;
  frequency: string;
  startDate: string;
  endDate: string | null;
  nextExpenseDate: string;
  isActive: boolean;
}

const frequencyLabels: Record<string, string> = {
  daily: "Daily",
  weekly: "Weekly",
  biweekly: "Bi-weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

export default function RecurringExpenses() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<string>("nextExpenseDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());

  const { data, isLoading } = useQuery({
    queryKey: ["/api/recurring-expenses", page, perPage, searchQuery, sortBy, sortOrder],
    queryFn: async () => {
      const response = await fetch("/api/recurring-expenses", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch recurring expenses");
      return response.json();
    },
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/recurring-expenses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-expenses"] });
      toast({
        title: "Success",
        description: "Recurring expense deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete recurring expense",
        variant: "destructive",
      });
    },
  });

  const columns: ColumnDef<RecurringExpenseRow>[] = [
    {
      key: "category",
      label: "Category",
      sortable: true,
      render: (value, row) => (
        <Link href={`/recurring-expenses/${row.id}`}>
          <span className="font-semibold hover:text-primary cursor-pointer" data-testid={`link-recurring-expense-${row.id}`}>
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
      key: "frequency",
      label: "Frequency",
      sortable: true,
      render: (value) => frequencyLabels[value] || value,
    },
    {
      key: "startDate",
      label: "Start Date",
      sortable: true,
      render: (value) => new Date(value).toLocaleDateString(),
    },
    {
      key: "nextExpenseDate",
      label: "Next Expense",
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
      key: "isActive",
      label: "Status",
      sortable: true,
      render: (value) => (
        <Badge variant={value ? "default" : "secondary"} data-testid={`badge-status-${value ? 'active' : 'paused'}`}>
          {value ? "Active" : "Paused"}
        </Badge>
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
            createEditAction(() => setLocation(`/recurring-expenses/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "recurring expense"),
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

  const filteredData = data?.filter((expense: RecurringExpenseRow) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      expense.category.toLowerCase().includes(query) ||
      expense.vendor?.toLowerCase().includes(query) ||
      frequencyLabels[expense.frequency]?.toLowerCase().includes(query)
    );
  }) || [];

  const sortedData = [...filteredData].sort((a, b) => {
    const aVal = a[sortBy as keyof RecurringExpenseRow];
    const bVal = b[sortBy as keyof RecurringExpenseRow];
    
    if (aVal === null || aVal === undefined) return 1;
    if (bVal === null || bVal === undefined) return -1;
    
    if (sortOrder === "asc") {
      return aVal > bVal ? 1 : -1;
    } else {
      return aVal < bVal ? 1 : -1;
    }
  });

  const paginatedData = sortedData.slice((page - 1) * perPage, page * perPage);
  const totalPages = Math.ceil(sortedData.length / perPage);

  const pagination: PaginationState = {
    page,
    perPage,
    totalPages,
    total: sortedData.length,
  };

  return (
    <div className="flex flex-col h-full">
      <ModuleHeader
        title="Recurring Expenses"
        description="Manage automated recurring expense tracking"
        createButtonText="New Recurring Expense"
        createButtonLink="/recurring-expenses/new"
        exportEndpoint="/api/recurring-expenses/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Next Expense Date"
      />

      <div className="flex-1 overflow-hidden px-6 pb-6 space-y-4">
        <div className="flex justify-start">
          <Link href="/expenses">
            <Button variant="outline" data-testid="button-expenses">
              <DollarSign className="mr-2 h-4 w-4" />
              View All Expenses
            </Button>
          </Link>
        </div>
        
        <AdvancedDataTable
          data={paginatedData}
          columns={columns}
          pagination={pagination}
          isLoading={isLoading}
          searchQuery={searchQuery}
          onSearch={handleSearch}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSort={handleSort}
          onPageChange={handlePageChange}
          onPerPageChange={handlePerPageChange}
          selectedRows={selectedRows}
          onSelectionChange={setSelectedRows}
          emptyMessage="No recurring expenses found. Create your first one to get started."
        />
      </div>
    </div>
  );
}
