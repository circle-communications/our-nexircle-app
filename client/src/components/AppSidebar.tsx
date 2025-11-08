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
  SidebarHeader,
  SidebarFooter,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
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
import React from "react";

const mainMenuItems = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Clients",
    url: "/clients",
    icon: Users,
  },
  {
    title: "Items",
    url: "/items",
    icon: Package,
  },
  {
    title: "Invoices",
    url: "/invoices",
    icon: FileText,
  },
  {
    title: "Estimates",
    url: "/estimates",
    icon: Receipt,
  },
  {
    title: "Recurring Invoices",
    url: "/recurring-invoices",
    icon: RefreshCw,
  },
  {
    title: "Delivery Notes",
    url: "/delivery-notes",
    icon: Truck,
  },
  {
    title: "Credit Notes",
    url: "/credit-notes",
    icon: FileX,
  },
  {
    title: "Payments",
    url: "/payments",
    icon: CreditCard,
  },
];

const projectMenuItems = [
  {
    title: "Projects",
    url: "/projects",
    icon: Briefcase,
  },
  {
    title: "Timesheets",
    url: "/timesheets",
    icon: Clock,
  },
];

const expenseMenuItems = [
  {
    title: "Expenses",
    url: "/expenses",
    icon: DollarSign,
  },
  {
    title: "Recurring Expenses",
    url: "/recurring-expenses",
    icon: Repeat,
  },
];

const bottomMenuItems = [
  {
    title: "Reports",
    url: "/reports",
    icon: TrendingUp,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
  },
];

export default function AppSidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const [projectsOpen, setProjectsOpen] = React.useState(true);
  const [expensesOpen, setExpensesOpen] = React.useState(true);

  const handleLogout = async () => {
    await logout();
  };

  // Check if any route in the group is active
  const isProjectsActive = projectMenuItems.some(item => location === item.url);
  const isExpensesActive = expenseMenuItems.some(item => location === item.url);

  // Auto-open dropdown when navigating to a child route
  React.useEffect(() => {
    if (isProjectsActive) {
      setProjectsOpen(true);
    }
    if (isExpensesActive) {
      setExpensesOpen(true);
    }
  }, [isProjectsActive, isExpensesActive]);

  return (
    <Sidebar>
      <SidebarHeader className="p-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary text-primary-foreground">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">SmartInvoice</h2>
            <p className="text-xs text-muted-foreground">Pro Plan</p>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Main Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {/* Regular menu items */}
              {mainMenuItems.map((item) => {
                const isActive = location === item.url;
                const testId = `link-${item.title.toLowerCase().replace(/\s+/g, '-')}`;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive}>
                      <Link href={item.url} data-testid={testId}>
                        <item.icon className="w-5 h-5" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}

              {/* Projects & Timesheets Dropdown */}
              <Collapsible open={projectsOpen} onOpenChange={setProjectsOpen} className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton isActive={isProjectsActive} data-testid="button-projects-dropdown">
                      <Briefcase className="w-5 h-5" />
                      <span>Projects & Time</span>
                      <ChevronDown className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {projectMenuItems.map((item) => {
                        const isActive = location === item.url;
                        const testId = `link-${item.title.toLowerCase().replace(/\s+/g, '-')}`;
                        return (
                          <SidebarMenuSubItem key={item.title}>
                            <SidebarMenuSubButton asChild isActive={isActive}>
                              <Link href={item.url} data-testid={testId}>
                                <item.icon className="w-4 h-4" />
                                <span>{item.title}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        );
                      })}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Expenses Dropdown */}
              <Collapsible open={expensesOpen} onOpenChange={setExpensesOpen} className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton isActive={isExpensesActive} data-testid="button-expenses-dropdown">
                      <DollarSign className="w-5 h-5" />
                      <span>Expenses</span>
                      <ChevronDown className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {expenseMenuItems.map((item) => {
                        const isActive = location === item.url;
                        const testId = `link-${item.title.toLowerCase().replace(/\s+/g, '-')}`;
                        return (
                          <SidebarMenuSubItem key={item.title}>
                            <SidebarMenuSubButton asChild isActive={isActive}>
                              <Link href={item.url} data-testid={testId}>
                                <item.icon className="w-4 h-4" />
                                <span>{item.title}</span>
                              </Link>
                            </SidebarMenuSubButton>
                          </SidebarMenuSubItem>
                        );
                      })}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              {/* Bottom menu items */}
              {bottomMenuItems.map((item) => {
                const isActive = location === item.url;
                const testId = `link-${item.title.toLowerCase().replace(/\s+/g, '-')}`;
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton asChild isActive={isActive}>
                      <Link href={item.url} data-testid={testId}>
                        <item.icon className="w-5 h-5" />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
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
