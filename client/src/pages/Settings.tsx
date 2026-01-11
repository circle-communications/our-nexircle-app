import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Building2, CreditCard, Bell, Users, FileText, CheckCircle2, XCircle, Loader2, MessageSquare, Info, ExternalLink, AlertCircle, Clock, Plus, Trash2, Mail, Palette, User, Edit, ZoomIn, X, BarChart3, Check } from "lucide-react";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { NotificationSettings } from "@/components/NotificationSettings";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { CompanySettings, Integration, DocumentTemplate, TaxConfiguration, TaxFilingReminder } from "@shared/schema";
import { Calculator, Calendar, FileCheck } from "lucide-react";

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

interface TeamMember {
  id: string;
  name: string;
  email: string;
  username: string;
  status: string;
  role?: string;
}

interface TeamInvitation {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  createdAt: string;
  expiresAt: string;
}

function TeamManagement() {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    name: "",
    email: "",
    role: "user"
  });
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<TeamMember | null>(null);
  const [newRole, setNewRole] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<TeamMember | null>(null);

  // Fetch team members
  const { data: users = [], isLoading: usersLoading } = useQuery<TeamMember[]>({
    queryKey: ["/api/users"],
  });

  // Fetch pending invitations
  const { data: invitations = [], isLoading: invitationsLoading } = useQuery<TeamInvitation[]>({
    queryKey: ["/api/team-invitations"],
  });

  // Send invitation mutation
  const sendInvitationMutation = useMutation({
    mutationFn: async (data: { name: string; email: string; role: string }) => {
      return await apiRequest("POST", "/api/team-invitations", data);
    },
    onSuccess: () => {
      toast({
        title: "Invitation Sent",
        description: "Team member invitation has been sent successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/team-invitations"] });
      setInviteDialogOpen(false);
      setInviteForm({ name: "", email: "", role: "user" });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send invitation",
        variant: "destructive",
      });
    },
  });

  // Delete invitation mutation
  const deleteInvitationMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/team-invitations/${id}`);
    },
    onSuccess: () => {
      toast({
        title: "Invitation Cancelled",
        description: "The invitation has been cancelled successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/team-invitations"] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to cancel invitation",
        variant: "destructive",
      });
    },
  });

  // Update user role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: string }) => {
      return await apiRequest("PATCH", `/api/users/${userId}/role`, { role });
    },
    onSuccess: () => {
      toast({
        title: "Role Updated",
        description: "User role has been updated successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setRoleDialogOpen(false);
      setSelectedUser(null);
      setNewRole("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update role",
        variant: "destructive",
      });
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      return await apiRequest("DELETE", `/api/users/${userId}`);
    },
    onSuccess: () => {
      toast({
        title: "User Deleted",
        description: "User has been deleted successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      setDeleteDialogOpen(false);
      setUserToDelete(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete user",
        variant: "destructive",
      });
    },
  });

  const handleSendInvitation = (e: React.FormEvent) => {
    e.preventDefault();
    sendInvitationMutation.mutate(inviteForm);
  };

  const handleOpenRoleDialog = (user: TeamMember) => {
    setSelectedUser(user);
    setNewRole(user.role || "user");
    setRoleDialogOpen(true);
  };

  const handleUpdateRole = () => {
    if (selectedUser && newRole) {
      updateRoleMutation.mutate({ userId: selectedUser.id, role: newRole });
    }
  };

  const handleOpenDeleteDialog = (user: TeamMember) => {
    setUserToDelete(user);
    setDeleteDialogOpen(true);
  };

  const handleDeleteUser = () => {
    if (userToDelete) {
      deleteUserMutation.mutate(userToDelete.id);
    }
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case "admin":
        return "default";
      case "manager":
        return "secondary";
      default:
        return "outline";
    }
  };

  return (
    <>
      {/* Team Members Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Team Members</CardTitle>
              <CardDescription>Manage your team and their roles</CardDescription>
            </div>
            <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-invite-member">
                  <Users className="w-4 h-4 mr-2" />
                  Invite Member
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Invite Team Member</DialogTitle>
                  <DialogDescription>
                    Send an invitation to join your team
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSendInvitation} className="space-y-4">
                  <div>
                    <Label htmlFor="invite-name">Full Name</Label>
                    <Input
                      id="invite-name"
                      value={inviteForm.name}
                      onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                      placeholder="John Doe"
                      required
                      data-testid="input-invite-name"
                    />
                  </div>
                  <div>
                    <Label htmlFor="invite-email">Email</Label>
                    <Input
                      id="invite-email"
                      type="email"
                      value={inviteForm.email}
                      onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                      placeholder="john@example.com"
                      required
                      data-testid="input-invite-email"
                    />
                  </div>
                  <div>
                    <Label htmlFor="invite-role">Role</Label>
                    <Select
                      value={inviteForm.role}
                      onValueChange={(value) => setInviteForm({ ...inviteForm, role: value })}
                    >
                      <SelectTrigger data-testid="select-invite-role">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Admin - Full access to all features</SelectItem>
                        <SelectItem value="manager">Manager - Manage invoices and clients</SelectItem>
                        <SelectItem value="user">User - View and create invoices</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setInviteDialogOpen(false)}
                      data-testid="button-cancel-invite"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={sendInvitationMutation.isPending}
                      data-testid="button-send-invite"
                    >
                      {sendInvitationMutation.isPending && (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      )}
                      Send Invitation
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {usersLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : users.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No team members yet</p>
          ) : (
            <div className="space-y-3">
              {users.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                  data-testid={`team-member-${user.id}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary font-semibold">
                      {user.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium" data-testid={`text-member-name-${user.id}`}>{user.name}</p>
                      <p className="text-sm text-muted-foreground" data-testid={`text-member-email-${user.id}`}>{user.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={getRoleBadgeVariant(user.role || "user")} data-testid={`badge-member-role-${user.id}`}>
                      {(user.role || "user").charAt(0).toUpperCase() + (user.role || "user").slice(1)}
                    </Badge>
                    {currentUser?.id !== user.id && (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenRoleDialog(user)}
                          data-testid={`button-edit-role-${user.id}`}
                        >
                          <Edit className="w-4 h-4" />
                          <span className="hidden sm:inline ml-2">Edit Role</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleOpenDeleteDialog(user)}
                          data-testid={`button-delete-user-${user.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                          <span className="hidden sm:inline ml-2">Delete</span>
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Invitations Section */}
      <Card>
        <CardHeader>
          <CardTitle>Pending Invitations</CardTitle>
          <CardDescription>Invitations waiting to be accepted</CardDescription>
        </CardHeader>
        <CardContent>
          {invitationsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : invitations.filter(inv => inv.status === "pending").length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No pending invitations</p>
          ) : (
            <div className="space-y-3">
              {invitations
                .filter(inv => inv.status === "pending")
                .map((invitation) => (
                  <div
                    key={invitation.id}
                    className="flex items-center justify-between p-4 border rounded-lg"
                    data-testid={`invitation-${invitation.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex items-center justify-center w-10 h-10 rounded-full bg-muted text-muted-foreground font-semibold">
                        <Mail className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-medium" data-testid={`text-invitation-name-${invitation.id}`}>{invitation.name}</p>
                        <p className="text-sm text-muted-foreground" data-testid={`text-invitation-email-${invitation.id}`}>{invitation.email}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Expires {new Date(invitation.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={getRoleBadgeVariant(invitation.role)} data-testid={`badge-invitation-role-${invitation.id}`}>
                        {invitation.role.charAt(0).toUpperCase() + invitation.role.slice(1)}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteInvitationMutation.mutate(invitation.id)}
                        disabled={deleteInvitationMutation.isPending}
                        data-testid={`button-delete-invitation-${invitation.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Role Information Card */}
      <Card>
        <CardHeader>
          <CardTitle>Role Permissions</CardTitle>
          <CardDescription>What each role can do</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex gap-3">
              <Badge variant="default">Admin</Badge>
              <p className="text-sm text-muted-foreground">
                Full access to all features including team management, settings, and billing
              </p>
            </div>
            <div className="flex gap-3">
              <Badge variant="secondary">Manager</Badge>
              <p className="text-sm text-muted-foreground">
                Manage invoices, estimates, clients, and view reports
              </p>
            </div>
            <div className="flex gap-3">
              <Badge variant="outline">User</Badge>
              <p className="text-sm text-muted-foreground">
                Create and view invoices, manage assigned clients
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Edit Role Dialog */}
      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change User Role</DialogTitle>
            <DialogDescription>
              Update the role for {selectedUser?.name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="role">Select New Role</Label>
              <Select value={newRole} onValueChange={setNewRole}>
                <SelectTrigger data-testid="select-new-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin - Full access to all features</SelectItem>
                  <SelectItem value="manager">Manager - Manage invoices and clients</SelectItem>
                  <SelectItem value="user">User - View and create invoices</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRoleDialogOpen(false)}
              data-testid="button-cancel-role-change"
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateRole}
              disabled={updateRoleMutation.isPending}
              data-testid="button-confirm-role-change"
            >
              {updateRoleMutation.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Update Role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete User Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete {userToDelete?.name}? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              data-testid="button-cancel-delete"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteUser}
              disabled={deleteUserMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteUserMutation.isPending && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              Delete User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function TemplatesManagement() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<DocumentTemplate | null>(null);
  const [templateType, setTemplateType] = useState<"invoice" | "estimate">("invoice");
  
  const [formData, setFormData] = useState({
    name: "",
    templateStyle: "classic",
    primaryColor: "#7c3aed",
    secondaryColor: "#333333",
    accentColor: "#666666",
    fontFamily: "Segoe UI, sans-serif",
    fontSize: 12,
    showLogo: true,
    logoPosition: "left",
    showCompanyInfo: true,
    showQrCode: true,
    headerText: "",
    footerText: "",
    termsAndConditions: "",
    pageMarginTop: 20,
    pageMarginBottom: 20,
    pageMarginLeft: 20,
    pageMarginRight: 20,
  });

  const { data: templates, isLoading } = useQuery<DocumentTemplate[]>({
    queryKey: ["/api/document-templates"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: Partial<DocumentTemplate>) => {
      return await apiRequest("POST", "/api/document-templates", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ description: "Template created successfully" });
      setDialogOpen(false);
      setEditingTemplate(null);
    },
    onError: () => {
      toast({ description: "Failed to create template", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<DocumentTemplate> }) => {
      return await apiRequest("PUT", `/api/document-templates/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ description: "Template updated successfully" });
      setDialogOpen(false);
      setEditingTemplate(null);
    },
    onError: () => {
      toast({ description: "Failed to update template", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/document-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ description: "Template deleted successfully" });
    },
    onError: () => {
      toast({ description: "Failed to delete template", variant: "destructive" });
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("POST", `/api/document-templates/${id}/set-default`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/document-templates"] });
      toast({ description: "Default template updated" });
    },
    onError: () => {
      toast({ description: "Failed to set default template", variant: "destructive" });
    },
  });

  const invoiceTemplates = templates?.filter(t => t.type === "invoice") || [];
  const estimateTemplates = templates?.filter(t => t.type === "estimate") || [];

  const handleCreate = (type: "invoice" | "estimate") => {
    setTemplateType(type);
    setEditingTemplate(null);
    setFormData({
      name: `${type === "invoice" ? "Invoice" : "Estimate"} Template`,
      templateStyle: "classic",
      primaryColor: "#7c3aed",
      secondaryColor: "#333333",
      accentColor: "#666666",
      fontFamily: "Segoe UI, sans-serif",
      fontSize: 12,
      showLogo: true,
      logoPosition: "left",
      showCompanyInfo: true,
      showQrCode: true,
      headerText: "",
      footerText: "",
      termsAndConditions: "",
      pageMarginTop: 20,
      pageMarginBottom: 20,
      pageMarginLeft: 20,
      pageMarginRight: 20,
    });
    setDialogOpen(true);
  };

  const handleEdit = (template: DocumentTemplate) => {
    setEditingTemplate(template);
    setTemplateType(template.type);
    setFormData({
      name: template.name,
      templateStyle: (template as any).templateStyle || "classic",
      primaryColor: template.primaryColor || "#7c3aed",
      secondaryColor: template.secondaryColor || "#333333",
      accentColor: template.accentColor || "#666666",
      fontFamily: template.fontFamily || "Segoe UI, sans-serif",
      fontSize: template.fontSize ?? 12,
      showLogo: template.showLogo ?? true,
      logoPosition: template.logoPosition || "left",
      showCompanyInfo: template.showCompanyInfo ?? true,
      showQrCode: template.showQrCode ?? true,
      headerText: template.headerText || "",
      footerText: template.footerText || "",
      termsAndConditions: template.termsAndConditions || "",
      pageMarginTop: template.pageMarginTop ?? 20,
      pageMarginBottom: template.pageMarginBottom ?? 20,
      pageMarginLeft: template.pageMarginLeft ?? 20,
      pageMarginRight: template.pageMarginRight ?? 20,
    });
    setDialogOpen(true);
  };

  const handleSubmit = () => {
    const parsedFontSize = Number(formData.fontSize);
    const parsedMarginTop = Number(formData.pageMarginTop);
    const parsedMarginBottom = Number(formData.pageMarginBottom);
    const parsedMarginLeft = Number(formData.pageMarginLeft);
    const parsedMarginRight = Number(formData.pageMarginRight);

    const templateData = {
      name: formData.name,
      type: templateType,
      templateStyle: formData.templateStyle,
      primaryColor: formData.primaryColor,
      secondaryColor: formData.secondaryColor,
      accentColor: formData.accentColor,
      fontFamily: formData.fontFamily,
      fontSize: Number.isNaN(parsedFontSize) ? 12 : parsedFontSize,
      showLogo: formData.showLogo,
      logoPosition: formData.logoPosition,
      showCompanyInfo: formData.showCompanyInfo,
      showQrCode: formData.showQrCode,
      headerText: formData.headerText,
      footerText: formData.footerText,
      termsAndConditions: formData.termsAndConditions,
      pageMarginTop: Number.isNaN(parsedMarginTop) ? 20 : parsedMarginTop,
      pageMarginBottom: Number.isNaN(parsedMarginBottom) ? 20 : parsedMarginBottom,
      pageMarginLeft: Number.isNaN(parsedMarginLeft) ? 20 : parsedMarginLeft,
      pageMarginRight: Number.isNaN(parsedMarginRight) ? 20 : parsedMarginRight,
      isDefault: editingTemplate ? editingTemplate.isDefault : false,
    };

    if (editingTemplate) {
      updateMutation.mutate({ id: editingTemplate.id, data: templateData });
    } else {
      createMutation.mutate(templateData);
    }
  };

  return (
    <>
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Templates allow you to customize colors, fonts, and layout of your PDF documents.
          Create multiple templates and set one as default for each document type.
        </AlertDescription>
      </Alert>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invoice Templates</CardTitle>
            <CardDescription>Customize your invoice PDF appearance</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              className="w-full"
              variant="outline"
              onClick={() => handleCreate("invoice")}
              data-testid="button-create-invoice-template"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Invoice Template
            </Button>
            {isLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : invoiceTemplates.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-4">
                No custom templates yet. Using default template.
              </div>
            ) : (
              <div className="space-y-2">
                {invoiceTemplates.map((template) => (
                  <div
                    key={template.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover-elevate"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{template.name}</p>
                        {template.isDefault && (
                          <Badge variant="outline" className="text-xs">Default</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {template.fontFamily} • {template.fontSize}pt
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {!template.isDefault && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDefaultMutation.mutate(template.id)}
                          data-testid={`button-set-default-${template.id}`}
                        >
                          Set Default
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleEdit(template)}
                        data-testid={`button-edit-${template.id}`}
                      >
                        <FileText className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(template.id)}
                        disabled={template.isDefault}
                        data-testid={`button-delete-${template.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Estimate Templates</CardTitle>
            <CardDescription>Customize your estimate PDF appearance</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              className="w-full"
              variant="outline"
              onClick={() => handleCreate("estimate")}
              data-testid="button-create-estimate-template"
            >
              <Plus className="w-4 h-4 mr-2" />
              Create Estimate Template
            </Button>
            {isLoading ? (
              <div className="flex justify-center py-4">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : estimateTemplates.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-4">
                No custom templates yet. Using default template.
              </div>
            ) : (
              <div className="space-y-2">
                {estimateTemplates.map((template) => (
                  <div
                    key={template.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover-elevate"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{template.name}</p>
                        {template.isDefault && (
                          <Badge variant="outline" className="text-xs">Default</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {template.fontFamily} • {template.fontSize}pt
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {!template.isDefault && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDefaultMutation.mutate(template.id)}
                          data-testid={`button-set-default-${template.id}`}
                        >
                          Set Default
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleEdit(template)}
                        data-testid={`button-edit-${template.id}`}
                      >
                        <FileText className="w-4 h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(template.id)}
                        disabled={template.isDefault}
                        data-testid={`button-delete-${template.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Template Customization Options</CardTitle>
          <CardDescription>Available customization features</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-start gap-3">
              <Palette className="w-5 h-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium text-sm">Brand Colors</p>
                <p className="text-xs text-muted-foreground">Primary, secondary, and accent colors</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileText className="w-5 h-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium text-sm">Typography</p>
                <p className="text-xs text-muted-foreground">Font family and size options</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Building2 className="w-5 h-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium text-sm">Logo Position</p>
                <p className="text-xs text-muted-foreground">Left, center, or right alignment</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium text-sm">QR Codes</p>
                <p className="text-xs text-muted-foreground">Show/hide verification QR codes</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileText className="w-5 h-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium text-sm">Header & Footer</p>
                <p className="text-xs text-muted-foreground">Custom text for headers and footers</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileText className="w-5 h-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium text-sm">Page Margins</p>
                <p className="text-xs text-muted-foreground">Adjust spacing around content</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? "Edit Template" : `Create ${templateType === "invoice" ? "Invoice" : "Estimate"} Template`}
            </DialogTitle>
            <DialogDescription>
              Customize colors, fonts, layout and more for your PDF documents
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] pr-4">
            <div className="space-y-6">
              {/* Template Name */}
              <div className="space-y-2">
                <Label htmlFor="template-name">Template Name</Label>
                <Input
                  id="template-name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Professional Invoice"
                  data-testid="input-template-name"
                />
              </div>

              {/* Template Style */}
              <div className="space-y-2">
                <Label>Template Style</Label>
                <Select 
                  value={formData.templateStyle} 
                  onValueChange={(v) => setFormData({...formData, templateStyle: v})}
                >
                  <SelectTrigger data-testid="select-template-style">
                    <SelectValue placeholder="Select a style" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="classic">Classic - Traditional layout with clean lines</SelectItem>
                    <SelectItem value="modern">Modern - Gradient header with bold accents</SelectItem>
                    <SelectItem value="minimalist">Minimalist - Clean and simple design</SelectItem>
                    <SelectItem value="professional">Professional - Corporate look with sidebar</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Choose how your invoice PDF will look</p>
              </div>

              {/* Brand Colors Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4" />
                  <h4 className="font-semibold text-sm">Brand Colors</h4>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor="primary-color">Primary Color</Label>
                    <div className="flex gap-2">
                      <Input
                        id="primary-color"
                        type="color"
                        value={formData.primaryColor}
                        onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                        className="w-16 h-9 p-1 cursor-pointer"
                        data-testid="input-primary-color"
                      />
                      <Input
                        value={formData.primaryColor}
                        onChange={(e) => setFormData({ ...formData, primaryColor: e.target.value })}
                        placeholder="#7c3aed"
                        className="flex-1"
                        data-testid="input-primary-color-text"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="secondary-color">Secondary Color</Label>
                    <div className="flex gap-2">
                      <Input
                        id="secondary-color"
                        type="color"
                        value={formData.secondaryColor}
                        onChange={(e) => setFormData({ ...formData, secondaryColor: e.target.value })}
                        className="w-16 h-9 p-1 cursor-pointer"
                        data-testid="input-secondary-color"
                      />
                      <Input
                        value={formData.secondaryColor}
                        onChange={(e) => setFormData({ ...formData, secondaryColor: e.target.value })}
                        placeholder="#333333"
                        className="flex-1"
                        data-testid="input-secondary-color-text"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="accent-color">Accent Color</Label>
                    <div className="flex gap-2">
                      <Input
                        id="accent-color"
                        type="color"
                        value={formData.accentColor}
                        onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                        className="w-16 h-9 p-1 cursor-pointer"
                        data-testid="input-accent-color"
                      />
                      <Input
                        value={formData.accentColor}
                        onChange={(e) => setFormData({ ...formData, accentColor: e.target.value })}
                        placeholder="#666666"
                        className="flex-1"
                        data-testid="input-accent-color-text"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Typography Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  <h4 className="font-semibold text-sm">Typography</h4>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="font-family">Font Family</Label>
                    <Select
                      value={formData.fontFamily}
                      onValueChange={(value) => setFormData({ ...formData, fontFamily: value })}
                    >
                      <SelectTrigger data-testid="select-font-family">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Segoe UI, sans-serif">Segoe UI</SelectItem>
                        <SelectItem value="Arial, sans-serif">Arial</SelectItem>
                        <SelectItem value="Helvetica, sans-serif">Helvetica</SelectItem>
                        <SelectItem value="Times New Roman, serif">Times New Roman</SelectItem>
                        <SelectItem value="Georgia, serif">Georgia</SelectItem>
                        <SelectItem value="Courier New, monospace">Courier New</SelectItem>
                        <SelectItem value="Verdana, sans-serif">Verdana</SelectItem>
                        <SelectItem value="Tahoma, sans-serif">Tahoma</SelectItem>
                        <SelectItem value="Trebuchet MS, sans-serif">Trebuchet MS</SelectItem>
                        <SelectItem value="Palatino, serif">Palatino</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="font-size">Font Size (pt)</Label>
                    <Input
                      id="font-size"
                      type="number"
                      min="8"
                      max="24"
                      value={formData.fontSize}
                      onChange={(e) => setFormData({ ...formData, fontSize: parseInt(e.target.value) || 12 })}
                      data-testid="input-font-size"
                    />
                  </div>
                </div>
              </div>

              {/* Layout Options Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4" />
                  <h4 className="font-semibold text-sm">Layout Options</h4>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="logo-position">Logo Position</Label>
                    <Select
                      value={formData.logoPosition}
                      onValueChange={(value) => setFormData({ ...formData, logoPosition: value })}
                    >
                      <SelectTrigger data-testid="select-logo-position">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="left">Left</SelectItem>
                        <SelectItem value="center">Center</SelectItem>
                        <SelectItem value="right">Right</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="show-logo">Show Company Logo</Label>
                      <p className="text-xs text-muted-foreground">Display logo on documents</p>
                    </div>
                    <Switch
                      id="show-logo"
                      checked={formData.showLogo}
                      onCheckedChange={(checked) => setFormData({ ...formData, showLogo: checked })}
                      data-testid="switch-show-logo"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="show-company-info">Show Company Information</Label>
                      <p className="text-xs text-muted-foreground">Display address and contact details</p>
                    </div>
                    <Switch
                      id="show-company-info"
                      checked={formData.showCompanyInfo}
                      onCheckedChange={(checked) => setFormData({ ...formData, showCompanyInfo: checked })}
                      data-testid="switch-show-company-info"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label htmlFor="show-qr-code">Show QR Code</Label>
                      <p className="text-xs text-muted-foreground">Display verification QR code</p>
                    </div>
                    <Switch
                      id="show-qr-code"
                      checked={formData.showQrCode}
                      onCheckedChange={(checked) => setFormData({ ...formData, showQrCode: checked })}
                      data-testid="switch-show-qr-code"
                    />
                  </div>
                </div>
              </div>

              {/* Page Margins Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4" />
                  <h4 className="font-semibold text-sm">Page Margins (mm)</h4>
                </div>
                <div className="grid gap-4 grid-cols-2 sm:grid-cols-4">
                  <div className="space-y-2">
                    <Label htmlFor="margin-top">Top</Label>
                    <Input
                      id="margin-top"
                      type="number"
                      min="0"
                      max="50"
                      value={formData.pageMarginTop}
                      onChange={(e) => setFormData({ ...formData, pageMarginTop: parseInt(e.target.value) || 0 })}
                      data-testid="input-margin-top"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="margin-right">Right</Label>
                    <Input
                      id="margin-right"
                      type="number"
                      min="0"
                      max="50"
                      value={formData.pageMarginRight}
                      onChange={(e) => setFormData({ ...formData, pageMarginRight: parseInt(e.target.value) || 0 })}
                      data-testid="input-margin-right"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="margin-bottom">Bottom</Label>
                    <Input
                      id="margin-bottom"
                      type="number"
                      min="0"
                      max="50"
                      value={formData.pageMarginBottom}
                      onChange={(e) => setFormData({ ...formData, pageMarginBottom: parseInt(e.target.value) || 0 })}
                      data-testid="input-margin-bottom"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="margin-left">Left</Label>
                    <Input
                      id="margin-left"
                      type="number"
                      min="0"
                      max="50"
                      value={formData.pageMarginLeft}
                      onChange={(e) => setFormData({ ...formData, pageMarginLeft: parseInt(e.target.value) || 0 })}
                      data-testid="input-margin-left"
                    />
                  </div>
                </div>
              </div>

              {/* Custom Text Section */}
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  <h4 className="font-semibold text-sm">Custom Text</h4>
                </div>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="header-text">Header Text</Label>
                    <Textarea
                      id="header-text"
                      value={formData.headerText}
                      onChange={(e) => setFormData({ ...formData, headerText: e.target.value })}
                      placeholder="Optional header text for top of document"
                      rows={2}
                      data-testid="input-header-text"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="footer-text">Footer Text</Label>
                    <Textarea
                      id="footer-text"
                      value={formData.footerText}
                      onChange={(e) => setFormData({ ...formData, footerText: e.target.value })}
                      placeholder="Optional footer text for bottom of document"
                      rows={2}
                      data-testid="input-footer-text"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="terms">Terms and Conditions</Label>
                    <Textarea
                      id="terms"
                      value={formData.termsAndConditions}
                      onChange={(e) => setFormData({ ...formData, termsAndConditions: e.target.value })}
                      placeholder="Enter terms and conditions"
                      rows={3}
                      data-testid="input-terms"
                    />
                  </div>
                </div>
              </div>
            </div>
          </ScrollArea>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} data-testid="button-cancel-template">
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              data-testid="button-save-template"
            >
              {(createMutation.isPending || updateMutation.isPending) && (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              )}
              {editingTemplate ? "Update Template" : "Create Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

const TAX_REGION_LABELS: Record<string, string> = {
  india_gst: "India GST",
  eu_vat: "EU VAT",
  us_sales_tax: "US Sales Tax",
  uk_vat: "UK VAT",
  australia_gst: "Australia GST",
  canada_gst_hst: "Canada GST/HST",
  custom: "Custom"
};

interface PlanEnforcementData {
  planName: string;
  planId: string | null;
  limits: {
    maxUsers: number;
    maxClients: number;
    maxInvoicesPerMonth: number;
    maxEstimatesPerMonth: number;
    maxItemsTotal: number;
    maxProjectsTotal: number;
    maxRecurringInvoices: number;
    maxIntegrations: number;
    storageGb: number;
  };
  features: Record<string, boolean>;
  usage: {
    currentUsers: number;
    currentClients: number;
    invoicesThisMonth: number;
    estimatesThisMonth: number;
    totalItems: number;
    totalProjects: number;
    activeRecurringInvoices: number;
    activeIntegrations: number;
  };
  canCreate: Record<string, boolean>;
  tier: string;
}

interface SubscriptionStatusData {
  status: string;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  restrictions: Record<string, boolean>;
  planEnforcement?: PlanEnforcementData;
}

interface SubscriptionPaymentData {
  id: string;
  amount: string;
  currency: string;
  status: string;
  gateway: string | null;
  transactionId: string | null;
  failureReason: string | null;
  createdAt: string;
}

interface TenantSubscriptionData {
  id: string | null;
  status: string;
  planId: string | null;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  trialStart: string | null;
  trialEnd: string | null;
  lockedPrice: string | null;
  currency?: string;
}

interface SubscriptionPlanData {
  id: string;
  name: string;
  displayName: string;
  description: string | null;
  tier: string;
  pricingModel: string;
  monthlyPrice: string;
  yearlyPrice: string | null;
  yearlyDiscount: number | null;
  currency: string;
  pricePerUser: string | null;
  includedUsers: number;
  trialDays: number;
  features: Record<string, boolean> | string | null;
  limits: Record<string, number> | string | null;
  supportLevel: string;
  isActive: boolean;
  isPublic: boolean;
  requiresContact: boolean;
  badge: string | null;
  color: string | null;
  sortOrder: number;
}

function BillingSettings() {
  const { toast } = useToast();
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [billingInterval, setBillingInterval] = useState<"month" | "year">("month");
  
  const { data: subscriptionStatus, isLoading: statusLoading } = useQuery<SubscriptionStatusData>({
    queryKey: ["/api/subscription/status"],
  });

  const { data: payments = [], isLoading: paymentsLoading } = useQuery<SubscriptionPaymentData[]>({
    queryKey: ["/api/subscription/payments"],
  });

  const { data: subscription, isLoading: subscriptionLoading } = useQuery<TenantSubscriptionData>({
    queryKey: ["/api/subscription/current"],
  });

  const { data: plans = [], isLoading: plansLoading } = useQuery<SubscriptionPlanData[]>({
    queryKey: ["/api/subscription-plans"],
  });

  const retryPaymentMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/subscription/retry-payment");
    },
    onSuccess: () => {
      toast({ description: "Payment retry initiated" });
      queryClient.invalidateQueries({ queryKey: ["/api/subscription/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/subscription/payments"] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Payment Failed", 
        description: error.message || "Unable to process payment",
        variant: "destructive" 
      });
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/subscription/reactivate");
    },
    onSuccess: () => {
      toast({ description: "Subscription reactivated successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/subscription/status"] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Reactivation Failed", 
        description: error.message || "Unable to reactivate subscription",
        variant: "destructive" 
      });
    },
  });

  const changePlanMutation = useMutation({
    mutationFn: async (data: { planId: string; billingInterval: string }) => {
      return await apiRequest("POST", "/api/subscription/change-plan", data);
    },
    onSuccess: () => {
      toast({ description: "Plan changed successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/subscription/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/subscription/current"] });
      setSelectedPlanId(null);
    },
    onError: (error: any) => {
      toast({ 
        title: "Plan Change Failed", 
        description: error.message || "Unable to change plan",
        variant: "destructive" 
      });
    },
  });

  const checkoutMutation = useMutation({
    mutationFn: async (data: { planId: string; billingInterval: string }) => {
      const response = await apiRequest("POST", "/api/subscription/checkout", data);
      return response.json();
    },
    onSuccess: (data: { checkoutUrl: string }) => {
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      }
    },
    onError: (error: any) => {
      if (error.code === "STRIPE_NOT_CONFIGURED") {
        toast({ 
          title: "Payment Not Available", 
          description: "Payment processing is not configured. Contact support for assistance.",
          variant: "destructive" 
        });
      } else {
        toast({ 
          title: "Checkout Failed", 
          description: error.message || "Unable to start checkout",
          variant: "destructive" 
        });
      }
    },
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      trial: "secondary",
      active: "default",
      grace_period: "outline",
      past_due: "destructive",
      suspended: "destructive",
      cancelled: "outline",
      expired: "destructive",
      blocked: "destructive",
    };
    return <Badge variant={variants[status] || "secondary"}>{status.replace("_", " ").toUpperCase()}</Badge>;
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "N/A";
    return new Date(dateStr).toLocaleDateString("en-US", { 
      year: "numeric", 
      month: "long", 
      day: "numeric" 
    });
  };

  const formatCurrency = (amount: string, currency: string = "USD") => {
    return new Intl.NumberFormat("en-US", { 
      style: "currency", 
      currency 
    }).format(parseFloat(amount));
  };

  const isLoading = statusLoading || paymentsLoading || subscriptionLoading;
  const status = subscriptionStatus?.status || "active";
  const showRetryPayment = ["grace_period", "past_due"].includes(status);
  const showReactivate = ["cancelled", "expired", "suspended"].includes(status);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Subscription Status
          </CardTitle>
          <CardDescription>
            Your current subscription plan and billing information
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Current Status</p>
                  <div className="flex items-center gap-2">
                    {getStatusBadge(status)}
                  </div>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Current Period</p>
                  <p className="font-medium">
                    {subscription?.currentPeriodStart 
                      ? `${formatDate(subscription.currentPeriodStart)} - ${formatDate(subscription.currentPeriodEnd)}`
                      : "N/A"}
                  </p>
                </div>
                <div className="p-4 border rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">
                    {status === "trial" ? "Trial Ends" : "Subscription Ends"}
                  </p>
                  <p className="font-medium">
                    {status === "trial" 
                      ? formatDate(subscriptionStatus?.trialEndsAt || null)
                      : formatDate(subscriptionStatus?.subscriptionEndsAt || null)}
                  </p>
                </div>
              </div>

              {subscription?.lockedPrice && (
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Monthly Price</p>
                  <p className="text-2xl font-bold">{formatCurrency(subscription.lockedPrice, subscription.currency || "USD")}</p>
                </div>
              )}

              {(showRetryPayment || showReactivate) && (
                <Alert variant={showRetryPayment ? "destructive" : "default"}>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between">
                    <span>
                      {showRetryPayment 
                        ? "Your payment failed. Please update your payment method or retry."
                        : "Your subscription is inactive. Reactivate to restore full access."}
                    </span>
                    <div className="flex gap-2">
                      {showRetryPayment && (
                        <Button 
                          size="sm" 
                          onClick={() => retryPaymentMutation.mutate()}
                          disabled={retryPaymentMutation.isPending}
                          data-testid="button-retry-payment"
                        >
                          {retryPaymentMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                          Retry Payment
                        </Button>
                      )}
                      {showReactivate && (
                        <Button 
                          size="sm" 
                          onClick={() => reactivateMutation.mutate()}
                          disabled={reactivateMutation.isPending}
                          data-testid="button-reactivate"
                        >
                          {reactivateMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                          Reactivate Subscription
                        </Button>
                      )}
                    </div>
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {subscriptionStatus?.planEnforcement && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Usage Overview
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Current usage for your {subscriptionStatus.planEnforcement.planName} plan
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(() => {
                const { limits, usage } = subscriptionStatus.planEnforcement;
                const usageItems = [
                  { label: "Clients", current: usage.currentClients, max: limits.maxClients, key: "clients" },
                  { label: "Invoices This Month", current: usage.invoicesThisMonth, max: limits.maxInvoicesPerMonth, key: "invoices" },
                  { label: "Estimates This Month", current: usage.estimatesThisMonth, max: limits.maxEstimatesPerMonth, key: "estimates" },
                  { label: "Items", current: usage.totalItems, max: limits.maxItemsTotal, key: "items" },
                  { label: "Projects", current: usage.totalProjects, max: limits.maxProjectsTotal, key: "projects" },
                  { label: "Recurring Invoices", current: usage.activeRecurringInvoices, max: limits.maxRecurringInvoices, key: "recurring" },
                  { label: "Team Members", current: usage.currentUsers, max: limits.maxUsers, key: "users" },
                  { label: "Integrations", current: usage.activeIntegrations, max: limits.maxIntegrations, key: "integrations" },
                ];
                
                return usageItems.map(item => {
                  const percentage = item.max === -1 ? 0 : Math.min((item.current / item.max) * 100, 100);
                  const isNearLimit = percentage >= 80 && percentage < 100;
                  const isAtLimit = item.max !== -1 && item.current >= item.max;
                  
                  return (
                    <div 
                      key={item.key} 
                      className="p-3 rounded-md border bg-card"
                      data-testid={`usage-${item.key}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">{item.label}</span>
                        {isAtLimit && (
                          <Badge variant="destructive" className="text-xs">Limit Reached</Badge>
                        )}
                        {isNearLimit && !isAtLimit && (
                          <Badge variant="secondary" className="text-xs">Near Limit</Badge>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold">{item.current}</span>
                        <span className="text-sm text-muted-foreground">
                          / {item.max === -1 ? "Unlimited" : item.max}
                        </span>
                      </div>
                      {item.max !== -1 && (
                        <Progress 
                          value={percentage} 
                          className={`h-1.5 mt-2 ${isAtLimit ? "[&>div]:bg-destructive" : isNearLimit ? "[&>div]:bg-yellow-500" : ""}`}
                        />
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Payment History
          </CardTitle>
          <CardDescription>
            Your recent subscription payments
          </CardDescription>
        </CardHeader>
        <CardContent>
          {paymentsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : payments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No payment history available
            </div>
          ) : (
            <div className="space-y-3">
              {payments.slice(0, 10).map((payment) => (
                <div 
                  key={payment.id} 
                  className="flex items-center justify-between p-3 border rounded-lg"
                  data-testid={`payment-item-${payment.id}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${
                      payment.status === "success" ? "bg-green-500" : 
                      payment.status === "failed" ? "bg-red-500" : "bg-yellow-500"
                    }`} />
                    <div>
                      <p className="font-medium">{formatCurrency(payment.amount, payment.currency)}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(payment.createdAt)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {payment.gateway && (
                      <Badge variant="outline" className="text-xs">{payment.gateway}</Badge>
                    )}
                    <Badge variant={payment.status === "success" ? "default" : "destructive"}>
                      {payment.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Change Subscription Plan
          </CardTitle>
          <CardDescription>
            Upgrade or change your subscription plan to unlock more features
          </CardDescription>
        </CardHeader>
        <CardContent>
          {plansLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : plans.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No subscription plans available
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex justify-center">
                <div className="inline-flex items-center gap-2 p-1 bg-muted rounded-lg">
                  <Button
                    variant={billingInterval === "month" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setBillingInterval("month")}
                    data-testid="button-monthly"
                  >
                    Monthly
                  </Button>
                  <Button
                    variant={billingInterval === "year" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setBillingInterval("year")}
                    data-testid="button-yearly"
                  >
                    Yearly
                    {plans.some(p => p.yearlyDiscount && p.yearlyDiscount > 0) && (
                      <Badge variant="secondary" className="ml-2">Save up to {Math.max(...plans.map(p => p.yearlyDiscount || 0))}%</Badge>
                    )}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {plans.map((plan) => {
                  const isCurrentPlan = subscription?.planId === plan.id;
                  const price = billingInterval === "year" && plan.yearlyPrice 
                    ? parseFloat(plan.yearlyPrice) / 12 
                    : parseFloat(plan.monthlyPrice);
                  const features = typeof plan.features === "string" 
                    ? JSON.parse(plan.features || "{}") 
                    : plan.features || {};
                  const limits = typeof plan.limits === "string" 
                    ? JSON.parse(plan.limits || "{}") 
                    : plan.limits || {};
                  
                  return (
                    <div 
                      key={plan.id}
                      className={`relative p-6 border rounded-lg ${
                        isCurrentPlan ? "border-primary bg-primary/5" : 
                        selectedPlanId === plan.id ? "border-primary" : ""
                      }`}
                      data-testid={`plan-card-${plan.id}`}
                    >
                      {plan.badge && (
                        <Badge className="absolute -top-2 left-4" variant="default">
                          {plan.badge}
                        </Badge>
                      )}
                      
                      {isCurrentPlan && (
                        <Badge className="absolute -top-2 right-4" variant="secondary">
                          Current Plan
                        </Badge>
                      )}
                      
                      <div className="space-y-4">
                        <div>
                          <h3 className="text-lg font-semibold">{plan.displayName}</h3>
                          {plan.description && (
                            <p className="text-sm text-muted-foreground">{plan.description}</p>
                          )}
                        </div>
                        
                        <div>
                          <span className="text-3xl font-bold">
                            {formatCurrency(price.toString(), plan.currency)}
                          </span>
                          <span className="text-muted-foreground">/month</span>
                          {billingInterval === "year" && plan.yearlyDiscount && plan.yearlyDiscount > 0 && (
                            <p className="text-sm text-green-600">Save {plan.yearlyDiscount}% with yearly billing</p>
                          )}
                        </div>
                        
                        <div className="space-y-2">
                          {limits.maxUsers !== undefined && (
                            <div className="flex items-center gap-2 text-sm">
                              <Check className="w-4 h-4 text-green-500" />
                              <span>{limits.maxUsers === -1 ? "Unlimited" : limits.maxUsers} Users</span>
                            </div>
                          )}
                          {limits.maxInvoices !== undefined && (
                            <div className="flex items-center gap-2 text-sm">
                              <Check className="w-4 h-4 text-green-500" />
                              <span>{limits.maxInvoices === -1 ? "Unlimited" : limits.maxInvoices} Invoices</span>
                            </div>
                          )}
                          {limits.maxClients !== undefined && (
                            <div className="flex items-center gap-2 text-sm">
                              <Check className="w-4 h-4 text-green-500" />
                              <span>{limits.maxClients === -1 ? "Unlimited" : limits.maxClients} Clients</span>
                            </div>
                          )}
                          {limits.maxStorage !== undefined && (
                            <div className="flex items-center gap-2 text-sm">
                              <Check className="w-4 h-4 text-green-500" />
                              <span>{limits.maxStorage === -1 ? "Unlimited" : `${limits.maxStorage} MB`} Storage</span>
                            </div>
                          )}
                          
                          {Object.entries(features).filter(([_, enabled]) => enabled).slice(0, 4).map(([key]) => (
                            <div key={key} className="flex items-center gap-2 text-sm">
                              <Check className="w-4 h-4 text-green-500" />
                              <span>{key.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}</span>
                            </div>
                          ))}
                        </div>
                        
                        <div className="pt-2">
                          <p className="text-xs text-muted-foreground mb-2">
                            Support: {plan.supportLevel.replace("_", " ").replace(/\b\w/g, l => l.toUpperCase())}
                          </p>
                          
                          {plan.requiresContact ? (
                            <Button 
                              variant="outline" 
                              className="w-full"
                              onClick={() => window.open("mailto:sales@nexircle.com", "_blank")}
                              data-testid={`button-contact-${plan.id}`}
                            >
                              Contact Sales
                            </Button>
                          ) : isCurrentPlan ? (
                            <Button variant="outline" className="w-full" disabled>
                              Current Plan
                            </Button>
                          ) : parseFloat(plan.monthlyPrice) > 0 ? (
                            <Button 
                              className="w-full"
                              onClick={() => checkoutMutation.mutate({ planId: plan.id, billingInterval })}
                              disabled={checkoutMutation.isPending || changePlanMutation.isPending}
                              data-testid={`button-upgrade-${plan.id}`}
                            >
                              {checkoutMutation.isPending ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              ) : null}
                              Upgrade Now
                            </Button>
                          ) : (
                            <Button 
                              className="w-full"
                              onClick={() => changePlanMutation.mutate({ planId: plan.id, billingInterval })}
                              disabled={changePlanMutation.isPending}
                              data-testid={`button-select-${plan.id}`}
                            >
                              {changePlanMutation.isPending ? (
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              ) : null}
                              {subscription?.planId ? "Switch to this plan" : "Select Plan"}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TaxComplianceSettings() {
  const { toast } = useToast();
  const [configDialogOpen, setConfigDialogOpen] = useState(false);
  const [reminderDialogOpen, setReminderDialogOpen] = useState(false);
  const [editingConfig, setEditingConfig] = useState<TaxConfiguration | null>(null);
  const [editingReminder, setEditingReminder] = useState<TaxFilingReminder | null>(null);

  const [configFormData, setConfigFormData] = useState({
    name: "",
    taxRegion: "custom" as TaxConfiguration["taxRegion"],
    taxType: "",
    taxRate: "",
    taxNumber: "",
    compoundTax: false,
    applyToShipping: false,
    isDefault: false,
  });

  const [reminderFormData, setReminderFormData] = useState({
    reminderName: "",
    taxType: "",
    filingFrequency: "monthly" as TaxFilingReminder["filingFrequency"],
    nextDueDate: "",
    reminderDaysBefore: "7",
    sendEmail: true,
    sendNotification: true,
    notes: "",
  });

  const { data: taxConfigs = [], isLoading: configsLoading } = useQuery<TaxConfiguration[]>({
    queryKey: ["/api/tax-configurations"],
  });

  const { data: reminders = [], isLoading: remindersLoading } = useQuery<TaxFilingReminder[]>({
    queryKey: ["/api/tax-filing-reminders"],
  });

  const createConfigMutation = useMutation({
    mutationFn: async (data: Partial<TaxConfiguration>) => {
      return await apiRequest("POST", "/api/tax-configurations", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-configurations"] });
      toast({ description: "Tax configuration created successfully" });
      setConfigDialogOpen(false);
      resetConfigForm();
    },
    onError: () => {
      toast({ description: "Failed to create tax configuration", variant: "destructive" });
    },
  });

  const updateConfigMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<TaxConfiguration> }) => {
      return await apiRequest("PATCH", `/api/tax-configurations/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-configurations"] });
      toast({ description: "Tax configuration updated successfully" });
      setConfigDialogOpen(false);
      resetConfigForm();
    },
    onError: () => {
      toast({ description: "Failed to update tax configuration", variant: "destructive" });
    },
  });

  const deleteConfigMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/tax-configurations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-configurations"] });
      toast({ description: "Tax configuration deleted" });
    },
    onError: () => {
      toast({ description: "Failed to delete tax configuration", variant: "destructive" });
    },
  });

  const setDefaultConfigMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("POST", `/api/tax-configurations/${id}/set-default`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-configurations"] });
      toast({ description: "Default tax configuration updated" });
    },
    onError: () => {
      toast({ description: "Failed to set default configuration", variant: "destructive" });
    },
  });

  const createReminderMutation = useMutation({
    mutationFn: async (data: Partial<TaxFilingReminder>) => {
      return await apiRequest("POST", "/api/tax-filing-reminders", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-filing-reminders"] });
      toast({ description: "Filing reminder created successfully" });
      setReminderDialogOpen(false);
      resetReminderForm();
    },
    onError: () => {
      toast({ description: "Failed to create filing reminder", variant: "destructive" });
    },
  });

  const updateReminderMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<TaxFilingReminder> }) => {
      return await apiRequest("PATCH", `/api/tax-filing-reminders/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-filing-reminders"] });
      toast({ description: "Filing reminder updated successfully" });
      setReminderDialogOpen(false);
      resetReminderForm();
    },
    onError: () => {
      toast({ description: "Failed to update filing reminder", variant: "destructive" });
    },
  });

  const deleteReminderMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/tax-filing-reminders/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-filing-reminders"] });
      toast({ description: "Filing reminder deleted" });
    },
    onError: () => {
      toast({ description: "Failed to delete filing reminder", variant: "destructive" });
    },
  });

  const completeReminderMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("POST", `/api/tax-filing-reminders/${id}/complete`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tax-filing-reminders"] });
      toast({ description: "Filing marked as complete, next due date updated" });
    },
    onError: () => {
      toast({ description: "Failed to complete filing", variant: "destructive" });
    },
  });

  const resetConfigForm = () => {
    setEditingConfig(null);
    setConfigFormData({
      name: "",
      taxRegion: "custom",
      taxType: "",
      taxRate: "",
      taxNumber: "",
      compoundTax: false,
      applyToShipping: false,
      isDefault: false,
    });
  };

  const resetReminderForm = () => {
    setEditingReminder(null);
    setReminderFormData({
      reminderName: "",
      taxType: "",
      filingFrequency: "monthly",
      nextDueDate: "",
      reminderDaysBefore: "7",
      sendEmail: true,
      sendNotification: true,
      notes: "",
    });
  };

  const handleEditConfig = (config: TaxConfiguration) => {
    setEditingConfig(config);
    setConfigFormData({
      name: config.name,
      taxRegion: config.taxRegion,
      taxType: config.taxType || "",
      taxRate: config.taxRate,
      taxNumber: config.taxNumber || "",
      compoundTax: config.compoundTax || false,
      applyToShipping: config.applyToShipping || false,
      isDefault: config.isDefault || false,
    });
    setConfigDialogOpen(true);
  };

  const handleEditReminder = (reminder: TaxFilingReminder) => {
    setEditingReminder(reminder);
    setReminderFormData({
      reminderName: reminder.reminderName,
      taxType: reminder.taxType,
      filingFrequency: reminder.filingFrequency,
      nextDueDate: new Date(reminder.nextDueDate).toISOString().split("T")[0],
      reminderDaysBefore: String(reminder.reminderDaysBefore),
      sendEmail: reminder.sendEmail || false,
      sendNotification: reminder.sendNotification || false,
      notes: reminder.notes || "",
    });
    setReminderDialogOpen(true);
  };

  const handleConfigSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...configFormData,
      taxRate: configFormData.taxRate,
    };
    if (editingConfig) {
      updateConfigMutation.mutate({ id: editingConfig.id, data: payload });
    } else {
      createConfigMutation.mutate(payload);
    }
  };

  const handleReminderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      ...reminderFormData,
      reminderDaysBefore: parseInt(reminderFormData.reminderDaysBefore),
      nextDueDate: new Date(reminderFormData.nextDueDate),
    };
    if (editingReminder) {
      updateReminderMutation.mutate({ id: editingReminder.id, data: payload });
    } else {
      createReminderMutation.mutate(payload);
    }
  };

  const getFrequencyLabel = (freq: string) => {
    const labels: Record<string, string> = {
      monthly: "Monthly",
      quarterly: "Quarterly",
      annually: "Annually",
    };
    return labels[freq] || freq;
  };

  const isOverdue = (dueDate: string | Date) => {
    return new Date(dueDate) < new Date();
  };

  const getDaysUntilDue = (dueDate: string | Date) => {
    const now = new Date();
    const due = new Date(dueDate);
    const diffTime = due.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="w-5 h-5" />
                Tax Configurations
              </CardTitle>
              <CardDescription>
                Set up regional tax rates for automatic calculation on invoices
              </CardDescription>
            </div>
            <Dialog open={configDialogOpen} onOpenChange={(open) => {
              setConfigDialogOpen(open);
              if (!open) resetConfigForm();
            }}>
              <DialogTrigger asChild>
                <Button data-testid="button-add-tax-config">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Tax Configuration
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingConfig ? "Edit Tax Configuration" : "Add Tax Configuration"}</DialogTitle>
                  <DialogDescription>
                    Configure tax rates for a specific region or tax type
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleConfigSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="configName">Configuration Name *</Label>
                    <Input
                      id="configName"
                      value={configFormData.name}
                      onChange={(e) => setConfigFormData({ ...configFormData, name: e.target.value })}
                      placeholder="e.g., Standard GST 18%"
                      required
                      data-testid="input-config-name"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="taxRegion">Tax Region *</Label>
                      <Select
                        value={configFormData.taxRegion}
                        onValueChange={(val) => setConfigFormData({ ...configFormData, taxRegion: val as TaxConfiguration["taxRegion"] })}
                      >
                        <SelectTrigger data-testid="select-tax-region">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(TAX_REGION_LABELS).map(([value, label]) => (
                            <SelectItem key={value} value={value}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="taxType">Tax Type</Label>
                      <Input
                        id="taxType"
                        value={configFormData.taxType}
                        onChange={(e) => setConfigFormData({ ...configFormData, taxType: e.target.value })}
                        placeholder="e.g., CGST, SGST, VAT"
                        data-testid="input-tax-type"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="taxRate">Tax Rate (%) *</Label>
                      <Input
                        id="taxRate"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={configFormData.taxRate}
                        onChange={(e) => setConfigFormData({ ...configFormData, taxRate: e.target.value })}
                        placeholder="18.00"
                        required
                        data-testid="input-tax-rate"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="taxNumber">Tax Registration Number</Label>
                      <Input
                        id="taxNumber"
                        value={configFormData.taxNumber}
                        onChange={(e) => setConfigFormData({ ...configFormData, taxNumber: e.target.value })}
                        placeholder="e.g., GSTIN, VAT No."
                        data-testid="input-tax-number"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="compoundTax">Compound Tax (tax on tax)</Label>
                      <Switch
                        id="compoundTax"
                        checked={configFormData.compoundTax}
                        onCheckedChange={(checked) => setConfigFormData({ ...configFormData, compoundTax: checked })}
                        data-testid="switch-compound-tax"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="applyToShipping">Apply to Shipping</Label>
                      <Switch
                        id="applyToShipping"
                        checked={configFormData.applyToShipping}
                        onCheckedChange={(checked) => setConfigFormData({ ...configFormData, applyToShipping: checked })}
                        data-testid="switch-apply-shipping"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="isDefault">Set as Default</Label>
                      <Switch
                        id="isDefault"
                        checked={configFormData.isDefault}
                        onCheckedChange={(checked) => setConfigFormData({ ...configFormData, isDefault: checked })}
                        data-testid="switch-is-default"
                      />
                    </div>
                  </div>

                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setConfigDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={createConfigMutation.isPending || updateConfigMutation.isPending}
                      data-testid="button-save-config"
                    >
                      {(createConfigMutation.isPending || updateConfigMutation.isPending) && (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      )}
                      {editingConfig ? "Update" : "Create"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {configsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : taxConfigs.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No tax configurations yet. Add one to enable automatic tax calculation.
            </p>
          ) : (
            <div className="space-y-3">
              {taxConfigs.map((config) => (
                <div
                  key={config.id}
                  className="flex items-center justify-between p-4 border rounded-lg"
                  data-testid={`tax-config-${config.id}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 text-primary font-semibold">
                      {config.taxRate}%
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{config.name}</p>
                        {config.isDefault && (
                          <Badge variant="default" className="text-xs">Default</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {TAX_REGION_LABELS[config.taxRegion]} {config.taxType && `• ${config.taxType}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!config.isDefault && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDefaultConfigMutation.mutate(config.id)}
                        disabled={setDefaultConfigMutation.isPending}
                        data-testid={`button-set-default-${config.id}`}
                      >
                        Set Default
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEditConfig(config)}
                      data-testid={`button-edit-config-${config.id}`}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        if (confirm("Delete this tax configuration?")) {
                          deleteConfigMutation.mutate(config.id);
                        }
                      }}
                      disabled={deleteConfigMutation.isPending}
                      data-testid={`button-delete-config-${config.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Tax Filing Reminders
              </CardTitle>
              <CardDescription>
                Get notified before tax filing deadlines
              </CardDescription>
            </div>
            <Dialog open={reminderDialogOpen} onOpenChange={(open) => {
              setReminderDialogOpen(open);
              if (!open) resetReminderForm();
            }}>
              <DialogTrigger asChild>
                <Button data-testid="button-add-reminder">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Filing Reminder
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{editingReminder ? "Edit Filing Reminder" : "Add Filing Reminder"}</DialogTitle>
                  <DialogDescription>
                    Set up a reminder for upcoming tax filing deadlines
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleReminderSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="reminderName">Reminder Name *</Label>
                    <Input
                      id="reminderName"
                      value={reminderFormData.reminderName}
                      onChange={(e) => setReminderFormData({ ...reminderFormData, reminderName: e.target.value })}
                      placeholder="e.g., Q4 GST Filing"
                      required
                      data-testid="input-reminder-name"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="reminderTaxType">Tax Type *</Label>
                      <Input
                        id="reminderTaxType"
                        value={reminderFormData.taxType}
                        onChange={(e) => setReminderFormData({ ...reminderFormData, taxType: e.target.value })}
                        placeholder="e.g., GST, VAT, Sales Tax"
                        required
                        data-testid="input-reminder-tax-type"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="filingFrequency">Filing Frequency *</Label>
                      <Select
                        value={reminderFormData.filingFrequency}
                        onValueChange={(val) => setReminderFormData({ ...reminderFormData, filingFrequency: val as TaxFilingReminder["filingFrequency"] })}
                      >
                        <SelectTrigger data-testid="select-filing-frequency">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="monthly">Monthly</SelectItem>
                          <SelectItem value="quarterly">Quarterly</SelectItem>
                          <SelectItem value="annually">Annually</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="nextDueDate">Next Due Date *</Label>
                      <Input
                        id="nextDueDate"
                        type="date"
                        value={reminderFormData.nextDueDate}
                        onChange={(e) => setReminderFormData({ ...reminderFormData, nextDueDate: e.target.value })}
                        required
                        data-testid="input-next-due-date"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="reminderDaysBefore">Remind Days Before</Label>
                      <Input
                        id="reminderDaysBefore"
                        type="number"
                        min="1"
                        max="90"
                        value={reminderFormData.reminderDaysBefore}
                        onChange={(e) => setReminderFormData({ ...reminderFormData, reminderDaysBefore: e.target.value })}
                        data-testid="input-days-before"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="sendEmail">Send Email Reminder</Label>
                      <Switch
                        id="sendEmail"
                        checked={reminderFormData.sendEmail}
                        onCheckedChange={(checked) => setReminderFormData({ ...reminderFormData, sendEmail: checked })}
                        data-testid="switch-send-email"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="sendNotification">Send Push Notification</Label>
                      <Switch
                        id="sendNotification"
                        checked={reminderFormData.sendNotification}
                        onCheckedChange={(checked) => setReminderFormData({ ...reminderFormData, sendNotification: checked })}
                        data-testid="switch-send-notification"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="reminderNotes">Notes</Label>
                    <Textarea
                      id="reminderNotes"
                      value={reminderFormData.notes}
                      onChange={(e) => setReminderFormData({ ...reminderFormData, notes: e.target.value })}
                      placeholder="Additional notes or instructions"
                      rows={2}
                      data-testid="input-reminder-notes"
                    />
                  </div>

                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setReminderDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={createReminderMutation.isPending || updateReminderMutation.isPending}
                      data-testid="button-save-reminder"
                    >
                      {(createReminderMutation.isPending || updateReminderMutation.isPending) && (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      )}
                      {editingReminder ? "Update" : "Create"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {remindersLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin" />
            </div>
          ) : reminders.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No filing reminders yet. Add one to stay on top of tax deadlines.
            </p>
          ) : (
            <div className="space-y-3">
              {reminders.map((reminder) => {
                const daysUntil = getDaysUntilDue(reminder.nextDueDate);
                const overdue = isOverdue(reminder.nextDueDate);
                return (
                  <div
                    key={reminder.id}
                    className={`flex items-center justify-between p-4 border rounded-lg ${overdue ? "border-destructive/50 bg-destructive/5" : ""}`}
                    data-testid={`filing-reminder-${reminder.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`flex items-center justify-center w-10 h-10 rounded-full ${overdue ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>
                        <FileCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{reminder.reminderName}</p>
                          {overdue ? (
                            <Badge variant="destructive" className="text-xs">Overdue</Badge>
                          ) : daysUntil <= 7 ? (
                            <Badge variant="secondary" className="text-xs">Due Soon</Badge>
                          ) : null}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {reminder.taxType} • {getFrequencyLabel(reminder.filingFrequency)} •
                          Due: {new Date(reminder.nextDueDate).toLocaleDateString()}
                          {!overdue && ` (${daysUntil} days)`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => completeReminderMutation.mutate(reminder.id)}
                        disabled={completeReminderMutation.isPending}
                        data-testid={`button-complete-${reminder.id}`}
                      >
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                        Complete
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditReminder(reminder)}
                        data-testid={`button-edit-reminder-${reminder.id}`}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (confirm("Delete this filing reminder?")) {
                            deleteReminderMutation.mutate(reminder.id);
                          }
                        }}
                        disabled={deleteReminderMutation.isPending}
                        data-testid={`button-delete-reminder-${reminder.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function Settings() {
  const { toast } = useToast();
  const { user, refetch: refetchUser } = useAuth();
  
  const [companyData, setCompanyData] = useState({
    name: "",
    email: "",
    phone: "",
    website: "",
    address: "",
    city: "",
    state: "",
    zipCode: "",
    country: "USA",
    taxId: "",
    logoUrl: "",
    currency: "USD",
  });

  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [logoPreviewOpen, setLogoPreviewOpen] = useState(false);

  // Profile form state
  const [profileData, setProfileData] = useState({
    name: "",
    email: "",
    username: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  // Update profile state when user data loads
  useEffect(() => {
    if (user) {
      setProfileData({
        name: user.name || "",
        email: user.email || "",
        username: user.username || "",
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    }
  }, [user]);

  // Integration dialog state
  const [isIntegrationDialogOpen, setIsIntegrationDialogOpen] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [integrationConfig, setIntegrationConfig] = useState({
    apiKey: "",
    apiSecret: "",
    phoneNumberId: "",
    accessToken: "",
  });

  // Setup guide dialog states
  const [isWhatsAppGuideOpen, setIsWhatsAppGuideOpen] = useState(false);
  const [isStripeGuideOpen, setIsStripeGuideOpen] = useState(false);
  const [isPayPalGuideOpen, setIsPayPalGuideOpen] = useState(false);
  const [isSendGridGuideOpen, setIsSendGridGuideOpen] = useState(false);

  // Fetch company settings
  const { data: settings, isLoading } = useQuery<CompanySettings>({
    queryKey: ["/api/company-settings"],
  });

  // Fetch integrations
  const { data: integrations = [] } = useQuery<Integration[]>({
    queryKey: ["/api/integrations"],
  });

  // Update local state when data is loaded
  useEffect(() => {
    if (settings) {
      setCompanyData({
        name: settings.name || "",
        email: settings.email || "",
        phone: settings.phone || "",
        website: settings.website || "",
        address: settings.address || "",
        city: settings.city || "",
        state: settings.state || "",
        zipCode: settings.zipCode || "",
        country: settings.country || "USA",
        taxId: settings.taxId || "",
        logoUrl: settings.logoUrl || "",
        currency: settings.currency || "USD",
      });
      setLogoPreview(settings.logoUrl || "");
    }
  }, [settings]);

  // Handle logo file selection
  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Mutation to update company settings
  const updateSettingsMutation = useMutation({
    mutationFn: async (data: typeof companyData) => {
      return await apiRequest("PUT", "/api/company-settings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/company-settings"] });
      setLogoFile(null);
      toast({
        title: "Settings saved",
        description: "Your company information has been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update company settings.",
        variant: "destructive",
      });
    },
  });

  // Mutation to update profile
  const updateProfileMutation = useMutation({
    mutationFn: async (data: { name: string; email: string; username: string; currentPassword?: string; newPassword?: string }) => {
      return await apiRequest("PUT", "/api/profile", data);
    },
    onSuccess: () => {
      refetchUser();
      setProfileData(prev => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }));
      toast({
        title: "Profile updated",
        description: "Your profile has been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update profile.",
        variant: "destructive",
      });
    },
  });

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    
    let updatedData = { ...companyData };
    
    // Upload logo if a new file is selected
    if (logoFile) {
      try {
        const formData = new FormData();
        formData.append('file', logoFile);
        
        const response = await fetch('/api/upload-logo', {
          method: 'POST',
          body: formData,
          credentials: 'include',
        });
        
        if (!response.ok) {
          throw new Error('Failed to upload logo');
        }
        
        const { url } = await response.json();
        updatedData.logoUrl = url;
      } catch (error) {
        toast({
          title: "Upload Error",
          description: "Failed to upload logo. Settings saved without logo update.",
          variant: "destructive",
        });
      }
    }
    
    updateSettingsMutation.mutate(updatedData);
  };

  // Handle profile save
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate password fields if changing password
    if (profileData.newPassword || profileData.confirmPassword) {
      if (!profileData.currentPassword) {
        toast({
          title: "Current password required",
          description: "Please enter your current password to change your password.",
          variant: "destructive",
        });
        return;
      }

      if (profileData.newPassword !== profileData.confirmPassword) {
        toast({
          title: "Passwords don't match",
          description: "New password and confirm password must match.",
          variant: "destructive",
        });
        return;
      }

      if (profileData.newPassword.length < 8) {
        toast({
          title: "Password too short",
          description: "New password must be at least 8 characters long.",
          variant: "destructive",
        });
        return;
      }
    }

    const updateData: any = {
      name: profileData.name,
      email: profileData.email,
      username: profileData.username,
    };

    if (profileData.newPassword) {
      updateData.currentPassword = profileData.currentPassword;
      updateData.newPassword = profileData.newPassword;
    }

    updateProfileMutation.mutate(updateData);
  };

  // Mutation to create/update integrations
  const saveIntegrationMutation = useMutation({
    mutationFn: async () => {
      const existingIntegration = integrations?.find(
        (int) => int.provider === selectedProvider
      );

      const integrationData = {
        provider: selectedProvider,
        name: selectedProvider.charAt(0).toUpperCase() + selectedProvider.slice(1),
        status: "active" as const,
        isEnabled: true,
        config: integrationConfig,
      };

      if (existingIntegration) {
        return await apiRequest("PUT", `/api/integrations/${existingIntegration.id}`, integrationData);
      } else {
        return await apiRequest("POST", "/api/integrations", integrationData);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/integrations"] });
      setIsIntegrationDialogOpen(false);
      setIntegrationConfig({ apiKey: "", apiSecret: "", phoneNumberId: "", accessToken: "" });
      toast({
        title: "Integration connected",
        description: `${selectedProvider.charAt(0).toUpperCase() + selectedProvider.slice(1)} has been connected successfully.`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save integration settings.",
        variant: "destructive",
      });
    },
  });

  // Helper function to get integration status
  const getIntegrationStatus = (provider: string) => {
    return integrations?.find((int) => int.provider === provider && int.isEnabled);
  };

  // Handler to open integration dialog
  const handleOpenIntegrationDialog = (provider: string) => {
    setSelectedProvider(provider);
    const existingIntegration = integrations?.find((int) => int.provider === provider);
    if (existingIntegration && existingIntegration.config) {
      const config = typeof existingIntegration.config === 'string' 
        ? JSON.parse(existingIntegration.config) 
        : existingIntegration.config;
      setIntegrationConfig({
        apiKey: config.apiKey || "",
        apiSecret: config.apiSecret || "",
        phoneNumberId: config.phoneNumberId || "",
        accessToken: config.accessToken || "",
      });
    } else {
      setIntegrationConfig({ 
        apiKey: "", 
        apiSecret: "",
        phoneNumberId: "",
        accessToken: "",
      });
    }
    setIsIntegrationDialogOpen(true);
  };

  // Handler to save integration
  const handleSaveIntegration = (e: React.FormEvent) => {
    e.preventDefault();
    saveIntegrationMutation.mutate();
  };

  // Payment Reminders state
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

  const { data: rules = [], isLoading: isLoadingRules } = useQuery<PaymentReminderRule[]>({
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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl md:text-3xl font-semibold mb-2">Settings</h1>
        <p className="text-muted-foreground">Manage your account and application preferences</p>
      </div>

      <Tabs defaultValue="profile" className="space-y-6">
        <ScrollArea className="w-full">
          <TabsList className="w-max min-w-full">
            <TabsTrigger value="profile" data-testid="tab-profile">
              <User className="w-4 h-4 mr-2" />
              Profile
            </TabsTrigger>
            <TabsTrigger value="company" data-testid="tab-company">
              <Building2 className="w-4 h-4 mr-2" />
              Company
            </TabsTrigger>
            <TabsTrigger value="integrations" data-testid="tab-integrations">
              <CreditCard className="w-4 h-4 mr-2" />
              Integrations
            </TabsTrigger>
            <TabsTrigger value="pdf-documents" data-testid="tab-pdf-documents">
              <FileText className="w-4 h-4 mr-2" />
              PDF Documents
            </TabsTrigger>
            <TabsTrigger value="templates" data-testid="tab-templates">
              <Palette className="w-4 h-4 mr-2" />
              Templates
            </TabsTrigger>
            <TabsTrigger value="notifications" data-testid="tab-notifications">
              <Bell className="w-4 h-4 mr-2" />
              Notifications
            </TabsTrigger>
            <TabsTrigger value="team" data-testid="tab-team">
              <Users className="w-4 h-4 mr-2" />
              Team
            </TabsTrigger>
            <TabsTrigger value="payment-reminders" data-testid="tab-payment-reminders">
              <Clock className="w-4 h-4 mr-2" />
              Payment Reminders
            </TabsTrigger>
            <TabsTrigger value="tax-compliance" data-testid="tab-tax-compliance">
              <FileText className="w-4 h-4 mr-2" />
              Tax Compliance
            </TabsTrigger>
            <TabsTrigger value="billing" data-testid="tab-billing">
              <CreditCard className="w-4 h-4 mr-2" />
              Billing
            </TabsTrigger>
          </TabsList>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        <TabsContent value="profile" className="space-y-6">
          <form onSubmit={handleSaveProfile}>
            <Card>
              <CardHeader>
                <CardTitle>Personal Information</CardTitle>
                <CardDescription>
                  Update your personal details and password
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="profileName">Full Name *</Label>
                    <Input
                      id="profileName"
                      value={profileData.name}
                      onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                      required
                      data-testid="input-profile-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="profileUsername">Username *</Label>
                    <Input
                      id="profileUsername"
                      value={profileData.username}
                      onChange={(e) => setProfileData({ ...profileData, username: e.target.value })}
                      required
                      data-testid="input-profile-username"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="profileEmail">Email *</Label>
                  <Input
                    id="profileEmail"
                    type="email"
                    value={profileData.email}
                    onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                    required
                    data-testid="input-profile-email"
                  />
                </div>

                <div className="border-t pt-6">
                  <h3 className="text-lg font-medium mb-4">Change Password</h3>
                  <p className="text-sm text-muted-foreground mb-4">
                    Leave blank if you don't want to change your password
                  </p>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="currentPassword">Current Password</Label>
                      <Input
                        id="currentPassword"
                        type="password"
                        value={profileData.currentPassword}
                        onChange={(e) => setProfileData({ ...profileData, currentPassword: e.target.value })}
                        data-testid="input-current-password"
                      />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="newPassword">New Password</Label>
                        <Input
                          id="newPassword"
                          type="password"
                          value={profileData.newPassword}
                          onChange={(e) => setProfileData({ ...profileData, newPassword: e.target.value })}
                          data-testid="input-new-password"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword">Confirm New Password</Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          value={profileData.confirmPassword}
                          onChange={(e) => setProfileData({ ...profileData, confirmPassword: e.target.value })}
                          data-testid="input-confirm-password"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="submit"
                    data-testid="button-save-profile"
                    disabled={updateProfileMutation.isPending}
                  >
                    {updateProfileMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Save Profile
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>

        <TabsContent value="company" className="space-y-6">
          <form onSubmit={handleSaveCompany}>
            <Card>
              <CardHeader>
                <CardTitle>Company Information</CardTitle>
                <CardDescription>
                  This information will appear on your invoices and estimates
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="logo">Company Logo</Label>
                  <div className="flex items-center gap-4">
                    <div className="relative group">
                      <div className="flex items-center justify-center w-24 h-24 rounded-lg bg-primary/10 text-primary border-2 border-dashed overflow-hidden">
                        {logoPreview ? (
                          <img src={logoPreview} alt="Company logo" className="w-full h-full object-contain" />
                        ) : (
                          <Building2 className="w-12 h-12" />
                        )}
                      </div>
                      {logoPreview && (
                        <Button
                          type="button"
                          size="icon"
                          variant="secondary"
                          className="absolute top-1 right-1 w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => setLogoPreviewOpen(true)}
                          data-testid="button-zoom-logo"
                        >
                          <ZoomIn className="w-3 h-3" />
                        </Button>
                      )}
                    </div>
                    <div className="flex-1 space-y-2">
                      <Input
                        id="logo"
                        type="file"
                        accept="image/png,image/jpeg,image/jpg,image/svg+xml,image/webp"
                        onChange={handleLogoChange}
                        data-testid="input-company-logo"
                        disabled={isLoading}
                        className="cursor-pointer"
                      />
                      <p className="text-xs text-muted-foreground">
                        Upload a logo image (PNG, JPG, JPEG, SVG, WebP). Recommended size: 200x200px or larger.
                        {logoPreview && <span className="block mt-1">Click the zoom icon to preview.</span>}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Logo Preview Dialog */}
                <Dialog open={logoPreviewOpen} onOpenChange={setLogoPreviewOpen}>
                  <DialogContent className="max-w-3xl">
                    <DialogHeader>
                      <DialogTitle>Company Logo Preview</DialogTitle>
                      <DialogDescription>
                        Full size preview of your company logo
                      </DialogDescription>
                    </DialogHeader>
                    <div className="flex items-center justify-center p-8 bg-muted/30 rounded-lg min-h-[400px]">
                      {logoPreview && (
                        <img 
                          src={logoPreview} 
                          alt="Company logo preview" 
                          className="max-w-full max-h-[500px] object-contain"
                        />
                      )}
                    </div>
                  </DialogContent>
                </Dialog>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyName">Company Name *</Label>
                    <Input
                      id="companyName"
                      value={companyData.name}
                      onChange={(e) => setCompanyData({ ...companyData, name: e.target.value })}
                      required
                      data-testid="input-company-name"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyEmail">Email</Label>
                    <Input
                      id="companyEmail"
                      type="email"
                      value={companyData.email}
                      onChange={(e) => setCompanyData({ ...companyData, email: e.target.value })}
                      data-testid="input-company-email"
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyPhone">Phone</Label>
                    <Input
                      id="companyPhone"
                      value={companyData.phone}
                      onChange={(e) => setCompanyData({ ...companyData, phone: e.target.value })}
                      data-testid="input-company-phone"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyWebsite">Website</Label>
                    <Input
                      id="companyWebsite"
                      type="text"
                      value={companyData.website}
                      onChange={(e) => setCompanyData({ ...companyData, website: e.target.value })}
                      placeholder="example.com"
                      data-testid="input-company-website"
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyTaxId">Tax ID</Label>
                    <Input
                      id="companyTaxId"
                      value={companyData.taxId}
                      onChange={(e) => setCompanyData({ ...companyData, taxId: e.target.value })}
                      data-testid="input-company-tax-id"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyCountry">Country</Label>
                    <Input
                      id="companyCountry"
                      value={companyData.country}
                      onChange={(e) => setCompanyData({ ...companyData, country: e.target.value })}
                      data-testid="input-company-country"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyCurrency">Default Currency</Label>
                    <Select 
                      value={companyData.currency} 
                      onValueChange={(value) => setCompanyData({ ...companyData, currency: value })}
                      disabled={isLoading}
                    >
                      <SelectTrigger id="companyCurrency" data-testid="select-company-currency">
                        <SelectValue placeholder="Select currency" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USD">USD - US Dollar</SelectItem>
                        <SelectItem value="EUR">EUR - Euro</SelectItem>
                        <SelectItem value="GBP">GBP - British Pound</SelectItem>
                        <SelectItem value="INR">INR - Indian Rupee</SelectItem>
                        <SelectItem value="CAD">CAD - Canadian Dollar</SelectItem>
                        <SelectItem value="AUD">AUD - Australian Dollar</SelectItem>
                        <SelectItem value="JPY">JPY - Japanese Yen</SelectItem>
                        <SelectItem value="CNY">CNY - Chinese Yuan</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">This currency will be used for all invoices and estimates</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="companyAddress">Address</Label>
                  <Textarea
                    id="companyAddress"
                    value={companyData.address}
                    onChange={(e) => setCompanyData({ ...companyData, address: e.target.value })}
                    rows={2}
                    data-testid="input-company-address"
                    disabled={isLoading}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="companyCity">City</Label>
                    <Input
                      id="companyCity"
                      value={companyData.city}
                      onChange={(e) => setCompanyData({ ...companyData, city: e.target.value })}
                      data-testid="input-company-city"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyState">State</Label>
                    <Input
                      id="companyState"
                      value={companyData.state}
                      onChange={(e) => setCompanyData({ ...companyData, state: e.target.value })}
                      data-testid="input-company-state"
                      disabled={isLoading}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="companyZip">ZIP Code</Label>
                    <Input
                      id="companyZip"
                      value={companyData.zipCode}
                      onChange={(e) => setCompanyData({ ...companyData, zipCode: e.target.value })}
                      data-testid="input-company-zip"
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-6 border-t">
                  <Button 
                    type="submit" 
                    data-testid="button-save-company"
                    disabled={isLoading || updateSettingsMutation.isPending}
                  >
                    {updateSettingsMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Save Changes
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>

        <TabsContent value="integrations" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Payment Gateways</CardTitle>
              <CardDescription>Connect your payment providers</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                    <CreditCard className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">Stripe</h3>
                    <p className="text-sm text-muted-foreground">Accept card payments</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getIntegrationStatus("stripe") && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Connected
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    data-testid="button-stripe-guide"
                    onClick={() => setIsStripeGuideOpen(true)}
                  >
                    Setup Guide
                  </Button>
                  <Button 
                    variant="outline" 
                    data-testid="button-connect-stripe"
                    onClick={() => handleOpenIntegrationDialog("stripe")}
                  >
                    {getIntegrationStatus("stripe") ? "Configure" : "Connect"}
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                    <CreditCard className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">PayPal</h3>
                    <p className="text-sm text-muted-foreground">PayPal payment integration</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getIntegrationStatus("paypal") && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Connected
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    data-testid="button-paypal-guide"
                    onClick={() => setIsPayPalGuideOpen(true)}
                  >
                    Setup Guide
                  </Button>
                  <Button 
                    variant="outline" 
                    data-testid="button-connect-paypal"
                    onClick={() => handleOpenIntegrationDialog("paypal")}
                  >
                    {getIntegrationStatus("paypal") ? "Configure" : "Connect"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Email Service</CardTitle>
              <CardDescription>Configure email delivery for invoices</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                    <Bell className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">SendGrid</h3>
                    <p className="text-sm text-muted-foreground">Email delivery service</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getIntegrationStatus("sendgrid") && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Connected
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    data-testid="button-sendgrid-guide"
                    onClick={() => setIsSendGridGuideOpen(true)}
                  >
                    Setup Guide
                  </Button>
                  <Button 
                    variant="outline" 
                    data-testid="button-configure-email"
                    onClick={() => handleOpenIntegrationDialog("sendgrid")}
                  >
                    {getIntegrationStatus("sendgrid") ? "Configure" : "Connect"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Messaging Services</CardTitle>
              <CardDescription>Configure WhatsApp and SMS integrations</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex items-center gap-4">
                  <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10">
                    <MessageSquare className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">WhatsApp Business API</h3>
                    <p className="text-sm text-muted-foreground">Send payment reminders via WhatsApp</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getIntegrationStatus("whatsapp") && (
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                      Connected
                    </Badge>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    data-testid="button-whatsapp-guide"
                    onClick={() => setIsWhatsAppGuideOpen(true)}
                  >
                    Setup Guide
                  </Button>
                  <Button 
                    variant="outline" 
                    data-testid="button-setup-whatsapp"
                    onClick={() => handleOpenIntegrationDialog("whatsapp")}
                  >
                    {getIntegrationStatus("whatsapp") ? "Configure" : "Connect"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pdf-documents" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>PDF Generation</CardTitle>
              <CardDescription>
                Generate professional PDF documents for your business transactions
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <h3 className="font-semibold">Available PDF Documents</h3>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Invoice PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Professional invoice documents with branding and line items
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Estimate PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Quote documents with pricing breakdown and terms
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Payment Receipt PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Payment confirmation receipts for customer records
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg opacity-60">
                    <div className="flex items-center gap-3">
                      <XCircle className="w-5 h-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">Recurring Invoice Templates</p>
                        <p className="text-sm text-muted-foreground">
                          PDF generation for recurring invoice templates
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline">Coming Soon</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Expense Report PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Expense documentation and reporting with detailed breakdowns
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>

                  <div className="flex items-center justify-between p-3 border rounded-lg hover-elevate">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      <div>
                        <p className="font-medium">Delivery Note PDFs</p>
                        <p className="text-sm text-muted-foreground">
                          Professional delivery documentation with item details and tracking
                        </p>
                      </div>
                    </div>
                    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t">
                <h3 className="font-semibold mb-3">How to Use</h3>
                <ol className="space-y-2 text-sm text-muted-foreground">
                  <li>1. Navigate to any Invoice, Estimate, Payment, Expense, or Delivery Note detail page</li>
                  <li>2. Click the "Download PDF" button in the header</li>
                  <li>3. The PDF will be generated and downloaded automatically</li>
                  <li>4. PDFs include professional formatting, company branding, and QR codes where applicable</li>
                </ol>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upcoming Features</CardTitle>
              <CardDescription>Future enhancements to the PDF system</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <FileText className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Email Delivery</p>
                    <p className="text-sm text-muted-foreground">
                      Send PDFs directly to clients via email with customizable templates
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <FileText className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">WhatsApp Integration</p>
                    <p className="text-sm text-muted-foreground">
                      Share documents with clients via WhatsApp Business API
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <FileText className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Document Manager</p>
                    <p className="text-sm text-muted-foreground">
                      Centralized view to manage, search, and download all generated PDFs
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 border rounded-lg">
                  <FileText className="w-5 h-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Cloud Storage</p>
                    <p className="text-sm text-muted-foreground">
                      Automatic upload to Google Cloud Storage or S3 for backup
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <TemplatesManagement />
        </TabsContent>

        <TabsContent value="notifications" className="space-y-4">
          <NotificationSettings />

          <Card>
            <CardHeader>
              <CardTitle>Email Notifications</CardTitle>
              <CardDescription>Choose what email updates you receive</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Invoice Paid</p>
                  <p className="text-sm text-muted-foreground">
                    Get notified when a client pays an invoice
                  </p>
                </div>
                <input type="checkbox" defaultChecked className="w-4 h-4" data-testid="checkbox-invoice-paid" />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Payment Reminder</p>
                  <p className="text-sm text-muted-foreground">
                    Notify when invoices are approaching due date
                  </p>
                </div>
                <input type="checkbox" defaultChecked className="w-4 h-4" data-testid="checkbox-payment-reminder" />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">New Client</p>
                  <p className="text-sm text-muted-foreground">
                    Get notified when a new client is added
                  </p>
                </div>
                <input type="checkbox" className="w-4 h-4" data-testid="checkbox-new-client" />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team" className="space-y-4">
          <TeamManagement />
        </TabsContent>

        <TabsContent value="payment-reminders" className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-semibold" data-testid="heading-payment-reminders">Payment Reminders</h2>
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

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
              Payment reminders are triggered automatically based on your configured rules. Email notifications work out of the box. 
              For WhatsApp integration, go to the <strong>Integrations</strong> tab above to set up WhatsApp Business API.
            </AlertDescription>
          </Alert>

          {isLoadingRules ? (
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
        </TabsContent>

        <TabsContent value="tax-compliance" className="space-y-6">
          <TaxComplianceSettings />
        </TabsContent>

        <TabsContent value="billing" className="space-y-6">
          <BillingSettings />
        </TabsContent>
      </Tabs>

      {/* Stripe Setup Guide Dialog */}
      <Dialog open={isStripeGuideOpen} onOpenChange={setIsStripeGuideOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              Stripe Integration Setup Guide
            </DialogTitle>
            <DialogDescription>
              Follow these steps to enable Stripe payments for your invoices
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="step1">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 1</Badge>
                    <span>Create a Stripe Account</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Go to <a href="https://dashboard.stripe.com/register" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">Stripe Signup <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Enter your email and create a password</li>
                    <li>Complete the registration process</li>
                    <li>Verify your email address</li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step2">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 2</Badge>
                    <span>Get Your API Keys</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Log in to your <a href="https://dashboard.stripe.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">Stripe Dashboard <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Click on <strong>"Developers"</strong> in the top navigation</li>
                    <li>Click on <strong>"API keys"</strong> in the sidebar</li>
                    <li>You'll see two types of keys:</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-2 space-y-2">
                    <div className="text-xs">
                      <div><strong>Publishable key</strong> - Starts with "pk_test_" or "pk_live_"</div>
                      <div className="text-muted-foreground">Used in frontend for payment forms</div>
                    </div>
                    <div className="text-xs">
                      <div><strong>Secret key</strong> - Starts with "sk_test_" or "sk_live_"</div>
                      <div className="text-muted-foreground">Used in backend for secure operations</div>
                    </div>
                  </div>
                  <Alert className="mt-3">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Test vs Live:</strong> Use test keys (pk_test_, sk_test_) during development. Switch to live keys (pk_live_, sk_live_) when ready for production.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step3">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 3</Badge>
                    <span>Add Credentials to Nexircle</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Copy your <strong>Secret Key</strong> from Stripe Dashboard</li>
                    <li>Close this guide and click the <strong>"Connect"</strong> button</li>
                    <li>In the dialog, enter your Secret Key as <strong>API Key</strong></li>
                    <li>You can leave <strong>API Secret</strong> blank (not used by Stripe)</li>
                    <li>Click <strong>"Connect"</strong> to save</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-3">
                    <p className="text-sm font-medium mb-2">What you'll need:</p>
                    <div className="space-y-1 text-xs font-mono">
                      <div>• Secret Key (sk_test_... or sk_live_...)</div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step4">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 4</Badge>
                    <span>Test Your Integration</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Create a test invoice in Nexircle</li>
                    <li>Click on the invoice to view details</li>
                    <li>Click <strong>"Generate Payment Link"</strong></li>
                    <li>Select <strong>Stripe</strong> as the provider</li>
                    <li>A payment link will be generated</li>
                    <li>Click the link to test the payment flow</li>
                    <li>Use Stripe test card: <code className="bg-muted px-1 py-0.5 rounded text-xs">4242 4242 4242 4242</code></li>
                  </ol>
                  <Alert className="mt-3">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Test Cards:</strong> When using test mode, use Stripe's test card numbers. Any future expiry date and any 3-digit CVC will work.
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
                <li>• <a href="https://stripe.com/docs/api" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Stripe API Documentation</a></li>
                <li>• <a href="https://stripe.com/docs/testing" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Testing with Stripe</a></li>
                <li>• <a href="https://dashboard.stripe.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Stripe Dashboard</a></li>
              </ul>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsStripeGuideOpen(false)}
              data-testid="button-close-stripe-guide"
            >
              Close Guide
            </Button>
            <Button 
              onClick={() => {
                setIsStripeGuideOpen(false);
                handleOpenIntegrationDialog("stripe");
              }}
              data-testid="button-connect-from-stripe-guide"
            >
              Connect Stripe
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PayPal Setup Guide Dialog */}
      <Dialog open={isPayPalGuideOpen} onOpenChange={setIsPayPalGuideOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              PayPal Integration Setup Guide
            </DialogTitle>
            <DialogDescription>
              Follow these steps to enable PayPal payments for your invoices
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="step1">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 1</Badge>
                    <span>Create a PayPal Business Account</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Go to <a href="https://www.paypal.com/business" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">PayPal Business <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Click <strong>"Sign Up"</strong></li>
                    <li>Select <strong>"Business Account"</strong></li>
                    <li>Complete the registration with your business details</li>
                    <li>Verify your email address</li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step2">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 2</Badge>
                    <span>Access Developer Dashboard</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Log in to <a href="https://developer.paypal.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">PayPal Developer Portal <ExternalLink className="w-3 h-3" /></a></li>
                    <li>If prompted, log in with your PayPal Business account</li>
                    <li>Navigate to <strong>"Dashboard"</strong></li>
                    <li>Click on <strong>"Apps & Credentials"</strong></li>
                  </ol>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step3">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 3</Badge>
                    <span>Create an App and Get API Credentials</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Under <strong>"REST API apps"</strong>, click <strong>"Create App"</strong></li>
                    <li>Enter an app name (e.g., "Nexircle Integration")</li>
                    <li>Select your business account as the merchant</li>
                    <li>Click <strong>"Create App"</strong></li>
                    <li>You'll see your <strong>Client ID</strong> and <strong>Secret</strong></li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-2 space-y-2">
                    <div className="text-xs">
                      <div><strong>Client ID</strong> - Your public identifier</div>
                      <div className="text-muted-foreground">Safe to use in frontend code</div>
                    </div>
                    <div className="text-xs">
                      <div><strong>Secret</strong> - Your private key</div>
                      <div className="text-muted-foreground">Keep confidential, use only in backend</div>
                    </div>
                  </div>
                  <Alert className="mt-3">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Sandbox vs Live:</strong> Toggle between "Sandbox" and "Live" in the developer dashboard to get test or production credentials.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step4">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 4</Badge>
                    <span>Add Credentials to Nexircle</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Copy your <strong>Client ID</strong> from PayPal Dashboard</li>
                    <li>Copy your <strong>Secret</strong> from PayPal Dashboard</li>
                    <li>Close this guide and click the <strong>"Connect"</strong> button</li>
                    <li>Enter Client ID as <strong>API Key</strong></li>
                    <li>Enter Secret as <strong>API Secret</strong></li>
                    <li>Click <strong>"Connect"</strong> to save</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-3">
                    <p className="text-sm font-medium mb-2">What you'll need:</p>
                    <div className="space-y-1 text-xs font-mono">
                      <div>• Client ID (from PayPal App)</div>
                      <div>• Secret (from PayPal App)</div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step5">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 5</Badge>
                    <span>Test Your Integration</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Create a test invoice in Nexircle</li>
                    <li>Click on the invoice to view details</li>
                    <li>Click <strong>"Generate Payment Link"</strong></li>
                    <li>Select <strong>PayPal</strong> as the provider</li>
                    <li>A payment link will be generated</li>
                    <li>Click the link to test the PayPal checkout flow</li>
                    <li>Use PayPal sandbox test accounts to complete a test payment</li>
                  </ol>
                  <Alert className="mt-3">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Sandbox Testing:</strong> Create test buyer and seller accounts in the PayPal Developer Dashboard under "Sandbox Accounts" to test payments.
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
                <li>• <a href="https://developer.paypal.com/docs/api/overview/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PayPal API Documentation</a></li>
                <li>• <a href="https://developer.paypal.com/docs/api-basics/sandbox/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PayPal Sandbox Testing</a></li>
                <li>• <a href="https://developer.paypal.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">PayPal Developer Portal</a></li>
              </ul>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsPayPalGuideOpen(false)}
              data-testid="button-close-paypal-guide"
            >
              Close Guide
            </Button>
            <Button 
              onClick={() => {
                setIsPayPalGuideOpen(false);
                handleOpenIntegrationDialog("paypal");
              }}
              data-testid="button-connect-from-paypal-guide"
            >
              Connect PayPal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* SendGrid Setup Guide Dialog */}
      <Dialog open={isSendGridGuideOpen} onOpenChange={setIsSendGridGuideOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              SendGrid Integration Setup Guide
            </DialogTitle>
            <DialogDescription>
              Follow these steps to enable email delivery for invoices and estimates
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="step1">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 1</Badge>
                    <span>Create a SendGrid Account</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Go to <a href="https://signup.sendgrid.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">SendGrid Signup <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Enter your email and create a password</li>
                    <li>Choose the <strong>"Free"</strong> plan (100 emails/day)</li>
                    <li>Complete the registration process</li>
                    <li>Verify your email address</li>
                  </ol>
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Free Tier:</strong> SendGrid's free plan includes 100 emails per day, perfect for getting started with invoice delivery.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step2">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 2</Badge>
                    <span>Create an API Key</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Log in to <a href="https://app.sendgrid.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">SendGrid Dashboard <ExternalLink className="w-3 h-3" /></a></li>
                    <li>Navigate to <strong>"Settings"</strong> → <strong>"API Keys"</strong></li>
                    <li>Click <strong>"Create API Key"</strong></li>
                    <li>Enter a name (e.g., "Nexircle")</li>
                    <li>Select <strong>"Full Access"</strong> or <strong>"Restricted Access"</strong></li>
                    <li>If using Restricted Access, ensure <strong>"Mail Send"</strong> permission is enabled</li>
                    <li>Click <strong>"Create & View"</strong></li>
                    <li>Copy the API key immediately (it won't be shown again)</li>
                  </ol>
                  <Alert className="mt-3">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Important:</strong> Save your API key securely. SendGrid will only display it once for security reasons.
                    </AlertDescription>
                  </Alert>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step3">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 3</Badge>
                    <span>Verify Sender Identity</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>In SendGrid Dashboard, go to <strong>"Settings"</strong> → <strong>"Sender Authentication"</strong></li>
                    <li>Click <strong>"Verify a Single Sender"</strong></li>
                    <li>Enter your business email address</li>
                    <li>Fill in your business details (name, address, etc.)</li>
                    <li>Click <strong>"Create"</strong></li>
                    <li>Check your email and click the verification link</li>
                    <li>Your sender email is now verified</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-2 text-xs">
                    <strong>Note:</strong> You must verify a sender email before SendGrid will send emails. This email will appear as the "From" address in your invoices.
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step4">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 4</Badge>
                    <span>Add Credentials to Nexircle</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Copy your <strong>API Key</strong> from SendGrid</li>
                    <li>Note your verified sender email address</li>
                    <li>Close this guide and click the <strong>"Connect"</strong> button</li>
                    <li>Enter your API Key as <strong>API Key</strong></li>
                    <li>Enter your verified sender email as <strong>API Secret</strong></li>
                    <li>Click <strong>"Connect"</strong> to save</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-3">
                    <p className="text-sm font-medium mb-2">What you'll need:</p>
                    <div className="space-y-1 text-xs font-mono">
                      <div>• API Key (from SendGrid Settings → API Keys)</div>
                      <div>• Verified sender email (your business email)</div>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="step5">
                <AccordionTrigger className="text-left">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">Step 5</Badge>
                    <span>Test Email Delivery</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Create a test invoice in Nexircle</li>
                    <li>Add a client with a valid email address</li>
                    <li>Open the invoice details page</li>
                    <li>Click <strong>"Send Email"</strong></li>
                    <li>Review the email preview</li>
                    <li>Click <strong>"Send Email"</strong> to deliver</li>
                    <li>Check your email inbox for the invoice</li>
                  </ol>
                  <Alert className="mt-3">
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Tip:</strong> Check your spam folder if you don't see the email. You may need to configure SPF/DKIM records for better deliverability in production.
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
                <li>• <a href="https://docs.sendgrid.com/api-reference/how-to-use-the-sendgrid-v3-api/authentication" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">SendGrid API Authentication</a></li>
                <li>• <a href="https://docs.sendgrid.com/ui/sending-email/sender-verification" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Sender Verification Guide</a></li>
                <li>• <a href="https://app.sendgrid.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">SendGrid Dashboard</a></li>
              </ul>
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsSendGridGuideOpen(false)}
              data-testid="button-close-sendgrid-guide"
            >
              Close Guide
            </Button>
            <Button 
              onClick={() => {
                setIsSendGridGuideOpen(false);
                handleOpenIntegrationDialog("sendgrid");
              }}
              data-testid="button-connect-from-sendgrid-guide"
            >
              Connect SendGrid
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* WhatsApp Setup Guide Dialog */}
      <Dialog open={isWhatsAppGuideOpen} onOpenChange={setIsWhatsAppGuideOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              WhatsApp Integration Setup Guide
            </DialogTitle>
            <DialogDescription>
              Follow these steps to enable WhatsApp messaging using Meta's official WhatsApp Cloud API (free for most use cases)
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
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
                    <span>Add Credentials to Nexircle</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pt-3">
                  <ol className="list-decimal list-inside space-y-2 text-sm">
                    <li>Close this guide and click the <strong>"Connect"</strong> button</li>
                    <li>Enter your Phone Number ID from Step 3</li>
                    <li>Enter your Access Token from Step 4</li>
                    <li>Click <strong>"Connect"</strong> to save your credentials</li>
                    <li>The integration will be activated immediately</li>
                  </ol>
                  <div className="bg-muted p-3 rounded mt-3">
                    <p className="text-sm font-medium mb-2">What you'll need:</p>
                    <div className="space-y-1 text-xs font-mono">
                      <div>• Phone Number ID (from Step 3)</div>
                      <div>• Access Token (from Step 4)</div>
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
                    <li>Go to <strong>Settings → Payment Reminders</strong></li>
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
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setIsWhatsAppGuideOpen(false)}
              data-testid="button-close-guide"
            >
              Close Guide
            </Button>
            <Button 
              onClick={() => {
                setIsWhatsAppGuideOpen(false);
                handleOpenIntegrationDialog("whatsapp");
              }}
              data-testid="button-connect-from-guide"
            >
              Connect WhatsApp
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Integration Configuration Dialog */}
      <Dialog open={isIntegrationDialogOpen} onOpenChange={setIsIntegrationDialogOpen}>
        <DialogContent data-testid="dialog-integration-config" className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Configure {selectedProvider.charAt(0).toUpperCase() + selectedProvider.slice(1)}
            </DialogTitle>
            <DialogDescription>
              {selectedProvider === "whatsapp" ? (
                <>
                  Enter your WhatsApp Business API credentials. Need help getting these? 
                  <a 
                    href="#whatsapp-setup-guide" 
                    className="text-primary hover:underline ml-1"
                    onClick={(e) => {
                      e.preventDefault();
                      setIsIntegrationDialogOpen(false);
                      setTimeout(() => {
                        document.getElementById('whatsapp-setup-guide')?.scrollIntoView({ behavior: 'smooth' });
                      }, 100);
                    }}
                  >
                    View setup guide below
                  </a>
                </>
              ) : (
                `Enter your API credentials to connect ${selectedProvider}`
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveIntegration}>
            <div className="space-y-4 py-4">
              {selectedProvider === "whatsapp" ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="phoneNumberId">Phone Number ID</Label>
                    <Input
                      id="phoneNumberId"
                      data-testid="input-phone-number-id"
                      placeholder="Enter your WhatsApp Phone Number ID"
                      value={integrationConfig.phoneNumberId}
                      onChange={(e) =>
                        setIntegrationConfig({ ...integrationConfig, phoneNumberId: e.target.value })
                      }
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Find this in Meta for Developers → WhatsApp → API Setup
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="accessToken">Access Token</Label>
                    <Input
                      id="accessToken"
                      type="password"
                      data-testid="input-access-token"
                      placeholder="Enter your permanent access token"
                      value={integrationConfig.accessToken}
                      onChange={(e) =>
                        setIntegrationConfig({ ...integrationConfig, accessToken: e.target.value })
                      }
                      required
                    />
                    <p className="text-xs text-muted-foreground">
                      Generate a permanent token with whatsapp_business_messaging permissions
                    </p>
                  </div>
                  <Alert>
                    <Info className="h-4 w-4" />
                    <AlertDescription className="text-xs">
                      <strong>Note:</strong> These credentials will be stored securely and used to send WhatsApp messages via payment reminders.
                    </AlertDescription>
                  </Alert>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="apiKey">API Key</Label>
                    <Input
                      id="apiKey"
                      data-testid="input-api-key"
                      placeholder="Enter your API key"
                      value={integrationConfig.apiKey}
                      onChange={(e) =>
                        setIntegrationConfig({ ...integrationConfig, apiKey: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="apiSecret">API Secret</Label>
                    <Input
                      id="apiSecret"
                      type="password"
                      data-testid="input-api-secret"
                      placeholder="Enter your API secret"
                      value={integrationConfig.apiSecret}
                      onChange={(e) =>
                        setIntegrationConfig({ ...integrationConfig, apiSecret: e.target.value })
                      }
                      required
                    />
                  </div>
                </>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsIntegrationDialogOpen(false)}
                data-testid="button-cancel-integration"
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={saveIntegrationMutation.isPending}
                data-testid="button-save-integration"
              >
                {saveIntegrationMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Connect"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
