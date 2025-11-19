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
