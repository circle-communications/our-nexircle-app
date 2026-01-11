import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { createRLSContext, RLSContext } from '../rls-context';

/**
 * Extended Request interface with user and RLS context
 */
export interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: string;
    tenantId?: string | null;
    isSuperAdmin?: boolean;
    superAdminRole?: 'super_admin' | 'admin' | 'manager' | 'viewer' | null;
  };
  rlsContext: RLSContext;
}

/**
 * Tenant-aware authentication middleware
 * 
 * Verifies JWT, extracts user + tenant info, and creates RLS context
 * for database queries with tenant isolation.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  try {
    const token = req.cookies?.authToken;
    
    if (!token) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const secret = process.env.SESSION_SECRET || 'default-secret-key-change-in-production';
    const decoded = jwt.verify(token, secret) as {
      userId: string;
      email: string;
      role: string;
      tenantId?: string | null;
      isSuperAdmin?: boolean;
    };
    
    // Attach user info to request (including tenant info)
    (req as any).user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      tenantId: decoded.tenantId || null,
      isSuperAdmin: decoded.isSuperAdmin || false,
    };

    // Create and attach RLS context for database queries
    (req as any).rlsContext = createRLSContext({
      tenantId: decoded.tenantId || null,
      isSuperAdmin: decoded.isSuperAdmin || false,
      id: decoded.userId,
    });

    next();
  } catch (error) {
    console.error("Auth middleware error:", error);
    res.status(401).json({ error: "Invalid or expired session" });
  }
}

/**
 * Optional authentication - sets user context if token exists,
 * but doesn't require it. Useful for public endpoints that show
 * different data when authenticated.
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  try {
    const token = req.cookies?.authToken;
    
    if (!token) {
      // No token - continue without user context
      (req as any).user = null;
      (req as any).rlsContext = createRLSContext({
        tenantId: null,
        isSuperAdmin: false,
        id: undefined,
      });
      next();
      return;
    }

    const secret = process.env.SESSION_SECRET || 'default-secret-key-change-in-production';
    const decoded = jwt.verify(token, secret) as {
      userId: string;
      email: string;
      role: string;
      tenantId?: string | null;
      isSuperAdmin?: boolean;
    };
    
    (req as any).user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      tenantId: decoded.tenantId || null,
      isSuperAdmin: decoded.isSuperAdmin || false,
    };

    (req as any).rlsContext = createRLSContext({
      tenantId: decoded.tenantId || null,
      isSuperAdmin: decoded.isSuperAdmin || false,
      id: decoded.userId,
    });

    next();
  } catch (error) {
    // Invalid token - continue without user context
    (req as any).user = null;
    (req as any).rlsContext = createRLSContext({
      tenantId: null,
      isSuperAdmin: false,
      id: undefined,
    });
    next();
  }
}

/**
 * Super admin only middleware
 * Uses separate superAuthToken cookie for super admin authentication
 * This ensures complete isolation from tenant authentication
 */
export function requireSuperAdmin(req: Request, res: Response, next: NextFunction): void {
  try {
    // Accept token from Authorization header (localStorage) OR cookie (fallback)
    // Authorization header is used for iframe-compatible auth
    const authHeader = req.headers.authorization;
    console.log('[SuperAdmin Middleware] Authorization header:', authHeader ? 'EXISTS' : 'NULL');
    const token = authHeader?.startsWith('Bearer ') 
      ? authHeader.substring(7) 
      : req.cookies?.superAuthToken;
    
    console.log('[SuperAdmin Middleware] Token extracted:', token ? 'EXISTS' : 'NULL');
    
    if (!token) {
      res.status(401).json({ error: "Super admin authentication required" });
      return;
    }

    const secret = process.env.SESSION_SECRET || 'default-secret-key-change-in-production';
    const decoded = jwt.verify(token, secret) as {
      userId: string;
      email: string;
      role: string;
      tenantId?: string | null;
      isSuperAdmin?: boolean;
      superAdminRole?: 'super_admin' | 'admin' | 'manager' | 'viewer' | null;
    };
    
    // Verify this is a super admin token (must have isSuperAdmin=true and tenantId=null)
    if (!decoded.isSuperAdmin || decoded.tenantId !== null) {
      res.status(403).json({ 
        error: "Forbidden. Super admin access required." 
      });
      return;
    }
    
    // Attach super admin user info to request (including superAdminRole)
    (req as any).user = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
      tenantId: null, // Super admins have no tenant
      isSuperAdmin: true,
      superAdminRole: decoded.superAdminRole || 'viewer',
    };

    // Create RLS context for global access (no tenant filtering)
    (req as any).rlsContext = createRLSContext({
      tenantId: null,
      isSuperAdmin: true,
      id: decoded.userId,
    });

    next();
  } catch (error) {
    console.error("Super admin auth middleware error:", error);
    res.status(401).json({ error: "Invalid or expired super admin session" });
  }
}

