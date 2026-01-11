import { Switch, Route, useLocation, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger, SidebarInset, useSidebar } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import ThemeToggle from "@/components/ThemeToggle";
import MobileNav from "@/components/MobileNav";
import UserMenu from "@/components/UserMenu";
import { NotificationBell } from "@/components/NotificationBell";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { SuperAdminAuthProvider } from "@/hooks/use-super-admin-auth";
import ProtectedSuperAdminRoute from "@/components/ProtectedSuperAdminRoute";
import { Loader2 } from "lucide-react";
import { PWAInstallPrompt } from "@/components/PWAInstallPrompt";
import { OfflineIndicator } from "@/components/OfflineIndicator";
import { AnnouncementBanner } from "@/components/AnnouncementBanner";

import Dashboard from "@/pages/Dashboard";
import Clients from "@/pages/Clients";
import ClientForm from "@/pages/ClientForm";
import ClientDetail from "@/pages/ClientDetail";
import Items from "@/pages/Items";
import ItemForm from "@/pages/ItemForm";
import ItemDetail from "@/pages/ItemDetail";
import Invoices from "@/pages/Invoices";
import InvoicesTable from "@/pages/InvoicesTable";
import BatchInvoiceCreate from "@/pages/BatchInvoiceCreate";
import InvoiceTemplates from "@/pages/InvoiceTemplates";
import TemplateVisualEditor from "@/pages/TemplateVisualEditor";
import InvoiceForm from "@/pages/InvoiceForm";
import InvoiceDetail from "@/pages/InvoiceDetail";
import Estimates from "@/pages/Estimates";
import EstimateForm from "@/pages/EstimateForm";
import EstimateDetail from "@/pages/EstimateDetail";
import EstimateTemplates from "@/pages/EstimateTemplates";
import EstimateTemplateForm from "@/pages/EstimateTemplateForm";
import Payments from "@/pages/Payments";
import PaymentForm from "@/pages/PaymentForm";
import PaymentDetail from "@/pages/PaymentDetail";
import Expenses from "@/pages/Expenses";
import ExpenseForm from "@/pages/ExpenseForm";
import ExpenseDetail from "@/pages/ExpenseDetail";
import ExpenseCategories from "@/pages/ExpenseCategories";
import MileageTracker from "@/pages/MileageTracker";
import ExpenseApprovals from "@/pages/ExpenseApprovals";
import RecurringExpenses from "@/pages/RecurringExpenses";
import RecurringExpenseForm from "@/pages/RecurringExpenseForm";
import RecurringExpenseDetail from "@/pages/RecurringExpenseDetail";
import RecurringInvoices from "@/pages/RecurringInvoices";
import RecurringInvoiceForm from "@/pages/RecurringInvoiceForm";
import RecurringInvoiceDetail from "@/pages/RecurringInvoiceDetail";
import DeliveryNotes from "@/pages/DeliveryNotes";
import DeliveryNoteForm from "@/pages/DeliveryNoteForm";
import DeliveryNoteDetail from "@/pages/DeliveryNoteDetail";
import DeliveryRoutes from "@/pages/DeliveryRoutes";
import CreditNotes from "@/pages/CreditNotes";
import CreditNoteForm from "@/pages/CreditNoteForm";
import CreditNoteDetail from "@/pages/CreditNoteDetail";
import CreditBalanceDashboard from "@/pages/CreditBalanceDashboard";
import PublicTracking from "@/pages/PublicTracking";
import Documents from "@/pages/Documents";
import Reports from "@/pages/Reports";
import ProfitLossStatement from "@/pages/ProfitLossStatement";
import TaxSummaryReport from "@/pages/TaxSummaryReport";
import CashFlowForecast from "@/pages/CashFlowForecast";
import CustomReportBuilder from "@/pages/CustomReportBuilder";
import ScheduledReports from "@/pages/ScheduledReports";
import PortalBrandingSettings from "@/pages/PortalBrandingSettings";
import Settings from "@/pages/Settings";
import AuditTrail from "@/pages/AuditTrail";
import ClientLedger from "@/pages/ClientLedger";
import Projects from "@/pages/Projects";
import ProjectForm from "@/pages/ProjectForm";
import ProjectDetail from "@/pages/ProjectDetail";
import Timesheets from "@/pages/Timesheets";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import AcceptInvitation from "@/pages/AcceptInvitation";
import Onboarding from "@/pages/Onboarding";
import NotFound from "@/pages/not-found";

import PortalLogin from "@/pages/portal/PortalLogin";
import PortalDashboard from "@/pages/portal/PortalDashboard";
import PortalInvoices from "@/pages/portal/PortalInvoices";
import PortalInvoiceDetail from "@/pages/portal/PortalInvoiceDetail";
import PortalEstimates from "@/pages/portal/PortalEstimates";
import PortalEstimateDetail from "@/pages/portal/PortalEstimateDetail";
import PortalPayments from "@/pages/portal/PortalPayments";
import PortalProfile from "@/pages/portal/PortalProfile";
import PortalSupport from "@/pages/portal/PortalSupport";
import PortalDocuments from "@/pages/portal/PortalDocuments";
import PortalSupportTickets from "@/pages/portal/PortalSupportTickets";
import PortalPaymentExport from "@/pages/portal/PortalPaymentExport";
import PortalAutopay from "@/pages/portal/PortalAutopay";

