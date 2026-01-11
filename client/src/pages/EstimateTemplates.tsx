import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import ModuleHeader from "@/components/ModuleHeader";
import { AdvancedDataTable, ColumnDef, RowAction } from "@/components/AdvancedDataTable";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { getCurrencySymbol } from "@/lib/currency";
import { Plus, FileText, Trash2, Eye, Copy, Edit } from "lucide-react";

interface EstimateTemplate {
  id: string;
  name: string;
  description: string | null;
  validityDays: number;
  lineItems: any[];
  notes: string | null;
  terms: string | null;
  taxRate: string | null;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export default function EstimateTemplates() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<EstimateTemplate | null>(null);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [searchQuery, setSearchQuery] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["/api/estimate-templates", page, perPage, searchQuery],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", page.toString());
      params.set("perPage", perPage.toString());
      if (searchQuery) params.set("search", searchQuery);
      
      const response = await fetch(`/api/estimate-templates?${params.toString()}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch templates");
      return response.json();
    },
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/estimate-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/estimate-templates"] });
      toast({
        title: "Success",
        description: "Template deleted successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete template",
        variant: "destructive",
      });
    },
  });

  const handleUseTemplate = (template: EstimateTemplate) => {
    setLocation(`/estimates/new?templateId=${template.id}`);
  };

  const handleViewTemplate = (template: EstimateTemplate) => {
    setSelectedTemplate(template);
    setViewDialogOpen(true);
  };

  const calculateTemplateTotal = (lineItems: any[]) => {
    if (!lineItems || lineItems.length === 0) return 0;
    return lineItems.reduce((sum: number, item: any) => sum + (parseFloat(item.amount) || 0), 0);
  };

  const columns: ColumnDef<EstimateTemplate>[] = [
    {
      key: "name",
      label: "Template Name",
      sortable: true,
      render: (_: any, row: EstimateTemplate) => (
        <div>
          <span className="font-medium">{row.name}</span>
          {row.description && (
            <p className="text-xs text-muted-foreground mt-1">{row.description}</p>
          )}
        </div>
      ),
    },
    {
      key: "lineItems",
      label: "Items",
      render: (_: any, row: EstimateTemplate) => (
        <Badge variant="secondary">
          {row.lineItems?.length || 0} items
        </Badge>
      ),
    },
    {
      key: "validityDays",
      label: "Validity",
      render: (_: any, row: EstimateTemplate) => (
        <span>{row.validityDays || 30} days</span>
      ),
    },
    {
      key: "total",
      label: "Est. Total",
      render: (_: any, row: EstimateTemplate) => (
        <span className="font-medium">
          {currencySymbol}{calculateTemplateTotal(row.lineItems).toFixed(2)}
        </span>
      ),
    },
    {
      key: "usageCount",
      label: "Used",
      render: (_: any, row: EstimateTemplate) => (
        <Badge variant="outline">{row.usageCount} times</Badge>
      ),
    },
    {
      key: "updatedAt",
      label: "Last Updated",
      sortable: true,
      render: (_: any, row: EstimateTemplate) => (
        <span className="text-muted-foreground">
          {format(new Date(row.updatedAt || row.createdAt), "MMM dd, yyyy")}
        </span>
      ),
    },
  ];

  const rowActions: RowAction<EstimateTemplate>[] = [
    {
      label: "Use Template",
      icon: <Copy className="h-4 w-4" />,
      onClick: handleUseTemplate,
    },
    {
      label: "View Details",
      icon: <Eye className="h-4 w-4" />,
      onClick: handleViewTemplate,
    },
    {
      label: "Delete",
      icon: <Trash2 className="h-4 w-4" />,
      onClick: (template) => deleteMutation.mutate(template.id),
      variant: "destructive",
    },
  ];

  return (
    <div className="container mx-auto py-6 space-y-6">
      <ModuleHeader
        title="Estimate Templates"
        description="Create and manage reusable estimate templates"
        createButtonText="New Template"
        onCreateClick={() => setLocation("/estimates/templates/new")}
      />

      <AdvancedDataTable
        data={data?.data || []}
        columns={columns}
        rowActions={rowActions}
        isLoading={isLoading}
        pagination={{
          page,
          perPage,
          total: data?.pagination?.totalItems || 0,
          totalPages: data?.pagination?.totalPages || 1,
        }}
        onPageChange={setPage}
        onPerPageChange={setPerPage}
        searchQuery={searchQuery}
        onSearch={setSearchQuery}
      />

      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{selectedTemplate?.name}</DialogTitle>
          </DialogHeader>
          
          {selectedTemplate && (
            <div className="space-y-4">
              {selectedTemplate.description && (
                <p className="text-muted-foreground">{selectedTemplate.description}</p>
              )}

              <div className="grid grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm">Validity Period</CardTitle>
                  </CardHeader>
                  <CardContent className="py-2">
                    {selectedTemplate.validityDays || 30} days
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm">Tax Rate</CardTitle>
                  </CardHeader>
                  <CardContent className="py-2">
                    {selectedTemplate.taxRate || "0"}%
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className="py-3">
                  <CardTitle className="text-sm">Line Items</CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedTemplate.lineItems?.length > 0 ? (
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
                        {selectedTemplate.lineItems.map((item: any, index: number) => (
                          <tr key={index} className="border-t">
                            <td className="p-2">{item.description}</td>
                            <td className="text-right p-2">{item.quantity}</td>
                            <td className="text-right p-2">{currencySymbol}{parseFloat(item.rate).toFixed(2)}</td>
                            <td className="text-right p-2">{currencySymbol}{parseFloat(item.amount).toFixed(2)}</td>
                          </tr>
                        ))}
                        <tr className="border-t font-medium">
                          <td colSpan={3} className="p-2 text-right">Total:</td>
                          <td className="text-right p-2">
                            {currencySymbol}{calculateTemplateTotal(selectedTemplate.lineItems).toFixed(2)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  ) : (
                    <p className="text-muted-foreground text-center py-4">No line items</p>
                  )}
                </CardContent>
              </Card>

              {selectedTemplate.notes && (
                <Card>
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm">Notes</CardTitle>
                  </CardHeader>
                  <CardContent className="py-2">
                    <p className="text-sm whitespace-pre-wrap">{selectedTemplate.notes}</p>
                  </CardContent>
                </Card>
              )}

              {selectedTemplate.terms && (
                <Card>
                  <CardHeader className="py-3">
                    <CardTitle className="text-sm">Terms & Conditions</CardTitle>
                  </CardHeader>
                  <CardContent className="py-2">
                    <p className="text-sm whitespace-pre-wrap">{selectedTemplate.terms}</p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
              Close
            </Button>
            <Button onClick={() => selectedTemplate && handleUseTemplate(selectedTemplate)}>
              <Copy className="h-4 w-4 mr-2" />
              Use Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
