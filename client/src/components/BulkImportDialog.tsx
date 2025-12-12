import { useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Upload, Download, FileSpreadsheet, AlertCircle, CheckCircle, X } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import * as XLSX from "xlsx";

interface BulkImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  type: "items" | "clients";
  onSuccess?: () => void;
}

interface ImportRow {
  [key: string]: string | number | undefined;
}

interface ImportError {
  row: number;
  error: string;
  data?: ImportRow;
}

interface ImportResult {
  success: boolean;
  imported: number;
  failed: number;
  errors: ImportError[];
}

const ITEMS_COLUMNS = [
  { key: "name", label: "Name", required: true },
  { key: "sku", label: "SKU", required: false },
  { key: "description", label: "Description", required: false },
  { key: "category", label: "Category", required: false },
  { key: "unitCost", label: "Unit Cost", required: true },
  { key: "taxRate", label: "Tax Rate (%)", required: false },
  { key: "quantityType", label: "Quantity Type", required: false },
];

const CLIENTS_COLUMNS = [
  { key: "name", label: "Name", required: true },
  { key: "email", label: "Email", required: true },
  { key: "phone", label: "Phone", required: false },
  { key: "company", label: "Company", required: false },
  { key: "gstNumber", label: "GST Number", required: false },
  { key: "billingAddress", label: "Billing Address", required: false },
  { key: "shippingAddress", label: "Shipping Address", required: false },
  { key: "city", label: "City", required: false },
  { key: "state", label: "State", required: false },
  { key: "country", label: "Country", required: false },
  { key: "zipCode", label: "Zip Code", required: false },
  { key: "website", label: "Website", required: false },
  { key: "notes", label: "Notes", required: false },
];

