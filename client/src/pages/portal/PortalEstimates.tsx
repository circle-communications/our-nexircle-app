import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { ArrowLeft, FileCheck, Check, X } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

interface Estimate {
  id: string;
  estimateNumber: string;
  issueDate: string;
  validUntil: string;
  status: string;
  total: string;
}

export default function PortalEstimates() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [clientId, setClientId] = useState<string | null>(null);

  useEffect(() => {
    const storedClientId = sessionStorage.getItem("portalClientId");
    
    if (!storedClientId) {
      setLocation("/client-portal/login");
      return;
    }

    setClientId(storedClientId);
  }, [setLocation]);

  const { data: estimates, isLoading } = useQuery<Estimate[]>({
    queryKey: ["/api/portal/estimates"],
    enabled: !!clientId,
    retry: false,
  });

  const approveMutation = useMutation({
    mutationFn: async (estimateId: string) => {
      const res = await fetch(`/api/portal/estimates/${estimateId}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });
      
      if (!res.ok) {
        const error = await res.text();
        throw new Error(error || "Failed to approve estimate");
      }
      
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Estimate Approved",
        description: "The estimate has been approved successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/portal/estimates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/portal/summary"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const declineMutation = useMutation({
    mutationFn: async (estimateId: string) => {
      const res = await fetch(`/api/portal/estimates/${estimateId}/decline`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
      });
      
      if (!res.ok) {
        const error = await res.text();
        throw new Error(error || "Failed to decline estimate");
      }
      
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: "Estimate Declined",
        description: "The estimate has been declined.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/portal/estimates"] });
      queryClient.invalidateQueries({ queryKey: ["/api/portal/summary"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      draft: "secondary",
      sent: "default",
      approved: "outline",
      declined: "destructive",
      expired: "destructive",
      converted: "outline",
    };

    const labels: Record<string, string> = {
      draft: "Draft",
      sent: "Sent",
      approved: "Approved",
      declined: "Declined",
      expired: "Expired",
      converted: "Converted",
    };

    return (
      <Badge variant={variants[status] || "default"} data-testid={`badge-status-${status}`}>
        {labels[status] || status}
      </Badge>
    );
  };

  if (!clientId || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Loading estimates...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-7xl mx-auto p-6">
        <div className="mb-6">
          <Link href="/client-portal/dashboard">
            <Button variant="ghost" size="sm" data-testid="button-back">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <FileCheck className="h-6 w-6 text-primary" />
              <div>
                <CardTitle>Your Estimates</CardTitle>
                <CardDescription>
                  Review and approve estimates sent to you
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!estimates || estimates.length === 0 ? (
              <div className="text-center py-12">
                <FileCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No estimates found</p>
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Estimate #</TableHead>
                      <TableHead>Issue Date</TableHead>
                      <TableHead>Valid Until</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {estimates.map((estimate) => (
                      <TableRow key={estimate.id} data-testid={`row-estimate-${estimate.id}`}>
                        <TableCell className="font-medium">{estimate.estimateNumber}</TableCell>
                        <TableCell>{format(new Date(estimate.issueDate), "MMM dd, yyyy")}</TableCell>
                        <TableCell>{format(new Date(estimate.validUntil), "MMM dd, yyyy")}</TableCell>
                        <TableCell>{getStatusBadge(estimate.status)}</TableCell>
                        <TableCell className="text-right font-medium">{formatCurrency(parseFloat(estimate.total))}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {estimate.status === "sent" && (
                              <>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant="default"
                                      data-testid={`button-approve-${estimate.id}`}
                                    >
                                      <Check className="w-4 h-4 mr-1" />
                                      Approve
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Approve Estimate</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Are you sure you want to approve estimate {estimate.estimateNumber}? 
                                        This will notify the business that you've accepted their proposal.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => approveMutation.mutate(estimate.id)}
                                        disabled={approveMutation.isPending}
                                      >
                                        {approveMutation.isPending ? "Approving..." : "Approve"}
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>

                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      data-testid={`button-decline-${estimate.id}`}
                                    >
                                      <X className="w-4 h-4 mr-1" />
                                      Decline
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Decline Estimate</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Are you sure you want to decline estimate {estimate.estimateNumber}? 
                                        This will notify the business that you've rejected their proposal.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                                      <AlertDialogAction
                                        onClick={() => declineMutation.mutate(estimate.id)}
                                        disabled={declineMutation.isPending}
                                        className="bg-destructive hover:bg-destructive/90"
                                      >
                                        {declineMutation.isPending ? "Declining..." : "Decline"}
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </>
                            )}
                            {estimate.status !== "sent" && (
                              <span className="text-sm text-muted-foreground px-2">
                                {estimate.status === "approved" && "Approved"}
                                {estimate.status === "declined" && "Declined"}
                                {estimate.status === "converted" && "Converted to Invoice"}
                                {estimate.status === "expired" && "Expired"}
                              </span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
