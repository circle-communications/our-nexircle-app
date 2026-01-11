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
 * Get subscription restrictions for a given status
 */
export function getSubscriptionRestrictions(status: SubscriptionStatus) {
  const restrictions: Record<SubscriptionStatus, {
    canAccessApp: boolean;
    canCreateInvoices: boolean;
    canAccessDashboard: boolean;
    canManageTeam: boolean;
    showWarningBanner: boolean;
  }> = {
    trial: {
      canAccessApp: true,
      canCreateInvoices: true,
      canAccessDashboard: true,
      canManageTeam: true,
      showWarningBanner: false
    },
    active: {
      canAccessApp: true,
      canCreateInvoices: true,
      canAccessDashboard: true,
      canManageTeam: true,
      showWarningBanner: false
    },
    grace_period: {
      canAccessApp: true,
      canCreateInvoices: true,
      canAccessDashboard: true,
      canManageTeam: false,
      showWarningBanner: true
    },
    past_due: {
      canAccessApp: true,
      canCreateInvoices: false,
      canAccessDashboard: true,
      canManageTeam: false,
      showWarningBanner: true
    },
    suspended: {
      canAccessApp: false,
      canCreateInvoices: false,
      canAccessDashboard: false,
      canManageTeam: false,
      showWarningBanner: false
    },
    cancelled: {
      canAccessApp: true,
      canCreateInvoices: false,
      canAccessDashboard: true,
      canManageTeam: false,
      showWarningBanner: true
    },
    expired: {
      canAccessApp: false,
      canCreateInvoices: false,
      canAccessDashboard: false,
      canManageTeam: false,
      showWarningBanner: false
    },
    blocked: {
      canAccessApp: false,
      canCreateInvoices: false,
      canAccessDashboard: false,
      canManageTeam: false,
      showWarningBanner: false
    }
  };
  
  return restrictions[status] || restrictions.active;
}

/**
 * Middleware factory to check subscription status restrictions
 * 
 * @param requiredPermission - The permission to check (e.g., 'canCreateInvoices')
 */
export function requireSubscription(
  requiredPermission: 'canAccessApp' | 'canCreateInvoices' | 'canAccessDashboard' | 'canManageTeam'
) {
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
        const statusMessages: Record<string, string> = {
          suspended: "Your account has been suspended. Please contact support.",
          expired: "Your subscription has expired. Please renew to continue.",
          blocked: "Your account has been blocked. Please contact support.",
          past_due: "Your account is past due. Please update your payment method.",
          cancelled: "Your subscription has been cancelled. Please resubscribe.",
          grace_period: "Your payment is overdue. Please update your payment method."
        };
        
        res.status(403).json({ 
          error: statusMessages[status] || "Access denied",
          subscriptionStatus: status,
          restriction: requiredPermission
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
