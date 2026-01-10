import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { useSuperAdminAuth, superAdminFetch } from "@/hooks/use-super-admin-auth";
import { apiRequest } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  Users,
  Shield,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  AlertTriangle,
  Clock,
} from "lucide-react";
import SuperAdminLayout from "@/components/SuperAdminLayout";

interface AllowedRolesResponse {
  currentRole: string;
  currentLevel: number;
  allowedRoles: string[];
}

type SuperAdminRole = 'super_admin' | 'admin' | 'manager' | 'viewer';

interface AdminUser {
  id: string;
  email: string;
  name: string;
  username: string;
  superAdminRole: SuperAdminRole;
  createdAt: string;
  lastLoginAt?: string;
}

const roleLabels: Record<SuperAdminRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  manager: "Manager",
  viewer: "Viewer"
};

const roleBadgeVariants: Record<SuperAdminRole, "default" | "secondary" | "outline"> = {
  super_admin: "default",
  admin: "secondary",
  manager: "outline",
  viewer: "outline"
};

const roleDescriptions: Record<SuperAdminRole, string> = {
  super_admin: "Full platform access - can manage everything including other admins",
  admin: "Can manage tenants, enquiries, plans, and billing",
  manager: "Can manage enquiries and subscription plans",
  viewer: "Read-only access to dashboard and reports"
};

