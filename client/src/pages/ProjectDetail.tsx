import { useRoute, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Pencil, ArrowLeft, Clock, DollarSign, Briefcase, AlertCircle } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useState } from "react";
import TimeEntryDialog from "@/components/TimeEntryDialog";

export default function ProjectDetail() {
  const [, params] = useRoute("/projects/:id");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [isTimeEntryDialogOpen, setIsTimeEntryDialogOpen] = useState(false);
  const [editingTimeEntry, setEditingTimeEntry] = useState<any>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["/api/projects", params?.id],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${params?.id}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch project");
      return response.json();
    },
    enabled: !!params?.id,
  });

  const { data: stats } = useQuery({
    queryKey: ["/api/projects", params?.id, "stats"],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${params?.id}/stats`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch project stats");
      return response.json();
    },
    enabled: !!params?.id,
  });

  const { data: timeEntries } = useQuery({
    queryKey: ["/api/projects", params?.id, "time-entries"],
    queryFn: async () => {
      const response = await fetch(`/api/projects/${params?.id}/time-entries`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch time entries");
      return response.json();
    },
    enabled: !!params?.id,
  });

  const deleteTimeEntryMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/time-entries/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", params?.id, "time-entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/projects", params?.id, "stats"] });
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

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if (!data) {
    return <div>Project not found</div>;
  }

  const { project, client } = data;

  const getStatusBadge = (status: string) => {
    const variants = {
      active: { label: "Active", className: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100" },
      on_hold: { label: "On Hold", className: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100" },
      completed: { label: "Completed", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100" },
      cancelled: { label: "Cancelled", className: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-100" },
    };
    const variant = variants[status as keyof typeof variants] || variants.active;
    return <Badge className={variant.className}>{variant.label}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation("/projects")}
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-project-name">{project.name}</h1>
              {getStatusBadge(project.status)}
            </div>
            <p className="text-sm md:text-base text-muted-foreground mt-1">
              Client: <span className="font-medium">{client?.name || "Unknown"}</span>
            </p>
          </div>
        </div>
        <Button
          onClick={() => setLocation(`/projects/${project.id}/edit`)}
          data-testid="button-edit-project"
        >
          <Pencil className="h-4 w-4 mr-2" />
          Edit Project
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-hours">{stats?.totalHours || "0"}</div>
            <p className="text-xs text-muted-foreground">hours logged</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Billable Hours</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-billable-hours">{stats?.billableHours || "0"}</div>
            <p className="text-xs text-muted-foreground">billable hours</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Unbilled Hours</CardTitle>
            <AlertCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-unbilled-hours">{stats?.unbilledHours || "0"}</div>
            <p className="text-xs text-muted-foreground">ready to bill</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Cost</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-cost">{formatCurrency(parseFloat(stats?.totalCost || "0"))}</div>
            <p className="text-xs text-muted-foreground">at {project.hourlyRate ? formatCurrency(parseFloat(project.hourlyRate)) : "—"}/hr</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Project Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Description</dt>
              <dd className="mt-1 text-sm">{project.description || "—"}</dd>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm font-medium text-muted-foreground">Hourly Rate</dt>
                <dd className="mt-1 text-sm font-semibold">{project.hourlyRate ? formatCurrency(parseFloat(project.hourlyRate)) : "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-muted-foreground">Budget</dt>
                <dd className="mt-1 text-sm font-semibold">{project.budget ? formatCurrency(parseFloat(project.budget)) : "—"}</dd>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <dt className="text-sm font-medium text-muted-foreground">Start Date</dt>
                <dd className="mt-1 text-sm">{project.startDate ? formatDate(project.startDate) : "—"}</dd>
              </div>
              <div>
                <dt className="text-sm font-medium text-muted-foreground">End Date</dt>
                <dd className="mt-1 text-sm">{project.endDate ? formatDate(project.endDate) : "—"}</dd>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Client Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Name</dt>
              <dd className="mt-1 text-sm font-semibold">{client?.name || "—"}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Email</dt>
              <dd className="mt-1 text-sm">{client?.email || "—"}</dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-muted-foreground">Company</dt>
              <dd className="mt-1 text-sm">{client?.company || "—"}</dd>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Time Entries</CardTitle>
              <CardDescription>Track time spent on tasks</CardDescription>
            </div>
            <Button onClick={() => setIsTimeEntryDialogOpen(true)} data-testid="button-add-time-entry">
              <Clock className="h-4 w-4 mr-2" />
              Log Time
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {timeEntries && timeEntries.length > 0 ? (
            <div className="space-y-4">
              {timeEntries.map((entry: any) => (
                <div key={entry.id} className="flex items-center justify-between p-4 border rounded-lg" data-testid={`time-entry-${entry.id}`}>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{entry.taskDescription}</p>
                      {entry.billable && !entry.invoiceId && (
                        <Badge variant="outline" className="text-xs">Billable</Badge>
                      )}
                      {entry.invoiceId && (
                        <Badge className="text-xs bg-blue-100 text-blue-800">Billed</Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {formatDate(entry.date)} · {entry.hours} hours
                      {entry.notes && ` · ${entry.notes}`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditingTimeEntry(entry);
                        setIsTimeEntryDialogOpen(true);
                      }}
                      data-testid={`button-edit-entry-${entry.id}`}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteTimeEntryMutation.mutate(entry.id)}
                      data-testid={`button-delete-entry-${entry.id}`}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-muted-foreground py-8">
              No time entries yet. Click "Log Time" to start tracking.
            </p>
          )}
        </CardContent>
      </Card>

      <TimeEntryDialog
        projectId={project.id}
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
