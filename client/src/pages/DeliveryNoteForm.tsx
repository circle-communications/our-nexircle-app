import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ArrowLeft, Plus, Trash2, Pen, ScanLine, Check, Upload } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { Client, Item, InsertDeliveryNote, DeliveryNote, DeliveryNoteItem } from "@shared/schema";
import { SignaturePad } from "@/components/SignaturePad";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";

interface DeliveryLineItem {
  id: string;
  itemId: string;
  itemName: string;
  description: string;
  quantityOrdered: number;
  quantityDelivered: number;
  unit: string;
  serialNumbers: string[];
  batchNumber: string;
  remarks: string;
}

export default function DeliveryNoteForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const isEditing = !!params.id;
  
  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: items = [] } = useQuery<Item[]>({
    queryKey: ["/api/items"],
  });

  const { data: users = [] } = useQuery<any[]>({
    queryKey: ["/api/users"],
  });

  const { data: invoices = [] } = useQuery<any[]>({
    queryKey: ["/api/invoices"],
  });

  const [lineItems, setLineItems] = useState<DeliveryLineItem[]>([
    { 
      id: "1", 
      itemId: "", 
      itemName: "", 
      description: "", 
      quantityOrdered: 1, 
      quantityDelivered: 1, 
      unit: "unit",
      serialNumbers: [],
      batchNumber: "",
      remarks: ""
    },
  ]);

  const [formData, setFormData] = useState({
    deliveryNoteNumber: "DN-" + Date.now(),
    clientId: "",
    invoiceId: "",
    salesOrderId: "",
    assignedTo: "",
    warehouseId: "",
    deliveryDate: new Date().toISOString().split("T")[0],
    status: "draft" as "draft" | "dispatched" | "out_for_delivery" | "delivered" | "returned" | "cancelled",
    deliveryAddress: "",
    contactPerson: "",
    contactPhone: "",
    deliveredBy: "",
    receivedBy: "",
    trackingNumber: "",
    vehicleNumber: "",
    driverName: "",
    driverPhone: "",
    notes: "",
    specialInstructions: "",
  });

  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
  const [signatureData, setSignatureData] = useState<{ dataUrl: string; signerName: string } | null>(null);

  const handleSignatureSave = async (data: { dataUrl: string; signerName: string }) => {
    setSignatureData(data);
    setShowSignaturePad(false);
    setFormData(prev => ({ ...prev, receivedBy: data.signerName }));
    toast({
      title: "Signature captured",
      description: `Signature from ${data.signerName} has been saved`,
    });
  };

  const handleBarcodeScan = async (barcode: string, type: string) => {
    setShowBarcodeScanner(false);
    
    try {
      const response = await apiRequest("GET", `/api/barcode/lookup/${encodeURIComponent(barcode)}`);
      const item = await response.json();
      
      const newItem: DeliveryLineItem = {
        id: String(Date.now()),
        itemId: item.id,
        itemName: item.name,
        description: item.description || "",
        quantityOrdered: 1,
        quantityDelivered: 1,
        unit: item.quantityType || "unit",
        serialNumbers: [],
        batchNumber: "",
        remarks: `Scanned: ${barcode} (${type})`,
      };
      
      setLineItems(prev => [...prev, newItem]);
      toast({
        title: "Item added",
        description: `${item.name} has been added from barcode scan`,
      });
    } catch (error) {
      const newItem: DeliveryLineItem = {
        id: String(Date.now()),
        itemId: "",
        itemName: "",
        description: "",
        quantityOrdered: 1,
        quantityDelivered: 1,
        unit: "unit",
        serialNumbers: [],
        batchNumber: "",
        remarks: `Barcode: ${barcode} (${type})`,
      };
      
      setLineItems(prev => [...prev, newItem]);
      toast({
        title: "Barcode scanned",
        description: "Item not found in inventory. Please fill in details manually.",
        variant: "destructive",
      });
    }
  };

  // Load existing delivery note for editing
  const { data: existingData } = useQuery<{ deliveryNote: DeliveryNote; items: DeliveryNoteItem[] }>({
    queryKey: ["/api/delivery-notes", params.id],
    enabled: isEditing,
  });

  useEffect(() => {
    if (existingData) {
      const { deliveryNote, items: deliveryItems } = existingData;
      setFormData({
        deliveryNoteNumber: deliveryNote.deliveryNoteNumber,
        clientId: deliveryNote.clientId,
        invoiceId: deliveryNote.invoiceId || "",
        salesOrderId: deliveryNote.salesOrderId || "",
        assignedTo: deliveryNote.assignedTo || "",
        warehouseId: deliveryNote.warehouseId || "",
        deliveryDate: new Date(deliveryNote.deliveryDate).toISOString().split("T")[0],
        status: deliveryNote.status,
        deliveryAddress: deliveryNote.deliveryAddress,
        contactPerson: deliveryNote.contactPerson || "",
        contactPhone: deliveryNote.contactPhone || "",
        deliveredBy: deliveryNote.deliveredBy || "",
        receivedBy: deliveryNote.receivedBy || "",
        trackingNumber: deliveryNote.trackingNumber || "",
        vehicleNumber: deliveryNote.vehicleNumber || "",
        driverName: deliveryNote.driverName || "",
        driverPhone: deliveryNote.driverPhone || "",
        notes: deliveryNote.notes || "",
        specialInstructions: deliveryNote.specialInstructions || "",
      });

      if (deliveryItems && deliveryItems.length > 0) {
        setLineItems(deliveryItems.map((item: any, index: number) => ({
          id: (index + 1).toString(),
          itemId: item.itemId || "",
          itemName: item.itemName,
          description: item.description || "",
          quantityOrdered: parseFloat(item.quantityOrdered),
          quantityDelivered: parseFloat(item.quantityDelivered),
          unit: item.unit || "unit",
          serialNumbers: item.serialNumbers || [],
          batchNumber: item.batchNumber || "",
          remarks: item.remarks || "",
        })));
      }
    }
  }, [existingData]);

  // Auto-fill delivery address from selected client
  useEffect(() => {
    if (formData.clientId) {
      const selectedClient = clients.find(c => c.id === formData.clientId);
      if (selectedClient && !isEditing) {
        setFormData(prev => ({
          ...prev,
          deliveryAddress: selectedClient.shippingAddress || selectedClient.billingAddress || "",
        }));
      }
    }
  }, [formData.clientId, clients, isEditing]);

  // Auto-fill from selected invoice
  const handleInvoiceSelect = async (invoiceId: string) => {
    if (!invoiceId) {
      setFormData({ ...formData, invoiceId: "" });
      return;
    }

    try {
      const response = await fetch(`/api/invoices/${invoiceId}`);
      if (response.ok) {
        const invoiceData = await response.json();
        
        setFormData({
          ...formData,
          invoiceId,
          clientId: invoiceData.invoice.clientId,
          deliveryNoteNumber: `DN-${invoiceData.invoice.invoiceNumber}-${Date.now()}`,
        });

        if (invoiceData.items && invoiceData.items.length > 0) {
          setLineItems(invoiceData.items.map((item: any, index: number) => ({
            id: (index + 1).toString(),
            itemId: item.itemId || "",
            itemName: item.itemName,
            description: item.description || "",
            quantityOrdered: parseFloat(item.quantity || 0),
            quantityDelivered: parseFloat(item.quantity || 0),
            unit: item.unit || "unit",
            serialNumbers: [],
            batchNumber: "",
            remarks: "",
          })));
        }
        
        toast({
          title: "Invoice loaded",
          description: `Auto-filled delivery note from invoice ${invoiceData.invoice.invoiceNumber}`,
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load invoice data",
        variant: "destructive",
      });
    }
  };

  const addLineItem = () => {
    setLineItems([
      ...lineItems,
      { 
        id: Date.now().toString(), 
        itemId: "", 
        itemName: "", 
        description: "", 
        quantityOrdered: 1, 
        quantityDelivered: 1,
        unit: "unit",
        serialNumbers: [],
        batchNumber: "",
        remarks: ""
      },
    ]);
  };

  const removeLineItem = (id: string) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((item) => item.id !== id));
    }
  };

  const updateLineItem = (id: string, field: keyof DeliveryLineItem, value: any) => {
    setLineItems(
      lineItems.map((item) => {
        if (item.id === id) {
          const updated = { ...item, [field]: value };
          
          if (field === "itemId" && value) {
            const selectedItem = items.find(i => i.id === value);
            if (selectedItem) {
              updated.itemName = selectedItem.name;
              updated.description = selectedItem.description || "";
              updated.unit = selectedItem.quantityType || "unit";
            }
          }
          
          return updated;
        }
        return item;
      })
    );
  };

  const saveDeliveryNoteMutation = useMutation({
    mutationFn: async (data: any) => {
      if (isEditing) {
        const response = await apiRequest("PUT", `/api/delivery-notes/${params.id}`, data);
        return response.json();
      } else {
        const response = await apiRequest("POST", "/api/delivery-notes", data);
        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Failed to save delivery note");
        }
        return response.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes"] });
      queryClient.invalidateQueries({ queryKey: ["/api/delivery-notes/paginated"] });
      toast({
        title: isEditing ? "Delivery note updated" : "Delivery note created",
        description: `Delivery note ${formData.deliveryNoteNumber} has been ${isEditing ? "updated" : "created"} successfully.`,
      });
      setLocation("/delivery-notes");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save delivery note. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.clientId) {
      toast({
        title: "Error",
        description: "Please select a client",
        variant: "destructive",
      });
      return;
    }

    if (!formData.deliveryAddress) {
      toast({
        title: "Error",
        description: "Please enter a delivery address",
        variant: "destructive",
      });
      return;
    }

    if (lineItems.length === 0 || lineItems.every(item => !item.itemName)) {
      toast({
        title: "Error",
        description: "Please add at least one line item",
        variant: "destructive",
      });
      return;
    }

    const deliveryNoteData: any = {
      deliveryNoteNumber: formData.deliveryNoteNumber,
      clientId: formData.clientId,
      invoiceId: formData.invoiceId || null,
      salesOrderId: formData.salesOrderId || null,
      assignedTo: formData.assignedTo || null,
      warehouseId: formData.warehouseId || null,
      deliveryDate: new Date(formData.deliveryDate).toISOString(),
      status: formData.status,
      deliveryAddress: formData.deliveryAddress,
      contactPerson: formData.contactPerson || null,
      contactPhone: formData.contactPhone || null,
      deliveredBy: formData.deliveredBy || null,
      receivedBy: formData.receivedBy || null,
      receivedDate: formData.receivedBy ? new Date().toISOString() : null,
      trackingNumber: formData.trackingNumber || null,
      vehicleNumber: formData.vehicleNumber || null,
      driverName: formData.driverName || null,
      driverPhone: formData.driverPhone || null,
      notes: formData.notes || null,
      specialInstructions: formData.specialInstructions || null,
      totalItems: lineItems.reduce((sum, item) => sum + item.quantityDelivered, 0).toString(),
      signatureUrl: signatureData?.dataUrl || null,
      signerName: signatureData?.signerName || null,
      signedAt: signatureData ? new Date().toISOString() : null,
    };

    const itemsData = lineItems.map(item => ({
      itemId: item.itemId || null,
      itemName: item.itemName,
      description: item.description || null,
      quantityOrdered: item.quantityOrdered.toString(),
      quantityDelivered: item.quantityDelivered.toString(),
      unit: item.unit,
      serialNumbers: item.serialNumbers.length > 0 ? item.serialNumbers : null,
      batchNumber: item.batchNumber || null,
      remarks: item.remarks || null,
    }));

    // Always send items for both create and update
    saveDeliveryNoteMutation.mutate({ ...deliveryNoteData, items: itemsData });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/delivery-notes">
          <Button type="button" variant="outline" size="icon" data-testid="button-back">
            <ArrowLeft className="w-4 h-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl md:text-3xl font-semibold">{isEditing ? "Edit" : "Create"} Delivery Note</h1>
          <p className="text-sm md:text-base text-muted-foreground">{isEditing ? "Update" : "Create a new"} delivery note for your shipments</p>
        </div>
        <Button type="submit" disabled={saveDeliveryNoteMutation.isPending} data-testid="button-save-delivery-note">
          {saveDeliveryNoteMutation.isPending ? "Saving..." : isEditing ? "Update Delivery Note" : "Create Delivery Note"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Delivery Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="deliveryNoteNumber">Delivery Note Number</Label>
                  <Input
                    id="deliveryNoteNumber"
                    value={formData.deliveryNoteNumber}
                    onChange={(e) => setFormData({ ...formData, deliveryNoteNumber: e.target.value })}
                    required
                    data-testid="input-delivery-note-number"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="deliveryDate">Delivery Date</Label>
                  <Input
                    id="deliveryDate"
                    type="date"
                    value={formData.deliveryDate}
                    onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
                    required
                    data-testid="input-delivery-date"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="invoice">Auto-Generate from Invoice (Optional)</Label>
                <Select value={formData.invoiceId} onValueChange={handleInvoiceSelect}>
                  <SelectTrigger id="invoice" data-testid="select-invoice">
                    <SelectValue placeholder="Select invoice to auto-fill items" />
                  </SelectTrigger>
                  <SelectContent>
                    {invoices.map((invoice: any) => (
                      <SelectItem key={invoice.id} value={invoice.id}>
                        {invoice.invoiceNumber} - {invoice.total}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="client">Client</Label>
                  <Select value={formData.clientId} onValueChange={(value) => setFormData({ ...formData, clientId: value })} required>
                    <SelectTrigger id="client" data-testid="select-client">
                      <SelectValue placeholder="Select client" />
                    </SelectTrigger>
                    <SelectContent>
                      {clients.map((client) => (
                        <SelectItem key={client.id} value={client.id}>
                          {client.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <Select value={formData.status} onValueChange={(value: any) => setFormData({ ...formData, status: value })}>
                    <SelectTrigger id="status" data-testid="select-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="dispatched">Dispatched</SelectItem>
                      <SelectItem value="out_for_delivery">Out for Delivery</SelectItem>
                      <SelectItem value="delivered">Delivered</SelectItem>
                      <SelectItem value="returned">Returned</SelectItem>
                      <SelectItem value="cancelled">Cancelled</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="assignedTo">Assign Driver/Delivery Rep</Label>
                  <Input
                    id="assignedTo"
                    value={formData.assignedTo}
                    onChange={(e) => setFormData({ ...formData, assignedTo: e.target.value })}
                    placeholder="Enter driver name"
                    data-testid="input-driver"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="warehouseId">Warehouse</Label>
                  <Input
                    id="warehouseId"
                    value={formData.warehouseId}
                    onChange={(e) => setFormData({ ...formData, warehouseId: e.target.value })}
                    placeholder="Warehouse location"
                    data-testid="input-warehouse"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="deliveryAddress">Delivery Address</Label>
                <Textarea
                  id="deliveryAddress"
                  value={formData.deliveryAddress}
                  onChange={(e) => setFormData({ ...formData, deliveryAddress: e.target.value })}
                  placeholder="Enter delivery address..."
                  rows={3}
                  required
                  data-testid="input-delivery-address"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="contactPerson">Contact Person</Label>
                  <Input
                    id="contactPerson"
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                    placeholder="Contact name"
                    data-testid="input-contact-person"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactPhone">Contact Phone</Label>
                  <Input
                    id="contactPhone"
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                    placeholder="+1234567890"
                    data-testid="input-contact-phone"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle>Items</CardTitle>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowBarcodeScanner(true)} data-testid="button-scan-barcode">
                    <ScanLine className="w-4 h-4 mr-2" />
                    Scan
                  </Button>
                  <Button type="button" variant="outline" onClick={addLineItem} data-testid="button-add-item">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Item
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {lineItems.map((item, index) => (
                  <div key={item.id} className="p-4 border rounded-lg space-y-3" data-testid={`line-item-${index}`}>
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium">Item {index + 1}</h4>
                      {lineItems.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLineItem(item.id)}
                          data-testid={`button-remove-item-${index}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Item</Label>
                        <Select
                          value={item.itemId}
                          onValueChange={(value) => updateLineItem(item.id, "itemId", value)}
                        >
                          <SelectTrigger data-testid={`select-item-${index}`}>
                            <SelectValue placeholder="Select item" />
                          </SelectTrigger>
                          <SelectContent>
                            {items.map((i) => (
                              <SelectItem key={i.id} value={i.id}>
                                {i.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Item Name</Label>
                        <Input
                          value={item.itemName}
                          onChange={(e) => updateLineItem(item.id, "itemName", e.target.value)}
                          placeholder="Item name"
                          required
                          data-testid={`input-item-name-${index}`}
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label>Description</Label>
                      <Input
                        value={item.description}
                        onChange={(e) => updateLineItem(item.id, "description", e.target.value)}
                        placeholder="Item description"
                        data-testid={`input-description-${index}`}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="space-y-2">
                        <Label>Ordered</Label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.quantityOrdered}
                          onChange={(e) => updateLineItem(item.id, "quantityOrdered", parseFloat(e.target.value) || 0)}
                          data-testid={`input-quantity-ordered-${index}`}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Delivered</Label>
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.quantityDelivered}
                          onChange={(e) => updateLineItem(item.id, "quantityDelivered", parseFloat(e.target.value) || 0)}
                          data-testid={`input-quantity-delivered-${index}`}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Unit</Label>
                        <Input
                          value={item.unit}
                          onChange={(e) => updateLineItem(item.id, "unit", e.target.value)}
                          placeholder="unit"
                          data-testid={`input-unit-${index}`}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Batch Number</Label>
                        <Input
                          value={item.batchNumber}
                          onChange={(e) => updateLineItem(item.id, "batchNumber", e.target.value)}
                          placeholder="Batch #"
                          data-testid={`input-batch-number-${index}`}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Remarks</Label>
                        <Input
                          value={item.remarks}
                          onChange={(e) => updateLineItem(item.id, "remarks", e.target.value)}
                          placeholder="Any remarks"
                          data-testid={`input-remarks-${index}`}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Additional Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Additional notes..."
                  rows={3}
                  data-testid="input-notes"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="specialInstructions">Special Instructions</Label>
                <Textarea
                  id="specialInstructions"
                  value={formData.specialInstructions}
                  onChange={(e) => setFormData({ ...formData, specialInstructions: e.target.value })}
                  placeholder="Special delivery instructions..."
                  rows={3}
                  data-testid="input-special-instructions"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Shipping Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="trackingNumber">Tracking Number</Label>
                <Input
                  id="trackingNumber"
                  value={formData.trackingNumber}
                  onChange={(e) => setFormData({ ...formData, trackingNumber: e.target.value })}
                  placeholder="Tracking #"
                  data-testid="input-tracking-number"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="vehicleNumber">Vehicle Number</Label>
                <Input
                  id="vehicleNumber"
                  value={formData.vehicleNumber}
                  onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })}
                  placeholder="Vehicle #"
                  data-testid="input-vehicle-number"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="driverName">Driver Name</Label>
                <Input
                  id="driverName"
                  value={formData.driverName}
                  onChange={(e) => setFormData({ ...formData, driverName: e.target.value })}
                  placeholder="Driver name"
                  data-testid="input-driver-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="driverPhone">Driver Phone</Label>
                <Input
                  id="driverPhone"
                  value={formData.driverPhone}
                  onChange={(e) => setFormData({ ...formData, driverPhone: e.target.value })}
                  placeholder="+1234567890"
                  data-testid="input-driver-phone"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Delivery Confirmation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="deliveredBy">Delivered By</Label>
                <Input
                  id="deliveredBy"
                  value={formData.deliveredBy}
                  onChange={(e) => setFormData({ ...formData, deliveredBy: e.target.value })}
                  placeholder="Deliverer name"
                  data-testid="input-delivered-by"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="receivedBy">Received By</Label>
                <div className="flex gap-2">
                  <Input
                    id="receivedBy"
                    value={formData.receivedBy}
                    onChange={(e) => setFormData({ ...formData, receivedBy: e.target.value })}
                    placeholder="Receiver name"
                    data-testid="input-received-by"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowSignaturePad(true)}
                    data-testid="button-capture-signature"
                  >
                    <Pen className="h-4 w-4 mr-1" />
                    Sign
                  </Button>
                </div>
              </div>
              
              {signatureData && (
                <div className="space-y-2">
                  <Label>Captured Signature</Label>
                  <div className="border rounded-md p-2 bg-white">
                    <img 
                      src={signatureData.dataUrl} 
                      alt="Signature" 
                      className="max-h-20 mx-auto"
                      data-testid="img-signature-preview"
                    />
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-sm text-muted-foreground">
                        Signed by: {signatureData.signerName}
                      </span>
                      <Badge variant="secondary">
                        <Check className="h-3 w-3 mr-1" />
                        Captured
                      </Badge>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={showSignaturePad} onOpenChange={setShowSignaturePad}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Capture Signature</DialogTitle>
          </DialogHeader>
          <SignaturePad
            onSave={handleSignatureSave}
            onCancel={() => setShowSignaturePad(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={showBarcodeScanner} onOpenChange={setShowBarcodeScanner}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Scan Barcode</DialogTitle>
          </DialogHeader>
          <BarcodeScanner
            onScan={handleBarcodeScan}
            onClose={() => setShowBarcodeScanner(false)}
          />
        </DialogContent>
      </Dialog>
    </form>
  );
}
