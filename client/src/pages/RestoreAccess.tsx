import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CreditCard, Mail, Phone, LogOut } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

interface BillingSummary {
  outstandingBalance: number;
  currency: string;
  lastInvoiceDate: string | null;
  nextPaymentDue: string | null;
  subscriptionPlan: string;
}

export default function RestoreAccess() {
  const { user, logout } = useAuth();

  const { data: billing, isLoading: billingLoading } = useQuery<BillingSummary>({
    queryKey: ['/api/billing/summary'],
    enabled: !!user,
  });

  const handleMakePayment = async () => {
    try {
      const response = await fetch('/api/billing/create-payment-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });
      
      if (response.ok) {
        const { url } = await response.json();
        if (url) {
          window.location.href = url;
        }
      }
    } catch (error) {
      console.error('Failed to create payment session:', error);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-destructive/10 mb-4">
            <AlertTriangle className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Account Suspended</h1>
          <p className="text-muted-foreground">
            Your account has been suspended due to an outstanding balance. 
            Please make a payment to restore access.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              Payment Required
            </CardTitle>
            <CardDescription>
              Clear your outstanding balance to regain full access
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {billingLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-3/4" />
              </div>
            ) : billing ? (
              <div className="space-y-3">
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="text-muted-foreground">Outstanding Balance</span>
                  <span className="text-xl font-bold text-destructive">
                    {billing.currency} {billing.outstandingBalance.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="text-muted-foreground">Subscription Plan</span>
                  <Badge variant="outline">{billing.subscriptionPlan}</Badge>
                </div>
                {billing.nextPaymentDue && (
                  <div className="flex justify-between items-center py-2 border-b">
                    <span className="text-muted-foreground">Next Payment Due</span>
                    <span>{new Date(billing.nextPaymentDue).toLocaleDateString()}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground text-center py-4">
                Unable to load billing information. Please contact support.
              </p>
            )}

            <Button 
              onClick={handleMakePayment} 
              className="w-full" 
              size="lg"
              data-testid="button-make-payment"
            >
              <CreditCard className="h-4 w-4 mr-2" />
              Make Payment Now
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Need Help?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              If you believe this is an error or need assistance, please contact our support team.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" className="flex-1" asChild>
                <a href="mailto:support@nexircle.com">
                  <Mail className="h-4 w-4 mr-2" />
                  Email Support
                </a>
              </Button>
              <Button variant="outline" className="flex-1" asChild>
                <a href="tel:+1234567890">
                  <Phone className="h-4 w-4 mr-2" />
                  Call Support
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="text-center">
          <Button 
            variant="ghost" 
            onClick={logout}
            data-testid="button-logout"
          >
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </Button>
        </div>
      </div>
    </div>
  );
}
