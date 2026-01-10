import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { FileText, Search, Filter } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import StatusBadge from "@/components/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrencySymbol } from "@/lib/currency";
import type { CompanySettings } from "@shared/schema";

interface Document {
  id: string;
  number: string;
  type: "invoice" | "estimate" | "delivery_note" | "expense" | "payment";
  date: string;
  clientName: string;
  amount: string;
  status: string;
  currency: string;
}

export default function Documents() {
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Fetch company settings for default currency
  const { data: companySettings } = useQuery<CompanySettings>({ queryKey: ["/api/company-settings"] });
  const defaultCurrency = companySettings?.currency || "USD";

  // Fetch all document types
  const { data: invoices = [] } = useQuery<any[]>({ queryKey: ["/api/invoices"] });
  const { data: estimates = [] } = useQuery<any[]>({ queryKey: ["/api/estimates"] });
  const { data: deliveryNotes = [] } = useQuery<any[]>({ queryKey: ["/api/delivery-notes"] });
  const { data: expenses = [] } = useQuery<any[]>({ queryKey: ["/api/expenses"] });
  const { data: payments = [] } = useQuery<any[]>({ queryKey: ["/api/payments"] });

  // Transform all documents into unified format
  const allDocuments: Document[] = [
    ...invoices.map((inv: any) => ({
      id: inv.id,
      number: inv.invoiceNumber,
      type: "invoice" as const,
      date: inv.invoiceDate,
      clientName: inv.clientId, // Will need to join with client data
      amount: inv.total,
      status: inv.status,
      currency: inv.currency,
    })),
    ...estimates.map((est: any) => ({
      id: est.id,
      number: est.estimateNumber,
      type: "estimate" as const,
      date: est.estimateDate,
      clientName: est.clientId,
      amount: est.total,
      status: est.status,
      currency: est.currency,
    })),
    ...deliveryNotes.map((dn: any) => ({
      id: dn.id,
      number: dn.deliveryNoteNumber,
      type: "delivery_note" as const,
      date: dn.deliveryDate,
      clientName: dn.clientId,
      amount: "N/A",
      status: dn.status,
      currency: "N/A",
    })),
    ...expenses.map((exp: any) => ({
      id: exp.id,
      number: exp.expenseNumber || exp.id.slice(0, 8),
      type: "expense" as const,
      date: exp.expenseDate,
      clientName: exp.vendor || "Internal",
      amount: exp.amount,
      status: exp.status || "recorded",
      currency: exp.currency || defaultCurrency,
    })),
    ...payments.map((pay: any) => ({
      id: pay.id,
      number: pay.referenceNumber || pay.id.slice(0, 8),
      type: "payment" as const,
      date: pay.paymentDate,
      clientName: "Payment",
      amount: pay.amount,
      status: "completed",
      currency: pay.currency || defaultCurrency,
    })),
  ];

  // Sort by date (most recent first)
  const sortedDocuments = allDocuments.sort((a, b) => 
    new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  // Apply filters
  const filteredDocuments = sortedDocuments.filter((doc) => {
    const matchesSearch = 
      doc.number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.clientName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = typeFilter === "all" || doc.type === typeFilter;
    const matchesStatus = statusFilter === "all" || doc.status === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  const getDocumentLink = (doc: Document) => {
    switch (doc.type) {
      case "invoice": return `/invoices/${doc.id}`;
      case "estimate": return `/estimates/${doc.id}`;
      case "delivery_note": return `/delivery-notes/${doc.id}`;
      case "expense": return `/expenses/${doc.id}`;
      case "payment": return `/payments/${doc.id}`;
      default: return "#";
    }
  };

  const getTypeBadgeVariant = (type: string) => {
    switch (type) {
      case "invoice": return "default";
      case "estimate": return "secondary";
      case "delivery_note": return "outline";
      case "expense": return "destructive";
      case "payment": return "default";
      default: return "outline";
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "invoice": return "Invoice";
      case "estimate": return "Estimate";
      case "delivery_note": return "Delivery Note";
      case "expense": return "Expense";
      case "payment": return "Payment";
      default: return type;
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Document Manager</h1>
          <p className="text-sm md:text-base text-muted-foreground">
            Unified view of all invoices, estimates, delivery notes, expenses, and payments
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <label className="text-sm font-medium">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search documents..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-documents"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Type</label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger data-testid="select-document-type">
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="invoice">Invoices</SelectItem>
                  <SelectItem value="estimate">Estimates</SelectItem>
                  <SelectItem value="delivery_note">Delivery Notes</SelectItem>
                  <SelectItem value="expense">Expenses</SelectItem>
                  <SelectItem value="payment">Payments</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Status</label>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger data-testid="select-document-status">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="sent">Sent</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
                  <SelectItem value="overdue">Overdue</SelectItem>
                  <SelectItem value="accepted">Accepted</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Documents Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Documents ({filteredDocuments.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium">Type</th>
                  <th className="text-left py-3 px-4 font-medium">Number</th>
                  <th className="text-left py-3 px-4 font-medium">Date</th>
                  <th className="text-left py-3 px-4 font-medium">Client/Vendor</th>
                  <th className="text-left py-3 px-4 font-medium">Amount</th>
                  <th className="text-left py-3 px-4 font-medium">Status</th>
                  <th className="text-left py-3 px-4 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocuments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-muted-foreground">
                      No documents found
                    </td>
                  </tr>
                ) : (
                  filteredDocuments.map((doc) => (
                    <tr key={`${doc.type}-${doc.id}`} className="border-b hover-elevate" data-testid={`row-document-${doc.id}`}>
                      <td className="py-3 px-4">
                        <Badge variant={getTypeBadgeVariant(doc.type)}>
                          {getTypeLabel(doc.type)}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 font-medium">{doc.number}</td>
                      <td className="py-3 px-4">
                        {new Date(doc.date).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">{doc.clientName}</td>
                      <td className="py-3 px-4">
                        {doc.amount !== "N/A" ? `${getCurrencySymbol(doc.currency)}${parseFloat(doc.amount).toFixed(2)}` : "N/A"}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="outline">
                          {doc.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <Link href={getDocumentLink(doc)}>
                          <Button size="sm" variant="outline" data-testid={`button-view-${doc.id}`}>
                            View
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