/**
 * Tenant admin only middleware
 * Requires authentication AND admin role within tenant
 */
export function requireTenantAdmin(req: Request, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    const user = (req as any).user;
    
    if (!user?.tenantId && !user?.isSuperAdmin) {
      res.status(403).json({ 
        error: "Forbidden. Tenant admin access required." 
      });
      return;
    }
    
    if (user.role !== 'admin' && !user.isSuperAdmin) {
      res.status(403).json({ 
        error: "Forbidden. Admin role required." 
      });
      return;
    }
    
    next();
  });
}

/**
 * Tenant-scoped middleware
 * Ensures user belongs to a specific tenant (no super admins)
 */
export function requireTenantMember(req: Request, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    const user = (req as any).user;
    
    if (!user?.tenantId) {
      res.status(403).json({ 
        error: "Forbidden. You must belong to a tenant to access this resource." 
      });
      return;
    }
    
    next();
  });
}

/**
 * Generate JWT token with tenant info
 */
export function generateAuthToken(user: {
  id: string;
  email: string;
  role: string;
  tenantId?: string | null;
  isSuperAdmin?: boolean;
  superAdminRole?: 'super_admin' | 'admin' | 'manager' | 'viewer' | null;
}): string {
  const secret = process.env.SESSION_SECRET || 'default-secret-key-change-in-production';
  
  return jwt.sign(
    {
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId || null,
      isSuperAdmin: user.isSuperAdmin || false,
      superAdminRole: user.superAdminRole || null,
    },
    secret,
    { expiresIn: '7d' }
  );
}

/**
 * Set auth cookie with token
 */
export function setAuthCookie(res: Response, token: string): void {
  const isProduction = process.env.NODE_ENV === 'production';
  
  res.cookie('authToken', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'lax' : false, // No SameSite in dev for Replit compatibility
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: '/',
  });
}

/**
 * Subscription status types
 */
export type SubscriptionStatus = 
  | "trial" 
  | "active" 
  | "grace_period" 
  | "past_due" 
  | "suspended" 
  | "cancelled" 
  | "expired" 
  | "blocked";

/**
 * Comprehensive subscription restrictions interface
 */
export interface SubscriptionRestrictions {
  canLogin: boolean;
  canAccessApp: boolean;
  canAccessDashboard: boolean;
  canAccessDashboardReadOnly: boolean;
  canAccessBilling: boolean;
  canCreateInvoices: boolean;
  canCreateEstimates: boolean;
  canCreateClients: boolean;
  canCreateCRMLeads: boolean;
  canUpdateRecords: boolean;
  canManageTeam: boolean;
  canUseAPI: boolean;
  canUseIntegrations: boolean;
  canUseAutomations: boolean;
  canUseWebhooks: boolean;
  canRunBackgroundJobs: boolean;
  canExportData: boolean;
  showWarningBanner: boolean;
  showPersistentAlert: boolean;
  showAdminBlockMessage: boolean;
  showReactivateCTA: boolean;
  redirectToBilling: boolean;
  bannerMessage?: string;
  alertMessage?: string;
}

/**
 * Get subscription restrictions for a given status
 */
