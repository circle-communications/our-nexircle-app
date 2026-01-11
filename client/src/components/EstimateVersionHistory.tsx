import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { History, GitCompare, Eye, ChevronRight, ChevronDown } from "lucide-react";
import { format } from "date-fns";
import { getCurrencySymbol } from "@/lib/currency";

interface EstimateVersion {
  id: string;
  versionNumber: number;
  estimateData: any;
  changeNote: string;
  createdBy: string;
  createdAt: string;
}

interface Props {
  estimateId: string;
  currency?: string;
}

export function EstimateVersionHistory({ estimateId, currency = "USD" }: Props) {
  const [open, setOpen] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [selectedVersions, setSelectedVersions] = useState<string[]>([]);
  const [expandedVersion, setExpandedVersion] = useState<string | null>(null);

  const { data: versions, isLoading } = useQuery({
    queryKey: ["/api/estimate-versions", estimateId],
    queryFn: async () => {
      const response = await fetch(`/api/estimate-versions/${estimateId}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch versions");
      return response.json();
    },
    enabled: open,
  });

  const currencySymbol = getCurrencySymbol(currency);

  const handleVersionSelect = (versionId: string) => {
    if (!compareMode) {
      setExpandedVersion(expandedVersion === versionId ? null : versionId);
      return;
    }

    if (selectedVersions.includes(versionId)) {
      setSelectedVersions(selectedVersions.filter(id => id !== versionId));
    } else if (selectedVersions.length < 2) {
      setSelectedVersions([...selectedVersions, versionId]);
    }
  };

  const getComparisonVersions = () => {
    if (selectedVersions.length !== 2) return null;
    const v1 = versions?.find((v: EstimateVersion) => v.id === selectedVersions[0]);
    const v2 = versions?.find((v: EstimateVersion) => v.id === selectedVersions[1]);
    return v1 && v2 ? { older: v1.versionNumber < v2.versionNumber ? v1 : v2, newer: v1.versionNumber > v2.versionNumber ? v1 : v2 } : null;
  };

  const formatCurrency = (amount: any) => {
    const num = parseFloat(amount) || 0;
    return `${currencySymbol}${num.toFixed(2)}`;
  };

  const renderVersionDetails = (version: EstimateVersion) => {
    const data = version.estimateData;
    return (
      <div className="space-y-4 p-4 bg-muted/50 rounded-md">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-muted-foreground">Estimate Date:</span>
            <span className="ml-2">{data?.estimateDate ? format(new Date(data.estimateDate), "MMM dd, yyyy") : "N/A"}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Valid Until:</span>
            <span className="ml-2">{data?.validUntil ? format(new Date(data.validUntil), "MMM dd, yyyy") : "N/A"}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Subtotal:</span>
            <span className="ml-2">{formatCurrency(data?.subtotal)}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Tax:</span>
            <span className="ml-2">{formatCurrency(data?.taxAmount)}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Total:</span>
            <span className="ml-2 font-semibold">{formatCurrency(data?.total)}</span>
          </div>
          <div>
            <span className="text-muted-foreground">Status:</span>
            <Badge variant="secondary" className="ml-2">{data?.status || "N/A"}</Badge>
          </div>
        </div>
        
        {data?.items && data.items.length > 0 && (
          <div className="mt-4">
            <h4 className="font-medium mb-2">Line Items ({data.items.length})</h4>
            <div className="border rounded-md overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-2">Description</th>
                    <th className="text-right p-2">Qty</th>
                    <th className="text-right p-2">Rate</th>
                    <th className="text-right p-2">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item: any, index: number) => (
                    <tr key={index} className="border-t">
                      <td className="p-2">{item.description}</td>
                      <td className="text-right p-2">{item.quantity}</td>
                      <td className="text-right p-2">{formatCurrency(item.rate)}</td>
                      <td className="text-right p-2">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        
        {data?.notes && (
          <div className="mt-4">
            <h4 className="font-medium mb-1">Notes</h4>
            <p className="text-sm text-muted-foreground">{data.notes}</p>
          </div>
        )}
      </div>
    );
  };

  const renderComparison = () => {
    const comparison = getComparisonVersions();
    if (!comparison) return null;

    const { older, newer } = comparison;
    const olderData = older.estimateData;
    const newerData = newer.estimateData;

    const getDiffClass = (oldVal: any, newVal: any) => {
      if (oldVal === newVal) return "";
      return "bg-yellow-100 dark:bg-yellow-900/30";
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex-1 text-center p-2 bg-muted rounded-md">
            <span className="text-sm text-muted-foreground">Version {older.versionNumber}</span>
            <p className="text-xs">{format(new Date(older.createdAt), "MMM dd, yyyy HH:mm")}</p>
          </div>
          <GitCompare className="h-5 w-5 text-muted-foreground" />
          <div className="flex-1 text-center p-2 bg-muted rounded-md">
            <span className="text-sm text-muted-foreground">Version {newer.versionNumber}</span>
            <p className="text-xs">{format(new Date(newer.createdAt), "MMM dd, yyyy HH:mm")}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Summary (v{older.versionNumber})</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className={getDiffClass(olderData?.subtotal, newerData?.subtotal)}>
                <span className="text-muted-foreground">Subtotal:</span> {formatCurrency(olderData?.subtotal)}
              </div>
              <div className={getDiffClass(olderData?.taxAmount, newerData?.taxAmount)}>
                <span className="text-muted-foreground">Tax:</span> {formatCurrency(olderData?.taxAmount)}
              </div>
              <div className={getDiffClass(olderData?.total, newerData?.total)}>
                <span className="text-muted-foreground">Total:</span> <strong>{formatCurrency(olderData?.total)}</strong>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="py-3">
              <CardTitle className="text-sm">Summary (v{newer.versionNumber})</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className={getDiffClass(olderData?.subtotal, newerData?.subtotal)}>
                <span className="text-muted-foreground">Subtotal:</span> {formatCurrency(newerData?.subtotal)}
              </div>
              <div className={getDiffClass(olderData?.taxAmount, newerData?.taxAmount)}>
                <span className="text-muted-foreground">Tax:</span> {formatCurrency(newerData?.taxAmount)}
              </div>
              <div className={getDiffClass(olderData?.total, newerData?.total)}>
                <span className="text-muted-foreground">Total:</span> <strong>{formatCurrency(newerData?.total)}</strong>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="mt-4">
          <h4 className="font-medium mb-2">Line Items Comparison</h4>
          <div className="grid grid-cols-2 gap-4">
            <div className="border rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-2">Item</th>
                    <th className="text-right p-2">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {olderData?.items?.map((item: any, i: number) => (
                    <tr key={i} className="border-t">
                      <td className="p-2">{item.description}</td>
                      <td className="text-right p-2">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted">
                  <tr>
                    <th className="text-left p-2">Item</th>
                    <th className="text-right p-2">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {newerData?.items?.map((item: any, i: number) => (
                    <tr key={i} className="border-t">
                      <td className="p-2">{item.description}</td>
                      <td className="text-right p-2">{formatCurrency(item.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <Button 
          variant="outline" 
          className="w-full mt-4"
          onClick={() => {
            setCompareMode(false);
            setSelectedVersions([]);
          }}
        >
          Exit Comparison
        </Button>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" data-testid="button-version-history">
          <History className="h-4 w-4 mr-2" />
          Version History
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Version History</span>
            {!compareMode && versions?.length >= 2 && (
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setCompareMode(true)}
                data-testid="button-compare-versions"
              >
                <GitCompare className="h-4 w-4 mr-2" />
                Compare Versions
              </Button>
            )}
          </DialogTitle>
        </DialogHeader>
        
        <ScrollArea className="h-[60vh]">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : compareMode && selectedVersions.length === 2 ? (
            renderComparison()
          ) : (
            <div className="space-y-2">
              {compareMode && (
                <p className="text-sm text-muted-foreground mb-4">
                  Select 2 versions to compare ({selectedVersions.length}/2 selected)
                </p>
              )}
              
              {versions?.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No version history available</p>
              ) : (
                versions?.map((version: EstimateVersion) => (
                  <Card 
                    key={version.id}
                    className={`cursor-pointer transition-colors ${
                      selectedVersions.includes(version.id) ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => handleVersionSelect(version.id)}
                    data-testid={`version-card-${version.versionNumber}`}
                  >
                    <CardHeader className="py-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {!compareMode && (
                            expandedVersion === version.id ? 
                              <ChevronDown className="h-4 w-4" /> : 
                              <ChevronRight className="h-4 w-4" />
                          )}
                          <Badge variant="secondary">v{version.versionNumber}</Badge>
                          <span className="text-sm text-muted-foreground">
                            {format(new Date(version.createdAt), "MMM dd, yyyy 'at' HH:mm")}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {formatCurrency(version.estimateData?.total)}
                          </span>
                          {compareMode && selectedVersions.includes(version.id) && (
                            <Badge>Selected</Badge>
                          )}
                        </div>
                      </div>
                      {version.changeNote && (
                        <p className="text-xs text-muted-foreground mt-1">{version.changeNote}</p>
                      )}
                    </CardHeader>
                    {!compareMode && expandedVersion === version.id && (
                      <CardContent className="pt-0">
                        {renderVersionDetails(version)}
                      </CardContent>
                    )}
                  </Card>
                ))
              )}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
