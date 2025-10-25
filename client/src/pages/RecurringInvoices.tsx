import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Play, Pause, Edit, Trash2, Calendar } from "lucide-react";
import { Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { RecurringInvoice } from "@shared/schema";
import { format } from "date-fns";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function RecurringInvoices() {
  const { toast } = useToast();

  const { data: recurringInvoices, isLoading } = useQuery<RecurringInvoice[]>({
    queryKey: ["/api/recurring-invoices"],
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      return apiRequest("PUT", `/api/recurring-invoices/${id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      toast({
        title: "Success",
        description: "Recurring invoice updated successfully",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return apiRequest("DELETE", `/api/recurring-invoices/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      toast({
        title: "Success",
        description: "Recurring invoice deleted successfully",
      });
    },
  });

  const getFrequencyLabel = (frequency: string) => {
    const labels: Record<string, string> = {
      weekly: "Weekly",
      biweekly: "Bi-weekly",
      monthly: "Monthly",
      quarterly: "Quarterly",
      yearly: "Yearly",
    };
    return labels[frequency] || frequency;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Recurring Invoices</h1>
          <p className="text-muted-foreground">Automate your regular invoicing</p>
        </div>
        <div className="animate-pulse space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <div className="h-20 bg-muted rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold mb-2">Recurring Invoices</h1>
          <p className="text-muted-foreground">
            Automate your regular invoicing with scheduled invoices
          </p>
        </div>
        <Link href="/recurring-invoices/new">
          <Button data-testid="button-new-recurring-invoice">
            <Plus className="w-4 h-4 mr-2" />
            New Recurring Invoice
          </Button>
        </Link>
      </div>

      {!recurringInvoices || recurringInvoices.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Calendar className="w-16 h-16 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">No recurring invoices yet</h3>
            <p className="text-muted-foreground mb-6 text-center max-w-md">
              Set up recurring invoices to automatically generate invoices at regular intervals
            </p>
            <Link href="/recurring-invoices/new">
              <Button data-testid="button-create-first-recurring">
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Recurring Invoice
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {recurringInvoices.map((recurring) => (
            <Card key={recurring.id} data-testid={`card-recurring-${recurring.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3">
                      <CardTitle>Recurring Invoice #{recurring.id.slice(0, 8)}</CardTitle>
                      <Badge
                        variant={recurring.isActive ? "default" : "secondary"}
                        data-testid={`badge-status-${recurring.id}`}
                      >
                        {recurring.isActive ? "Active" : "Paused"}
                      </Badge>
                      <Badge variant="outline" data-testid={`badge-frequency-${recurring.id}`}>
                        {getFrequencyLabel(recurring.frequency)}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>Next Invoice: {format(new Date(recurring.nextInvoiceDate), "MMM dd, yyyy")}</span>
                      {recurring.endDate && (
                        <span>Ends: {format(new Date(recurring.endDate), "MMM dd, yyyy")}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        toggleMutation.mutate({ id: recurring.id, isActive: !recurring.isActive })
                      }
                      data-testid={`button-toggle-${recurring.id}`}
                    >
                      {recurring.isActive ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </Button>
                    <Link href={`/recurring-invoices/${recurring.id}`}>
                      <Button variant="ghost" size="icon" data-testid={`button-edit-${recurring.id}`}>
                        <Edit className="w-4 h-4" />
                      </Button>
                    </Link>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          data-testid={`button-delete-${recurring.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Recurring Invoice</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete this recurring invoice? This action cannot
                            be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteMutation.mutate(recurring.id)}
                            data-testid="button-confirm-delete"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Client ID</p>
                    <p className="font-semibold">{recurring.clientId}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Start Date</p>
                    <p className="font-semibold">
                      {format(new Date(recurring.startDate), "MMM dd, yyyy")}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Template</p>
                    <p className="font-semibold text-muted-foreground text-xs">Configured</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