export function getSubscriptionRestrictions(status: SubscriptionStatus): SubscriptionRestrictions {
  const restrictions: Record<SubscriptionStatus, SubscriptionRestrictions> = {
    trial: {
      canLogin: true,
      canAccessApp: true,
      canAccessDashboard: true,
      canAccessDashboardReadOnly: false,
      canAccessBilling: true,
      canCreateInvoices: true,
      canCreateEstimates: true,
      canCreateClients: true,
      canCreateCRMLeads: true,
      canUpdateRecords: true,
      canManageTeam: true,
      canUseAPI: false,
      canUseIntegrations: false,
      canUseAutomations: true,
      canUseWebhooks: false,
      canRunBackgroundJobs: true,
      canExportData: true,
      showWarningBanner: false,
      showPersistentAlert: false,
      showAdminBlockMessage: false,
      showReactivateCTA: false,
      redirectToBilling: false
    },
    active: {
      canLogin: true,
      canAccessApp: true,
      canAccessDashboard: true,
      canAccessDashboardReadOnly: false,
      canAccessBilling: true,
      canCreateInvoices: true,
      canCreateEstimates: true,
      canCreateClients: true,
      canCreateCRMLeads: true,
      canUpdateRecords: true,
      canManageTeam: true,
      canUseAPI: true,
      canUseIntegrations: true,
      canUseAutomations: true,
      canUseWebhooks: true,
      canRunBackgroundJobs: true,
      canExportData: true,
      showWarningBanner: false,
      showPersistentAlert: false,
      showAdminBlockMessage: false,
      showReactivateCTA: false,
      redirectToBilling: false
    },
    grace_period: {
      canLogin: true,
      canAccessApp: true,
      canAccessDashboard: true,
      canAccessDashboardReadOnly: true,
      canAccessBilling: true,
      canCreateInvoices: false,
      canCreateEstimates: false,
      canCreateClients: false,
      canCreateCRMLeads: false,
      canUpdateRecords: false,
      canManageTeam: false,
      canUseAPI: false,
      canUseIntegrations: false,
      canUseAutomations: false,
      canUseWebhooks: false,
      canRunBackgroundJobs: false,
      canExportData: true,
      showWarningBanner: true,
      showPersistentAlert: false,
      showAdminBlockMessage: false,
      showReactivateCTA: false,
      redirectToBilling: false,
      bannerMessage: "Payment failed. Please update your payment method within 3 days to avoid service interruption."
    },
    past_due: {
      canLogin: true,
      canAccessApp: true,
      canAccessDashboard: true,
      canAccessDashboardReadOnly: true,
      canAccessBilling: true,
      canCreateInvoices: false,
      canCreateEstimates: false,
      canCreateClients: false,
      canCreateCRMLeads: false,
      canUpdateRecords: false,
      canManageTeam: false,
      canUseAPI: false,
      canUseIntegrations: false,
      canUseAutomations: false,
      canUseWebhooks: false,
      canRunBackgroundJobs: false,
      canExportData: true,
      showWarningBanner: false,
      showPersistentAlert: true,
      showAdminBlockMessage: false,
      showReactivateCTA: false,
      redirectToBilling: false,
      alertMessage: "Your account is past due. Update payment immediately to restore full access."
    },
    suspended: {
      canLogin: true,
      canAccessApp: false,
      canAccessDashboard: false,
      canAccessDashboardReadOnly: false,
      canAccessBilling: true,
      canCreateInvoices: false,
      canCreateEstimates: false,
      canCreateClients: false,
      canCreateCRMLeads: false,
      canUpdateRecords: false,
      canManageTeam: false,
      canUseAPI: false,
      canUseIntegrations: false,
      canUseAutomations: false,
      canUseWebhooks: false,
      canRunBackgroundJobs: false,
      canExportData: false,
      showWarningBanner: false,
      showPersistentAlert: true,
      showAdminBlockMessage: false,
      showReactivateCTA: false,
      redirectToBilling: true,
      alertMessage: "Your account has been suspended due to non-payment. Please update your payment to restore access."
    },
    cancelled: {
      canLogin: true,
      canAccessApp: true,
      canAccessDashboard: true,
      canAccessDashboardReadOnly: true,
      canAccessBilling: true,
      canCreateInvoices: false,
      canCreateEstimates: false,
      canCreateClients: false,
      canCreateCRMLeads: false,
      canUpdateRecords: false,
      canManageTeam: false,
      canUseAPI: false,
      canUseIntegrations: false,
      canUseAutomations: false,
      canUseWebhooks: false,
      canRunBackgroundJobs: false,
      canExportData: true,
      showWarningBanner: true,
      showPersistentAlert: false,
      showAdminBlockMessage: false,
      showReactivateCTA: true,
      redirectToBilling: false,
      bannerMessage: "Your subscription has been cancelled. Your data is retained. Click Reactivate to restore full access."
    },
    expired: {
      canLogin: true,
      canAccessApp: false,
      canAccessDashboard: false,
      canAccessDashboardReadOnly: false,
      canAccessBilling: true,
      canCreateInvoices: false,
      canCreateEstimates: false,
      canCreateClients: false,
      canCreateCRMLeads: false,
      canUpdateRecords: false,
      canManageTeam: false,
      canUseAPI: false,
      canUseIntegrations: false,
      canUseAutomations: false,
      canUseWebhooks: false,
      canRunBackgroundJobs: false,
      canExportData: false,
      showWarningBanner: false,
      showPersistentAlert: true,
      showAdminBlockMessage: false,
      showReactivateCTA: true,
      redirectToBilling: true,
      alertMessage: "Your account has expired. Please subscribe to regain access."
    },
    blocked: {
      canLogin: true,
      canAccessApp: false,
      canAccessDashboard: false,
      canAccessDashboardReadOnly: false,
      canAccessBilling: false,
      canCreateInvoices: false,
      canCreateEstimates: false,
      canCreateClients: false,
      canCreateCRMLeads: false,
      canUpdateRecords: false,
      canManageTeam: false,
      canUseAPI: false,
      canUseIntegrations: false,
      canUseAutomations: false,
      canUseWebhooks: false,
      canRunBackgroundJobs: false,
      canExportData: false,
      showWarningBanner: false,
      showPersistentAlert: false,
      showAdminBlockMessage: true,
      showReactivateCTA: false,
      redirectToBilling: false,
      alertMessage: "Your account has been blocked by an administrator. Please contact support."
    }
  };
  
  return restrictions[status] || restrictions.active;
}

