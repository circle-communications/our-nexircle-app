import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { 
  FileText, 
  Plus,
  GripVertical,
  Eye,
  Save,
  Download,
  Trash2,
  BarChart3,
  PieChart,
  LineChart,
  Table as TableIcon
} from "lucide-react";
import { Link } from "wouter";

const REPORT_TYPES = [
  { value: "invoices", label: "Invoices", fields: ["invoiceNumber", "clientName", "invoiceDate", "dueDate", "status", "total", "amountPaid", "amountDue"] },
  { value: "payments", label: "Payments", fields: ["paymentNumber", "clientName", "paymentDate", "amount", "paymentMethod", "invoiceNumber"] },
  { value: "expenses", label: "Expenses", fields: ["expenseNumber", "category", "vendor", "expenseDate", "amount", "status", "description"] },
  { value: "clients", label: "Clients", fields: ["name", "email", "phone", "company", "totalInvoiced", "totalPaid", "balance"] },
];

const CHART_TYPES = [
  { value: "table", label: "Table", icon: TableIcon },
  { value: "bar", label: "Bar Chart", icon: BarChart3 },
  { value: "line", label: "Line Chart", icon: LineChart },
  { value: "pie", label: "Pie Chart", icon: PieChart },
];

interface CustomReport {
  id: string;
  name: string;
  description: string;
  reportType: string;
  fields: string[];
  chartType: string;
  createdAt: string;
}

