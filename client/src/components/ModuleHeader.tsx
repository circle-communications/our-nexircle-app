import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Plus, Upload, Download } from "lucide-react";
import ExportButton from "./ExportButton";
import { AdvancedExportDialog } from "./AdvancedExportDialog";
import AnalyticsDialog from "./AnalyticsDialog";

interface ModuleHeaderProps {
  title: string;
  description?: string;
  createButtonText?: string;
  createButtonLink?: string;
  onCreateClick?: () => void;
  showAnalytics?: boolean;
  analyticsEndpoint?: string;
  analyticsMapper?: (data: any, currencySymbol?: string) => any[];
  analyticsCurrencySymbol?: string;
  exportEndpoint?: string;
  exportFilters?: string;
  onImportClick?: () => void;
  importButtonText?: string;
  useAdvancedExport?: boolean;
  exportDateFieldLabel?: string;
}

export default function ModuleHeader({
  title,
  description,
  createButtonText,
  createButtonLink,
  onCreateClick,
  showAnalytics = false,
  analyticsEndpoint,
  analyticsMapper,
  analyticsCurrencySymbol,
  exportEndpoint,
  exportFilters,
  onImportClick,
  importButtonText,
  useAdvancedExport = false,
  exportDateFieldLabel,
}: ModuleHeaderProps) {
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8 animate-fade-slide-in">
      <div className="flex-1">
        <h1 className="text-2xl md:text-4xl font-bold tracking-tight mb-2" data-testid="text-module-title">
          {title}
        </h1>
        {description && (
          <p className="text-base text-muted-foreground" data-testid="text-module-description">
            {description}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        {onImportClick && (
          <Button
            variant="outline"
            size="default"
            onClick={onImportClick}
            data-testid="button-import"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">{importButtonText || "Import"}</span>
          </Button>
        )}

        {exportEndpoint && !useAdvancedExport && (
          <ExportButton
            moduleName={title}
            endpoint={exportEndpoint}
            currentFilters={exportFilters}
          />
        )}

        {exportEndpoint && useAdvancedExport && (
          <>
            <Button
              variant="outline"
              size="default"
              onClick={() => setExportDialogOpen(true)}
              data-testid="button-advanced-export"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Export</span>
            </Button>
            <AdvancedExportDialog
              open={exportDialogOpen}
              onOpenChange={setExportDialogOpen}
              moduleName={title}
              endpoint={exportEndpoint}
              dateFieldLabel={exportDateFieldLabel}
            />
          </>
        )}

        {showAnalytics && analyticsEndpoint && analyticsMapper && (
          <AnalyticsDialog
            moduleName={title}
            apiEndpoint={analyticsEndpoint}
            statsMapper={analyticsMapper}
            currencySymbol={analyticsCurrencySymbol}
            buttonVariant="outline"
            buttonSize="default"
          />
        )}

        {createButtonText && (createButtonLink || onCreateClick) && (
          <>
            {createButtonLink ? (
              <Link href={createButtonLink} data-testid="link-create">
                <Button size="default">
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">{createButtonText}</span>
                </Button>
              </Link>
            ) : (
              <Button
                size="default"
                onClick={onCreateClick}
                data-testid="button-create"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden sm:inline">{createButtonText}</span>
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
