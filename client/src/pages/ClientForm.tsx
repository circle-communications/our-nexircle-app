import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft } from "lucide-react";
import { Link, useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { InsertClient, Client } from "@shared/schema";

export default function ClientForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const params = useParams();
  const isEditing = !!params.id;

  const [formData, setFormData] = useState<InsertClient>({
    name: "",
    company: "",
    email: "",
    phone: "",
    gstNumber: "",
    billingAddress: "",
    shippingAddress: "",
    city: "",
    state: "",
    zipCode: "",
    country: "",
    website: "",
    notes: "",
  });

  // Load existing client data if editing
  const { data: existingClient } = useQuery<Client>({
    queryKey: ["/api/clients", params.id],
    enabled: isEditing,
  });

  useEffect(() => {
    if (existingClient) {
      setFormData({
        name: existingClient.name,
        company: existingClient.company,
        email: existingClient.email,
        phone: existingClient.phone || "",
        gstNumber: existingClient.gstNumber || "",
        billingAddress: existingClient.billingAddress || "",
        shippingAddress: existingClient.shippingAddress || "",
        city: existingClient.city || "",
        state: existingClient.state || "",
        zipCode: existingClient.zipCode || "",
        country: existingClient.country || "",
        website: existingClient.website || "",
        notes: existingClient.notes || "",
      });
    }
  }, [existingClient]);

  const saveClientMutation = useMutation({
    mutationFn: async (data: InsertClient) => {
      if (isEditing) {
        const response = await apiRequest("PUT", `/api/clients/${params.id}`, data);
        return response.json();
      } else {
        const response = await fetch("/api/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error("Failed to create client");
        return response.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      toast({
        title: isEditing ? "Client updated" : "Client created",
        description: `Client has been ${isEditing ? "updated" : "added"} successfully.`,
      });
      setLocation("/clients");
    },
    onError: () => {
      toast({
        title: "Error",
        description: `Failed to ${isEditing ? "update" : "create"} client. Please try again.`,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveClientMutation.mutate(formData);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/clients">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-semibold">{isEditing ? "Edit" : "New"} Client</h1>
          <p className="text-muted-foreground">{isEditing ? "Update client information" : "Add a new client to your system"}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Client Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Contact Name *</Label>
                <Input
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="John Doe"
                  required
                  data-testid="input-client-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="company">Company Name</Label>
                <Input
                  id="company"
                  name="company"
                  value={formData.company || ""}
                  onChange={handleChange}
                  placeholder="Acme Corporation"
                  data-testid="input-company-name"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="contact@acme.com"
                  required
                  data-testid="input-email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  name="phone"
                  value={formData.phone || ""}
                  onChange={handleChange}
                  placeholder="+1 (555) 123-4567"
                  data-testid="input-phone"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="gstNumber">GST / VAT Number</Label>
              <Input
                id="gstNumber"
                name="gstNumber"
                value={formData.gstNumber || ""}
                onChange={handleChange}
                placeholder="GST123456789"
                data-testid="input-gst-number"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="billingAddress">Billing Address</Label>
              <Textarea
                id="billingAddress"
                name="billingAddress"
                value={formData.billingAddress || ""}
                onChange={handleChange}
                placeholder="123 Main Street"
                rows={2}
                data-testid="input-billing-address"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="shippingAddress">Shipping Address</Label>
              <Textarea
                id="shippingAddress"
                name="shippingAddress"
                value={formData.shippingAddress || ""}
                onChange={handleChange}
                placeholder="123 Main Street"
                rows={2}
                data-testid="input-shipping-address"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  name="city"
                  value={formData.city || ""}
                  onChange={handleChange}
                  placeholder="New York"
                  data-testid="input-city"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="state">State / Province</Label>
                <Input
                  id="state"
                  name="state"
                  value={formData.state || ""}
                  onChange={handleChange}
                  placeholder="NY"
                  data-testid="input-state"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="zipCode">ZIP / Postal Code</Label>
                <Input
                  id="zipCode"
                  name="zipCode"
                  value={formData.zipCode || ""}
                  onChange={handleChange}
                  placeholder="10001"
                  data-testid="input-zip-code"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="country">Country</Label>
                <Input
                  id="country"
                  name="country"
                  value={formData.country || ""}
                  onChange={handleChange}
                  placeholder="United States"
                  data-testid="input-country"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="website">Website</Label>
              <Input
                id="website"
                name="website"
                type="url"
                value={formData.website || ""}
                onChange={handleChange}
                placeholder="https://www.example.com"
                data-testid="input-website"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                name="notes"
                value={formData.notes || ""}
                onChange={handleChange}
                placeholder="Additional notes about the client..."
                rows={3}
                data-testid="input-notes"
              />
            </div>

            <div className="flex justify-end gap-3 pt-6 border-t">
              <Link href="/clients">
                <Button variant="outline" type="button" data-testid="button-cancel">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={saveClientMutation.isPending} data-testid="button-submit">
                {saveClientMutation.isPending ? (isEditing ? "Updating..." : "Creating...") : (isEditing ? "Update Client" : "Create Client")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
