import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { BarChart3, Plus } from "lucide-react";
import ExportButton from "./ExportButton";

interface ModuleHeaderProps {
  title: string;
  description?: string;
  createButtonText?: string;
  createButtonLink?: string;
  onCreateClick?: () => void;
  showAnalytics?: boolean;
  exportEndpoint?: string;
  exportFilters?: string;
}

export default function ModuleHeader({
  title,
  description,
  createButtonText,
  createButtonLink,
  onCreateClick,
  showAnalytics = true,
  exportEndpoint,
  exportFilters,
}: ModuleHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
      <div className="flex-1">
        <h1 className="text-3xl font-semibold tracking-tight" data-testid="text-module-title">
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground mt-1" data-testid="text-module-description">
            {description}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        {exportEndpoint && (
          <ExportButton
            moduleName={title}
            endpoint={exportEndpoint}
            currentFilters={exportFilters}
          />
        )}

        {showAnalytics && (
          <Link href="/" data-testid="link-analytics">
            <Button variant="outline" size="default">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Analytics</span>
            </Button>
          </Link>
        )}

        {createButtonText && (createButtonLink || onCreateClick) && (
          <>
            {createButtonLink ? (
              <Link href={createButtonLink} data-testid="link-create">
                <Button size="default">
                  <Plus className="h-4 w-4" />
                  {createButtonText}
                </Button>
              </Link>
            ) : (
              <Button
                size="default"
                onClick={onCreateClick}
                data-testid="button-create"
              >
                <Plus className="h-4 w-4" />
                {createButtonText}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
