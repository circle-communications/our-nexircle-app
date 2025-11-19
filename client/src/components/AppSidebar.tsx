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
} from "lucide-react";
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
  const [salesOpen, setSalesOpen] = useState(true);
  const [productsOpen, setProductsOpen] = useState(true);
  const [paymentsOpen, setPaymentsOpen] = useState(true);
  const [deliveryOpen, setDeliveryOpen] = useState(true);

  const handleLogout = async () => {
    await logout();
  };

  const isActiveRoute = (path: string) => location === path;
  const isGroupActive = (paths: string[]) => paths.some(path => location === path);

  return (
    <Sidebar>
      <SidebarHeader className="p-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-primary to-purple-600 text-primary-foreground shadow-lg">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">SmartInvoice</h2>
            <p className="text-xs text-muted-foreground">Pro Plan</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent className="px-2">
        {/* Dashboard - Always visible */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/dashboard')}>
                  <Link href="/dashboard" data-testid="link-dashboard">
                    <LayoutDashboard className="w-5 h-5" />
                    <span>Dashboard</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Sales - Collapsible Group */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <Collapsible open={salesOpen} onOpenChange={setSalesOpen} className="group/collapsible">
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
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Clients - Always visible */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/clients')}>
                  <Link href="/clients" data-testid="link-clients">
                    <Users className="w-5 h-5" />
                    <span>Clients</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Products & Services - Collapsible */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <Collapsible open={productsOpen} onOpenChange={setProductsOpen} className="group/collapsible">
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
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Payments & Expenses - Collapsible */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <Collapsible open={paymentsOpen} onOpenChange={setPaymentsOpen} className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton 
                      className="w-full" 
                      data-testid="button-toggle-payments"
                      isActive={isGroupActive(['/payments', '/expenses', '/recurring-expenses'])}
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
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Delivery & Time - Collapsible */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <Collapsible open={deliveryOpen} onOpenChange={setDeliveryOpen} className="group/collapsible">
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
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Documents - Always visible */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/documents')}>
                  <Link href="/documents" data-testid="link-documents">
                    <FolderOpen className="w-5 h-5" />
                    <span>Documents</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Reports - Always visible */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActiveRoute('/reports')}>
                  <Link href="/reports" data-testid="link-reports">
                    <TrendingUp className="w-5 h-5" />
                    <span>Reports</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Settings - Always visible */}
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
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
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                  data-testid="button-user-menu"
                >
                  <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary text-primary-foreground">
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
                  <ChevronUp className="ml-auto w-4 h-4" />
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