import RestoreAccess from "@/pages/RestoreAccess";
import SuperAdminLogin from "@/pages/superadmin/SuperAdminLogin";
import SuperAdminDashboard from "@/pages/superadmin/SuperAdminDashboard";
import TenantsManagement from "@/pages/superadmin/TenantsManagement";
import EnquiriesManagement from "@/pages/superadmin/EnquiriesManagement";
import PlansManagement from "@/pages/superadmin/PlansManagement";
import PlatformBillingCenter from "@/pages/superadmin/PlatformBillingCenter";
import UsageMonitoring from "@/pages/superadmin/UsageMonitoring";
import AuditLogs from "@/pages/superadmin/AuditLogs";
import AdminUsers from "@/pages/superadmin/AdminUsers";
import TenantAnalytics from "@/pages/superadmin/TenantAnalytics";
import Announcements from "@/pages/superadmin/Announcements";
import FeatureFlags from "@/pages/superadmin/FeatureFlags";
import TenantImpersonation from "@/pages/superadmin/TenantImpersonation";
import SuperAdminLayout from "@/components/SuperAdminLayout";

import { useQuery } from "@tanstack/react-query";
import type { CompanySettings } from "@shared/schema";

// Protected route wrapper - redirects to login if not authenticated
// Also checks if onboarding is complete and redirects to /onboarding if not
// Redirects suspended users to payment page
function ProtectedRoute({ children, skipOnboardingCheck, allowSuspended }: { children: React.ReactNode; skipOnboardingCheck?: boolean; allowSuspended?: boolean }) {
  const { isAuthenticated, isLoading, isSuspended } = useAuth();
  const [location] = useLocation();

  const { data: companySettings, isLoading: isLoadingSettings, isError } = useQuery<CompanySettings>({
    queryKey: ["/api/company-settings"],
    enabled: isAuthenticated && !skipOnboardingCheck,
    retry: 1,
  });

  if (isLoading || (!skipOnboardingCheck && isLoadingSettings)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loader-auth" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  // Redirect suspended users to payment page (unless on allowed page)
  if (isSuspended && !allowSuspended && location !== '/restore-access') {
    return <Redirect to="/restore-access" />;
  }

  if (!skipOnboardingCheck && isError) {
    return <Redirect to="/login" />;
  }

  if (!skipOnboardingCheck && location !== "/onboarding") {
    if (!companySettings || !companySettings.name || companySettings.name === "My Company") {
      return <Redirect to="/onboarding" />;
    }
  }

  return <>{children}</>;
}

function AuthenticatedLayoutContent({ children }: { children: React.ReactNode }) {
  const { toggleSidebar } = useSidebar();

  return (
    <>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <SidebarInset className="flex flex-col flex-1">
          <AnnouncementBanner />
          <header className="sticky top-0 z-40 flex items-center justify-between gap-4 h-16 px-4 border-b bg-background">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <div className="flex items-center gap-2">
              <NotificationBell />
              <ThemeToggle />
              <UserMenu />
            </div>
          </header>
          <main className="flex-1 overflow-auto p-6 pb-24 lg:pb-6">
            {children}
          </main>
        </SidebarInset>
        <MobileNav onMenuClick={toggleSidebar} />
      </div>
    </>
  );
}

function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const style = {
    "--sidebar-width": "16rem",
  };

  return (
    <SidebarProvider style={style as React.CSSProperties}>
      <AuthenticatedLayoutContent>{children}</AuthenticatedLayoutContent>
    </SidebarProvider>
  );
}

