import { Request, Response, NextFunction } from "express";
import { db } from "../db";
import { sql } from "drizzle-orm";

/**
 * RLS Context Middleware
 * 
 * Automatically sets PostgreSQL session variables for Row-Level Security
 * based on the authenticated user's tenant_id and admin status.
 * 
 * This middleware should be applied AFTER authentication middleware.
 * 
 * Usage:
 *   app.use(authMiddleware);  // Sets req.user with tenantId and isSuperAdmin
 *   app.use(rlsContextMiddleware);  // Sets RLS context from req.user
 */

export interface RLSUser {
  id: string;
  tenantId: string | null;
  isSuperAdmin: boolean;
  email: string;
}

/**
 * Set RLS context for the current database session
 * Uses parameterized queries to prevent SQL injection
 * Uses SET (not SET LOCAL) to persist across queries in the session
 */
export async function setRLSContext(
  tenantId: string | null,
  isSuperAdmin: boolean
): Promise<void> {
  // Set tenant context using parameterized query (prevents SQL injection)
  // Use SET (not SET LOCAL) so it persists across queries in the connection
  const tenantValue = tenantId || '';
  await db.execute(
    sql`SELECT set_config('app.current_tenant_id', ${tenantValue}, false);`
  );

  // Set super admin flag using parameterized query
  await db.execute(
    sql`SELECT set_config('app.is_super_admin', ${isSuperAdmin ? 'true' : 'false'}, false);`
  );
}

/**
 * Middleware to automatically set RLS context from authenticated user
 * Expects req.user to have tenantId and isSuperAdmin properties
 */
export function rlsContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  // Skip if no user is authenticated
  const user = req.user as any;
  if (!user) {
    return next();
  }

  const tenantId = user.tenantId || user.tenant_id || null;
  const isSuperAdmin = user.isSuperAdmin || user.is_super_admin || false;

  // Set RLS context for this request's database queries
  setRLSContext(tenantId, isSuperAdmin)
    .then(() => next())
    .catch((error) => {
      console.error("Failed to set RLS context:", error);
      res.status(500).json({ error: "Internal server error" });
    });
}

/**
 * Wrapper for database transactions with RLS context
 * 
 * Use this for multi-query transactions that need RLS enforcement:
 * 
 * await withRLSTransaction(tenantId, isSuperAdmin, async (tx) => {
 *   const invoice = await tx.insert(invoices).values({...});
 *   await tx.insert(invoiceItems).values({...});
 * });
 */
export async function withRLSTransaction<T>(
  tenantId: string | null,
  isSuperAdmin: boolean,
  callback: (tx: any) => Promise<T>
): Promise<T> {
  return await db.transaction(async (tx) => {
    // Set RLS context within transaction
    await setRLSContext(tenantId, isSuperAdmin);
    
    // Execute callback with transaction context
    return await callback(tx);
  });
}

/**
 * Helper to execute query with explicit tenant context
 * Useful for background jobs or system operations
 */
export async function withTenantContext<T>(
  tenantId: string,
  callback: () => Promise<T>
): Promise<T> {
  await setRLSContext(tenantId, false);
  try {
    return await callback();
  } finally {
    // Reset context after query (use safe RESET command)
    await db.execute(sql`SELECT set_config('app.current_tenant_id', '', false);`);
    await db.execute(sql`SELECT set_config('app.is_super_admin', 'false', false);`);
  }
}

/**
 * Helper to execute query as super admin
 * Use sparingly and only for legitimate admin operations
 */
export async function withSuperAdminContext<T>(
  callback: () => Promise<T>
): Promise<T> {
  await setRLSContext(null, true);
  try {
    return await callback();
  } finally {
    // Reset context after query (use safe RESET command)
    await db.execute(sql`SELECT set_config('app.current_tenant_id', '', false);`);
    await db.execute(sql`SELECT set_config('app.is_super_admin', 'false', false);`);
  }
}
