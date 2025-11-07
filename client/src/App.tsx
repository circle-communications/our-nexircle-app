import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger, SidebarInset, useSidebar } from "@/components/ui/sidebar";
import AppSidebar from "@/components/AppSidebar";
import ThemeToggle from "@/components/ThemeToggle";
import MobileNav from "@/components/MobileNav";

import Dashboard from "@/pages/Dashboard";
import Clients from "@/pages/Clients";
import ClientForm from "@/pages/ClientForm";
import ClientDetail from "@/pages/ClientDetail";
import Items from "@/pages/Items";
import ItemForm from "@/pages/ItemForm";
import ItemDetail from "@/pages/ItemDetail";
import Invoices from "@/pages/Invoices";
import InvoicesTable from "@/pages/InvoicesTable";
import InvoiceForm from "@/pages/InvoiceForm";
import InvoiceDetail from "@/pages/InvoiceDetail";
import Estimates from "@/pages/Estimates";
import EstimateForm from "@/pages/EstimateForm";
import EstimateDetail from "@/pages/EstimateDetail";
import Payments from "@/pages/Payments";
import PaymentForm from "@/pages/PaymentForm";
import PaymentDetail from "@/pages/PaymentDetail";
import Expenses from "@/pages/Expenses";
import ExpenseForm from "@/pages/ExpenseForm";
import ExpenseDetail from "@/pages/ExpenseDetail";
import RecurringExpenses from "@/pages/RecurringExpenses";
import RecurringExpenseForm from "@/pages/RecurringExpenseForm";
import RecurringExpenseDetail from "@/pages/RecurringExpenseDetail";
import RecurringInvoices from "@/pages/RecurringInvoices";
import RecurringInvoiceForm from "@/pages/RecurringInvoiceForm";
import RecurringInvoiceDetail from "@/pages/RecurringInvoiceDetail";
import DeliveryNotes from "@/pages/DeliveryNotes";
import DeliveryNoteForm from "@/pages/DeliveryNoteForm";
import DeliveryNoteDetail from "@/pages/DeliveryNoteDetail";
import CreditNotes from "@/pages/CreditNotes";
import CreditNoteForm from "@/pages/CreditNoteForm";
import CreditNoteDetail from "@/pages/CreditNoteDetail";
import PublicTracking from "@/pages/PublicTracking";
import Documents from "@/pages/Documents";
import Reports from "@/pages/Reports";
import Settings from "@/pages/Settings";
import ClientLedger from "@/pages/ClientLedger";
import Projects from "@/pages/Projects";
import ProjectForm from "@/pages/ProjectForm";
import ProjectDetail from "@/pages/ProjectDetail";
import Timesheets from "@/pages/Timesheets";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import AcceptInvitation from "@/pages/AcceptInvitation";
import NotFound from "@/pages/not-found";

import PortalLogin from "@/pages/portal/PortalLogin";
import PortalDashboard from "@/pages/portal/PortalDashboard";
import PortalInvoices from "@/pages/portal/PortalInvoices";
import PortalEstimates from "@/pages/portal/PortalEstimates";

