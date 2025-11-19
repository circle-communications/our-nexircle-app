# Row-Level Security Integration Plan

## Current Status

### ✅ Completed (Task 1)
1. **Multi-tenant database schema** with tenant_id columns and proper indexes
2. **RLS policies enabled** on all 29 tenant-scoped tables (see `server/setup-rls.ts`)
3. **Working RLS helper** (`server/middleware/rls-simple.ts`) that ACTUALLY enforces tenant isolation

### 🔄 Pending Integration (Tasks 3-4)
- Refactor storage layer to use RLS helpers
- Update all route handlers to use RLS
- Implement authentication middleware
- Add audit logging for RLS context switches

---

## How RLS Works Now

### Database Layer
RLS policies are enabled on all tenant-scoped tables:
```sql
CREATE POLICY invoices_tenant_isolation_policy ON invoices
FOR SELECT
USING (
  tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
  OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
);
```

### Application Layer
Use the `withRLS()` helper for ALL database queries:
```typescript
import { withRLS } from './server/middleware/rls-simple';

// In route handlers:
const invoices = await withRLS(req.user.tenantId, req.user.isSuperAdmin, async (db) => {
  return await db.select().from(schema.invoices);
  // Automatically filtered by tenant_id!
});
```

### Why This Works
1. `withRLS()` acquires a dedicated connection from the pool
2. Starts a transaction (`BEGIN`)
3. Sets session variables: `app.current_tenant_id` and `app.is_super_admin`
4. All queries in the callback use that connection → RLS policies apply
5. Commits and releases the connection

---

## Integration Phases

### Phase 1: Task 1 (DONE ✅)
- [x] Multi-tenant schema with tenant_id
- [x] RLS policies created
- [x] Working RLS helper (`withRLS`)
- [x] Documentation

### Phase 2: Task 3 (Tenant-Aware Authentication)
**Goal:** Extract tenant_id from JWT and make it available to routes

```typescript
// server/middleware/auth.ts
export function authMiddleware(req, res, next) {
  const token = extractToken(req);
  const payload = verifyJWT(token);
  
  req.user = {
    id: payload.userId,
    tenantId: payload.tenantId,  // ← Extract from JWT
    isSuperAdmin: payload.isSuperAdmin,
    email: payload.email
  };
  
  next();
}
```

### Phase 3: Task 4 (Refactor Storage Layer)
**Goal:** Update storage interface to use RLS

#### Current (Without RLS):
```typescript
// server/storage.ts
export interface IStorage {
  getAllInvoices: () => Promise<Invoice[]>;
}

// Implementation (UNSAFE - no tenant isolation):
getAllInvoices: async () => {
  return await db.select().from(invoices);
}
```

#### Proposed (With RLS):
```typescript
// server/storage.ts
export interface IStorage {
  getAllInvoices: (tenantId: string, isSuperAdmin: boolean) => Promise<Invoice[]>;
}

// Implementation (SAFE - enforces tenant isolation):
getAllInvoices: async (tenantId, isSuperAdmin) => {
  return await withRLS(tenantId, isSuperAdmin, async (db) => {
    return await db.select().from(invoices);
  });
}
```

#### Or, Even Better (Pass full context):
```typescript
export interface RLSContext {
  tenantId: string | null;
  isSuperAdmin: boolean;
}

export interface IStorage {
  getAllInvoices: (ctx: RLSContext) => Promise<Invoice[]>;
}

// Usage in routes:
router.get('/invoices', authMiddleware, async (req, res) => {
  const ctx = { tenantId: req.user.tenantId, isSuperAdmin: req.user.isSuperAdmin };
  const invoices = await storage.getAllInvoices(ctx);
  res.json(invoices);
});
```

---

## Migration Strategy

### Step 1: Identify All Database Queries
```bash
grep -r "db.select\|db.insert\|db.update\|db.delete" server/
```

### Step 2: Wrap Queries in withRLS()
**Before:**
```typescript
const invoices = await db.select().from(schema.invoices);
```

**After:**
```typescript
const invoices = await withRLS(tenantId, isSuperAdmin, async (db) => {
  return await db.select().from(schema.invoices);
});
```

### Step 3: Update Storage Interface
Add RLS context to every storage method:
```typescript
interface IStorage {
  // Before:
  getInvoiceById: (id: string) => Promise<Invoice | null>;
  
  // After:
  getInvoiceById: (id: string, ctx: RLSContext) => Promise<Invoice | null>;
}
```

