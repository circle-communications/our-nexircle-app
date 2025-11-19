import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";

// Configure WebSocket for Neon
neonConfig.webSocketConstructor = ws;

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function verify() {
  console.log("\n🧪 STANDALONE RLS VERIFICATION TEST\n");
  console.log("This test will:");
  console.log("1. Create test tables with RLS policies");
  console.log("2. Test tenant isolation");
  console.log("3. Test super admin privileges");
  console.log("4. Test privilege escalation prevention\n");

  const client = await pool.connect();
  
  try {
    // === CLEANUP: Drop any existing test tables ===
    await client.query(`DROP TABLE IF EXISTS test_clients CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS test_users CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS test_tenants CASCADE;`);

    // === SETUP: Create test schema ===
    console.log("📋 Setting up test schema...");
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS test_tenants (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS test_users (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id VARCHAR REFERENCES test_tenants(id) ON DELETE CASCADE,
        username TEXT NOT NULL,
        is_super_admin BOOLEAN DEFAULT FALSE NOT NULL,
        CONSTRAINT test_user_tenant_check CHECK (
          (is_super_admin = TRUE AND tenant_id IS NULL) OR
          (is_super_admin = FALSE AND tenant_id IS NOT NULL)
        )
      );
    `);
    
    await client.query(`
      CREATE TABLE IF NOT EXISTS test_clients (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        tenant_id VARCHAR NOT NULL REFERENCES test_tenants(id) ON DELETE CASCADE,
        name TEXT NOT NULL
      );
    `);
    console.log("✓ Tables created\n");

    // === SETUP: Enable RLS and create policies ===
    console.log("🔒 Setting up Row-Level Security...");
    
    await client.query(`ALTER TABLE test_tenants ENABLE ROW LEVEL SECURITY;`);
    await client.query(`ALTER TABLE test_users ENABLE ROW LEVEL SECURITY;`);
    await client.query(`ALTER TABLE test_clients ENABLE ROW LEVEL SECURITY;`);

    // Policies for test_clients
    await client.query(`
      CREATE POLICY test_clients_select ON test_clients
      FOR SELECT
      USING (
        tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    
    await client.query(`
      CREATE POLICY test_clients_insert ON test_clients
      FOR INSERT
      WITH CHECK (
        tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);

    // Policies for test_users
    await client.query(`
      CREATE POLICY test_users_select ON test_users
      FOR SELECT
      USING (
        (tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR AND is_super_admin = FALSE) OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    
    await client.query(`
      CREATE POLICY test_users_update ON test_users
      FOR UPDATE
      USING (
        (tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR AND is_super_admin = FALSE) OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      )
      WITH CHECK (
        (tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR AND is_super_admin = FALSE) OR
        current_setting('app.current_tenant_id', TRUE) = 'super_admin'
      );
    `);
    
    console.log("✓ RLS policies created\n");

    // === Create test data ===
    console.log("📋 Creating test data...\n");
    
    // Set super admin context
    await client.query(`SET LOCAL app.current_tenant_id = 'super_admin';`);
    
    const tenantAResult = await client.query(
      `INSERT INTO test_tenants (name) VALUES ($1) RETURNING id, name;`,
      ['Test Company A']
    );
    const tenantA = tenantAResult.rows[0];
    console.log(`✓ Created Tenant A: ${tenantA.id}`);

    const tenantBResult = await client.query(
      `INSERT INTO test_tenants (name) VALUES ($1) RETURNING id, name;`,
      ['Test Company B']
    );
    const tenantB = tenantBResult.rows[0];
    console.log(`✓ Created Tenant B: ${tenantB.id}\n`);

    // === TEST 1: Create isolated data ===
    console.log("🧪 Test 1: Creating isolated client data...");
    
    await client.query(`SET LOCAL app.current_tenant_id = '${tenantA.id}';`);
    const clientAResult = await client.query(
      `INSERT INTO test_clients (tenant_id, name) VALUES ($1, $2) RETURNING id, name;`,
      [tenantA.id, 'Client from Tenant A']
    );
    const clientA = clientAResult.rows[0];
    console.log(`✓ Created client for Tenant A: ${clientA.id}`);

    await client.query(`SET LOCAL app.current_tenant_id = '${tenantB.id}';`);
    const clientBResult = await client.query(
      `INSERT INTO test_clients (tenant_id, name) VALUES ($1, $2) RETURNING id, name;`,
      [tenantB.id, 'Client from Tenant B']
    );
    const clientB = clientBResult.rows[0];
    console.log(`✓ Created client for Tenant B: ${clientB.id}\n`);

    // === TEST 2: Tenant A isolation ===
    console.log("🧪 Test 2: Verifying Tenant A can only see their data...");
    await client.query(`BEGIN;`);
    await client.query(`SET LOCAL app.current_tenant_id = '${tenantA.id}';`);
    const tenantAClients = await client.query(`SELECT * FROM test_clients;`);
    await client.query(`COMMIT;`);
    
    if (tenantAClients.rows.length !== 1 || tenantAClients.rows[0].id !== clientA.id) {
      throw new Error(`❌ FAIL: Tenant A isolation broken (saw ${tenantAClients.rows.length} rows)`);
    }
    console.log(`✓ PASS: Tenant A sees only their client\n`);

    // === TEST 3: Tenant B isolation ===
    console.log("🧪 Test 3: Verifying Tenant B can only see their data...");
    await client.query(`BEGIN;`);
    await client.query(`SET LOCAL app.current_tenant_id = '${tenantB.id}';`);
    const tenantBClients = await client.query(`SELECT * FROM test_clients;`);
    await client.query(`COMMIT;`);
    
    if (tenantBClients.rows.length !== 1 || tenantBClients.rows[0].id !== clientB.id) {
      throw new Error(`❌ FAIL: Tenant B isolation broken (saw ${tenantBClients.rows.length} rows)`);
    }
    console.log(`✓ PASS: Tenant B sees only their client\n`);

    // === TEST 4: Super admin sees all ===
    console.log("🧪 Test 4: Verifying super admin can see all data...");
    await client.query(`BEGIN;`);
    await client.query(`SET LOCAL app.current_tenant_id = 'super_admin';`);
    const allClients = await client.query(`SELECT * FROM test_clients;`);
    await client.query(`COMMIT;`);
    
    if (allClients.rows.length < 2) {
      throw new Error(`❌ FAIL: Super admin can't see all data (saw ${allClients.rows.length} rows)`);
    }
    console.log(`✓ PASS: Super admin sees all clients\n`);

    // === TEST 5: Cross-tenant write blocked ===
    console.log("🧪 Test 5: Testing cross-tenant write protection...");
    try {
      await client.query(`BEGIN;`);
      await client.query(`SET LOCAL app.current_tenant_id = '${tenantA.id}';`);
      await client.query(
        `INSERT INTO test_clients (tenant_id, name) VALUES ($1, $2);`,
        [tenantB.id, 'Malicious Client']
      );
      await client.query(`COMMIT;`);
      throw new Error(`❌ FAIL: Cross-tenant insert was allowed!`);
    } catch (error: any) {
      if (error.message.includes('FAIL')) {
        await client.query(`ROLLBACK;`).catch(() => {});
        throw error;
      }
      await client.query(`ROLLBACK;`).catch(() => {});
      console.log(`✓ PASS: Cross-tenant insert blocked\n`);
    }

    // === TEST 6: Create users for privilege tests ===
    console.log("🧪 Test 6: Creating test users...");
    
    await client.query(`SET LOCAL app.current_tenant_id = '${tenantA.id}';`);
    const regularUserResult = await client.query(
      `INSERT INTO test_users (tenant_id, username, is_super_admin) 
       VALUES ($1, $2, $3) RETURNING id;`,
      [tenantA.id, 'regular-user', false]
    );
    const regularUser = regularUserResult.rows[0];
    console.log(`✓ Created regular user: ${regularUser.id}`);

    await client.query(`SET LOCAL app.current_tenant_id = 'super_admin';`);
    const superAdminResult = await client.query(
      `INSERT INTO test_users (tenant_id, username, is_super_admin) 
       VALUES ($1, $2, $3) RETURNING id;`,
      [null, 'super-admin', true]
    );
    const superAdmin = superAdminResult.rows[0];
    console.log(`✓ Created super admin: ${superAdmin.id}\n`);

    // === TEST 7: Regular user cannot see super admin ===
    console.log("🧪 Test 7: Verifying regular user cannot see super admin...");
    await client.query(`BEGIN;`);
    await client.query(`SET LOCAL app.current_tenant_id = '${tenantA.id}';`);
    const visibleUsers = await client.query(`SELECT * FROM test_users;`);
    await client.query(`COMMIT;`);
    
    const canSeeSuperAdmin = visibleUsers.rows.some((u: any) => u.id === superAdmin.id);
    if (canSeeSuperAdmin) {
      throw new Error(`❌ FAIL: Regular user can see super admin!`);
    }
    console.log(`✓ PASS: Super admin invisible to regular users\n`);

    // === TEST 8: Regular user cannot modify super admin ===
    console.log("🧪 Test 8: Verifying regular user cannot modify super admin...");
    await client.query(`BEGIN;`);
    await client.query(`SET LOCAL app.current_tenant_id = '${tenantA.id}';`);
    await client.query(
      `UPDATE test_users SET username = $1 WHERE id = $2;`,
      ['pwned', superAdmin.id]
    );
    await client.query(`COMMIT;`);
    
    // Verify no change
    await client.query(`BEGIN;`);
    await client.query(`SET LOCAL app.current_tenant_id = 'super_admin';`);
    const unchangedResult = await client.query(
      `SELECT username FROM test_users WHERE id = $1;`,
      [superAdmin.id]
    );
    await client.query(`COMMIT;`);
    
    if (unchangedResult.rows[0].username !== 'super-admin') {
      throw new Error(`❌ FAIL: Regular user modified super admin!`);
    }
    console.log(`✓ PASS: Super admin modification blocked\n`);

    // === CLEANUP ===
    console.log("🧹 Cleaning up test data...");
    await client.query(`SET LOCAL app.current_tenant_id = 'super_admin';`);
    await client.query(`DROP TABLE IF EXISTS test_clients CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS test_users CASCADE;`);
    await client.query(`DROP TABLE IF EXISTS test_tenants CASCADE;`);
    console.log(`✓ Cleanup complete\n`);

    console.log("✅ ALL 8 TESTS PASSED!\n");
    console.log("🎉 Row-Level Security is working correctly:");
    console.log("  ✓ Tenant isolation enforced");
    console.log("  ✓ Super admin has full access");
    console.log("  ✓ Cross-tenant writes blocked");
    console.log("  ✓ Super admin accounts protected from regular users");
    console.log("  ✓ Privilege escalation prevented\n");

  } catch (error) {
    console.error("\n❌ VERIFICATION FAILED:", error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run verification
verify()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
