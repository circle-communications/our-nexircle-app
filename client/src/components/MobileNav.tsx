import { LayoutDashboard, FileText, Users, Menu } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";

interface MobileNavProps {
  onMenuClick: () => void;
}

export default function MobileNav({ onMenuClick }: MobileNavProps) {
  const [location] = useLocation();

  const navItems = [
    { icon: LayoutDashboard, label: "Dashboard", href: "/dashboard" },
    { icon: FileText, label: "Invoices", href: "/invoices" },
    { icon: Users, label: "Clients", href: "/clients" },
    { icon: Menu, label: "More", href: "#", onClick: true },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-card lg:hidden">
      <div className="flex items-center justify-around h-16">
        {navItems.map((item) => {
          const isActive = location === item.href;
          if (item.onClick) {
            return (
              <Button
                key={item.label}
                variant="ghost"
                size="sm"
                onClick={onMenuClick}
                className="flex flex-col items-center gap-1 h-auto py-2"
                data-testid={`button-mobile-${item.label.toLowerCase()}`}
              >
                <item.icon className="w-5 h-5" />
                <span className="text-xs">{item.label}</span>
              </Button>
            );
          }
          return (
            <Link key={item.label} href={item.href}>
              <Button
                variant="ghost"
                size="sm"
                className={`flex flex-col items-center gap-1 h-auto py-2 ${
                  isActive ? "text-primary" : ""
                }`}
                data-testid={`link-mobile-${item.label.toLowerCase()}`}
              >
                <item.icon className="w-5 h-5" />
                <span className="text-xs">{item.label}</span>
              </Button>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
