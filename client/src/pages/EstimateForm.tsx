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
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";

interface LineItem {
  id: string;
  item: string;
  description: string;
  quantity: number;
  rate: number;
}

export default function EstimateForm() {
  const { toast } = useToast();
  //todo: remove mock functionality
  const [lineItems, setLineItems] = useState<LineItem[]>([
    { id: "1", item: "", description: "", quantity: 1, rate: 0 },
  ]);
  const [formData, setFormData] = useState({
    client: "",
    estimateNumber: "EST-" + Math.floor(Math.random() * 10000),
    estimateDate: new Date().toISOString().split("T")[0],
    validUntil: "",
    discount: 0,
    taxRate: 10,
    notes: "",
  });

  const addLineItem = () => {
    setLineItems([
      ...lineItems,
      { id: Date.now().toString(), item: "", description: "", quantity: 1, rate: 0 },
    ]);
  };

  const removeLineItem = (id: string) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter((item) => item.id !== id));
    }
  };

  const updateLineItem = (id: string, field: keyof LineItem, value: any) => {
    setLineItems(
      lineItems.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const subtotal = lineItems.reduce((sum, item) => sum + item.quantity * item.rate, 0);
  const discountAmount = (subtotal * formData.discount) / 100;
  const taxableAmount = subtotal - discountAmount;
  const taxAmount = (taxableAmount * formData.taxRate) / 100;
  const total = taxableAmount + taxAmount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log("Estimate data:", { formData, lineItems });
    toast({
      title: "Estimate created",
      description: `Estimate ${formData.estimateNumber} has been created successfully.`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/estimates">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-semibold">New Estimate</h1>
          <p className="text-muted-foreground">Create a new estimate for your client</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Estimate Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="client">Client *</Label>
                    <Select
                      value={formData.client}
                      onValueChange={(value) => setFormData({ ...formData, client: value })}
                    >
                      <SelectTrigger data-testid="select-client">
                        <SelectValue placeholder="Select client" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="acme">Acme Corporation</SelectItem>
                        <SelectItem value="tech">Tech Solutions Inc</SelectItem>
                        <SelectItem value="design">Design Studio LLC</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="estimateNumber">Estimate Number</Label>
                    <Input
                      id="estimateNumber"
                      value={formData.estimateNumber}
                      onChange={(e) =>
                        setFormData({ ...formData, estimateNumber: e.target.value })
                      }
                      data-testid="input-estimate-number"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="estimateDate">Estimate Date</Label>
                    <Input
                      id="estimateDate"
                      type="date"
                      value={formData.estimateDate}
                      onChange={(e) =>
                        setFormData({ ...formData, estimateDate: e.target.value })
                      }
                      data-testid="input-estimate-date"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="validUntil">Valid Until *</Label>
                    <Input
                      id="validUntil"
                      type="date"
                      value={formData.validUntil}
                      onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                      required
                      data-testid="input-valid-until"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Line Items</CardTitle>
                <Button type="button" variant="outline" size="sm" onClick={addLineItem} data-testid="button-add-line-item">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Item
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {lineItems.map((item, index) => (
                    <div key={item.id} className="grid grid-cols-12 gap-3 pb-4 border-b last:border-0">
                      <div className="col-span-12 md:col-span-3">
                        <Label>Item</Label>
                        <Input
                          value={item.item}
                          onChange={(e) => updateLineItem(item.id, "item", e.target.value)}
                          placeholder="Product/Service"
                          data-testid={`input-item-${index}`}
                        />
                      </div>
                      <div className="col-span-12 md:col-span-4">
                        <Label>Description</Label>
                        <Input
                          value={item.description}
                          onChange={(e) =>
                            updateLineItem(item.id, "description", e.target.value)
                          }
                          placeholder="Details"
                          data-testid={`input-description-${index}`}
                        />
                      </div>
                      <div className="col-span-5 md:col-span-2">
                        <Label>Qty</Label>
                        <Input
                          type="number"
                          value={item.quantity}
                          onChange={(e) =>
                            updateLineItem(item.id, "quantity", parseFloat(e.target.value) || 0)
                          }
                          min="0"
                          step="0.01"
                          data-testid={`input-quantity-${index}`}
                        />
                      </div>
                      <div className="col-span-5 md:col-span-2">
                        <Label>Rate</Label>
                        <Input
                          type="number"
                          value={item.rate}
                          onChange={(e) =>
                            updateLineItem(item.id, "rate", parseFloat(e.target.value) || 0)
                          }
                          min="0"
                          step="0.01"
                          data-testid={`input-rate-${index}`}
                        />
                      </div>
                      <div className="col-span-2 md:col-span-1 flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeLineItem(item.id)}
                          disabled={lineItems.length === 1}
                          data-testid={`button-remove-${index}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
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
                    placeholder="Terms and conditions..."
                    rows={3}
                    data-testid="input-notes"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span className="font-medium" data-testid="text-subtotal">${subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <Label htmlFor="discount" className="text-muted-foreground">
                      Discount (%)
                    </Label>
                    <Input
                      id="discount"
                      type="number"
                      value={formData.discount}
                      onChange={(e) =>
                        setFormData({ ...formData, discount: parseFloat(e.target.value) || 0 })
                      }
                      className="w-20 text-right"
                      min="0"
                      max="100"
                      step="0.01"
                      data-testid="input-discount"
                    />
                  </div>
                  {formData.discount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Discount Amount</span>
                      <span>-${discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center gap-2">
                    <Label htmlFor="taxRate" className="text-muted-foreground">
                      Tax (%)
                    </Label>
                    <Input
                      id="taxRate"
                      type="number"
                      value={formData.taxRate}
                      onChange={(e) =>
                        setFormData({ ...formData, taxRate: parseFloat(e.target.value) || 0 })
                      }
                      className="w-20 text-right"
                      min="0"
                      max="100"
                      step="0.01"
                      data-testid="input-tax-rate"
                    />
                  </div>
                  {formData.taxRate > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Tax Amount</span>
                      <span>${taxAmount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="pt-3 border-t">
                    <div className="flex justify-between">
                      <span className="font-semibold text-lg">Total</span>
                      <span className="font-bold text-2xl" data-testid="text-total">${total.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-3">
              <Button type="submit" className="w-full" data-testid="button-save-estimate">
                Save Estimate
              </Button>
              <Button type="button" variant="outline" className="w-full" data-testid="button-save-send">
                Save & Send
              </Button>
              <Link href="/estimates">
                <Button variant="ghost" className="w-full" type="button" data-testid="button-cancel">
                  Cancel
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
