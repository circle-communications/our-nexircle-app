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
import { AlertCircle, Plus, Trash2, Mail, MessageSquare, Info, ExternalLink } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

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
          <AlertDescription>
            Payment reminders are triggered automatically based on your configured rules. Email notifications work out of the box with no setup required.
          </AlertDescription>
        </Alert>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              WhatsApp Integration Setup
            </CardTitle>
            <CardDescription>
              Enable WhatsApp payment reminders using Meta's official WhatsApp Cloud API (free for most use cases)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="step1">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 1</Badge>
                    <span>Create a Meta Business App</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Go to <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">Meta for Developers <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Sign in with your Facebook account</li>
                    <li>Click <strong>"My Apps"</strong> in the top navigation</li>
                    <li>Click <strong>"Create App"</strong></li>
                    <li>Select <strong>"Business"</strong> as the app type</li>
                    <li>Enter a name for your app and click <strong>"Create App"</strong></li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step2">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 2</Badge>
                    <span>Add WhatsApp Product</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>In your app dashboard, find the <strong>"WhatsApp"</strong> product</li>
                    <li>Click <strong>"Set up"</strong> to add WhatsApp to your app</li>
                    <li>Follow the setup wizard to create a WhatsApp Business Account</li>
                    <li>Add a phone number (you can use Meta's test number initially)</li>
                  </ol>
                  <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Note:</strong> Meta provides a free test phone number for development. You'll need to verify your business and phone number for production use.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step3">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 3</Badge>
                    <span>Get Your Phone Number ID</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>In the WhatsApp section, navigate to <strong>"API Setup"</strong></li>
                    <li>You'll see a section called <strong>"From"</strong> with a phone number</li>
                    <li>The <strong>Phone Number ID</strong> is displayed below the phone number</li>
                    <li>Copy this ID - you'll need it as <code className="bg-muted px-1 py-0.5 rounded text-xs">WHATSAPP_PHONE_NUMBER_ID</code></li>
                  </ol>
                  <div className="bg-muted p-3 rounded text-xs font-mono mt-2">
                    Example: 123456789012345
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step4">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 4</Badge>
                    <span>Generate Permanent Access Token</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>In the same "API Setup" section, find <strong>"Temporary access token"</strong></li>
                    <li>Click <strong>"Generate Token"</strong> to create a temporary token (valid for 24 hours)</li>
                    <li>For production, click <strong>"System Users"</strong> in the left sidebar</li>
                    <li>Create a new system user with admin permissions</li>
                    <li>Generate a permanent token for this system user</li>
                    <li>Select permissions: <strong>whatsapp_business_messaging</strong> and <strong>whatsapp_business_management</strong></li>
                    <li>Copy this token - you'll need it as <code className="bg-muted px-1 py-0.5 rounded text-xs">WHATSAPP_ACCESS_TOKEN</code></li>
                  </ol>
                  <Alert className="mt-3">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Security:</strong> Never share your access token publicly. Store it securely as an environment secret.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step5">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 5</Badge>
                    <span>Configure Environment Variables in Replit</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>In your Replit project, click on the <strong>"Tools"</strong> panel</li>
                    <li>Click on <strong>"Secrets"</strong> (lock icon)</li>
                    <li>Add a new secret with key: <code className="bg-muted px-1 py-0.5 rounded text-xs">WHATSAPP_PHONE_NUMBER_ID</code></li>
                    <li>Paste your Phone Number ID as the value</li>
                    <li>Add another secret with key: <code className="bg-muted px-1 py-0.5 rounded text-xs">WHATSAPP_ACCESS_TOKEN</code></li>
                    <li>Paste your Access Token as the value</li>
                    <li>The app will automatically detect these secrets on restart</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-3 space-y-2">
                    <div className="text-xs font-mono">
                      <div><strong>Key:</strong> WHATSAPP_PHONE_NUMBER_ID</div>
                      <div><strong>Value:</strong> Your Phone Number ID from Step 3</div>
                    </div>
                    <div className="text-xs font-mono">
                      <div><strong>Key:</strong> WHATSAPP_ACCESS_TOKEN</div>
                      <div><strong>Value:</strong> Your Access Token from Step 4</div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step6">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 6</Badge>
                    <span>Test Your Integration</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Create a payment reminder rule with WhatsApp enabled</li>
                    <li>Create a test invoice with a due date that triggers the rule</li>
                    <li>Add your phone number to the test client (use international format: +1234567890)</li>
                    <li>Wait for the scheduled reminder or manually trigger it</li>
                    <li>You should receive a WhatsApp message</li>
                  </ol>
                  <Alert className="mt-3">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Tip:</strong> During development with Meta's test number, you can only send messages to numbers you've added in the WhatsApp Business account settings.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <div className="mt-6 p-4 bg-muted rounded-lg space-y-2">
              <h4 className="font-medium text-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Need Help?
              </h4>
              <ul className="text-xs space-y-1 text-muted-foreground">
                <li>• <a href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Official WhatsApp Cloud API Documentation</a></li>
                <li>• <a href="https://developers.facebook.com/docs/whatsapp/cloud-api/overview" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">WhatsApp Cloud API Overview</a></li>
                <li>• <a href="https://business.facebook.com/wa/manage/phone-numbers/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Manage WhatsApp Phone Numbers</a></li>
              </ul>
            </div>
          </CardContent>
        </Card>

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