/**
 * All possible subscription permission keys
 */
export type SubscriptionPermission = keyof Omit<SubscriptionRestrictions, 'bannerMessage' | 'alertMessage'>;

/**
 * Middleware factory to check subscription status restrictions
 * 
 * @param requiredPermission - The permission to check (e.g., 'canCreateInvoices')
 */
export function requireSubscription(requiredPermission: SubscriptionPermission) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = (req as any).user;
      
      if (!user?.tenantId) {
        next();
        return;
      }
      
      const { storage } = await import('../storage');
      const tenant = await storage.getTenant(user.tenantId);
      
      if (!tenant) {
        res.status(404).json({ error: "Tenant not found" });
        return;
      }
      
      const status = tenant.status as SubscriptionStatus;
      const restrictions = getSubscriptionRestrictions(status);
      
      if (!restrictions[requiredPermission]) {
        const errorMessage = restrictions.alertMessage || restrictions.bannerMessage || "Access denied based on subscription status";
        
        res.status(403).json({ 
          error: errorMessage,
          subscriptionStatus: status,
          restriction: requiredPermission,
          restrictions: {
            redirectToBilling: restrictions.redirectToBilling,
            showReactivateCTA: restrictions.showReactivateCTA,
            showAdminBlockMessage: restrictions.showAdminBlockMessage
          }
        });
        return;
      }
      
      (req as any).subscriptionStatus = status;
      (req as any).subscriptionRestrictions = restrictions;
      
      next();
    } catch (error) {
      console.error("Subscription check error:", error);
      next();
    }
  };
}

/**
 * Simple middleware to check if tenant has app access
 * Blocks suspended/expired/blocked tenants entirely
 */
export function requireActiveSubscription(req: Request, res: Response, next: NextFunction): void {
  requireSubscription('canAccessApp')(req, res, next);
}