export function BulkImportDialog({ open, onOpenChange, type, onSuccess }: BulkImportDialogProps) {
  const [step, setStep] = useState<"upload" | "preview" | "result">("upload");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const { toast } = useToast();

  const columns = type === "items" ? ITEMS_COLUMNS : CLIENTS_COLUMNS;

  const importMutation = useMutation({
    mutationFn: async (rows: ImportRow[]) => {
      const response = await apiRequest("POST", `/api/${type}/import`, { rows });
      return response.json();
    },
    onSuccess: (data: ImportResult) => {
      setResult(data);
      setStep("result");
      if (data.imported > 0) {
        queryClient.invalidateQueries({ queryKey: [`/api/${type}`] });
        queryClient.invalidateQueries({ queryKey: [`/api/${type}/paginated`] });
        onSuccess?.();
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Import Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = XLSX.utils.sheet_to_json<ImportRow>(firstSheet, { defval: "" });

        if (jsonData.length === 0) {
          toast({
            title: "Empty File",
            description: "The uploaded file contains no data.",
            variant: "destructive",
          });
          return;
        }

        const normalizedData = jsonData.map((row) => {
          const normalizedRow: ImportRow = {};
          for (const col of columns) {
            const value = Object.entries(row).find(
              ([k]) => k.toLowerCase().replace(/[^a-z]/g, "") === col.key.toLowerCase().replace(/[^a-z]/g, "")
            )?.[1];
            normalizedRow[col.key] = value ?? "";
          }
          return normalizedRow;
        });

        setRows(normalizedData);
        setStep("preview");
      } catch (error) {
        toast({
          title: "Parse Error",
          description: "Could not parse the uploaded file. Please ensure it's a valid CSV or Excel file.",
          variant: "destructive",
        });
      }
    };

    reader.readAsArrayBuffer(file);
    event.target.value = "";
  }, [columns, toast]);

  const downloadTemplate = useCallback(() => {
    const headers = columns.map((c) => c.label);
    const sampleRow = type === "items"
      ? ["Widget Pro", "SKU-001", "High-quality widget", "Electronics", "29.99", "10", "unit"]
      : ["John Doe", "john@example.com", "+1234567890", "Acme Corp", "GST123456", "123 Main St", "456 Oak Ave", "New York", "NY", "USA", "10001", "https://acme.com", "Important client"];

    const worksheet = XLSX.utils.aoa_to_sheet([headers, sampleRow]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Import Template");
    XLSX.writeFile(workbook, `${type}_import_template.xlsx`);
  }, [type, columns]);

  const handleImport = () => {
    if (rows.length === 0) return;
    importMutation.mutate(rows);
  };

  const handleClose = () => {
    setStep("upload");
    setRows([]);
    setFileName("");
    setResult(null);
    onOpenChange(false);
  };

  const previewColumns = columns.slice(0, 5);

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle data-testid="text-import-title">
            Import {type === "items" ? "Items" : "Clients"}
          </DialogTitle>
          <DialogDescription>
            Upload a CSV or Excel file to bulk import {type === "items" ? "items" : "clients"}.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden">
          {step === "upload" && (
            <div className="space-y-6 py-4">
              <div className="border-2 border-dashed rounded-lg p-8 text-center">
                <FileSpreadsheet className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="font-medium mb-2">Upload your file</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Supports CSV and Excel (.xlsx, .xls) files
                </p>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="file-upload"
                  data-testid="input-file-upload"
                />
                <label htmlFor="file-upload">
                  <Button variant="outline" asChild>
                    <span>
                      <Upload className="mr-2 h-4 w-4" />
                      Choose File
                    </span>
                  </Button>
                </label>
              </div>

              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-2">
                  <Download className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">Need a template?</span>
                </div>
                <Button variant="link" size="sm" onClick={downloadTemplate} data-testid="button-download-template">
                  Download Template
                </Button>
              </div>

              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Required fields: {columns.filter((c) => c.required).map((c) => c.label).join(", ")}
                </AlertDescription>
              </Alert>
            </div>
          )}

          {step === "preview" && (
            <div className="space-y-4 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="h-4 w-4" />
                  <span className="font-medium">{fileName}</span>
                  <Badge variant="secondary">{rows.length} rows</Badge>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setStep("upload")}>
                  <X className="h-4 w-4 mr-1" />
                  Change File
                </Button>
              </div>

              <ScrollArea className="h-[300px] border rounded-md">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">#</TableHead>
                      {previewColumns.map((col) => (
                        <TableHead key={col.key}>
                          {col.label}
                          {col.required && <span className="text-destructive ml-1">*</span>}
                        </TableHead>
                      ))}
                      {columns.length > 5 && <TableHead>...</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.slice(0, 10).map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                        {previewColumns.map((col) => (
                          <TableCell key={col.key} className="max-w-[150px] truncate">
                            {String(row[col.key] ?? "")}
                          </TableCell>
                        ))}
                        {columns.length > 5 && <TableCell className="text-muted-foreground">...</TableCell>}
                      </TableRow>
                    ))}
                    {rows.length > 10 && (
                      <TableRow>
                        <TableCell colSpan={previewColumns.length + 2} className="text-center text-muted-foreground">
                          ... and {rows.length - 10} more rows
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            </div>
          )}

          {step === "result" && result && (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-4">
                {result.imported > 0 && (
                  <div className="flex items-center gap-2 text-green-600">
                    <CheckCircle className="h-5 w-5" />
                    <span>{result.imported} imported successfully</span>
                  </div>
                )}
                {result.failed > 0 && (
                  <div className="flex items-center gap-2 text-destructive">
                    <AlertCircle className="h-5 w-5" />
                    <span>{result.failed} failed</span>
                  </div>
                )}
              </div>

              {result.errors.length > 0 && (
                <ScrollArea className="h-[250px] border rounded-md">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-16">Row</TableHead>
                        <TableHead>Error</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.errors.map((err, i) => (
                        <TableRow key={i}>
                          <TableCell>{err.row}</TableCell>
                          <TableCell className="text-destructive">{err.error}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          {step === "upload" && (
            <Button variant="outline" onClick={handleClose} data-testid="button-cancel-import">
              Cancel
            </Button>
          )}
          {step === "preview" && (
            <>
              <Button variant="outline" onClick={handleClose} data-testid="button-cancel-import">
                Cancel
              </Button>
              <Button
                onClick={handleImport}
                disabled={importMutation.isPending}
                data-testid="button-confirm-import"
              >
                {importMutation.isPending ? "Importing..." : `Import ${rows.length} ${type}`}
              </Button>
            </>
          )}
          {step === "result" && (
            <Button onClick={handleClose} data-testid="button-close-import">
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
