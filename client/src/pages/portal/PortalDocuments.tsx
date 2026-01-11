import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { 
  Download, 
  FileText,
  Filter,
  CheckSquare,
  Square
} from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";

interface PortalInvoice {
  id: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  total: string;
  status: string;
  currency: string;
}

export default function PortalDocuments() {
  const { toast } = useToast();
  const [selectedDocs, setSelectedDocs] = useState<string[]>([]);
  const [docType, setDocType] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");

  const { data: invoices = [], isLoading } = useQuery<PortalInvoice[]>({
    queryKey: ["/api/portal/invoices"],
  });

  const currencySymbol = getCurrencySymbol(invoices[0]?.currency || "USD");

  const filteredInvoices = invoices.filter(inv => {
    if (docType !== "all" && docType !== "invoices") return false;
    
    if (dateFilter !== "all") {
      const date = new Date(inv.invoiceDate);
      const now = new Date();
      const months = dateFilter === "3months" ? 3 : dateFilter === "6months" ? 6 : 12;
      const cutoff = new Date(now.setMonth(now.getMonth() - months));
      if (date < cutoff) return false;
    }
    
    return true;
  });

  const toggleSelect = (id: string) => {
    setSelectedDocs(prev =>
      prev.includes(id) ? prev.filter(d => d !== id) : [...prev, id]
    );
  };

  const selectAll = () => {
    if (selectedDocs.length === filteredInvoices.length) {
      setSelectedDocs([]);
    } else {
      setSelectedDocs(filteredInvoices.map(inv => inv.id));
    }
  };

  const handleBatchDownload = async () => {
    if (selectedDocs.length === 0) {
      toast({ title: "No documents selected", variant: "destructive" });
      return;
    }

    toast({ title: "Preparing download", description: `Downloading ${selectedDocs.length} document(s)...` });
    
    for (const docId of selectedDocs) {
      try {
        const response = await fetch(`/api/portal/invoices/${docId}/pdf`);
        if (response.ok) {
          const blob = await response.blob();
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `invoice-${docId}.pdf`;
          a.click();
          URL.revokeObjectURL(url);
        }
      } catch (error) {
        console.error("Download error:", error);
      }
    }
    
    toast({ title: "Download complete", description: `${selectedDocs.length} document(s) downloaded` });
  };

  const handleSingleDownload = async (invoiceId: string, invoiceNumber: string) => {
    try {
      const response = await fetch(`/api/portal/invoices/${invoiceId}/pdf`);
      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${invoiceNumber}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        toast({ title: "Download started" });
      } else {
        toast({ title: "Download failed", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Download error", variant: "destructive" });
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      paid: "default",
      sent: "secondary",
      overdue: "destructive",
      draft: "outline",
    };
    return <Badge variant={variants[status] || "secondary"}>{status}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Documents</h1>
          <p className="text-muted-foreground">Download your invoices and statements</p>
        </div>
        {selectedDocs.length > 0 && (
          <Button onClick={handleBatchDownload} data-testid="button-batch-download">
            <Download className="w-4 h-4 mr-2" />
            Download Selected ({selectedDocs.length})
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div>
              <CardTitle>Your Documents</CardTitle>
              <CardDescription>Select documents to download</CardDescription>
            </div>
            <div className="flex gap-2">
              <Select value={docType} onValueChange={setDocType}>
                <SelectTrigger className="w-[140px]" data-testid="select-doc-type">
                  <SelectValue placeholder="Document Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="invoices">Invoices</SelectItem>
                </SelectContent>
              </Select>
              <Select value={dateFilter} onValueChange={setDateFilter}>
                <SelectTrigger className="w-[140px]" data-testid="select-date-filter">
                  <SelectValue placeholder="Date Range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="3months">Last 3 Months</SelectItem>
                  <SelectItem value="6months">Last 6 Months</SelectItem>
                  <SelectItem value="12months">Last 12 Months</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center py-4 text-muted-foreground">Loading documents...</p>
          ) : filteredInvoices.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No documents found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Button variant="ghost" size="icon" onClick={selectAll}>
                      {selectedDocs.length === filteredInvoices.length ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </Button>
                  </TableHead>
                  <TableHead>Document</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredInvoices.map((invoice) => (
                  <TableRow key={invoice.id} data-testid={`row-doc-${invoice.id}`}>
                    <TableCell>
                      <Checkbox
                        checked={selectedDocs.includes(invoice.id)}
                        onCheckedChange={() => toggleSelect(invoice.id)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-muted-foreground" />
                        {invoice.invoiceNumber}
                      </div>
                    </TableCell>
                    <TableCell>{new Date(invoice.invoiceDate).toLocaleDateString()}</TableCell>
                    <TableCell>{new Date(invoice.dueDate).toLocaleDateString()}</TableCell>
                    <TableCell className="text-right">
                      {currencySymbol}{parseFloat(invoice.total).toFixed(2)}
                    </TableCell>
                    <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleSingleDownload(invoice.id, invoice.invoiceNumber)}
                        data-testid={`button-download-${invoice.id}`}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
