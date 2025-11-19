import { Request, Response, NextFunction } from "express";
import { pool } from "../db";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "@shared/schema";
import { PoolClient } from "@neondatabase/serverless";

/**
 * RLS Connection Middleware
 * 
 * Ensures Row-Level Security by:
 * 1. Acquiring a dedicated connection from the pool for each request
 * 2. Setting RLS session variables on that connection
 * 3. Making the connection available for all queries in the request
 * 4. Properly releasing the connection after the request completes
 * 
 * This guarantees that RLS policies are enforced because all queries
 * in a request share the same connection with RLS context set.
 */

// Extend Express Request to include RLS-configured database connection
declare global {
  namespace Express {
    interface Request {
      db?: ReturnType<typeof drizzle>;
      dbClient?: PoolClient;
      tenantId?: string | null;
      isSuperAdmin?: boolean;
    }
  }
}

/**
 * Middleware that acquires a connection, sets RLS context, and makes it available
 * 
 * Usage:
 *   app.use(authMiddleware);  // Sets req.user
 *   app.use(rlsConnectionMiddleware);  // Acquires connection & sets RLS
 *   
 *   // In route handlers:
 *   const invoices = await req.db.select().from(invoicesTable);
 */
export function rlsConnectionMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  // Extract tenant context from authenticated user
  const user = req.user as any;
  const tenantId = user?.tenantId || user?.tenant_id || null;
  const isSuperAdmin = user?.isSuperAdmin || user?.is_super_admin || false;

  // Store for later use
  req.tenantId = tenantId;
  req.isSuperAdmin = isSuperAdmin;

  // Acquire a dedicated connection from the pool
  pool.connect().then((client) => {
    req.dbClient = client;

    // Create a Drizzle instance bound to this specific connection
    req.db = drizzle({ client, schema });

    // Set RLS context using SET LOCAL (transaction-scoped)
    // We'll wrap all queries in a transaction to ensure SET LOCAL persists
    return client.query('BEGIN').then(() => {
      const tenantValue = tenantId || '';
      
      // Set session variables using parameterized queries
      return Promise.all([
        client.query('SELECT set_config($1, $2, true)', ['app.current_tenant_id', tenantValue]),
        client.query('SELECT set_config($1, $2, true)', ['app.is_super_admin', isSuperAdmin ? 'true' : 'false'])
      ]);
    });
  }).then(() => {
    // RLS context is set, proceed with request
    next();
  }).catch((error) => {
    console.error("Failed to acquire connection and set RLS context:", error);
    
    // Clean up on error
    if (req.dbClient) {
      req.dbClient.release();
    }
    
    res.status(500).json({ error: "Database connection error" });
  });
}

/**
 * Middleware to clean up the connection after request completes
 * 
 * MUST be registered AFTER all route handlers:
 *   app.use(rlsConnectionMiddleware);
 *   app.use('/api', routes);
 *   app.use(rlsCleanupMiddleware);  // Cleanup AFTER routes
 */
export function rlsCleanupMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
) {
  // Use res.on('finish') to ensure cleanup happens after response is sent
  const originalEnd = res.end;
  
  res.end = function(this: Response, ...args: any[]) {
    // Commit or rollback the transaction and release connection
    if (req.dbClient) {
      // Determine if we should commit or rollback based on response status
      const shouldCommit = res.statusCode < 400;
      
      const cleanup = shouldCommit 
        ? req.dbClient.query('COMMIT')
        : req.dbClient.query('ROLLBACK');
      
      cleanup
        .then(() => {
          req.dbClient!.release();
        })
        .catch((error) => {
          console.error("Error during connection cleanup:", error);
          req.dbClient!.release();
        });
    }
    
    // Call original res.end
    return originalEnd.apply(this, args as any);
  };
  
  next();
}

/**
 * Helper function to set RLS context on a specific client (for background jobs)
 */
export async function setClientRLSContext(
  client: PoolClient,
  tenantId: string | null,
  isSuperAdmin: boolean
): Promise<void> {
  const tenantValue = tenantId || '';
  
  await client.query('BEGIN');
  await client.query('SELECT set_config($1, $2, true)', ['app.current_tenant_id', tenantValue]);
  await client.query('SELECT set_config($1, $2, true)', ['app.is_super_admin', isSuperAdmin ? 'true' : 'false']);
}

/**
 * Helper for background jobs that need RLS context
 */
export async function withRLSConnection<T>(
  tenantId: string | null,
  isSuperAdmin: boolean,
  callback: (db: ReturnType<typeof drizzle>) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  
  try {
    // Set RLS context
    await setClientRLSContext(client, tenantId, isSuperAdmin);
    
    // Create Drizzle instance for this connection
    const db = drizzle({ client, schema });
    
    // Execute callback
    const result = await callback(db);
    
    // Commit transaction
    await client.query('COMMIT');
    
    return result;
  } catch (error) {
    // Rollback on error
    await client.query('ROLLBACK');
    throw error;
  } finally {
    // Always release connection
    client.release();
  }
}