function AuthenticatedLayoutContent({ children }: { children: React.ReactNode }) {
  const { toggleSidebar } = useSidebar();

  return (
    <>
      <div className="flex h-screen w-full">
        <AppSidebar />
        <SidebarInset className="flex flex-col flex-1">
          <header className="sticky top-0 z-40 flex items-center justify-between h-16 px-4 border-b bg-background">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            <ThemeToggle />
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
  const [location] = useLocation();
  const isAuthPage = location === "/login" || location === "/register";

  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      <Route path="/accept-invitation/:token" component={AcceptInvitation} />
      <Route path="/track/:token" component={PublicTracking} />
      
      <Route path="/client-portal/login" component={PortalLogin} />
      <Route path="/client-portal/dashboard" component={PortalDashboard} />
      <Route path="/client-portal/invoices" component={PortalInvoices} />
      <Route path="/client-portal/estimates" component={PortalEstimates} />
      
      <Route path="/">
        {isAuthPage ? null : (
          <AuthenticatedLayout>
            <Dashboard />
          </AuthenticatedLayout>
        )}
      </Route>
      
      <Route path="/dashboard">
        <AuthenticatedLayout>
          <Dashboard />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/clients">
        <AuthenticatedLayout>
          <Clients />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/clients/new">
        <AuthenticatedLayout>
          <ClientForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/clients/:id/edit">
        <AuthenticatedLayout>
          <ClientForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/clients/:id/ledger">
        <AuthenticatedLayout>
          <ClientLedger />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/clients/:id">
        <AuthenticatedLayout>
          <ClientDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/items">
        <AuthenticatedLayout>
          <Items />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/items/new">
        <AuthenticatedLayout>
          <ItemForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/items/:id/edit">
        <AuthenticatedLayout>
          <ItemForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/items/:id">
        <AuthenticatedLayout>
          <ItemDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/invoices">
        <AuthenticatedLayout>
          <Invoices />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/invoices-table">
        <AuthenticatedLayout>
          <InvoicesTable />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/invoices/new">
        <AuthenticatedLayout>
          <InvoiceForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/invoices/:id/edit">
        <AuthenticatedLayout>
          <InvoiceForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/invoices/:id">
        <AuthenticatedLayout>
          <InvoiceDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/estimates">
        <AuthenticatedLayout>
          <Estimates />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/estimates/new">
        <AuthenticatedLayout>
          <EstimateForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/estimates/:id/edit">
        <AuthenticatedLayout>
          <EstimateForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/estimates/:id">
        <AuthenticatedLayout>
          <EstimateDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/payments">
        <AuthenticatedLayout>
          <Payments />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/payments/new">
        <AuthenticatedLayout>
          <PaymentForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/payments/:id/edit">
        <AuthenticatedLayout>
          <PaymentForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/payments/:id">
        <AuthenticatedLayout>
          <PaymentDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/expenses">
        <AuthenticatedLayout>
          <Expenses />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/expenses/new">
        <AuthenticatedLayout>
          <ExpenseForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/expenses/:id/edit">
        <AuthenticatedLayout>
          <ExpenseForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/expenses/:id">
        <AuthenticatedLayout>
          <ExpenseDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/recurring-expenses">
        <AuthenticatedLayout>
          <RecurringExpenses />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/recurring-expenses/new">
        <AuthenticatedLayout>
          <RecurringExpenseForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/recurring-expenses/:id/edit">
        <AuthenticatedLayout>
          <RecurringExpenseForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/recurring-expenses/:id">
        <AuthenticatedLayout>
          <RecurringExpenseDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/projects">
        <AuthenticatedLayout>
          <Projects />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/projects/new">
        <AuthenticatedLayout>
          <ProjectForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/projects/:id/edit">
        <AuthenticatedLayout>
          <ProjectForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/projects/:id">
        <AuthenticatedLayout>
          <ProjectDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/timesheets">
        <AuthenticatedLayout>
          <Timesheets />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/recurring-invoices">
        <AuthenticatedLayout>
          <RecurringInvoices />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/recurring-invoices/new">
        <AuthenticatedLayout>
          <RecurringInvoiceForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/recurring-invoices/:id/edit">
        <AuthenticatedLayout>
          <RecurringInvoiceForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/recurring-invoices/:id">
        <AuthenticatedLayout>
          <RecurringInvoiceDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/delivery-notes">
        <AuthenticatedLayout>
          <DeliveryNotes />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/delivery-notes/new">
        <AuthenticatedLayout>
          <DeliveryNoteForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/delivery-notes/:id/edit">
        <AuthenticatedLayout>
          <DeliveryNoteForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/delivery-notes/:id">
        <AuthenticatedLayout>
          <DeliveryNoteDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/credit-notes">
        <AuthenticatedLayout>
          <CreditNotes />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/credit-notes/new">
        <AuthenticatedLayout>
          <CreditNoteForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/credit-notes/:id/edit">
        <AuthenticatedLayout>
          <CreditNoteForm />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/credit-notes/:id">
        <AuthenticatedLayout>
          <CreditNoteDetail />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/documents">
        <AuthenticatedLayout>
          <Documents />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/reports">
        <AuthenticatedLayout>
          <Reports />
        </AuthenticatedLayout>
      </Route>
      
      <Route path="/settings">
        <AuthenticatedLayout>
          <Settings />
        </AuthenticatedLayout>
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
