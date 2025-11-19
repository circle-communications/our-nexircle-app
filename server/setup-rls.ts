import { db, pool } from "./db";
import { sql } from "drizzle-orm";

/**
 * Row-Level Security (RLS) Setup for Multi-Tenant SaaS
 * 
 * This script enables RLS on all tenant-scoped tables and creates policies
 * that enforce tenant isolation at the database level.
 * 
 * RLS Policies enforce that:
 * 1. Users can only access data from their own tenant
 * 2. Super admins (is_super_admin = true) can access all tenants
 * 3. All INSERT/UPDATE operations must include valid tenant_id
 */

export async function setupRowLevelSecurity() {
  console.log("🔒 Setting up Row-Level Security policies...");

  try {
    // List of all tenant-scoped tables that need RLS
    const tenantScopedTables = [
      // Core Business Tables
      "clients",
      "invoices",
      "invoice_items",
      "estimates",
      "estimate_items",
      "credit_notes",
      "credit_note_items",
      "delivery_notes",
      "delivery_note_items",
      "expenses",
      "expense_items",
      "recurring_invoices",
      "recurring_invoice_items",
      "recurring_expenses",
      "recurring_expense_items",
      "payments",
      "projects",
      "time_entries",
      
      // Items & Services
      "items",
      
      // Tax & Banking
      "taxes",
      "bank_accounts",
      "bank_transactions",
      
      // Organization
      "users",
      "roles",
      "permissions",
      "role_permissions",
      "role_assignments",
      
      // Audit & Logs
      "audit_log",
      
      // Templates & Customization
      "invoice_templates",
      "email_templates",
      "tenant_templates",
      "tenant_feature_flags",
      "tenant_settings",
      
      // Billing & Usage
      "billing_events",
      "tenant_usage_logs",
      "tenant_audit_logs",
      "tenant_rate_limits"
    ];

    // Enable RLS on all tenant-scoped tables
    for (const table of tenantScopedTables) {
      await db.execute(sql.raw(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`));
      console.log(`✓ Enabled RLS on ${table}`);
    }

    // Create policies for each tenant-scoped table
    // Policy structure:
    // 1. tenant_isolation_policy: Restricts SELECT to own tenant or super admin
    // 2. tenant_insert_policy: Restricts INSERT to own tenant
    // 3. tenant_update_policy: Restricts UPDATE to own tenant or super admin
    // 4. tenant_delete_policy: Restricts DELETE to own tenant or super admin

    for (const table of tenantScopedTables) {
      // Handle users table specially (has is_super_admin column)
      if (table === "users") {
        // SELECT: Own tenant OR super admin
        await db.execute(sql.raw(`
          CREATE POLICY ${table}_tenant_isolation_policy ON ${table}
          FOR SELECT
          USING (
            tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          );
        `));

        // INSERT: Prevent privilege escalation - regular users cannot create super admins
        await db.execute(sql.raw(`
          CREATE POLICY ${table}_tenant_insert_policy ON ${table}
          FOR INSERT
          WITH CHECK (
            (
              tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
              AND (is_super_admin = FALSE OR is_super_admin IS NULL)
            )
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          );
        `));

        // UPDATE: Prevent privilege escalation and super admin tampering
        // Regular users can only update non-super-admin users in their tenant
        // Super admins can update anyone
        await db.execute(sql.raw(`
          CREATE POLICY ${table}_tenant_update_policy ON ${table}
          FOR UPDATE
          USING (
            (
              tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
              AND (is_super_admin = FALSE OR is_super_admin IS NULL)
            )
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          )
          WITH CHECK (
            (
              tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
              AND (is_super_admin = FALSE OR is_super_admin IS NULL)
            )
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          );
        `));

        // DELETE: Prevent super admin deletion by regular users
        // Regular users can only delete non-super-admin users in their tenant
        // Super admins can delete anyone
        await db.execute(sql.raw(`
          CREATE POLICY ${table}_tenant_delete_policy ON ${table}
          FOR DELETE
          USING (
            (
              tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
              AND (is_super_admin = FALSE OR is_super_admin IS NULL)
            )
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          );
        `));
      } else {
        // Standard policies for non-user tables
        // SELECT: Own tenant OR super admin
        await db.execute(sql.raw(`
          CREATE POLICY ${table}_tenant_isolation_policy ON ${table}
          FOR SELECT
          USING (
            tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          );
        `));

        // INSERT: Must match current tenant OR super admin can insert for any tenant
        await db.execute(sql.raw(`
          CREATE POLICY ${table}_tenant_insert_policy ON ${table}
          FOR INSERT
          WITH CHECK (
            tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          );
        `));

        // UPDATE: Own tenant OR super admin can update any tenant
        await db.execute(sql.raw(`
          CREATE POLICY ${table}_tenant_update_policy ON ${table}
          FOR UPDATE
          USING (
            tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          )
          WITH CHECK (
            tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          );
        `));

        // DELETE: Own tenant OR super admin
        await db.execute(sql.raw(`
          CREATE POLICY ${table}_tenant_delete_policy ON ${table}
          FOR DELETE
          USING (
            tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
            OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
          );
        `));
      }

      console.log(`✓ Created RLS policies for ${table}`);
    }

    console.log("\n✅ Row-Level Security setup complete!");
    console.log("\nTo use RLS in your application:");
    console.log("1. Set tenant context: SET LOCAL app.current_tenant_id = 'tenant-uuid';");
    console.log("2. Set admin context: SET LOCAL app.is_super_admin = TRUE;");
    console.log("\nAll queries will now be automatically filtered by tenant_id!");

  } catch (error) {
    console.error("❌ Error setting up RLS:", error);
    throw error;
  }
}

/**
 * DEPRECATED: Use withRLS() from server/middleware/rls-simple.ts instead
 * These helpers are kept for backwards compatibility but should not be used.
 * They do not guarantee connection isolation and are unsafe.
 */

// Removed setTenantContext() and clearTenantContext() - use withRLS() instead

/**
 * Drop all RLS policies (for testing or reset)
 */
export async function dropRowLevelSecurity() {
  console.log("🔓 Dropping Row-Level Security policies...");

  const tenantScopedTables = [
    "clients", "invoices", "invoice_items", "estimates", "estimate_items",
    "credit_notes", "credit_note_items", "delivery_notes", "delivery_note_items",
    "expenses", "expense_items", "recurring_invoices", "recurring_invoice_items",
    "recurring_expenses", "recurring_expense_items", "payments", "projects",
    "time_entries", "items", "taxes", "bank_accounts", "bank_transactions",
    "users", "roles", "permissions", "role_permissions", "role_assignments",
    "audit_log", "invoice_templates", "email_templates", "tenant_templates",
    "tenant_feature_flags", "tenant_settings", "billing_events",
    "tenant_usage_logs", "tenant_audit_logs", "tenant_rate_limits"
  ];

  try {
    for (const table of tenantScopedTables) {
      // Drop all policies for this table
      await db.execute(sql.raw(`DROP POLICY IF EXISTS ${table}_tenant_isolation_policy ON ${table};`));
      await db.execute(sql.raw(`DROP POLICY IF EXISTS ${table}_tenant_insert_policy ON ${table};`));
      await db.execute(sql.raw(`DROP POLICY IF EXISTS ${table}_tenant_update_policy ON ${table};`));
      await db.execute(sql.raw(`DROP POLICY IF EXISTS ${table}_tenant_delete_policy ON ${table};`));

      // Disable RLS
      await db.execute(sql.raw(`ALTER TABLE ${table} DISABLE ROW LEVEL SECURITY;`));

      console.log(`✓ Dropped RLS policies for ${table}`);
    }

    console.log("\n✅ Row-Level Security teardown complete!");
  } catch (error) {
    console.error("❌ Error dropping RLS:", error);
    throw error;
  }
}

// If run directly, execute setup
if (require.main === module) {
  setupRowLevelSecurity()
    .then(() => {
      console.log("\n🎉 RLS setup completed successfully!");
      process.exit(0);
    })
    .catch((error) => {
      console.error("\n💥 RLS setup failed:", error);
      process.exit(1);
    })
    .finally(() => {
      pool.end();
    });
}
