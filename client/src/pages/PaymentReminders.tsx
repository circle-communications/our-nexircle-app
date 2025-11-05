import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Plus, Trash2, Mail, MessageSquare, Info, Settings as SettingsIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface PaymentReminderRule {
  id: string;
  ruleName: string;
  reminderTiming: "before_due" | "on_due" | "after_due";
  daysOffset: number;
  sendEmail: boolean;
  sendWhatsapp: boolean;
  emailTemplate?: string;
  whatsappTemplate?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function PaymentReminders() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<PaymentReminderRule | null>(null);

  const [formData, setFormData] = useState<{
    ruleName: string;
    reminderTiming: "before_due" | "on_due" | "after_due";
    daysOffset: number;
    sendEmail: boolean;
    sendWhatsapp: boolean;
    emailTemplate: string;
    whatsappTemplate: string;
    isActive: boolean;
  }>({
    ruleName: "",
    reminderTiming: "before_due",
    daysOffset: 3,
    sendEmail: true,
    sendWhatsapp: false,
    emailTemplate: "Dear {{clientName}},\n\nThis is a friendly reminder that invoice {{invoiceNumber}} for {{total}} is due {{dueDate}}.\n\nPlease let us know if you have any questions.\n\nBest regards",
    whatsappTemplate: "Hi {{clientName}}, reminder: Invoice {{invoiceNumber}} ({{total}}) is due {{dueDate}}.",
    isActive: true,
  });

  const { data: rules = [], isLoading } = useQuery<PaymentReminderRule[]>({
    queryKey: ["/api/payment-reminder-rules"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const response = await apiRequest("POST", "/api/payment-reminder-rules", data);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-reminder-rules"] });
      toast({ title: "Success", description: "Payment reminder rule created successfully." });
      resetForm();
      setDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to create reminder rule", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: typeof formData }) => {
      const response = await apiRequest("PUT", `/api/payment-reminder-rules/${id}`, data);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-reminder-rules"] });
      toast({ title: "Success", description: "Payment reminder rule updated successfully." });
      resetForm();
      setDialogOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to update reminder rule", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/payment-reminder-rules/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-reminder-rules"] });
      toast({ title: "Success", description: "Payment reminder rule deleted successfully." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to delete reminder rule", variant: "destructive" });
    },
  });

  const resetForm = () => {
    setFormData({
      ruleName: "",
      reminderTiming: "before_due",
      daysOffset: 3,
      sendEmail: true,
      sendWhatsapp: false,
      emailTemplate: "Dear {{clientName}},\n\nThis is a friendly reminder that invoice {{invoiceNumber}} for {{total}} is due {{dueDate}}.\n\nPlease let us know if you have any questions.\n\nBest regards",
      whatsappTemplate: "Hi {{clientName}}, reminder: Invoice {{invoiceNumber}} ({{total}}) is due {{dueDate}}.",
      isActive: true,
    });
    setEditingRule(null);
  };

  const handleEdit = (rule: PaymentReminderRule) => {
    setEditingRule(rule);
    setFormData({
      ruleName: rule.ruleName,
      reminderTiming: rule.reminderTiming,
      daysOffset: rule.daysOffset,
      sendEmail: rule.sendEmail,
      sendWhatsapp: rule.sendWhatsapp,
      emailTemplate: rule.emailTemplate || "",
      whatsappTemplate: rule.whatsappTemplate || "",
      isActive: rule.isActive,
    });
    setDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingRule) {
      updateMutation.mutate({ id: editingRule.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const getTimingLabel = (timing: string, offset: number) => {
    if (timing === "before_due") return `${offset} day${offset !== 1 ? 's' : ''} before due`;
    if (timing === "on_due") return "On due date";
    if (timing === "after_due") return `${offset} day${offset !== 1 ? 's' : ''} after due`;
    return timing;
  };

  return (
    <div className="flex-1 overflow-auto">
      <div className="container mx-auto p-6 max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold" data-testid="heading-payment-reminders">Payment Reminders</h1>
            <p className="text-muted-foreground mt-1">Configure automated payment reminder rules for invoices</p>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-reminder-rule">
                <Plus className="w-4 h-4 mr-2" />
                Create Rule
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editingRule ? "Edit Reminder Rule" : "Create Reminder Rule"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="ruleName">Rule Name</Label>
                  <Input
                    id="ruleName"
                    value={formData.ruleName}
                    onChange={(e) => setFormData({ ...formData, ruleName: e.target.value })}
                    placeholder="e.g., 3 Days Before Due"
                    required
                    data-testid="input-rule-name"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="reminderTiming">Reminder Timing</Label>
                    <Select
                      value={formData.reminderTiming}
                      onValueChange={(value: any) => setFormData({ ...formData, reminderTiming: value })}
                    >
                      <SelectTrigger data-testid="select-reminder-timing">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="before_due" data-testid="option-before-due">Before Due Date</SelectItem>
                        <SelectItem value="on_due" data-testid="option-on-due">On Due Date</SelectItem>
                        <SelectItem value="after_due" data-testid="option-after-due">After Due Date</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="daysOffset">Days Offset</Label>
                    <Input
                      id="daysOffset"
                      type="number"
                      min="0"
                      value={formData.daysOffset}
                      onChange={(e) => setFormData({ ...formData, daysOffset: parseInt(e.target.value) || 0 })}
                      required
                      data-testid="input-days-offset"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      {formData.reminderTiming === "on_due" ? "Offset ignored for 'On Due Date'" : "Number of days"}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <Label>Notification Channels</Label>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.sendEmail}
                        onChange={(e) => setFormData({ ...formData, sendEmail: e.target.checked })}
                        className="rounded"
                        data-testid="checkbox-send-email"
                      />
                      <Mail className="w-4 h-4" />
                      <span>Email</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.sendWhatsapp}
                        onChange={(e) => setFormData({ ...formData, sendWhatsapp: e.target.checked })}
                        className="rounded"
                        data-testid="checkbox-send-whatsapp"
                      />
                      <MessageSquare className="w-4 h-4" />
                      <span>WhatsApp</span>
                    </label>
                  </div>
                </div>

                {formData.sendEmail && (
                  <div>
                    <Label htmlFor="emailTemplate">Email Template</Label>
                    <Textarea
                      id="emailTemplate"
                      value={formData.emailTemplate}
                      onChange={(e) => setFormData({ ...formData, emailTemplate: e.target.value })}
                      rows={5}
                      placeholder="Use {{clientName}}, {{invoiceNumber}}, {{total}}, {{dueDate}}"
                      data-testid="textarea-email-template"
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Available variables: {`{{clientName}}, {{invoiceNumber}}, {{total}}, {{dueDate}}`}
                    </p>
                  </div>
                )}

                {formData.sendWhatsapp && (
                  <div>
                    <Label htmlFor="whatsappTemplate">WhatsApp Template</Label>
                    <Textarea
                      id="whatsappTemplate"
                      value={formData.whatsappTemplate}
                      onChange={(e) => setFormData({ ...formData, whatsappTemplate: e.target.value })}
                      rows={3}
                      placeholder="Use {{clientName}}, {{invoiceNumber}}, {{total}}, {{dueDate}}"
                      data-testid="textarea-whatsapp-template"
                    />
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="rounded"
                    data-testid="checkbox-is-active"
                  />
                  <Label htmlFor="isActive" className="cursor-pointer">Active</Label>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => { setDialogOpen(false); resetForm(); }}
                    data-testid="button-cancel-rule"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={createMutation.isPending || updateMutation.isPending}
                    data-testid="button-submit-rule"
                  >
                    {editingRule ? "Update Rule" : "Create Rule"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>
              Payment reminders are triggered automatically based on your configured rules. Email notifications work out of the box. 
              For WhatsApp integration, see <strong>Settings → Integrations</strong>.
            </span>
            <Button 
              variant="outline" 
              size="sm" 
              className="ml-4"
              onClick={() => window.location.href = '/settings'}
              data-testid="button-go-to-settings"
            >
              <SettingsIcon className="w-4 h-4 mr-2" />
              Setup WhatsApp
            </Button>
          </AlertDescription>
        </Alert>

        {isLoading ? (
          <div className="text-center py-12 text-muted-foreground">Loading reminder rules...</div>
        ) : rules.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">No payment reminder rules configured yet.</p>
              <p className="text-sm text-muted-foreground mt-1">Click "Create Rule" to set up your first automated reminder.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4">
            {rules.map((rule) => (
              <Card key={rule.id} data-testid={`card-reminder-rule-${rule.id}`}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-lg">{rule.ruleName}</CardTitle>
                        {rule.isActive ? (
                          <Badge variant="default" className="text-xs">Active</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-xs">Inactive</Badge>
                        )}
                      </div>
                      <CardDescription>
                        {getTimingLabel(rule.reminderTiming, rule.daysOffset)}
                      </CardDescription>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEdit(rule)}
                        data-testid={`button-edit-rule-${rule.id}`}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (confirm("Are you sure you want to delete this reminder rule?")) {
                            deleteMutation.mutate(rule.id);
                          }
                        }}
                        data-testid={`button-delete-rule-${rule.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">Channels:</span>
                      <div className="flex gap-2">
                        {rule.sendEmail && (
                          <Badge variant="outline" className="flex items-center gap-1">
                            <Mail className="w-3 h-3" />
                            Email
                          </Badge>
                        )}
                        {rule.sendWhatsapp && (
                          <Badge variant="outline" className="flex items-center gap-1">
                            <MessageSquare className="w-3 h-3" />
                            WhatsApp
                          </Badge>
                        )}
                      </div>
                    </div>
                    {rule.emailTemplate && (
                      <div className="pt-2">
                        <p className="font-medium mb-1">Email Preview:</p>
                        <p className="text-muted-foreground text-xs whitespace-pre-line bg-muted p-2 rounded">
                          {rule.emailTemplate.substring(0, 150)}
                          {rule.emailTemplate.length > 150 && "..."}
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
