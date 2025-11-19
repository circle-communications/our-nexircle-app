import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { eq, sql } from "drizzle-orm";
import ws from "ws";
import * as schema from "../shared/schema";

// Configure WebSocket for Neon
neonConfig.webSocketConstructor = ws;

// Create pool
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Create RLS helper functions
function withTenant(tenantId: string, callback: (db: any) => Promise<any>) {
  return pool.connect().then(async (client) => {
    try {
      await client.query(`SET LOCAL app.current_tenant_id = '${tenantId}';`);
      const db = drizzle(client as any, { schema });
      return await callback(db);
    } finally {
      client.release();
    }
  });
}

function withSuperAdmin(callback: (db: any) => Promise<any>) {
  return pool.connect().then(async (client) => {
    try {
      await client.query(`SET LOCAL app.current_tenant_id = 'super_admin';`);
      const db = drizzle(client as any, { schema });
      return await callback(db);
    } finally {
      client.release();
    }
  });
}

async function verifyRLSSimple() {
  console.log("\n🧪 SIMPLIFIED RLS VERIFICATION TEST\n");
  console.log("Testing with core tables: tenants, users, clients\n");

  try {
    // === SETUP: Create test tenants ===
    console.log("📋 Setting up test data...");
    
    const tenantA = await withSuperAdmin(async (db) => {
      const [tenant] = await db.insert(schema.tenants).values({
        name: "Test Company A",
        subdomain: "test-a",
        email: "admin@test-a.com"
      }).returning();
      return tenant;
    });
    console.log(`✓ Created Tenant A: ${tenantA.id}`);

    const tenantB = await withSuperAdmin(async (db) => {
      const [tenant] = await db.insert(schema.tenants).values({
        name: "Test Company B",
        subdomain: "test-b",
        email: "admin@test-b.com"
      }).returning();
      return tenant;
    });
    console.log(`✓ Created Tenant B: ${tenantB.id}\n`);

    // === TEST 1: Create data for each tenant ===
    console.log("🧪 Test 1: Creating isolated data...");
    
    const clientA = await withTenant(tenantA.id, async (db) => {
      const [client] = await db.insert(schema.clients).values({
        tenantId: tenantA.id,
        name: "Client from Tenant A",
        email: "client-a@example.com"
      }).returning();
      return client;
    });
    console.log(`✓ Created client for Tenant A: ${clientA.id}`);

    const clientB = await withTenant(tenantB.id, async (db) => {
      const [client] = await db.insert(schema.clients).values({
        tenantId: tenantB.id,
        name: "Client from Tenant B",
        email: "client-b@example.com"
      }).returning();
      return client;
    });
    console.log(`✓ Created client for Tenant B: ${clientB.id}\n`);

    // === TEST 2: Tenant isolation ===
    console.log("🧪 Test 2: Verifying tenant isolation...");
    
    const tenantAClients = await withTenant(tenantA.id, async (db) => {
      return await db.select().from(schema.clients);
    });
    
    if (tenantAClients.length !== 1 || tenantAClients[0].id !== clientA.id) {
      throw new Error(`❌ FAIL: Tenant A sees wrong data`);
    }
    console.log(`✓ Tenant A sees only their client`);

    const tenantBClients = await withTenant(tenantB.id, async (db) => {
      return await db.select().from(schema.clients);
    });
    
    if (tenantBClients.length !== 1 || tenantBClients[0].id !== clientB.id) {
      throw new Error(`❌ FAIL: Tenant B sees wrong data`);
    }
    console.log(`✓ Tenant B sees only their client\n`);

    // === TEST 3: Super admin sees all ===
    console.log("🧪 Test 3: Verifying super admin access...");
    
    const allClients = await withSuperAdmin(async (db) => {
      return await db.select().from(schema.clients);
    });
    
    if (allClients.length < 2) {
      throw new Error(`❌ FAIL: Super admin cannot see all clients`);
    }
    console.log(`✓ Super admin sees clients from both tenants\n`);

    // === TEST 4: Cross-tenant write blocked ===
    console.log("🧪 Test 4: Testing cross-tenant write protection...");
    try {
      await withTenant(tenantA.id, async (db) => {
        await db.insert(schema.clients).values({
          tenantId: tenantB.id,  // WRONG TENANT!
          name: "Malicious Client",
          email: "malicious@example.com"
        });
      });
      throw new Error(`❌ FAIL: Cross-tenant insert was allowed`);
    } catch (error: any) {
      if (error.message.includes('FAIL')) {
        throw error;
      }
      console.log(`✓ Cross-tenant insert blocked\n`);
    }

    // === TEST 5: Super admin privilege protection ===
    console.log("🧪 Test 5: Creating test users...");
    
    const regularUser = await withTenant(tenantA.id, async (db) => {
      const [user] = await db.insert(schema.users).values({
        tenantId: tenantA.id,
        username: "regular-user",
        email: "regular@test-a.com",
        name: "Regular User",
        password: "hashed",
        isSuperAdmin: false
      }).returning();
      return user;
    });
    console.log(`✓ Created regular user: ${regularUser.id}`);

    const superAdmin = await withSuperAdmin(async (db) => {
      const [user] = await db.insert(schema.users).values({
        tenantId: null,
        username: "super-admin",
        email: "super@platform.com",
        name: "Super Admin",
        password: "hashed",
        isSuperAdmin: true
      }).returning();
      return user;
    });
    console.log(`✓ Created super admin: ${superAdmin.id}\n`);

    // === TEST 6: Regular user cannot see super admin ===
    console.log("🧪 Test 6: Testing super admin visibility...");
    
    const visibleUsers = await withTenant(tenantA.id, async (db) => {
      return await db.select().from(schema.users);
    });
    
    const canSeeSuperAdmin = visibleUsers.some(u => u.id === superAdmin.id);
    if (canSeeSuperAdmin) {
      throw new Error(`❌ FAIL: Regular user can see super admin`);
    }
    console.log(`✓ Regular user cannot see super admin accounts\n`);

    // === TEST 7: Regular user cannot modify super admin ===
    console.log("🧪 Test 7: Testing super admin modification protection...");
    
    const originalEmail = superAdmin.email;
    await withTenant(tenantA.id, async (db) => {
      await db.update(schema.users)
        .set({ email: "pwned@example.com" })
        .where(eq(schema.users.id, superAdmin.id));
    });
    
    const unchangedAdmin = await withSuperAdmin(async (db) => {
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, superAdmin.id));
      return user;
    });
    
    if (unchangedAdmin.email !== originalEmail) {
      throw new Error(`❌ FAIL: Regular user modified super admin`);
    }
    console.log(`✓ Regular user cannot modify super admin\n`);

    // === CLEANUP ===
    console.log("🧹 Cleaning up...");
    await withSuperAdmin(async (db) => {
      await db.delete(schema.users).where(eq(schema.users.id, regularUser.id));
      await db.delete(schema.users).where(eq(schema.users.id, superAdmin.id));
      await db.delete(schema.clients).where(eq(schema.clients.id, clientA.id));
      await db.delete(schema.clients).where(eq(schema.clients.id, clientB.id));
      await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantA.id));
      await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantB.id));
    });
    console.log(`✓ Cleanup complete\n`);

    console.log("✅ ALL 7 TESTS PASSED!\n");
    console.log("🎉 Row-Level Security is working correctly:");
    console.log("  ✓ Tenant isolation enforced");
    console.log("  ✓ Super admin privileges protected");
    console.log("  ✓ Cross-tenant writes blocked");
    console.log("  ✓ Super admin accounts invisible to regular users\n");

  } catch (error) {
    console.error("\n❌ VERIFICATION FAILED:", error);
    throw error;
  } finally {
    await pool.end();
  }
}

// Run verification
verifyRLSSimple()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
