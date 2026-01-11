import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { createRLSContext, RLSContext } from '../rls-context';
import { storage } from '../storage';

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
 * Also checks tenant status and sets tenantSuspended flag.
 */
export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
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

    // Check tenant status for suspended state
    if (decoded.tenantId && !decoded.isSuperAdmin) {
      const tenant = await storage.getTenant(decoded.tenantId);
      (req as any).tenantSuspended = tenant?.status === 'suspended';
    } else {
      (req as any).tenantSuspended = false;
    }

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
 * Require active tenant middleware
 * Blocks suspended tenants from accessing the API (except allowed endpoints)
 * Must be used after requireAuth middleware
 */
export function requireActiveTenant(req: Request, res: Response, next: NextFunction): void {
  const user = (req as any).user;
  
  // Super admins bypass this check
  if (user?.isSuperAdmin) {
    next();
    return;
  }
  
  // Check if tenant is suspended (this will be populated by requireAuth after we update it)
  if ((req as any).tenantSuspended) {
    res.status(403).json({ 
      error: "Account suspended",
      code: "TENANT_SUSPENDED",
      message: "Your account has been suspended. Please make a payment to restore access.",
      requiresPayment: true
    });
    return;
  }
  
  next();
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
