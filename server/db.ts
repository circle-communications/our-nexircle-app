import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/**
 * DEPRECATED: Direct use of global db bypasses Row-Level Security (RLS)
 * 
 * ⚠️ WARNING: Using this global db instance will NOT enforce tenant isolation!
 * All queries using this instance can access data from ANY tenant.
 * 
 * INSTEAD, use withRLS() from 'server/middleware/rls-simple':
 * 
 * @example
 * import { withRLS } from './server/middleware/rls-simple';
 * 
 * const invoices = await withRLS(tenantId, isSuperAdmin, async (db) => {
 *   return await db.select().from(schema.invoices);
 * });
 * 
 * This global db is kept for:
 * - Migration scripts
 * - Setup scripts (like setup-rls.ts)
 * - Admin tools that explicitly bypass RLS
 * 
 * All application routes and storage methods MUST use withRLS() instead.
 */
export const db = drizzle({ client: pool, schema });