### Step 4: Update Route Handlers
Pass RLS context from authenticated user to storage:
```typescript
router.get('/invoices/:id', authMiddleware, async (req, res) => {
  const ctx = { tenantId: req.user.tenantId, isSuperAdmin: req.user.isSuperAdmin };
  const invoice = await storage.getInvoiceById(req.params.id, ctx);
  res.json(invoice);
});
```

---

## Testing RLS

### Test 1: Tenant Isolation
```typescript
// Create test data for two tenants
await withTenant('tenant-a', async (db) => {
  await db.insert(invoices).values({ tenantId: 'tenant-a', number: 'INV-A-001' });
});

await withTenant('tenant-b', async (db) => {
  await db.insert(invoices).values({ tenantId: 'tenant-b', number: 'INV-B-001' });
});

// Verify isolation
const tenantAInvoices = await withTenant('tenant-a', async (db) => {
  return await db.select().from(invoices);
});

expect(tenantAInvoices).toHaveLength(1);
expect(tenantAInvoices[0].number).toBe('INV-A-001');
// Should NOT see tenant-b's invoices
```

### Test 2: Super Admin Access
```typescript
const allInvoices = await withSuperAdmin(async (db) => {
  return await db.select().from(invoices);
});

expect(allInvoices).toHaveLength(2);  // Sees both tenants
```

### Test 3: INSERT Protection
```typescript
await withTenant('tenant-a', async (db) => {
  // Should FAIL - trying to insert for wrong tenant
  await expect(
    db.insert(invoices).values({ tenantId: 'tenant-b', number: 'INV-HACK' })
  ).rejects.toThrow();  // RLS policy blocks this
});
```

---

## Performance Considerations

### Connection Pooling
- Each `withRLS()` call acquires a connection from the pool
- Connection is held for the duration of the transaction
- Released after COMMIT/ROLLBACK
- Pool size should be tuned based on concurrent request load

### Query Performance
- RLS policies add WHERE clauses to queries
- All tenant_id columns are indexed for optimal performance
- Use EXPLAIN ANALYZE to verify query plans

### Monitoring
```typescript
// Log RLS context usage
const start = Date.now();
const result = await withRLS(tenantId, isSuperAdmin, async (db) => {
  return await db.select().from(invoices);
});
console.log(`RLS query took ${Date.now() - start}ms for tenant ${tenantId}`);
```

---

## Security Checklist

- [x] RLS enabled on all tenant-scoped tables
- [x] Policies enforce tenant_id filtering
- [x] Super admin bypass works correctly
- [x] All queries use parameterized SQL (no injection)
- [ ] All route handlers use withRLS()
- [ ] Storage layer refactored to accept RLS context
- [ ] Authentication middleware extracts tenant_id from JWT
- [ ] Audit logging tracks RLS context switches
- [ ] Integration tests verify tenant isolation

---

## Common Pitfalls

### ❌ DON'T: Use global db instance
```typescript
// UNSAFE - bypasses RLS!
import { db } from './server/db';
const invoices = await db.select().from(schema.invoices);
```

### ✅ DO: Always use withRLS()
```typescript
import { withRLS } from './server/middleware/rls-simple';
const invoices = await withRLS(tenantId, isSuperAdmin, async (db) => {
  return await db.select().from(schema.invoices);
});
```

### ❌ DON'T: Forget to pass tenant context
```typescript
// UNSAFE - no tenant filtering!
async function getInvoices() {
  return await db.select().from(invoices);
}
```

### ✅ DO: Require RLS context in function signatures
```typescript
async function getInvoices(ctx: RLSContext) {
  return await withRLS(ctx.tenantId, ctx.isSuperAdmin, async (db) => {
    return await db.select().from(invoices);
  });
}
```

---

## Next Steps

1. **Task 2:** Implement tenant provisioning workflow
2. **Task 3:** Build authentication middleware that extracts tenant_id from JWT
3. **Task 4:** Refactor storage layer to use RLS helpers throughout
4. **Task 5:** Add integration tests for tenant isolation
5. **Task 6:** Performance tuning and monitoring

---

## References

- `server/setup-rls.ts` - RLS policy definitions
- `server/middleware/rls-simple.ts` - Working RLS helper
- `docs/ROW_LEVEL_SECURITY.md` - Complete RLS documentation
- `shared/schema.ts` - Multi-tenant database schema
