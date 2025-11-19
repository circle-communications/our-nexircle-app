# Row-Level Security (RLS) Implementation

## Overview

This multi-tenant SaaS application uses PostgreSQL Row-Level Security (RLS) to enforce tenant isolation at the database level. RLS provides defense-in-depth security by ensuring that even if application-level checks are bypassed, the database itself will prevent cross-tenant data access.

## How It Works

### 1. RLS Policies

Every tenant-scoped table has four RLS policies enabled:

- **tenant_isolation_policy** (SELECT): Users can only see rows from their own tenant OR if they're a super admin
- **tenant_insert_policy** (INSERT): Users can only insert rows for their own tenant
- **tenant_update_policy** (UPDATE): Users can only update rows from their own tenant OR if they're a super admin
- **tenant_delete_policy** (DELETE): Users can only delete rows from their own tenant OR if they're a super admin

### 2. Session Variables

RLS policies check two PostgreSQL session variables:

```sql
app.current_tenant_id  -- The tenant ID of the current user
app.is_super_admin     -- Whether the user is a super administrator
```

These variables are set at the beginning of each request by the RLS context middleware.

### 3. Policy Logic

```sql
-- Example SELECT policy
CREATE POLICY users_tenant_isolation_policy ON users
FOR SELECT
USING (
  tenant_id = current_setting('app.current_tenant_id', TRUE)::VARCHAR
  OR current_setting('app.is_super_admin', TRUE)::BOOLEAN = TRUE
);
```

This policy allows:
- Regular users to see rows where `tenant_id` matches their tenant
- Super admins to see ALL rows regardless of tenant

## Setup

### Initial Setup

Run the RLS setup script to enable RLS on all tenant-scoped tables:

```bash
npm run setup:rls
```

Or programmatically:

```typescript
import { setupRowLevelSecurity } from './server/setup-rls';
await setupRowLevelSecurity();
```

### In Your Application

#### 1. Use RLS Middleware (Recommended)

Apply the RLS context middleware after authentication:

```typescript
import { rlsContextMiddleware } from './server/middleware/rls-context';

app.use(authMiddleware);  // Sets req.user
app.use(rlsContextMiddleware);  // Sets RLS context
```

The middleware automatically sets the RLS context based on `req.user`.

#### 2. Manual Context Setting

For background jobs or system operations:

```typescript
import { withTenantContext, withSuperAdminContext } from './server/middleware/rls-context';

// Execute as specific tenant
await withTenantContext('tenant-uuid', async () => {
  const invoices = await db.select().from(invoicesTable);
  // Only returns invoices for this tenant
});

// Execute as super admin
await withSuperAdminContext(async () => {
  const allInvoices = await db.select().from(invoicesTable);
  // Returns invoices from ALL tenants
});
```

#### 3. Transactions with RLS

For multi-query transactions:

```typescript
import { withRLSTransaction } from './server/middleware/rls-context';

await withRLSTransaction(tenantId, isSuperAdmin, async (tx) => {
  const invoice = await tx.insert(invoices).values({...});
  await tx.insert(invoiceItems).values({...});
  // Both queries automatically respect tenant isolation
});
```

## Security Guarantees

### ✅ What RLS Protects Against

1. **SQL Injection**: Even if an attacker injects SQL, they can't access other tenants' data
2. **Application Bugs**: If you forget to add `WHERE tenant_id = ?`, RLS still enforces isolation
3. **Privilege Escalation**: Regular users cannot elevate to see other tenants' data
4. **Backup/Restore**: Exported data automatically respects tenant boundaries

### ⚠️ What RLS Doesn't Protect Against

1. **Super Admin Abuse**: Super admins can access all data (by design)
2. **Database Administrator Access**: DBAs can disable RLS or modify policies
3. **Physical Access**: Direct database access bypasses application controls
4. **Side-Channel Attacks**: Timing attacks may leak information about other tenants

## Testing RLS

### Test Tenant Isolation

