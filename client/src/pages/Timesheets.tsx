import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { AdvancedDataTable, ColumnDef } from "@/components/AdvancedDataTable";
import ModuleHeader from "@/components/ModuleHeader";
import RowActionsDropdown, { createDeleteAction } from "@/components/RowActionsDropdown";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import TimeEntryDialog from "@/components/TimeEntryDialog";

interface TimeEntryRow {
  id: string;
  projectId: string;
  userId: string | null;
  taskDescription: string;
  hours: string;
  date: string;
  billable: boolean;
  invoiceId: string | null;
  notes: string | null;
  createdAt: string;
}

interface TimeEntryWithProject extends TimeEntryRow {
  projectName?: string;
}

export default function Timesheets() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [billableFilter, setbillableFilter] = useState<string>("all");
  const [isTimeEntryDialogOpen, setIsTimeEntryDialogOpen] = useState(false);
  const [editingTimeEntry, setEditingTimeEntry] = useState<any>(null);

  const { data: timeEntries, isLoading } = useQuery({
    queryKey: ["/api/time-entries"],
    queryFn: async () => {
      const response = await fetch("/api/time-entries", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch time entries");
      return response.json() as Promise<TimeEntryRow[]>;
    },
  });

  const { data: projects } = useQuery({
    queryKey: ["/api/projects"],
    queryFn: async () => {
      const response = await fetch("/api/projects", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch projects");
      return response.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/time-entries/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      toast({
        title: "Success",
        description: "Time entry deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete time entry",
        variant: "destructive",
      });
    },
  });

  const timeEntriesWithProjects: TimeEntryWithProject[] = (timeEntries || []).map(entry => ({
    ...entry,
    projectName: projects?.find((p: any) => p.id === entry.projectId)?.name || "Unknown Project"
  }));

  const filteredTimeEntries = timeEntriesWithProjects.filter((entry) => {
    const matchesSearch = !searchQuery || 
      entry.taskDescription.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.projectName?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesBillable = 
      billableFilter === "all" ||
      (billableFilter === "billable" && entry.billable) ||
      (billableFilter === "unbilled" && entry.billable && !entry.invoiceId) ||
      (billableFilter === "billed" && entry.invoiceId) ||
      (billableFilter === "non-billable" && !entry.billable);
    
    return matchesSearch && matchesBillable;
  });

  const columns: ColumnDef<TimeEntryWithProject>[] = [
    {
      key: "date",
      label: "Date",
      sortable: true,
      render: (value) => (
        <span className="text-muted-foreground">{formatDate(value as string)}</span>
      ),
    },
    {
      key: "projectName",
      label: "Project",
      sortable: true,
      render: (value) => (
        <span className="font-medium">{value}</span>
      ),
    },
    {
      key: "taskDescription",
      label: "Task Description",
      sortable: true,
      render: (value) => (
        <span className="text-muted-foreground">{value}</span>
      ),
    },
    {
      key: "hours",
      label: "Hours",
      sortable: true,
      align: "right",
      render: (value) => (
        <span className="font-semibold">{value}</span>
      ),
    },
    {
      key: "billable",
      label: "Status",
      sortable: true,
      render: (value, row) => {
        if (row.invoiceId) {
          return <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100">Billed</Badge>;
        }
        if (value) {
          return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100">Billable</Badge>;
        }
        return <Badge variant="outline">Non-billable</Badge>;
      },
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => (
        <RowActionsDropdown
          actions={[
            {
              label: "Edit",
              onClick: () => {
                setEditingTimeEntry(row);
                setIsTimeEntryDialogOpen(true);
              },
            },
            createDeleteAction(() => deleteMutation.mutate(row.id), "time entry"),
          ]}
          rowId={row.id}
        />
      ),
    },
  ];

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const totalHours = filteredTimeEntries.reduce((sum, entry) => sum + parseFloat(entry.hours), 0);

  return (
    <div className="space-y-6">
      <ModuleHeader
        title="Timesheets"
        description={`Manage time entries · ${totalHours.toFixed(2)} total hours logged`}
        createButtonText="Log Time"
        onCreateClick={() => setIsTimeEntryDialogOpen(true)}
      />

      <AdvancedDataTable
        columns={columns}
        data={filteredTimeEntries}
        pagination={{ page: 1, perPage: 100, total: filteredTimeEntries.length, totalPages: 1 }}
        isLoading={isLoading}
        searchQuery={searchQuery}
        onSearch={handleSearch}
        emptyMessage="No time entries found. Start tracking time on your projects."
        showPagination={false}
        showSearch={true}
        showFilters={false}
      />

      <TimeEntryDialog
        timeEntry={editingTimeEntry}
        open={isTimeEntryDialogOpen}
        onOpenChange={(open) => {
          setIsTimeEntryDialogOpen(open);
          if (!open) setEditingTimeEntry(null);
        }}
      />
    </div>
  );
}
