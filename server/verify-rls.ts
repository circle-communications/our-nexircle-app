import { pool } from "./db";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "@shared/schema";
import { withRLS, withTenant, withSuperAdmin } from "./middleware/rls-simple";
import { eq } from "drizzle-orm";

/**
 * RLS Verification Script
 * 
 * This script proves that Row-Level Security (RLS) actually works
 * by creating test data and verifying tenant isolation.
 * 
 * Run: tsx server/verify-rls.ts
 */

async function verifyRLS() {
  console.log("🔒 Starting RLS Verification...\n");

  try {
    // === SETUP: Create test tenants and clients ===
    console.log("📝 Step 1: Creating test data for two tenants...");

    // Create Tenant A
    const timestamp = Date.now();
    const tenantA = await withSuperAdmin(async (db) => {
      const [tenant] = await db.insert(schema.tenants).values({
        name: "Test Tenant A",
        slug: `test-a-${timestamp}`,
        email: "tenanta@example.com",
        subdomain: `test-a-${timestamp}`,
        status: "active"
      }).returning();
      return tenant;
    });
    console.log(`✓ Created Tenant A: ${tenantA.id}`);

    // Create Tenant B
    const tenantB = await withSuperAdmin(async (db) => {
      const [tenant] = await db.insert(schema.tenants).values({
        name: "Test Tenant B",
        slug: `test-b-${timestamp}`,
        email: "tenantb@example.com",
        subdomain: `test-b-${timestamp}`,
        status: "active"
      }).returning();
      return tenant;
    });
    console.log(`✓ Created Tenant B: ${tenantB.id}`);

    // Create client for Tenant A
    const clientA = await withTenant(tenantA.id, async (db) => {
      const [client] = await db.insert(schema.clients).values({
        tenantId: tenantA.id,
        name: "Client A",
        email: "clienta@example.com"
      }).returning();
      return client;
    });
    console.log(`✓ Created Client A for Tenant A: ${clientA.id}`);

    // Create client for Tenant B
    const clientB = await withTenant(tenantB.id, async (db) => {
      const [client] = await db.insert(schema.clients).values({
        tenantId: tenantB.id,
        name: "Client B",
        email: "clientb@example.com"
      }).returning();
      return client;
    });
    console.log(`✓ Created Client B for Tenant B: ${clientB.id}\n`);

    // === TEST 1: Tenant A can only see their own data ===
    console.log("🧪 Test 1: Tenant A should ONLY see their own client...");
    const clientsForTenantA = await withTenant(tenantA.id, async (db) => {
      return await db.select().from(schema.clients);
    });

    if (clientsForTenantA.length !== 1) {
      throw new Error(`❌ FAIL: Tenant A sees ${clientsForTenantA.length} clients, expected 1`);
    }

    if (clientsForTenantA[0].id !== clientA.id) {
      throw new Error(`❌ FAIL: Tenant A sees wrong client`);
    }

    console.log(`✓ PASS: Tenant A sees only their client (${clientA.name})\n`);

    // === TEST 2: Tenant B can only see their own data ===
    console.log("🧪 Test 2: Tenant B should ONLY see their own client...");
    const clientsForTenantB = await withTenant(tenantB.id, async (db) => {
      return await db.select().from(schema.clients);
    });

    if (clientsForTenantB.length !== 1) {
      throw new Error(`❌ FAIL: Tenant B sees ${clientsForTenantB.length} clients, expected 1`);
    }

    if (clientsForTenantB[0].id !== clientB.id) {
      throw new Error(`❌ FAIL: Tenant B sees wrong client`);
    }

    console.log(`✓ PASS: Tenant B sees only their client (${clientB.name})\n`);

    // === TEST 3: Super admin can see all data ===
    console.log("🧪 Test 3: Super admin should see ALL clients...");
    const allClients = await withSuperAdmin(async (db) => {
      return await db.select().from(schema.clients);
    });

    // Super admin should see at least the clients we created
    const hasClientA = allClients.some(c => c.id === clientA.id);
    const hasClientB = allClients.some(c => c.id === clientB.id);

    if (!hasClientA) {
      throw new Error(`❌ FAIL: Super admin cannot see Client A`);
    }

    if (!hasClientB) {
      throw new Error(`❌ FAIL: Super admin cannot see Client B`);
    }

    console.log(`✓ PASS: Super admin can see clients from BOTH tenants\n`);

    // === TEST 4: Tenant A cannot insert data for Tenant B ===
    console.log("🧪 Test 4: Tenant A should NOT be able to insert data for Tenant B...");
    try {
      await withTenant(tenantA.id, async (db) => {
        await db.insert(schema.clients).values({
          tenantId: tenantB.id,  // WRONG TENANT!
          name: "Malicious Client",
          email: "malicious@example.com"
        });
      });
      throw new Error(`❌ FAIL: Tenant A was able to insert data for Tenant B (RLS not enforcing!)`);
    } catch (error: any) {
      if (error.message.includes('policy') || error.message.includes('new row violates')) {
        console.log(`✓ PASS: RLS blocked cross-tenant insert (${error.message.substring(0, 80)}...)\n`);
      } else if (error.message.includes('RLS not enforcing')) {
        throw error;
      } else {
        console.log(`✓ PASS: Insert blocked (${error.message.substring(0, 80)}...)\n`);
      }
    }

    // === CLEANUP: Delete test data ===
    console.log("🧹 Cleaning up test data...");
    await withSuperAdmin(async (db) => {
      await db.delete(schema.clients).where(eq(schema.clients.id, clientA.id));
      await db.delete(schema.clients).where(eq(schema.clients.id, clientB.id));
      await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantA.id));
      await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantB.id));
    });
    console.log(`✓ Cleanup complete\n`);

    console.log("✅ ALL TESTS PASSED! RLS is working correctly.");
    console.log("\n🎉 Row-Level Security is properly enforcing tenant isolation!");

  } catch (error) {
    console.error("\n❌ RLS VERIFICATION FAILED:", error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run verification
if (require.main === module) {
  verifyRLS()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
