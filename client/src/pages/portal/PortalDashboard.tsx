import { useEffect, useState } from "react";
import { useLocation, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { FileText, FileCheck, Receipt, LogOut, DollarSign, AlertCircle, User, MessageSquare } from "lucide-react";

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

interface PortalSummary {
  client: {
    name: string;
    email: string;
    company?: string;
  };
  stats: {
    totalInvoices: number;
    totalEstimates: number;
    totalPayments: number;
    totalInvoiced: string;
    totalPaid: string;
    outstandingBalance: string;
    overdueInvoices: number;
  };
}

export default function PortalDashboard() {
  const [, setLocation] = useLocation();
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientName, setClientName] = useState<string | null>(null);

  useEffect(() => {
    const storedClientId = sessionStorage.getItem("portalClientId");
    const storedClientName = sessionStorage.getItem("portalClientName");
    
    if (!storedClientId) {
      setLocation("/client-portal/login");
      return;
    }

    setClientId(storedClientId);
    setClientName(storedClientName);
  }, [setLocation]);

  const { data: summary, isLoading } = useQuery<PortalSummary>({
    queryKey: ["/api/portal/summary"],
    enabled: !!clientId,
    retry: false,
  });

  const handleLogout = async () => {
    try {
      await fetch("/api/portal/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      sessionStorage.removeItem("portalClientId");
      sessionStorage.removeItem("portalClientName");
      sessionStorage.removeItem("portalClientEmail");
      setLocation("/");
    }
  };

  if (!clientId || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
          <p className="mt-4 text-muted-foreground">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800">
      <div className="max-w-7xl mx-auto p-6">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold" data-testid="text-dashboard-title">
              Welcome, {clientName}
            </h1>
            {summary?.client.company && (
              <p className="text-sm md:text-base text-muted-foreground">{summary.client.company}</p>
            )}
          </div>
          <div className="flex gap-2">
            <Link href="/client-portal/support">
              <Button variant="outline" data-testid="button-support">
                <MessageSquare className="w-4 h-4 mr-2" />
                Support
              </Button>
            </Link>
            <Link href="/client-portal/profile">
              <Button variant="outline" data-testid="button-profile">
                <User className="w-4 h-4 mr-2" />
                Profile
              </Button>
            </Link>
            <Button variant="outline" onClick={handleLogout} data-testid="button-logout">
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Invoiced</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-total-invoiced">
                {formatCurrency(parseFloat(summary?.stats.totalInvoiced || "0"))}
              </div>
              <p className="text-xs text-muted-foreground">
                {summary?.stats.totalInvoices || 0} invoices
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Paid</CardTitle>
              <Receipt className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600" data-testid="text-total-paid">
                {formatCurrency(parseFloat(summary?.stats.totalPaid || "0"))}
              </div>
              <p className="text-xs text-muted-foreground">
                {summary?.stats.totalPayments || 0} payments
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Outstanding Balance</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-orange-600" data-testid="text-outstanding">
                {formatCurrency(parseFloat(summary?.stats.outstandingBalance || "0"))}
              </div>
              <p className="text-xs text-muted-foreground">Amount due</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending Estimates</CardTitle>
              <FileCheck className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold" data-testid="text-total-estimates">
                {summary?.stats.totalEstimates || 0}
              </div>
              <p className="text-xs text-muted-foreground">Awaiting review</p>
            </CardContent>
          </Card>
        </div>

        {summary && summary.stats.overdueInvoices > 0 && (
          <Card className="mb-6 border-orange-200 bg-orange-50 dark:border-orange-900 dark:bg-orange-950">
            <CardHeader>
              <CardTitle className="text-orange-800 dark:text-orange-200 flex items-center gap-2">
                <AlertCircle className="h-5 w-5" />
                Overdue Invoices
              </CardTitle>
              <CardDescription className="text-orange-700 dark:text-orange-300">
                You have {summary.stats.overdueInvoices} overdue invoice{summary.stats.overdueInvoices > 1 ? "s" : ""}.
                Please review and arrange payment.
              </CardDescription>
            </CardHeader>
          </Card>
        )}

        <Tabs defaultValue="invoices" className="space-y-4">
          <TabsList>
            <TabsTrigger value="invoices" data-testid="tab-invoices">
              <FileText className="w-4 h-4 mr-2" />
              Invoices
            </TabsTrigger>
            <TabsTrigger value="estimates" data-testid="tab-estimates">
              <FileCheck className="w-4 h-4 mr-2" />
              Estimates
            </TabsTrigger>
            <TabsTrigger value="payments" data-testid="tab-payments">
              <Receipt className="w-4 h-4 mr-2" />
              Payments
            </TabsTrigger>
          </TabsList>

          <TabsContent value="invoices">
            <Card>
              <CardHeader>
                <CardTitle>Your Invoices</CardTitle>
                <CardDescription>
                  View all invoices issued to your account
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <Link href="/client-portal/invoices">
                    <Button data-testid="button-view-invoices">
                      View All Invoices
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="estimates">
            <Card>
              <CardHeader>
                <CardTitle>Your Estimates</CardTitle>
                <CardDescription>
                  Review and approve estimates sent to you
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <Link href="/client-portal/estimates">
                    <Button data-testid="button-view-estimates">
                      View All Estimates
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="payments">
            <Card>
              <CardHeader>
                <CardTitle>Payment History</CardTitle>
                <CardDescription>
                  View all payments made to your account
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="text-center py-8">
                  <Link href="/client-portal/payments">
                    <Button data-testid="button-view-payments">
                      View Payment History
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