export default function CustomReportBuilder() {
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [reportName, setReportName] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [selectedType, setSelectedType] = useState("invoices");
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [chartType, setChartType] = useState("table");
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  const { data: savedReports = [], isLoading } = useQuery<CustomReport[]>({
    queryKey: ["/api/custom-reports"],
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ["/api/invoices"],
    enabled: selectedType === "invoices",
  });

  const { data: payments = [] } = useQuery({
    queryKey: ["/api/payments"],
    enabled: selectedType === "payments",
  });

  const { data: expenses = [] } = useQuery({
    queryKey: ["/api/expenses"],
    enabled: selectedType === "expenses",
  });

  const { data: clients = [] } = useQuery({
    queryKey: ["/api/clients"],
    enabled: selectedType === "clients",
  });

  const saveReportMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/custom-reports", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-reports"] });
      setShowCreateDialog(false);
      resetForm();
      toast({ title: "Report saved", description: "Custom report has been saved successfully" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save report", variant: "destructive" });
    },
  });

  const deleteReportMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/custom-reports/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-reports"] });
      toast({ title: "Report deleted" });
    },
  });

  const resetForm = () => {
    setReportName("");
    setReportDescription("");
    setSelectedType("invoices");
    setSelectedFields([]);
    setChartType("table");
  };

  const getAvailableFields = () => {
    return REPORT_TYPES.find(t => t.value === selectedType)?.fields || [];
  };

  const toggleField = (field: string) => {
    setSelectedFields(prev =>
      prev.includes(field) ? prev.filter(f => f !== field) : [...prev, field]
    );
  };

  const getPreviewData = () => {
    let data: any[] = [];
    switch (selectedType) {
      case "invoices":
        data = (invoices as any[]).slice(0, 10);
        break;
      case "payments":
        data = (payments as any[]).slice(0, 10);
        break;
      case "expenses":
        data = (expenses as any[]).slice(0, 10);
        break;
      case "clients":
        data = (clients as any[]).slice(0, 10);
        break;
    }
    return data;
  };

  const handlePreview = () => {
    const data = getPreviewData();
    setPreviewData(data);
    setShowPreview(true);
  };

  const handleSaveReport = () => {
    if (!reportName || selectedFields.length === 0) {
      toast({ title: "Error", description: "Please provide a name and select at least one field", variant: "destructive" });
      return;
    }

    saveReportMutation.mutate({
      name: reportName,
      description: reportDescription,
      reportType: selectedType,
      fields: JSON.stringify(selectedFields),
      chartType,
    });
  };

  const formatFieldName = (field: string) => {
    return field.replace(/([A-Z])/g, " $1").replace(/^./, str => str.toUpperCase());
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Custom Report Builder</h1>
          <p className="text-muted-foreground">Create and manage custom reports</p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)} data-testid="button-new-report">
          <Plus className="w-4 h-4 mr-2" />
          New Report
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Saved Reports</CardTitle>
            <CardDescription>Your custom report templates</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-center py-4 text-muted-foreground">Loading...</p>
            ) : savedReports.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">No custom reports yet</p>
                <Button variant="outline" className="mt-4" onClick={() => setShowCreateDialog(true)}>
                  Create your first report
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {savedReports.map((report) => (
                  <div
                    key={report.id}
                    className="flex items-center justify-between p-3 border rounded-md"
                    data-testid={`report-${report.id}`}
                  >
                    <div>
                      <p className="font-medium">{report.name}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="outline">{report.reportType}</Badge>
                        <Badge variant="secondary">{report.chartType}</Badge>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="icon" variant="ghost" data-testid={`button-view-${report.id}`}>
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteReportMutation.mutate(report.id)}
                        data-testid={`button-delete-${report.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Reports</CardTitle>
            <CardDescription>Pre-built report templates</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <Link href="/reports/profit-loss">
                <div className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover-elevate">
                  <div className="flex items-center gap-3">
                    <BarChart3 className="w-5 h-5 text-green-500" />
                    <div>
                      <p className="font-medium">Profit & Loss Statement</p>
                      <p className="text-sm text-muted-foreground">Revenue vs expenses</p>
                    </div>
                  </div>
                </div>
              </Link>
              <Link href="/reports/tax-summary">
                <div className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover-elevate">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-blue-500" />
                    <div>
                      <p className="font-medium">Tax Summary Report</p>
                      <p className="text-sm text-muted-foreground">Tax collected vs owed</p>
                    </div>
                  </div>
                </div>
              </Link>
              <Link href="/reports/cash-flow">
                <div className="flex items-center justify-between p-3 border rounded-md cursor-pointer hover-elevate">
                  <div className="flex items-center gap-3">
                    <LineChart className="w-5 h-5 text-purple-500" />
                    <div>
                      <p className="font-medium">Cash Flow Forecast</p>
                      <p className="text-sm text-muted-foreground">Predict future cash flow</p>
                    </div>
                  </div>
                </div>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create Custom Report</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Report Name</Label>
                <Input
                  value={reportName}
                  onChange={(e) => setReportName(e.target.value)}
                  placeholder="e.g., Monthly Sales Report"
                  data-testid="input-report-name"
                />
              </div>
              <div className="space-y-2">
                <Label>Data Source</Label>
                <Select value={selectedType} onValueChange={(v) => { setSelectedType(v); setSelectedFields([]); }}>
                  <SelectTrigger data-testid="select-data-source">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REPORT_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={reportDescription}
                onChange={(e) => setReportDescription(e.target.value)}
                placeholder="Brief description of the report..."
                rows={2}
                data-testid="input-report-description"
              />
            </div>

            <div className="space-y-2">
              <Label>Select Fields</Label>
              <p className="text-sm text-muted-foreground">Drag to reorder fields in your report</p>
              <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-4">
                {getAvailableFields().map(field => (
                  <div
                    key={field}
                    className="flex items-center gap-2 p-2 border rounded-md cursor-pointer"
                    onClick={() => toggleField(field)}
                    data-testid={`field-${field}`}
                  >
                    <Checkbox checked={selectedFields.includes(field)} />
                    <GripVertical className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm">{formatFieldName(field)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Chart Type</Label>
              <div className="grid gap-2 md:grid-cols-4">
                {CHART_TYPES.map(type => (
                  <div
                    key={type.value}
                    className={`flex items-center gap-2 p-3 border rounded-md cursor-pointer ${chartType === type.value ? "border-primary bg-primary/5" : ""}`}
                    onClick={() => setChartType(type.value)}
                    data-testid={`chart-${type.value}`}
                  >
                    <type.icon className="w-5 h-5" />
                    <span className="text-sm">{type.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {selectedFields.length > 0 && (
              <div className="space-y-2">
                <Label>Preview</Label>
                <div className="border rounded-md overflow-auto max-h-64">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {selectedFields.map(field => (
                          <TableHead key={field}>{formatFieldName(field)}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {getPreviewData().map((row, i) => (
                        <TableRow key={i}>
                          {selectedFields.map(field => (
                            <TableCell key={field}>{String(row[field] || "-")}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                      {getPreviewData().length === 0 && (
                        <TableRow>
                          <TableCell colSpan={selectedFields.length} className="text-center text-muted-foreground">
                            No data available for preview
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveReport} disabled={saveReportMutation.isPending} data-testid="button-save-report">
              <Save className="w-4 h-4 mr-2" />
              {saveReportMutation.isPending ? "Saving..." : "Save Report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
