/**
 * RLS Context Type
 * 
 * This context must be passed to all storage methods to enforce
 * Row-Level Security (RLS) and tenant isolation.
 */

export interface RLSContext {
  tenantId: string | null;
  isSuperAdmin: boolean;
  userId?: string;  // Optional: for audit logging
}

/**
 * Create RLS context from authenticated user
 * 
 * @example
 * // In a route handler after authentication:
 * const ctx = createRLSContext(req.user);
 * const invoices = await storage.getAllInvoices(ctx);
 */
export function createRLSContext(user: {
  tenantId?: string | null;
  tenant_id?: string | null;
  isSuperAdmin?: boolean;
  is_super_admin?: boolean;
  id?: string;
}): RLSContext {
  return {
    tenantId: user.tenantId || user.tenant_id || null,
    isSuperAdmin: user.isSuperAdmin || user.is_super_admin || false,
    userId: user.id
  };
}

/**
 * Require tenant ID from RLS context
 * 
 * Guards against missing tenantId and returns the concrete tenant ID.
 * Throws error if tenantId is null (e.g., super admin without explicit tenant selection).
 * 
 * @param ctx - RLS context from authenticated user
 * @returns Concrete tenant ID (never null)
 * @throws Error if tenantId is null
 * 
 * @example
 * // In a storage method:
 * const tenantId = requireTenant(ctx);
 * const invoices = await db.select().from(invoicesTable).where(eq(invoicesTable.tenantId, tenantId));
 */
export function requireTenant(ctx: RLSContext): string {
  if (!ctx.tenantId) {
    throw new Error(
      'Tenant ID required for this operation. ' +
      (ctx.isSuperAdmin 
        ? 'Super admins must select a tenant or use cross-tenant methods.' 
        : 'User must belong to a tenant.')
    );
  }
  return ctx.tenantId;
}