const createAdminSchema = z.object({
  email: z.string().email("Valid email is required"),
  name: z.string().min(2, "Name must be at least 2 characters"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  superAdminRole: z.enum(['super_admin', 'admin', 'manager', 'viewer']),
});

const updateRoleSchema = z.object({
  superAdminRole: z.enum(['super_admin', 'admin', 'manager', 'viewer']),
});

export default function AdminUsersPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { role: currentUserRole, canManageAdmins, hasPermission } = useSuperAdminAuth();
  
  // Granular permission checks
  const canCreateAdmins = hasPermission('super_admin_users:create');
  const canUpdateAdmins = hasPermission('super_admin_users:update');
  const canDeleteAdmins = hasPermission('super_admin_users:delete');
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

  const { data: admins, isLoading } = useQuery<AdminUser[]>({
    queryKey: ["/api/superadmin/admins"],
    queryFn: () => superAdminFetch("/api/superadmin/admins"),
    enabled: canManageAdmins,
  });

  // Fetch allowed roles based on current user's role hierarchy
  const { data: allowedRolesData } = useQuery<AllowedRolesResponse>({
    queryKey: ["/api/superadmin/allowed-roles"],
    queryFn: () => superAdminFetch("/api/superadmin/allowed-roles"),
    enabled: canCreateAdmins || canUpdateAdmins,
  });

  const allowedRoles = (allowedRolesData?.allowedRoles || []) as SuperAdminRole[];
  const currentRoleLevel = allowedRolesData?.currentLevel || 0;

  const createForm = useForm<z.infer<typeof createAdminSchema>>({
    resolver: zodResolver(createAdminSchema),
    defaultValues: {
      email: "",
      name: "",
      username: "",
      password: "",
      superAdminRole: "viewer",
    },
  });

  const editForm = useForm<z.infer<typeof updateRoleSchema>>({
    resolver: zodResolver(updateRoleSchema),
    defaultValues: {
      superAdminRole: "viewer",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: z.infer<typeof createAdminSchema>) => {
      return apiRequest("POST", "/api/superadmin/admins", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/admins"] });
      setIsCreateDialogOpen(false);
      createForm.reset();
      toast({
        title: "Admin user created",
        description: "The new admin user has been created successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create admin user",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: SuperAdminRole }) => {
      return apiRequest("PUT", `/api/superadmin/admins/${userId}/role`, { superAdminRole: role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/admins"] });
      setIsEditDialogOpen(false);
      setSelectedUser(null);
      toast({
        title: "Role updated",
        description: "The admin user's role has been updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to update role",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (userId: string) => {
      return apiRequest("DELETE", `/api/superadmin/admins/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/superadmin/admins"] });
      setIsDeleteDialogOpen(false);
      setSelectedUser(null);
      toast({
        title: "Admin user deleted",
        description: "The admin user has been deleted successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to delete admin user",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCreateSubmit = (data: z.infer<typeof createAdminSchema>) => {
    createMutation.mutate(data);
  };

  const handleEditRole = (user: AdminUser) => {
    setSelectedUser(user);
    editForm.reset({ superAdminRole: user.superAdminRole });
    setIsEditDialogOpen(true);
  };

  const handleUpdateRoleSubmit = (data: z.infer<typeof updateRoleSchema>) => {
    if (selectedUser) {
      updateRoleMutation.mutate({ userId: selectedUser.id, role: data.superAdminRole });
    }
  };

  const handleDelete = (user: AdminUser) => {
    setSelectedUser(user);
    setIsDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (selectedUser) {
      deleteMutation.mutate(selectedUser.id);
    }
  };

  // Only users with super_admin_users:view permission can access this page
  if (!canManageAdmins) {
    return (
      <SuperAdminLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <AlertTriangle className="h-16 w-16 text-destructive" />
          <h1 className="text-2xl font-bold">Access Denied</h1>
          <p className="text-muted-foreground text-center max-w-md">
            You do not have permission to view admin users. This page requires elevated access.
          </p>
        </div>
      </SuperAdminLayout>
    );
  }

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight" data-testid="text-page-title">
              Admin Users
            </h1>
            <p className="text-sm md:text-base text-muted-foreground">
              Manage platform administrators and their access levels
            </p>
          </div>
          {canCreateAdmins && (
            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-create-admin">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Admin User
                </Button>
              </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create Admin User</DialogTitle>
                <DialogDescription>
                  Add a new administrator to the platform control panel.
                </DialogDescription>
              </DialogHeader>
              <Form {...createForm}>
                <form onSubmit={createForm.handleSubmit(handleCreateSubmit)} className="space-y-4">
                  <FormField
                    control={createForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl>
                          <Input placeholder="John Doe" {...field} data-testid="input-admin-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="admin@example.com" {...field} data-testid="input-admin-email" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createForm.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Username</FormLabel>
                        <FormControl>
                          <Input placeholder="johndoe" {...field} data-testid="input-admin-username" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createForm.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl>
                          <Input type="password" placeholder="********" {...field} data-testid="input-admin-password" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={createForm.control}
                    name="superAdminRole"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-admin-role">
                              <SelectValue placeholder="Select a role" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {allowedRoles.length > 0 ? (
                              allowedRoles.map((role) => (
                                <SelectItem key={role} value={role}>
                                  {roleLabels[role]}
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem value="viewer">Viewer</SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          {roleDescriptions[field.value]}
                          {allowedRoles.length > 0 && (
                            <span className="block text-xs mt-1 text-muted-foreground">
                              You can only create users with roles below your own.
                            </span>
                          )}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <DialogFooter>
                    <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-create">
                      {createMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                      Create Admin
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
          )}
        </div>

        {/* Role Permissions Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Role Permissions
            </CardTitle>
            <CardDescription>
              Overview of what each role can access
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(['super_admin', 'admin', 'manager', 'viewer'] as SuperAdminRole[]).map((role) => (
                <div key={role} className="border rounded-lg p-4 space-y-2">
                  <Badge variant={roleBadgeVariants[role]} className="mb-2">
                    {roleLabels[role]}
                  </Badge>
                  <p className="text-sm text-muted-foreground">
                    {roleDescriptions[role]}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Admin Users Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Platform Administrators
            </CardTitle>
            <CardDescription>
              All users with access to the super admin control panel
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !admins?.length ? (
              <div className="text-center py-8 text-muted-foreground">
                No admin users found
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Last Login</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {admins.map((admin) => {
                    const roleHierarchy: Record<SuperAdminRole, number> = {
                      super_admin: 4,
                      admin: 3,
                      manager: 2,
                      viewer: 1
                    };
                    const adminLevel = roleHierarchy[admin.superAdminRole];
                    const canManageThisUser = currentRoleLevel > adminLevel;
                    
                    return (
                      <TableRow key={admin.id} data-testid={`row-admin-${admin.id}`}>
                        <TableCell className="font-medium">{admin.name}</TableCell>
                        <TableCell>{admin.email}</TableCell>
                        <TableCell>
                          <Badge variant={roleBadgeVariants[admin.superAdminRole]}>
                            {roleLabels[admin.superAdminRole]}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {admin.lastLoginAt ? (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="flex items-center gap-1 text-sm cursor-help">
                                  <Clock className="h-3 w-3 text-muted-foreground" />
                                  <span>{formatDistanceToNow(new Date(admin.lastLoginAt), { addSuffix: true })}</span>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                {new Date(admin.lastLoginAt).toLocaleString()}
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <span className="text-muted-foreground text-sm">Never</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {new Date(admin.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            {canUpdateAdmins && canManageThisUser && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleEditRole(admin)}
                                    data-testid={`button-edit-${admin.id}`}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Edit role</TooltipContent>
                              </Tooltip>
                            )}
                            {canDeleteAdmins && canManageThisUser && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => handleDelete(admin)}
                                    disabled={admin.superAdminRole === 'super_admin' && admins.filter(a => a.superAdminRole === 'super_admin').length <= 1}
                                    data-testid={`button-delete-${admin.id}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Delete user</TooltipContent>
                              </Tooltip>
                            )}
                            {!canManageThisUser && (canUpdateAdmins || canDeleteAdmins) && (
                              <span className="text-xs text-muted-foreground italic">Higher role</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Edit Role Dialog */}
        <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Role</DialogTitle>
              <DialogDescription>
                Change the role for {selectedUser?.name}
              </DialogDescription>
            </DialogHeader>
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit(handleUpdateRoleSubmit)} className="space-y-4">
                <FormField
                  control={editForm.control}
                  name="superAdminRole"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New Role</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-role">
                            <SelectValue placeholder="Select a role" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {allowedRoles.length > 0 ? (
                            allowedRoles.map((role) => (
                              <SelectItem key={role} value={role}>
                                {roleLabels[role]}
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem value="viewer">Viewer</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        {roleDescriptions[field.value]}
                        {allowedRoles.length > 0 && (
                          <span className="block text-xs mt-1 text-muted-foreground">
                            You can only assign roles below your own.
                          </span>
                        )}
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button variant="outline" type="button" onClick={() => setIsEditDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={updateRoleMutation.isPending} data-testid="button-submit-edit">
                    {updateRoleMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Update Role
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Admin User</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete {selectedUser?.name}? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={confirmDelete}
                disabled={deleteMutation.isPending}
                data-testid="button-confirm-delete"
              >
                {deleteMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </SuperAdminLayout>
  );
}
