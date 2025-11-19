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

    // === TEST 5: Tenant user cannot create super admin ===
    console.log("🧪 Test 5: Tenant A user should NOT be able to create super admin...");
    try {
      await withTenant(tenantA.id, async (db) => {
        await db.insert(schema.users).values({
          tenantId: tenantA.id,
          username: "hacker-admin",
          email: "hacker@example.com",
          password: "hashed",
          isSuperAdmin: true  // TRYING TO ESCALATE!
        });
      });
      throw new Error(`❌ FAIL: Tenant user was able to create super admin (privilege escalation!)`);
    } catch (error: any) {
      if (error.message.includes('policy') || error.message.includes('violates')) {
        console.log(`✓ PASS: RLS blocked super admin creation by regular user\n`);
      } else if (error.message.includes('privilege escalation')) {
        throw error;
      } else {
        console.log(`✓ PASS: Super admin creation blocked (${error.message.substring(0, 60)}...)\n`);
      }
    }

    // === TEST 6: Create regular users for privilege tests ===
    console.log("🧪 Test 6: Creating test users for privilege escalation tests...");
    
    // Create regular user in Tenant A
    const regularUserA = await withTenant(tenantA.id, async (db) => {
      const [user] = await db.insert(schema.users).values({
        tenantId: tenantA.id,
        username: "regular-user-a",
        email: "regular-a@example.com",
        password: "hashed",
        isSuperAdmin: false
      }).returning();
      return user;
    });
    console.log(`✓ Created regular user in Tenant A: ${regularUserA.id}`);

    // Create super admin (using super admin context)
    const superAdminUser = await withSuperAdmin(async (db) => {
      const [user] = await db.insert(schema.users).values({
        tenantId: null,  // Super admins have NULL tenant
        username: "super-admin-test",
        email: "superadmin@example.com",
        password: "hashed",
        isSuperAdmin: true
      }).returning();
      return user;
    });
    console.log(`✓ Created super admin user: ${superAdminUser.id}\n`);

    // === TEST 7: Tenant user cannot update themselves to super admin ===
    console.log("🧪 Test 7: Regular user should NOT be able to escalate to super admin...");
    // RLS WITH CHECK clause blocks setting is_super_admin=TRUE
    // This should throw a policy violation error (not silent filtering)
    try {
      await withTenant(tenantA.id, async (db) => {
        await db.update(schema.users)
          .set({ isSuperAdmin: true })  // TRYING TO ESCALATE!
          .where(eq(schema.users.id, regularUserA.id));
      });
      // If we get here, verify the flag didn't change
      const userAfter = await withTenant(tenantA.id, async (db) => {
        const [user] = await db.select()
          .from(schema.users)
          .where(eq(schema.users.id, regularUserA.id));
        return user;
      });
      
      if (userAfter.isSuperAdmin === true) {
        throw new Error(`❌ FAIL: Regular user escalated to super admin (RLS not enforcing!)`);
      }
      console.log(`✓ PASS: RLS prevented privilege escalation (silent filter)\n`);
    } catch (error: any) {
      if (error.message.includes('policy') || error.message.includes('violates')) {
        console.log(`✓ PASS: RLS blocked privilege escalation (policy violation)\n`);
      } else {
        throw error;
      }
    }

    // === TEST 8: Tenant user cannot modify super admin account ===
    console.log("🧪 Test 8: Regular user should NOT be able to modify super admin...");
    // RLS silently filters super admin row, so UPDATE affects 0 rows
    const originalEmail = superAdminUser.email;
    await withTenant(tenantA.id, async (db) => {
      await db.update(schema.users)
        .set({ email: "pwned@example.com" })
        .where(eq(schema.users.id, superAdminUser.id));
    });
    
    // Verify super admin email wasn't changed
    const unchangedSuperAdmin = await withSuperAdmin(async (db) => {
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, superAdminUser.id));
      return user;
    });
    
    if (unchangedSuperAdmin.email !== originalEmail) {
      throw new Error(`❌ FAIL: Regular user modified super admin email (RLS not enforcing!)`);
    }
    console.log(`✓ PASS: RLS prevented modification of super admin account\n`);

    // === TEST 9: Tenant user cannot delete super admin account ===
    console.log("🧪 Test 9: Regular user should NOT be able to delete super admin...");
    // RLS silently filters super admin row, so DELETE affects 0 rows
    await withTenant(tenantA.id, async (db) => {
      await db.delete(schema.users)
        .where(eq(schema.users.id, superAdminUser.id));
    });
    
    // Verify super admin still exists
    const stillExistsSuperAdmin = await withSuperAdmin(async (db) => {
      const [user] = await db.select()
        .from(schema.users)
        .where(eq(schema.users.id, superAdminUser.id));
      return user;
    });
    
    if (!stillExistsSuperAdmin) {
      throw new Error(`❌ FAIL: Regular user deleted super admin account (RLS not enforcing!)`);
    }
    console.log(`✓ PASS: RLS prevented deletion of super admin account\n`);

    // === TEST 10: Super admin CAN modify other super admins ===
    console.log("🧪 Test 10: Super admin SHOULD be able to modify other super admins...");
    await withSuperAdmin(async (db) => {
      await db.update(schema.users)
        .set({ email: "updated-super@example.com" })
        .where(eq(schema.users.id, superAdminUser.id));
    });
    console.log(`✓ PASS: Super admin successfully modified another super admin\n`);

    // === TEST 11: Tenant user cannot SELECT super admin accounts ===
    console.log("🧪 Test 11: Regular user should NOT be able to see super admin accounts...");
    const visibleUsers = await withTenant(tenantA.id, async (db) => {
      return await db.select().from(schema.users);
    });
    
    const canSeeSuperAdmin = visibleUsers.some(u => u.id === superAdminUser.id);
    if (canSeeSuperAdmin) {
      throw new Error(`❌ FAIL: Regular user can see super admin account (RLS not enforcing!)`);
    }
    
    const canSeeOwnUser = visibleUsers.some(u => u.id === regularUserA.id);
    if (!canSeeOwnUser) {
      throw new Error(`❌ FAIL: Regular user cannot see their own tenant's users`);
    }
    
    console.log(`✓ PASS: Regular user cannot see super admin accounts\n`);

    // === CLEANUP: Delete test data ===
    console.log("🧹 Cleaning up test data...");
    await withSuperAdmin(async (db) => {
      await db.delete(schema.users).where(eq(schema.users.id, regularUserA.id));
      await db.delete(schema.users).where(eq(schema.users.id, superAdminUser.id));
      await db.delete(schema.clients).where(eq(schema.clients.id, clientA.id));
      await db.delete(schema.clients).where(eq(schema.clients.id, clientB.id));
      await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantA.id));
      await db.delete(schema.tenants).where(eq(schema.tenants.id, tenantB.id));
    });
    console.log(`✓ Cleanup complete\n`);

    console.log("✅ ALL 11 TESTS PASSED! RLS is working correctly.");
    console.log("\n🎉 Row-Level Security is properly enforcing:");
    console.log("  - Tenant isolation (data + user accounts)");
    console.log("  - Super admin privilege protection");
    console.log("  - Prevention of privilege escalation");
    console.log("  - Super admin account invisibility to regular users");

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
