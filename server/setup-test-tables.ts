import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";

// Configure WebSocket for Neon
neonConfig.webSocketConstructor = ws;

// Create pool
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function setupTestTables() {
  console.log("\n🔧 Setting up test tables for RLS verification...\n");

  const client = await pool.connect();
  
  try {
    // Create tenants table
    await client.query(`
      CREATE TABLE IF NOT EXISTS tenants (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        subdomain TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW() NOT NULL
      );
    `);
    console.log("✓ Created tenants table");

    // Create users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id VARCHAR REFERENCES tenants(id) ON DELETE CASCADE,
        username TEXT NOT NULL,
        email TEXT NOT NULL,
        name TEXT NOT NULL,
        password TEXT,
        is_super_admin BOOLEAN DEFAULT FALSE NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW() NOT NULL,
        CONSTRAINT user_tenant_check CHECK (
          (is_super_admin = TRUE AND tenant_id IS NULL) OR
          (is_super_admin = FALSE AND tenant_id IS NOT NULL)
        )
      );
    `);
    console.log("✓ Created users table");

    // Create clients table
    await client.query(`
      CREATE TABLE IF NOT EXISTS clients (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id VARCHAR NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT NOW() NOT NULL,
        updated_at TIMESTAMP DEFAULT NOW() NOT NULL
      );
    `);
    console.log("✓ Created clients table");

    // Enable RLS
    await client.query(`ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;`);
    await client.query(`ALTER TABLE users ENABLE ROW LEVEL SECURITY;`);
    await client.query(`ALTER TABLE clients ENABLE ROW LEVEL SECURITY;`);
    console.log("✓ Enabled RLS on all tables");

    // Create RLS policies for tenants
    await client.query(`
      CREATE POLICY tenants_isolation_policy ON tenants
      FOR SELECT
      USING (
        id = current_setting('app.current_tenant_id', TRUE)::VARCHAR OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    console.log("✓ Created tenants SELECT policy");

    // Create RLS policies for users
    await client.query(`
      CREATE POLICY users_select_policy ON users
      FOR SELECT
      USING (
        (tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR AND is_super_admin = FALSE) OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    console.log("✓ Created users SELECT policy");

    await client.query(`
      CREATE POLICY users_insert_policy ON users
      FOR INSERT
      WITH CHECK (
        (tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR AND is_super_admin = FALSE) OR
        (current_setting('app.current_tenant_id', TRUE) = 'super_admin' AND is_super_admin = TRUE AND tenant_id IS NULL) OR
        (current_setting('app.current_tenant_id', TRUE) = 'super_admin' AND is_super_admin = FALSE)
      );
    `);
    console.log("✓ Created users INSERT policy");

    await client.query(`
      CREATE POLICY users_update_policy ON users
      FOR UPDATE
      USING (
        (tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR AND is_super_admin = FALSE) OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      )
      WITH CHECK (
        (tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR AND is_super_admin = FALSE) OR
        (current_setting('app.current_tenant_id', TRUE) = 'super_admin')
      );
    `);
    console.log("✓ Created users UPDATE policy");

    await client.query(`
      CREATE POLICY users_delete_policy ON users
      FOR DELETE
      USING (
        (tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR AND is_super_admin = FALSE) OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    console.log("✓ Created users DELETE policy");

    // Create RLS policies for clients
    await client.query(`
      CREATE POLICY clients_select_policy ON clients
      FOR SELECT
      USING (
        tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    console.log("✓ Created clients SELECT policy");

    await client.query(`
      CREATE POLICY clients_insert_policy ON clients
      FOR INSERT
      WITH CHECK (
        tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    console.log("✓ Created clients INSERT policy");

    await client.query(`
      CREATE POLICY clients_update_policy ON clients
      FOR UPDATE
      USING (
        tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    console.log("✓ Created clients UPDATE policy");

    await client.query(`
      CREATE POLICY clients_delete_policy ON clients
      FOR DELETE
      USING (
        tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    console.log("✓ Created clients DELETE policy");

    console.log("\n✅ Test tables and RLS policies created successfully!\n");

  } catch (error: any) {
    if (error.message?.includes('already exists')) {
      console.log("\n⚠️  Tables already exist, skipping creation\n");
    } else {
      console.error("\n❌ Error setting up tables:", error);
      throw error;
    }
  } finally {
    client.release();
    await pool.end();
  }
}

// Run setup
setupTestTables()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
