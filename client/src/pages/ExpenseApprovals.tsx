import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { CheckCircle, XCircle, Clock, Eye, Settings, AlertTriangle, Plus, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { getCurrencySymbol } from "@/lib/currency";
import { format } from "date-fns";

interface Expense {
  id: string;
  category: string;
  vendor: string | null;
  amount: string;
  expenseDate: string;
  description: string | null;
  approvalStatus: string | null;
  submittedBy: string | null;
  submittedAt: string | null;
}

interface ExpenseApproval {
  id: string;
  expenseId: string;
  approverUserId: string;
  approvalLevel: number;
  status: string;
  comments: string | null;
  approvedAt: string | null;
}

interface PendingApproval {
  expense: Expense;
  approval: ExpenseApproval;
}

interface ApprovalRule {
  id: string;
  ruleName: string;
  minAmount: string;
  maxAmount: string | null;
  approverRole: string;
  approvalLevel: number;
  isActive: boolean;
}

export default function ExpenseApprovals() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [selectedTab, setSelectedTab] = useState("pending");
  const [isActionDialogOpen, setIsActionDialogOpen] = useState(false);
  const [isRuleDialogOpen, setIsRuleDialogOpen] = useState(false);
  const [selectedApproval, setSelectedApproval] = useState<PendingApproval | null>(null);
  const [actionType, setActionType] = useState<"approve" | "reject" | null>(null);
  const [comments, setComments] = useState("");
  const [editingRule, setEditingRule] = useState<ApprovalRule | null>(null);
  const [ruleFormData, setRuleFormData] = useState({
    ruleName: "",
    minAmount: "0",
    maxAmount: "",
    approverRole: "manager",
    approvalLevel: 1,
    isActive: true,
  });

  const { data: pendingApprovals = [], isLoading: loadingPending } = useQuery<PendingApproval[]>({
    queryKey: ["/api/expense-approvals/pending"],
  });

  const { data: approvalRules = [], isLoading: loadingRules } = useQuery<ApprovalRule[]>({
    queryKey: ["/api/expense-approval-rules"],
  });

  const { data: companySettings } = useQuery({
    queryKey: ["/api/company-settings"],
  });

  const currencySymbol = getCurrencySymbol((companySettings as any)?.currency || "USD");

  const approveMutation = useMutation({
    mutationFn: async ({ id, comments }: { id: string; comments?: string }) => {
      const response = await apiRequest("POST", `/api/expenses/${id}/approve`, { comments });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expense-approvals/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      setIsActionDialogOpen(false);
      setSelectedApproval(null);
      setComments("");
      toast({ title: "Success", description: "Expense approved successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to approve expense", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, comments }: { id: string; comments: string }) => {
      const response = await apiRequest("POST", `/api/expenses/${id}/reject`, { comments });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expense-approvals/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/expenses"] });
      setIsActionDialogOpen(false);
      setSelectedApproval(null);
      setComments("");
      toast({ title: "Success", description: "Expense rejected" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to reject expense", variant: "destructive" });
    },
  });

  const createRuleMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/expense-approval-rules", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expense-approval-rules"] });
      setIsRuleDialogOpen(false);
      resetRuleForm();
      toast({ title: "Success", description: "Approval rule created" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create approval rule", variant: "destructive" });
    },
  });

  const updateRuleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiRequest("PUT", `/api/expense-approval-rules/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expense-approval-rules"] });
      setIsRuleDialogOpen(false);
      setEditingRule(null);
      resetRuleForm();
      toast({ title: "Success", description: "Approval rule updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update approval rule", variant: "destructive" });
    },
  });

  const deleteRuleMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/expense-approval-rules/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/expense-approval-rules"] });
      toast({ title: "Success", description: "Approval rule deleted" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete approval rule", variant: "destructive" });
    },
  });

  const resetRuleForm = () => {
    setRuleFormData({
      ruleName: "",
      minAmount: "0",
      maxAmount: "",
      approverRole: "manager",
      approvalLevel: 1,
      isActive: true,
    });
  };

  const openApprovalAction = (item: PendingApproval, action: "approve" | "reject") => {
    setSelectedApproval(item);
    setActionType(action);
    setComments("");
    setIsActionDialogOpen(true);
  };

  const openEditRule = (rule: ApprovalRule) => {
    setEditingRule(rule);
    setRuleFormData({
      ruleName: rule.ruleName,
      minAmount: rule.minAmount,
      maxAmount: rule.maxAmount || "",
      approverRole: rule.approverRole,
      approvalLevel: rule.approvalLevel,
      isActive: rule.isActive,
    });
    setIsRuleDialogOpen(true);
  };

  const handleAction = () => {
    if (!selectedApproval) return;
    if (actionType === "approve") {
      approveMutation.mutate({ id: selectedApproval.expense.id, comments });
    } else if (actionType === "reject") {
      if (!comments.trim()) {
        toast({ title: "Error", description: "Please provide a reason for rejection", variant: "destructive" });
        return;
      }
      rejectMutation.mutate({ id: selectedApproval.expense.id, comments });
    }
  };

  const handleRuleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      ...ruleFormData,
      maxAmount: ruleFormData.maxAmount || null,
    };
    if (editingRule) {
      updateRuleMutation.mutate({ id: editingRule.id, data });
    } else {
      createRuleMutation.mutate(data);
    }
  };

  const totalPendingAmount = pendingApprovals.reduce((sum, p) => sum + parseFloat(p.expense.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-8">
        <div className="flex-1">
          <h1 className="text-2xl md:text-4xl font-bold tracking-tight mb-2" data-testid="text-module-title">
            Expense Approvals
          </h1>
          <p className="text-base text-muted-foreground" data-testid="text-module-description">
            Manage expense approvals and configure approval workflows
          </p>
        </div>
      </div>

      <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-500/10 rounded-lg">
                <Clock className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Pending Approvals</p>
                <p className="text-2xl font-bold">{pendingApprovals.length}</p>
                <p className="text-xs text-muted-foreground">Awaiting your action</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-lg">
                <Settings className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Rules</p>
                <p className="text-2xl font-bold">{approvalRules.filter(r => r.isActive).length}</p>
                <p className="text-xs text-muted-foreground">Approval rules configured</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-destructive/10 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Pending Amount</p>
                <p className="text-2xl font-bold">{currencySymbol}{totalPendingAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                <p className="text-xs text-muted-foreground">Awaiting approval</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="pending" data-testid="tab-pending">
            Pending Approvals
            {pendingApprovals.length > 0 && (
              <Badge variant="destructive" className="ml-2">{pendingApprovals.length}</Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="rules" data-testid="tab-rules">Approval Rules</TabsTrigger>
        </TabsList>

        <TabsContent value="pending" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Expenses Awaiting Approval</CardTitle>
              <CardDescription>Review and approve or reject submitted expenses</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingPending ? (
                <div className="space-y-2">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : pendingApprovals.length === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No pending approvals</h3>
                  <p className="text-muted-foreground">All expenses have been reviewed. Great job!</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Vendor</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Level</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingApprovals.map((item) => (
                      <TableRow key={item.approval.id}>
                        <TableCell>{format(new Date(item.expense.expenseDate), "MMM d, yyyy")}</TableCell>
                        <TableCell>{item.expense.category}</TableCell>
                        <TableCell>{item.expense.vendor || "-"}</TableCell>
                        <TableCell>
                          <span className="font-medium">
                            {currencySymbol}{parseFloat(item.expense.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">Level {item.approval.approvalLevel}</Badge>
                        </TableCell>
                        <TableCell>
                          {item.expense.submittedAt ? 
                            format(new Date(item.expense.submittedAt), "MMM d, yyyy HH:mm") : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              onClick={() => setLocation(`/expenses/${item.expense.id}`)}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button 
                              size="sm" 
                              onClick={() => openApprovalAction(item, "approve")}
                            >
                              <CheckCircle className="w-4 h-4 mr-1" />
                              Approve
                            </Button>
                            <Button 
                              size="sm" 
                              variant="destructive"
                              onClick={() => openApprovalAction(item, "reject")}
                            >
                              <XCircle className="w-4 h-4 mr-1" />
                              Reject
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rules" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Approval Rules</CardTitle>
                <CardDescription>Configure multi-level approval workflows based on expense amounts</CardDescription>
              </div>
              <Button
                onClick={() => {
                  setEditingRule(null);
                  resetRuleForm();
                  setIsRuleDialogOpen(true);
                }}
                data-testid="button-new-rule"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Rule
              </Button>
            </CardHeader>
            <CardContent>
              {loadingRules ? (
                <div className="space-y-2">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : approvalRules.length === 0 ? (
                <div className="text-center py-12">
                  <Settings className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No approval rules configured</h3>
                  <p className="text-muted-foreground mb-4">Create approval rules to enable expense approval workflows.</p>
                  <Button onClick={() => setIsRuleDialogOpen(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Create Rule
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Rule Name</TableHead>
                      <TableHead>Amount Range</TableHead>
                      <TableHead>Approver</TableHead>
                      <TableHead>Level</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {approvalRules.map((rule) => (
                      <TableRow key={rule.id}>
                        <TableCell className="font-medium">{rule.ruleName}</TableCell>
                        <TableCell>
                          {currencySymbol}{parseFloat(rule.minAmount).toLocaleString()}
                          {rule.maxAmount ? ` - ${currencySymbol}${parseFloat(rule.maxAmount).toLocaleString()}` : "+"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="capitalize">
                            {rule.approverRole}
                          </Badge>
                        </TableCell>
                        <TableCell>Level {rule.approvalLevel}</TableCell>
                        <TableCell>
                          <Badge variant={rule.isActive ? "default" : "secondary"}>
                            {rule.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button size="icon" variant="ghost" onClick={() => openEditRule(rule)}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button 
                              size="icon" 
                              variant="ghost" 
                              onClick={() => {
                                if (confirm("Are you sure you want to delete this approval rule?")) {
                                  deleteRuleMutation.mutate(rule.id);
                                }
                              }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isActionDialogOpen} onOpenChange={setIsActionDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {actionType === "approve" ? "Approve Expense" : "Reject Expense"}
            </DialogTitle>
            <DialogDescription>
              {actionType === "approve" 
                ? "Confirm approval of this expense" 
                : "Provide a reason for rejecting this expense"
              }
            </DialogDescription>
          </DialogHeader>

          {selectedApproval && (
            <div className="space-y-4">
              <Card>
                <CardContent className="pt-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Category</span>
                    <span className="font-medium">{selectedApproval.expense.category}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Vendor</span>
                    <span className="font-medium">{selectedApproval.expense.vendor || "-"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Amount</span>
                    <span className="font-medium text-primary">
                      {currencySymbol}{parseFloat(selectedApproval.expense.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Date</span>
                    <span>{format(new Date(selectedApproval.expense.expenseDate), "MMM d, yyyy")}</span>
                  </div>
                  {selectedApproval.expense.description && (
                    <>
                      <Separator />
                      <div>
                        <span className="text-muted-foreground text-sm">Description</span>
                        <p className="text-sm mt-1">{selectedApproval.expense.description}</p>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              <div className="space-y-2">
                <Label htmlFor="comments">
                  {actionType === "reject" ? "Reason for Rejection *" : "Comments (Optional)"}
                </Label>
                <Textarea
                  id="comments"
                  value={comments}
                  onChange={(e) => setComments(e.target.value)}
                  placeholder={actionType === "reject" 
                    ? "Please provide a reason for rejection..." 
                    : "Add any comments..."
                  }
                  rows={3}
                  required={actionType === "reject"}
                  data-testid="input-approval-comments"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsActionDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={actionType === "reject" ? "destructive" : "default"}
              onClick={handleAction}
              disabled={approveMutation.isPending || rejectMutation.isPending}
              data-testid="button-confirm-action"
            >
              {approveMutation.isPending || rejectMutation.isPending
                ? "Processing..."
                : actionType === "approve" ? "Approve" : "Reject"
              }
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isRuleDialogOpen} onOpenChange={setIsRuleDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingRule ? "Edit Approval Rule" : "New Approval Rule"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRuleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="ruleName">Rule Name *</Label>
              <Input
                id="ruleName"
                value={ruleFormData.ruleName}
                onChange={(e) => setRuleFormData({ ...ruleFormData, ruleName: e.target.value })}
                placeholder="e.g., Manager Approval for Medium Expenses"
                required
                data-testid="input-rule-name"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="minAmount">Minimum Amount *</Label>
                <Input
                  id="minAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={ruleFormData.minAmount}
                  onChange={(e) => setRuleFormData({ ...ruleFormData, minAmount: e.target.value })}
                  required
                  data-testid="input-min-amount"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="maxAmount">Maximum Amount</Label>
                <Input
                  id="maxAmount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={ruleFormData.maxAmount}
                  onChange={(e) => setRuleFormData({ ...ruleFormData, maxAmount: e.target.value })}
                  placeholder="No limit"
                  data-testid="input-max-amount"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="approverRole">Approver Role *</Label>
                <Select
                  value={ruleFormData.approverRole}
                  onValueChange={(value) => setRuleFormData({ ...ruleFormData, approverRole: value })}
                >
                  <SelectTrigger data-testid="select-approver-role">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="manager">Manager</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="finance">Finance</SelectItem>
                    <SelectItem value="director">Director</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="approvalLevel">Approval Level *</Label>
                <Select
                  value={ruleFormData.approvalLevel.toString()}
                  onValueChange={(value) => setRuleFormData({ ...ruleFormData, approvalLevel: parseInt(value) })}
                >
                  <SelectTrigger data-testid="select-approval-level">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Level 1 (First)</SelectItem>
                    <SelectItem value="2">Level 2</SelectItem>
                    <SelectItem value="3">Level 3</SelectItem>
                    <SelectItem value="4">Level 4 (Final)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div className="space-y-0.5">
                <Label htmlFor="ruleIsActive">Active</Label>
                <p className="text-sm text-muted-foreground">Enable this approval rule</p>
              </div>
              <Switch
                id="ruleIsActive"
                checked={ruleFormData.isActive}
                onCheckedChange={(checked) => setRuleFormData({ ...ruleFormData, isActive: checked })}
                data-testid="switch-rule-active"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsRuleDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createRuleMutation.isPending || updateRuleMutation.isPending} data-testid="button-save-rule">
                {createRuleMutation.isPending || updateRuleMutation.isPending ? "Saving..." : "Save Rule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
