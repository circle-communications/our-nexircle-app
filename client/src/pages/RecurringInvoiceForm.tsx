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
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertRecurringInvoiceSchema, type InsertRecurringInvoice, type RecurringInvoice } from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation, useRoute } from "wouter";
import { useEffect } from "react";

export default function RecurringInvoiceForm() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [, params] = useRoute("/recurring-invoices/:id");
  const isEdit = !!params?.id && params.id !== "new";

  const { data: recurringInvoice } = useQuery<RecurringInvoice>({
    queryKey: ["/api/recurring-invoices", params?.id],
    queryFn: async () => {
      const response = await fetch(`/api/recurring-invoices/${params?.id}`);
      if (!response.ok) throw new Error("Failed to fetch recurring invoice");
      return response.json();
    },
    enabled: isEdit,
  });

  const form = useForm<InsertRecurringInvoice>({
    resolver: zodResolver(insertRecurringInvoiceSchema),
    defaultValues: {
      clientId: "",
      frequency: "monthly",
      startDate: new Date(),
      nextInvoiceDate: new Date(),
      isActive: true,
      templateData: "{}",
    },
  });

  useEffect(() => {
    if (recurringInvoice) {
      form.reset({
        clientId: recurringInvoice.clientId,
        frequency: recurringInvoice.frequency,
        startDate: recurringInvoice.startDate,
        endDate: recurringInvoice.endDate || undefined,
        nextInvoiceDate: recurringInvoice.nextInvoiceDate,
        isActive: recurringInvoice.isActive,
        templateData: recurringInvoice.templateData,
      });
    }
  }, [recurringInvoice, form]);

  const saveMutation = useMutation({
    mutationFn: async (data: InsertRecurringInvoice) => {
      // Validate JSON template data
      try {
        JSON.parse(data.templateData);
      } catch (e) {
        throw new Error("Invalid JSON in template data");
      }

      // Convert dates to ISO strings
      const payload = {
        ...data,
        startDate: new Date(data.startDate).toISOString(),
        nextInvoiceDate: new Date(data.nextInvoiceDate).toISOString(),
        endDate: data.endDate ? new Date(data.endDate).toISOString() : null,
      };

      const url = isEdit ? `/api/recurring-invoices/${params?.id}` : "/api/recurring-invoices";
      const method = isEdit ? "PUT" : "POST";
      return apiRequest(method, url, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring-invoices"] });
      toast({
        title: "Success",
        description: `Recurring invoice ${isEdit ? "updated" : "created"} successfully`,
      });
      setLocation("/recurring-invoices");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save recurring invoice",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertRecurringInvoice) => {
    saveMutation.mutate(data);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold mb-2">
          {isEdit ? "Edit Recurring Invoice" : "New Recurring Invoice"}
        </h1>
        <p className="text-muted-foreground">
          Set up automatic invoice generation at regular intervals
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Schedule Settings</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="clientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client ID *</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder="Enter client ID"
                          data-testid="input-client-id"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-2">
                  <Label htmlFor="recurringNumber">Recurring Invoice Number</Label>
                  <Input
                    id="recurringNumber"
                    value={isEdit && recurringInvoice ? recurringInvoice.recurringNumber : "Auto-generated (YYYYMMDD-XXX)"}
                    readOnly
                    disabled
                    className="bg-muted"
                    data-testid="input-recurring-number"
                  />
                  {!isEdit && (
                    <p className="text-xs text-muted-foreground">Recurring invoice number will be automatically generated when you save</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="frequency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Frequency *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-frequency">
                            <SelectValue placeholder="Select frequency" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="daily">Daily</SelectItem>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="monthly">Monthly</SelectItem>
                          <SelectItem value="quarterly">Quarterly</SelectItem>
                          <SelectItem value="yearly">Yearly</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="startDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Start Date *</FormLabel>
                      <FormControl>
                        <Input
                          type="datetime-local"
                          {...field}
                          value={field.value ? new Date(field.value).toISOString().slice(0, 16) : ""}
                          onChange={(e) => field.onChange(new Date(e.target.value))}
                          data-testid="input-start-date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="nextInvoiceDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Next Invoice Date *</FormLabel>
                      <FormControl>
                        <Input
                          type="datetime-local"
                          {...field}
                          value={field.value ? new Date(field.value).toISOString().slice(0, 16) : ""}
                          onChange={(e) => field.onChange(new Date(e.target.value))}
                          data-testid="input-next-invoice-date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="endDate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>End Date (Optional)</FormLabel>
                      <FormControl>
                        <Input
                          type="datetime-local"
                          {...field}
                          value={field.value ? new Date(field.value).toISOString().slice(0, 16) : ""}
                          onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : null)}
                          data-testid="input-end-date"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="isActive"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select
                      onValueChange={(value) => field.onChange(value === "active")}
                      value={field.value ? "active" : "paused"}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-status">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="paused">Paused</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Invoice Template Data</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                Configure the invoice template as JSON. This data will be used to create invoices automatically.
              </p>
              <FormField
                control={form.control}
                name="templateData"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Template Data (JSON)</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        rows={10}
                        placeholder='{"items": [], "notes": "Thank you for your business"}'
                        data-testid="input-template-data"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setLocation("/recurring-invoices")}
              data-testid="button-cancel"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saveMutation.isPending}
              data-testid="button-save"
            >
              {saveMutation.isPending ? "Saving..." : isEdit ? "Update" : "Create"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
