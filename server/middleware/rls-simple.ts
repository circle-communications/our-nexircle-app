import { PoolClient } from "@neondatabase/serverless";
import { pool } from "../db";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "@shared/schema";

/**
 * Simple, Working RLS Implementation
 * 
 * This provides a transaction-scoped RLS helper that ACTUALLY WORKS.
 * All queries within the callback share the same connection with RLS enforced.
 * 
 * Usage in routes:
 * 
 *   await withRLS(req.user.tenantId, req.user.isSuperAdmin, async (db) => {
 *     const invoices = await db.select().from(schema.invoices);
 *     const clients = await db.select().from(schema.clients);
 *     // All queries automatically filtered by tenant_id
 *   });
 */

/**
 * Execute queries with RLS enforcement
 * 
 * @param tenantId - The tenant ID to scope queries to (null for super admin)
 * @param isSuperAdmin - Whether the user is a super administrator
 * @param callback - Function containing queries to execute with RLS
 * @returns Result of the callback
 * 
 * @example
 * // In a route handler:
 * router.get('/invoices', async (req, res) => {
 *   const result = await withRLS(req.user.tenantId, req.user.isSuperAdmin, async (db) => {
 *     return await db.select().from(invoices);
 *   });
 *   res.json(result);
 * });
 */
export async function withRLS<T>(
  tenantId: string | null,
  isSuperAdmin: boolean,
  callback: (db: ReturnType<typeof drizzle>) => Promise<T>
): Promise<T> {
  // Acquire dedicated connection from pool
  const client: PoolClient = await pool.connect();

  try {
    // Start transaction
    await client.query('BEGIN');

    // Set RLS context variables (transaction-scoped)
    const tenantValue = tenantId || '';
    await client.query(
      'SELECT set_config($1, $2, true)',
      ['app.current_tenant_id', tenantValue]
    );
    await client.query(
      'SELECT set_config($1, $2, true)',
      ['app.is_super_admin', isSuperAdmin ? 'true' : 'false']
    );

    // Create Drizzle instance for this connection
    const db = drizzle({ client, schema });

    // Execute callback with RLS-enforced queries
    const result = await callback(db);

    // Commit transaction
    await client.query('COMMIT');

    return result;
  } catch (error) {
    // Rollback on error
    await client.query('ROLLBACK');
    throw error;
  } finally {
    // Always release connection back to pool
    client.release();
  }
}

/**
 * Execute queries as a specific tenant (for background jobs/admin operations)
 */
export async function withTenant<T>(
  tenantId: string,
  callback: (db: ReturnType<typeof drizzle>) => Promise<T>
): Promise<T> {
  return withRLS(tenantId, false, callback);
}

/**
 * Execute queries as super admin (access all tenants)
 * Use sparingly and log all usage for audit purposes
 */
export async function withSuperAdmin<T>(
  callback: (db: ReturnType<typeof drizzle>) => Promise<T>
): Promise<T> {
  return withRLS(null, true, callback);
}

/**
 * Example usage in a route:
 * 
 * router.get('/invoices', async (req, res) => {
 *   try {
 *     const invoices = await withRLS(
 *       req.user.tenantId,
 *       req.user.isSuperAdmin,
 *       async (db) => {
 *         return await db.select().from(schema.invoices);
 *       }
 *     );
 *     res.json(invoices);
 *   } catch (error) {
 *     res.status(500).json({ error: 'Failed to fetch invoices' });
 *   }
 * });
 * 
 * // Background job example:
 * async function processInvoicesForTenant(tenantId: string) {
 *   await withTenant(tenantId, async (db) => {
 *     const unpaidInvoices = await db.select()
 *       .from(schema.invoices)
 *       .where(eq(schema.invoices.status, 'unpaid'));
 *     
 *     // Process invoices...
 *   });
 * }
 * 
 * // Admin operation example:
 * async function generateReportForAllTenants() {
 *   await withSuperAdmin(async (db) => {
 *     const allTenants = await db.select().from(schema.tenants);
 *     // Process all tenants...
 *   });
 * }
 */