```typescript
// Set context for Tenant A
await setRLSContext('tenant-a-uuid', false);
const tenantAInvoices = await db.select().from(invoices);
// Should only return Tenant A's invoices

// Set context for Tenant B
await setRLSContext('tenant-b-uuid', false);
const tenantBInvoices = await db.select().from(invoices);
// Should only return Tenant B's invoices

// Verify no overlap
expect(tenantAInvoices).not.toEqual(tenantBInvoices);
```

### Test Super Admin Access

```typescript
// Set context as super admin
await setRLSContext(null, true);
const allInvoices = await db.select().from(invoices);
// Should return invoices from ALL tenants
```

### Test INSERT Protection

```typescript
// Try to insert for wrong tenant
await setRLSContext('tenant-a-uuid', false);
try {
  await db.insert(invoices).values({
    tenant_id: 'tenant-b-uuid',  // Different tenant!
    // ...other fields
  });
  throw new Error('Should have been blocked');
} catch (error) {
  // RLS policy should block this insert
  expect(error.message).toContain('policy');
}
```

## Performance Considerations

### Indexes

All tenant_id columns are indexed for optimal RLS performance:

```typescript
tenantIdIdx: index("invoices_tenant_id_idx").on(table.tenantId)
```

### Query Planning

RLS policies are applied during query planning. For optimal performance:

1. Always include `tenant_id` in your queries (even though RLS enforces it)
2. Use composite indexes on `(tenant_id, other_columns)` for frequently queried columns
3. Monitor slow query logs for RLS-related performance issues

### Connection Pooling

Session variables are transaction-scoped, so they're automatically reset between requests when using connection pooling.

## Troubleshooting

### "No Results" or Empty Query

**Problem**: Queries return no results even though data exists.

**Solution**: Verify RLS context is set correctly:

```typescript
// Check current context
const result = await db.execute(sql.raw(`
  SELECT 
    current_setting('app.current_tenant_id', TRUE) as tenant_id,
    current_setting('app.is_super_admin', TRUE) as is_admin;
`));
console.log('Current RLS context:', result);
```

### "Permission Denied" Errors

**Problem**: RLS policies are blocking legitimate operations.

**Solution**: 
1. Verify the user's tenant_id matches the data's tenant_id
2. Check if the operation requires super admin privileges
3. Review policy definitions in `server/setup-rls.ts`

### RLS Not Enforcing

**Problem**: Can see data from other tenants.

**Solution**:
1. Verify RLS is enabled: `SELECT * FROM pg_tables WHERE tablename = 'invoices';` (check `rowsecurity` column)
2. Verify policies exist: `SELECT * FROM pg_policies WHERE tablename = 'invoices';`
3. Re-run setup script: `npm run setup:rls`

## Migration Guide

### From Non-RLS to RLS

If you're adding RLS to an existing application:

1. **Backup your database** before enabling RLS
2. Run the setup script: `npm run setup:rls`
3. Test thoroughly with multiple tenants
4. Deploy RLS middleware to set context
5. Monitor logs for unexpected "no results" queries

### Disabling RLS (Not Recommended)

For testing or emergencies only:

```typescript
import { dropRowLevelSecurity } from './server/setup-rls';
await dropRowLevelSecurity();
```

## Best Practices

1. **Always use the middleware**: Don't manually set context unless necessary
2. **Test with multiple tenants**: Ensure isolation works in all scenarios
3. **Audit super admin access**: Log all super admin operations
4. **Monitor RLS performance**: Watch for slow queries caused by policies
5. **Document exceptions**: If you bypass RLS, document why and how
6. **Regular security audits**: Review policies and access logs periodically

## Additional Resources

- [PostgreSQL RLS Documentation](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)
- [Drizzle ORM Documentation](https://orm.drizzle.team/)
- [Multi-Tenant Security Best Practices](https://cheatsheetseries.owasp.org/cheatsheets/Multitenant_Security_Cheat_Sheet.html)
