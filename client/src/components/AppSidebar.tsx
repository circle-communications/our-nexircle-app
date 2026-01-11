import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  FileText,
  Receipt,
  CreditCard,
  Package,
  TrendingUp,
  Settings,
  DollarSign,
  RefreshCw,
  Truck,
  Bell,
  FileX,
  Briefcase,
  Clock,
  Repeat,
  LogOut,
  User,
  ChevronUp,
  ChevronDown,
  ShoppingBag,
  Wallet,
  FolderOpen,
  Shield,
  Tag,
  Car,
  CheckCircle,
} from "lucide-react";
import nexircleDarkLogo from "@assets/nexircle_logo-01_(2)_1768051659385.jpg";
import nexircleLightLogo from "@assets/nexircle_logo-01_(1)_1768051659386.png";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";

export default function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const [salesOpen, setSalesOpen] = useState(false);
  const [productsOpen, setProductsOpen] = useState(false);
  const [paymentsOpen, setPaymentsOpen] = useState(false);
  const [deliveryOpen, setDeliveryOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
  };

  const isActiveRoute = (path: string) => location === path;
  const isGroupActive = (paths: string[]) => paths.some(path => location === path);

  return (
    <Sidebar>
      <SidebarHeader className="p-5 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <img 
            src={nexircleDarkLogo} 
            alt="Nexircle" 
            className="h-10 dark:hidden" 
          />
          <img 
            src={nexircleLightLogo} 
            alt="Nexircle" 
            className="h-10 hidden dark:block" 
          />
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {/* Dashboard */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/dashboard')}>
                  <Link href="/dashboard" data-testid="link-dashboard">
                    <LayoutDashboard className="w-5 h-5" />
                    <span>Dashboard</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Sales - Collapsible */}
              <Collapsible defaultOpen={false} open={salesOpen} onOpenChange={setSalesOpen} className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton 
                      className="w-full" 
                      data-testid="button-toggle-sales"
                      isActive={isGroupActive(['/invoices', '/estimates', '/recurring-invoices', '/credit-notes'])}
                    >
                      <ShoppingBag className="w-5 h-5" />
                      <span>Sales</span>
                      <ChevronDown className="ml-auto w-4 h-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/invoices')}>
                          <Link href="/invoices" data-testid="link-invoices">
                            <FileText className="w-4 h-4" />
                            <span>Invoices</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/estimates')}>
                          <Link href="/estimates" data-testid="link-estimates">
                            <Receipt className="w-4 h-4" />
                            <span>Estimates</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/recurring-invoices')}>
                          <Link href="/recurring-invoices" data-testid="link-recurring-invoices">
                            <RefreshCw className="w-4 h-4" />
                            <span>Recurring Invoices</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/credit-notes')}>
                          <Link href="/credit-notes" data-testid="link-credit-notes">
                            <FileX className="w-4 h-4" />
                            <span>Credit Notes</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Clients */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/clients')}>
                  <Link href="/clients" data-testid="link-clients">
                    <Users className="w-5 h-5" />
                    <span>Clients</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Products & Services - Collapsible */}
              <Collapsible defaultOpen={false} open={productsOpen} onOpenChange={setProductsOpen} className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton 
                      className="w-full" 
                      data-testid="button-toggle-products"
                      isActive={isGroupActive(['/items', '/projects'])}
                    >
                      <Package className="w-5 h-5" />
                      <span>Products & Services</span>
                      <ChevronDown className="ml-auto w-4 h-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/items')}>
                          <Link href="/items" data-testid="link-items">
                            <Package className="w-4 h-4" />
                            <span>Items</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/projects')}>
                          <Link href="/projects" data-testid="link-projects">
                            <Briefcase className="w-4 h-4" />
                            <span>Projects</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Payments & Expenses - Collapsible */}
              <Collapsible defaultOpen={false} open={paymentsOpen} onOpenChange={setPaymentsOpen} className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton 
                      className="w-full" 
                      data-testid="button-toggle-payments"
                      isActive={isGroupActive(['/payments', '/expenses', '/recurring-expenses', '/expense-categories', '/mileage-tracker', '/expense-approvals'])}
                    >
                      <Wallet className="w-5 h-5" />
                      <span>Payments & Expenses</span>
                      <ChevronDown className="ml-auto w-4 h-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/payments')}>
                          <Link href="/payments" data-testid="link-payments">
                            <CreditCard className="w-4 h-4" />
                            <span>Payments</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/expenses')}>
                          <Link href="/expenses" data-testid="link-expenses">
                            <DollarSign className="w-4 h-4" />
                            <span>Expenses</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/recurring-expenses')}>
                          <Link href="/recurring-expenses" data-testid="link-recurring-expenses">
                            <Repeat className="w-4 h-4" />
                            <span>Recurring Expenses</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/expense-categories')}>
                          <Link href="/expense-categories" data-testid="link-expense-categories">
                            <Tag className="w-4 h-4" />
                            <span>Categories</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/mileage-tracker')}>
                          <Link href="/mileage-tracker" data-testid="link-mileage-tracker">
                            <Car className="w-4 h-4" />
                            <span>Mileage Tracker</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/expense-approvals')}>
                          <Link href="/expense-approvals" data-testid="link-expense-approvals">
                            <CheckCircle className="w-4 h-4" />
                            <span>Approvals</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Delivery & Time - Collapsible */}
              <Collapsible defaultOpen={false} open={deliveryOpen} onOpenChange={setDeliveryOpen} className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton 
                      className="w-full" 
                      data-testid="button-toggle-delivery"
                      isActive={isGroupActive(['/delivery-notes', '/timesheets'])}
                    >
                      <Truck className="w-5 h-5" />
                      <span>Delivery & Time</span>
                      <ChevronDown className="ml-auto w-4 h-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/delivery-notes')}>
                          <Link href="/delivery-notes" data-testid="link-delivery-notes">
                            <Truck className="w-4 h-4" />
                            <span>Delivery Notes</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={isActiveRoute('/timesheets')}>
                          <Link href="/timesheets" data-testid="link-timesheets">
                            <Clock className="w-4 h-4" />
                            <span>Timesheets</span>
                          </Link>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Documents */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/documents')}>
                  <Link href="/documents" data-testid="link-documents">
                    <FolderOpen className="w-5 h-5" />
                    <span>Documents</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Reports */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/reports')}>
                  <Link href="/reports" data-testid="link-reports">
                    <TrendingUp className="w-5 h-5" />
                    <span>Reports</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Audit Trail */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/audit-trail')}>
                  <Link href="/audit-trail" data-testid="link-audit-trail">
                    <Shield className="w-5 h-5" />
                    <span>Audit Trail</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Settings */}
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/settings')}>
                  <Link href="/settings" data-testid="link-settings">
                    <Settings className="w-5 h-5" />
                    <span>Settings</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground transition-all duration-200"
                  data-testid="button-user-menu"
                >
                  <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-primary/80 text-primary-foreground shadow-sm">
                    <User className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold" data-testid="text-username">
                      {user?.username || 'User'}
                    </span>
                    <span className="truncate text-xs text-muted-foreground" data-testid="text-email">
                      {user?.email || ''}
                    </span>
                  </div>
                  <ChevronUp className="ml-auto w-4 h-4 transition-transform duration-200" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side="top"
                align="end"
                className="w-[--radix-dropdown-menu-trigger-width]"
              >
                <DropdownMenuLabel>My Account</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/settings" data-testid="link-account-settings">
                    <Settings className="w-4 h-4 mr-2" />
                    Account Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} data-testid="button-logout">
                  <LogOut className="w-4 h-4 mr-2" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
