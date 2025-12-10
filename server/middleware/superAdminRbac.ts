import { Request, Response, NextFunction } from 'express';

export type SuperAdminRole = 'super_admin' | 'admin' | 'manager' | 'viewer';

export type Permission = 
  // Dashboard
  | 'dashboard:view'
  // Tenants
  | 'tenants:view'
  | 'tenants:create'
  | 'tenants:update'
  | 'tenants:delete'
  | 'tenants:suspend'
  // Enquiries
  | 'enquiries:view'
  | 'enquiries:create'
  | 'enquiries:update'
  | 'enquiries:delete'
  | 'enquiries:convert'
  // Plans
  | 'plans:view'
  | 'plans:create'
  | 'plans:update'
  | 'plans:delete'
  // Billing
  | 'billing:view'
  | 'billing:create'
  | 'billing:update'
  // Usage & Metrics
  | 'usage:view'
  // Audit Logs
  | 'audit:view'
  // Super Admin User Management
  | 'super_admin_users:view'
  | 'super_admin_users:create'
  | 'super_admin_users:update'
  | 'super_admin_users:delete';

const ROLE_PERMISSIONS: Record<SuperAdminRole, Permission[]> = {
  super_admin: [
    'dashboard:view',
    'tenants:view', 'tenants:create', 'tenants:update', 'tenants:delete', 'tenants:suspend',
    'enquiries:view', 'enquiries:create', 'enquiries:update', 'enquiries:delete', 'enquiries:convert',
    'plans:view', 'plans:create', 'plans:update', 'plans:delete',
    'billing:view', 'billing:create', 'billing:update',
    'usage:view',
    'audit:view',
    'super_admin_users:view', 'super_admin_users:create', 'super_admin_users:update', 'super_admin_users:delete',
  ],
  admin: [
    'dashboard:view',
    'tenants:view', 'tenants:create', 'tenants:update', 'tenants:suspend',
    'enquiries:view', 'enquiries:create', 'enquiries:update', 'enquiries:delete', 'enquiries:convert',
    'plans:view', 'plans:create', 'plans:update',
    'billing:view', 'billing:create', 'billing:update',
    'usage:view',
    'audit:view',
    'super_admin_users:view',
  ],
  manager: [
    'dashboard:view',
    'tenants:view',
    'enquiries:view', 'enquiries:create', 'enquiries:update', 'enquiries:convert',
    'plans:view',
    'billing:view',
    'usage:view',
  ],
  viewer: [
    'dashboard:view',
    'tenants:view',
    'enquiries:view',
    'plans:view',
    'billing:view',
    'usage:view',
    'audit:view',
  ],
};

const ROLE_HIERARCHY: Record<SuperAdminRole, number> = {
  super_admin: 4,
  admin: 3,
  manager: 2,
  viewer: 1,
};

export function hasPermission(role: SuperAdminRole, permission: Permission): boolean {
  const permissions = ROLE_PERMISSIONS[role] || [];
  return permissions.includes(permission);
}

export function hasMinimumRole(userRole: SuperAdminRole, requiredRole: SuperAdminRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[requiredRole];
}

export function getPermissionsForRole(role: SuperAdminRole): Permission[] {
  return ROLE_PERMISSIONS[role] || [];
}

export function requirePermission(...requiredPermissions: Permission[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as any).user;
    
    if (!user?.isSuperAdmin) {
      res.status(403).json({ error: 'Super admin access required' });
      return;
    }
    
    const userRole = (user.superAdminRole || 'viewer') as SuperAdminRole;
    
    const hasAllPermissions = requiredPermissions.every(permission => 
      hasPermission(userRole, permission)
    );
    
    if (!hasAllPermissions) {
      res.status(403).json({ 
        error: 'Insufficient permissions',
        required: requiredPermissions,
        userRole: userRole,
      });
      return;
    }
    
    next();
  };
}

export function requireMinimumRole(minimumRole: SuperAdminRole) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = (req as any).user;
    
    if (!user?.isSuperAdmin) {
      res.status(403).json({ error: 'Super admin access required' });
      return;
    }
    
    const userRole = (user.superAdminRole || 'viewer') as SuperAdminRole;
    
    if (!hasMinimumRole(userRole, minimumRole)) {
      res.status(403).json({ 
        error: `Minimum role required: ${minimumRole}`,
        userRole: userRole,
      });
      return;
    }
    
    next();
  };
}

export function getRoleDisplayName(role: SuperAdminRole): string {
  const names: Record<SuperAdminRole, string> = {
    super_admin: 'Super Admin',
    admin: 'Admin',
    manager: 'Manager',
    viewer: 'Viewer',
  };
  return names[role] || role;
}

export function getRoleDescription(role: SuperAdminRole): string {
  const descriptions: Record<SuperAdminRole, string> = {
    super_admin: 'Unlimited access to all platform features',
    admin: 'Manage tenants, managers, billing, and everything managers can do',
    manager: 'Manage enquiries and accept plans',
    viewer: 'Read-only access to all data',
  };
  return descriptions[role] || '';
}

export function getRoleHierarchyLevel(role: SuperAdminRole): number {
  return ROLE_HIERARCHY[role] || 0;
}

export function getCreatableRoles(creatorRole: SuperAdminRole): SuperAdminRole[] {
  const creatorLevel = ROLE_HIERARCHY[creatorRole];
  const allRoles: SuperAdminRole[] = ['super_admin', 'admin', 'manager', 'viewer'];
  
  // Super admins can create any role including other super admins
  // Other roles can only create roles below their own level
  if (creatorRole === 'super_admin') {
    return allRoles;
  }
  return allRoles.filter(role => ROLE_HIERARCHY[role] < creatorLevel);
}

export function canCreateRole(creatorRole: SuperAdminRole, targetRole: SuperAdminRole): boolean {
  // Super admins can create any role including other super admins
  if (creatorRole === 'super_admin') {
    return true;
  }
  const creatorLevel = ROLE_HIERARCHY[creatorRole];
  const targetLevel = ROLE_HIERARCHY[targetRole];
  return creatorLevel > targetLevel;
}

export function canManageUser(managerRole: SuperAdminRole, targetUserRole: SuperAdminRole): boolean {
  // Super admins can manage any user including other super admins
  if (managerRole === 'super_admin') {
    return true;
  }
  const managerLevel = ROLE_HIERARCHY[managerRole];
  const targetLevel = ROLE_HIERARCHY[targetUserRole];
  // Can only manage users with lower hierarchy level
  return managerLevel > targetLevel;
}
