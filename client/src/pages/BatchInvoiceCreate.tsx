import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Plus, Trash2, Users, FileText, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { getCurrencySymbol } from "@/lib/currency";

interface Client {
  id: string;
  name: string;
  email: string | null;
  company: string | null;
}

interface InvoiceItem {
  itemName: string;
  description: string;
  quantity: string;
  rate: string;
  taxRate: string;
  amount: string;
}

export default function BatchInvoiceCreate() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [selectedClientIds, setSelectedClientIds] = useState<Set<string>>(new Set());
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split("T")[0]);
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]);
  const [terms, setTerms] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<InvoiceItem[]>([
    { itemName: "", description: "", quantity: "1", rate: "0", taxRate: "0", amount: "0" },
  ]);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: clientsData, isLoading: isLoadingClients } = useQuery({
    queryKey: ["/api/clients"],
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const clients = (clientsData as Client[]) || [];
  const filteredClients = clients.filter(
    (client) =>
      client.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      client.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      client.company?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const batchCreateMutation = useMutation({
    mutationFn: async (data: {
      clientIds: string[];
      invoiceTemplate: any;
      items: any[];
    }) => {
      const response = await apiRequest("POST", "/api/invoices/batch", data);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/invoices/paginated"] });
      toast({
        title: "Batch Invoices Created",
        description: `${data.success} invoice(s) created successfully. ${data.failed} failed.`,
      });
      setLocation("/invoices");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create batch invoices",
        variant: "destructive",
      });
    },
  });

  const handleClientToggle = (clientId: string) => {
    const newSelected = new Set(selectedClientIds);
    if (newSelected.has(clientId)) {
      newSelected.delete(clientId);
    } else {
      newSelected.add(clientId);
    }
    setSelectedClientIds(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedClientIds.size === filteredClients.length) {
      setSelectedClientIds(new Set());
    } else {
      setSelectedClientIds(new Set(filteredClients.map((c) => c.id)));
    }
  };

  const addItem = () => {
    setItems([...items, { itemName: "", description: "", quantity: "1", rate: "0", taxRate: "0", amount: "0" }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const updateItem = (index: number, field: keyof InvoiceItem, value: string) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    
    if (field === "quantity" || field === "rate" || field === "taxRate") {
      const qty = parseFloat(newItems[index].quantity) || 0;
      const rate = parseFloat(newItems[index].rate) || 0;
      const taxRate = parseFloat(newItems[index].taxRate) || 0;
      const subtotal = qty * rate;
      const tax = subtotal * (taxRate / 100);
      newItems[index].amount = (subtotal + tax).toFixed(2);
    }
    
    setItems(newItems);
  };

  const calculateTotals = () => {
    const subtotal = items.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0;
      const rate = parseFloat(item.rate) || 0;
      return sum + qty * rate;
    }, 0);
    
    const taxAmount = items.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0;
      const rate = parseFloat(item.rate) || 0;
      const taxRate = parseFloat(item.taxRate) || 0;
      return sum + (qty * rate * taxRate) / 100;
    }, 0);
    
    return { subtotal, taxAmount, total: subtotal + taxAmount };
  };

  const handleSubmit = () => {
    if (selectedClientIds.size === 0) {
      toast({
        title: "Error",
        description: "Please select at least one client",
        variant: "destructive",
      });
      return;
    }

    if (items.every((item) => !item.itemName)) {
      toast({
        title: "Error",
        description: "Please add at least one item",
        variant: "destructive",
      });
      return;
    }

    const totals = calculateTotals();
    const invoiceTemplate = {
      invoiceDate: new Date(invoiceDate),
      dueDate: new Date(dueDate),
      subtotal: totals.subtotal.toFixed(2),
      taxAmount: totals.taxAmount.toFixed(2),
      total: totals.total.toFixed(2),
      amountDue: totals.total.toFixed(2),
      status: "draft",
      terms,
      notes,
    };

    const formattedItems = items.filter((item) => item.itemName).map((item) => ({
      itemName: item.itemName,
      description: item.description,
      quantity: item.quantity,
      rate: item.rate,
      taxRate: item.taxRate,
      amount: item.amount,
    }));

    batchCreateMutation.mutate({
      clientIds: Array.from(selectedClientIds),
      invoiceTemplate,
      items: formattedItems,
    });
  };

  const totals = calculateTotals();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/invoices")} data-testid="button-back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">Batch Invoice Creation</h1>
          <p className="text-muted-foreground">Create invoices for multiple clients at once</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Select Clients
            </CardTitle>
            <CardDescription>
              Choose the clients who will receive invoices ({selectedClientIds.size} selected)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              placeholder="Search clients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="input-search-clients"
            />
            <div className="flex items-center justify-between border-b pb-2">
              <Button variant="ghost" size="sm" onClick={handleSelectAll} data-testid="button-select-all">
                {selectedClientIds.size === filteredClients.length ? "Deselect All" : "Select All"}
              </Button>
              <span className="text-sm text-muted-foreground">
                {filteredClients.length} clients
              </span>
            </div>
            <div className="max-h-[300px] space-y-2 overflow-y-auto">
              {isLoadingClients ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : filteredClients.length === 0 ? (
                <p className="text-center text-muted-foreground py-4">No clients found</p>
              ) : (
                filteredClients.map((client) => (
                  <div
                    key={client.id}
                    className="flex items-center gap-3 rounded-lg border p-3 hover-elevate cursor-pointer"
                    onClick={() => handleClientToggle(client.id)}
                    data-testid={`client-row-${client.id}`}
                  >
                    <Checkbox
                      checked={selectedClientIds.has(client.id)}
                      onCheckedChange={() => handleClientToggle(client.id)}
                      onClick={(e) => e.stopPropagation()}
                      data-testid={`checkbox-client-${client.id}`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{client.name}</p>
                      <p className="text-sm text-muted-foreground truncate">
                        {client.email || client.company || "No email"}
                      </p>
                    </div>
                    {selectedClientIds.has(client.id) && (
                      <CheckCircle2 className="h-5 w-5 text-green-500 flex-shrink-0" />
                    )}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Invoice Template
            </CardTitle>
            <CardDescription>
              Define the invoice details that will be applied to all selected clients
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="invoiceDate">Invoice Date</Label>
                <Input
                  id="invoiceDate"
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  data-testid="input-invoice-date"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dueDate">Due Date</Label>
                <Input
                  id="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  data-testid="input-due-date"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Line Items</Label>
              <div className="space-y-3">
                {items.map((item, index) => (
                  <div key={index} className="grid gap-2 rounded-lg border p-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        placeholder="Item name"
                        value={item.itemName}
                        onChange={(e) => updateItem(index, "itemName", e.target.value)}
                        data-testid={`input-item-name-${index}`}
                      />
                      <Input
                        placeholder="Description"
                        value={item.description}
                        onChange={(e) => updateItem(index, "description", e.target.value)}
                        data-testid={`input-item-desc-${index}`}
                      />
                    </div>
                    <div className="grid gap-2 grid-cols-4">
                      <Input
                        type="number"
                        placeholder="Qty"
                        value={item.quantity}
                        onChange={(e) => updateItem(index, "quantity", e.target.value)}
                        data-testid={`input-item-qty-${index}`}
                      />
                      <Input
                        type="number"
                        placeholder="Rate"
                        value={item.rate}
                        onChange={(e) => updateItem(index, "rate", e.target.value)}
                        data-testid={`input-item-rate-${index}`}
                      />
                      <Input
                        type="number"
                        placeholder="Tax %"
                        value={item.taxRate}
                        onChange={(e) => updateItem(index, "taxRate", e.target.value)}
                        data-testid={`input-item-tax-${index}`}
                      />
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">
                          {currencySymbol}{item.amount}
                        </span>
                        {items.length > 1 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeItem(index)}
                            className="h-8 w-8"
                            data-testid={`button-remove-item-${index}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <Button variant="outline" onClick={addItem} className="w-full" data-testid="button-add-item">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Item
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="terms">Terms</Label>
              <Textarea
                id="terms"
                placeholder="Payment terms..."
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                data-testid="input-terms"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Additional notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                data-testid="input-notes"
              />
            </div>

            <div className="rounded-lg bg-muted p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span>Subtotal:</span>
                <span>{currencySymbol}{totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span>Tax:</span>
                <span>{currencySymbol}{totals.taxAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Total per Invoice:</span>
                <span>{currencySymbol}{totals.total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-sm text-muted-foreground border-t pt-2 mt-2">
                <span>Total for {selectedClientIds.size} client(s):</span>
                <span>{currencySymbol}{(totals.total * selectedClientIds.size).toFixed(2)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end gap-4">
        <Button variant="outline" onClick={() => setLocation("/invoices")} data-testid="button-cancel">
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={batchCreateMutation.isPending || selectedClientIds.size === 0}
          data-testid="button-create-batch"
        >
          {batchCreateMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Creating...
            </>
          ) : (
            <>
              <FileText className="h-4 w-4 mr-2" />
              Create {selectedClientIds.size} Invoice{selectedClientIds.size !== 1 ? "s" : ""}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
