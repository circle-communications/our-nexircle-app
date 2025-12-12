import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { AdvancedDataTable, ColumnDef } from "@/components/AdvancedDataTable";
import ModuleHeader from "@/components/ModuleHeader";
import RowActionsDropdown, { createEditAction, createDeleteAction } from "@/components/RowActionsDropdown";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/lib/utils";

interface ProjectRow {
  id: string;
  name: string;
  clientId: string;
  description: string | null;
  hourlyRate: string | null;
  budget: string | null;
  status: "active" | "on_hold" | "completed" | "cancelled";
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
}

interface ProjectWithClient extends ProjectRow {
  clientName?: string;
}

export default function Projects() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const { data: projects, isLoading } = useQuery({
    queryKey: ["/api/projects", searchQuery, statusFilter],
    queryFn: async () => {
      const response = await fetch("/api/projects", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch projects");
      return response.json() as Promise<ProjectRow[]>;
    },
  });

  const { data: clients } = useQuery({
    queryKey: ["/api/clients"],
    queryFn: async () => {
      const response = await fetch("/api/clients", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch clients");
      return response.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/projects/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({
        title: "Success",
        description: "Project deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete project",
        variant: "destructive",
      });
    },
  });

  const projectsWithClientNames: ProjectWithClient[] = (projects || []).map(project => ({
    ...project,
    clientName: clients?.find((c: any) => c.id === project.clientId)?.name || "Unknown Client"
  }));

  const filteredProjects = projectsWithClientNames.filter((project) => {
    const matchesSearch = !searchQuery || 
      project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      project.clientName?.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === "all" || project.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const variants = {
      active: { label: "Active", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100" },
      on_hold: { label: "On Hold", className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100" },
      completed: { label: "Completed", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100" },
      cancelled: { label: "Cancelled", className: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-100" },
    };
    const variant = variants[status as keyof typeof variants] || variants.active;
    return <Badge className={variant.className} data-testid={`badge-status-${status}`}>{variant.label}</Badge>;
  };

  const columns: ColumnDef<ProjectWithClient>[] = [
    {
      key: "name",
      label: "Project Name",
      sortable: true,
      render: (value, row) => (
        <Link href={`/projects/${row.id}`}>
          <span className="font-semibold hover:text-primary cursor-pointer" data-testid={`link-project-${row.id}`}>
            {value}
          </span>
        </Link>
      ),
    },
    {
      key: "clientName",
      label: "Client",
      sortable: true,
      render: (value) => (
        <span className="text-muted-foreground">{value || "—"}</span>
      ),
    },
    {
      key: "hourlyRate",
      label: "Hourly Rate",
      sortable: true,
      render: (value) => (
        <span className="text-muted-foreground">{value ? formatCurrency(parseFloat(value)) : "—"}</span>
      ),
    },
    {
      key: "budget",
      label: "Budget",
      sortable: true,
      render: (value) => (
        <span className="text-muted-foreground">{value ? formatCurrency(parseFloat(value)) : "—"}</span>
      ),
    },
    {
      key: "status",
      label: "Status",
      sortable: true,
      render: (value) => getStatusBadge(value as string),
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      width: "80px",
      render: (_, row) => (
        <RowActionsDropdown
          actions={[
            createEditAction(() => setLocation(`/projects/${row.id}/edit`)),
            createDeleteAction(() => deleteMutation.mutate(row.id), "project"),
          ]}
          rowId={row.id}
        />
      ),
    },
  ];

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        title="Projects"
        description="Manage projects and track time"
        createButtonText="Create Project"
        createButtonLink="/projects/new"
        exportEndpoint="/api/projects/export"
        useAdvancedExport={true}
        exportDateFieldLabel="Start Date"
      />

      <AdvancedDataTable
        columns={columns}
        data={filteredProjects}
        pagination={{ page: 1, perPage: 100, total: filteredProjects.length, totalPages: 1 }}
        isLoading={isLoading}
        searchQuery={searchQuery}
        onSearch={handleSearch}
        emptyMessage="No projects found. Create your first project to start tracking time."
        showPagination={false}
        showSearch={true}
        showFilters={false}
      />
    </div>
  );
}