function Router() {
  return (
    <Switch>
      {/* Public routes */}
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/accept-invitation/:token" component={AcceptInvitation} />
      <Route path="/track/:token" component={PublicTracking} />
      
      {/* Suspended tenant payment page */}
      <Route path="/restore-access">
        <ProtectedRoute skipOnboardingCheck={true} allowSuspended={true}>
          <RestoreAccess />
        </ProtectedRoute>
      </Route>
      
      {/* Client portal routes (separate auth system) */}
      <Route path="/client-portal/login" component={PortalLogin} />
      <Route path="/client-portal/dashboard" component={PortalDashboard} />
      <Route path="/client-portal/invoices" component={PortalInvoices} />
      <Route path="/client-portal/invoices/:id" component={PortalInvoiceDetail} />
      <Route path="/client-portal/estimates" component={PortalEstimates} />
      <Route path="/client-portal/estimates/:id" component={PortalEstimateDetail} />
      <Route path="/client-portal/payments" component={PortalPayments} />
      <Route path="/client-portal/profile" component={PortalProfile} />
      <Route path="/client-portal/support" component={PortalSupport} />
      <Route path="/client-portal/documents" component={PortalDocuments} />
      <Route path="/client-portal/tickets" component={PortalSupportTickets} />
      <Route path="/client-portal/payment-export" component={PortalPaymentExport} />
      <Route path="/client-portal/autopay" component={PortalAutopay} />
      
      {/* Super Admin routes (standalone auth system) */}
      <Route path="/superadmin/login" component={SuperAdminLogin} />
      
      {/* Super Admin Control Panel routes (PROTECTED) */}
      <Route path="/superadmin/dashboard">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <SuperAdminDashboard />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/tenants">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <TenantsManagement />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/enquiries">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <EnquiriesManagement />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/plans">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <PlansManagement />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/billing">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <PlatformBillingCenter />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/usage">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <UsageMonitoring />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/audit-logs">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <AuditLogs />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>

      <Route path="/superadmin/users">
        <ProtectedSuperAdminRoute>
          <AdminUsers />
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/analytics">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <TenantAnalytics />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/announcements">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <Announcements />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/feature-flags">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <FeatureFlags />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      <Route path="/superadmin/impersonation">
        <ProtectedSuperAdminRoute>
          <SuperAdminLayout>
            <TenantImpersonation />
          </SuperAdminLayout>
        </ProtectedSuperAdminRoute>
      </Route>
      
      {/* Onboarding route (protected, no sidebar) */}
      <Route path="/onboarding">
        <ProtectedRoute skipOnboardingCheck={true}>
          <Onboarding />
        </ProtectedRoute>
      </Route>
      
      {/* Protected routes */}
      <Route path="/">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Dashboard />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/dashboard">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Dashboard />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/clients">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Clients />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/clients/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ClientForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/clients/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ClientForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/clients/:id/ledger">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ClientLedger />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/clients/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ClientDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/items">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Items />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/items/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ItemForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/items/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ItemForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/items/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ItemDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/invoices">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Invoices />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/invoices-table">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <InvoicesTable />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/invoices/batch">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <BatchInvoiceCreate />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/invoices/templates">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <InvoiceTemplates />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/invoices/templates/new">
        <ProtectedRoute>
          <TemplateVisualEditor />
        </ProtectedRoute>
      </Route>
      
      <Route path="/invoices/templates/:id/edit">
        <ProtectedRoute>
          <TemplateVisualEditor />
        </ProtectedRoute>
      </Route>
      
      <Route path="/invoices/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <InvoiceForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/invoices/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <InvoiceForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/invoices/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <InvoiceDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/estimates">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Estimates />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/estimates/templates">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <EstimateTemplates />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/estimates/templates/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <EstimateTemplateForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/estimates/templates/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <EstimateTemplateForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/estimates/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <EstimateForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/estimates/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <EstimateForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/estimates/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <EstimateDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/payments">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Payments />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/payments/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <PaymentForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/payments/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <PaymentForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/payments/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <PaymentDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/expenses">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Expenses />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/expenses/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ExpenseForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/expenses/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ExpenseForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/expenses/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ExpenseDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/expense-categories">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ExpenseCategories />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/mileage-tracker">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <MileageTracker />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>

      <Route path="/expense-approvals">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ExpenseApprovals />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/recurring-expenses">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <RecurringExpenses />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/recurring-expenses/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <RecurringExpenseForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/recurring-expenses/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <RecurringExpenseForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/recurring-expenses/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <RecurringExpenseDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/projects">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Projects />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/projects/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ProjectForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/projects/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ProjectForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/projects/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ProjectDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/timesheets">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Timesheets />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/recurring-invoices">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <RecurringInvoices />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/recurring-invoices/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <RecurringInvoiceForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/recurring-invoices/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <RecurringInvoiceForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/recurring-invoices/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <RecurringInvoiceDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/delivery-notes">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <DeliveryNotes />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/delivery-notes/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <DeliveryNoteForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/delivery-notes/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <DeliveryNoteForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/delivery-notes/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <DeliveryNoteDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/delivery-routes">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <DeliveryRoutes />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/credit-notes">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <CreditNotes />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/credit-notes/new">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <CreditNoteForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/credit-notes/:id/edit">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <CreditNoteForm />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/credit-notes/:id">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <CreditNoteDetail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/credit-balances">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <CreditBalanceDashboard />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/documents">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Documents />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/reports">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Reports />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/reports/profit-loss">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ProfitLossStatement />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/reports/tax-summary">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <TaxSummaryReport />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/reports/cash-flow">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <CashFlowForecast />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/reports/custom">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <CustomReportBuilder />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/reports/scheduled">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <ScheduledReports />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/settings/portal-branding">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <PortalBrandingSettings />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/settings">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <Settings />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route path="/audit-trail">
        <ProtectedRoute>
          <AuthenticatedLayout>
            <AuditTrail />
          </AuthenticatedLayout>
        </ProtectedRoute>
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SuperAdminAuthProvider>
        <AuthProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
            <PWAInstallPrompt />
            <OfflineIndicator />
          </TooltipProvider>
        </AuthProvider>
      </SuperAdminAuthProvider>
    </QueryClientProvider>
  );
}

export default App;
