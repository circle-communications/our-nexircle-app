# Tenant-Aware Authentication Middleware

## Overview

Complete authentication system that embeds tenant isolation into every authenticated request through JWT tokens and RLS context.

## Architecture

```
┌──────────────┐
│ User Signup  │
│ /api/tenants/│
│   signup     │
└──────┬───────┘
       │
       ▼
┌─────────────────────────────┐
│ JWT Generated with:         │
│ - userId                    │
│ - email                     │
│ - role                      │
│ - tenantId  ⭐              │
│ - isSuperAdmin              │
└──────┬──────────────────────┘
       │
       ▼
┌─────────────────────────────┐
│ Secure HTTP-Only Cookie     │
│ - 7-day expiration          │
│ - Secure in production      │
└──────┬──────────────────────┘
       │
       ▼
┌─────────────────────────────┐
│ Subsequent Requests         │
│ Cookie auto-sent            │
└──────┬──────────────────────┘
       │
       ▼
┌─────────────────────────────┐
│ requireAuth Middleware      │
│ - Verifies JWT              │
│ - Extracts user + tenant    │
│ - Creates RLS context       │
│ - Attaches to req.user      │
│ - Attaches to req.rlsContext│
└──────┬──────────────────────┘
       │
       ▼
┌─────────────────────────────┐
│ Route Handler               │
│ - Access: req.user.tenantId │
│ - Access: req.rlsContext    │
│ - Database queries filtered │
└─────────────────────────────┘
```

## Middleware Functions

### `requireAuth`
Requires user to be authenticated. Rejects unauthenticated requests with 401.

```typescript
app.get("/api/invoices", requireAuth, async (req, res) => {
  // req.user.tenantId available
  // req.rlsContext available
});
```

### `optionalAuth`
Sets user context if token exists, but doesn't require it. Useful for public endpoints that show different data when authenticated.

```typescript
app.get("/api/public/pricing", optionalAuth, async (req, res) => {
  if (req.user) {
    // Show tenant-specific pricing
  } else {
    // Show generic pricing
  }
});
```

### `requireSuperAdmin`
Requires user to be a super admin. Regular tenant admins are rejected with 403.

```typescript
app.get("/api/admin/tenants", requireSuperAdmin, async (req, res) => {
  // Only super admins can access
});
```

### `requireTenantAdmin`
Requires user to be a tenant admin (or super admin). Regular users are rejected with 403.

```typescript
app.post("/api/team/invite", requireTenantAdmin, async (req, res) => {
  // Only tenant admins can invite users
});
```

### `requireTenantMember`
Ensures user belongs to a tenant (excludes super admins). Used for tenant-scoped resources.

```typescript
app.get("/api/dashboard", requireTenantMember, async (req, res) => {
  // Only tenant members (not super admins)
});
```

## Helper Functions

### `generateAuthToken(user)`
Generates JWT with all required fields including tenantId.

```typescript
const token = generateAuthToken({
  id: user.id,
  email: user.email,
  role: user.role,
  tenantId: user.tenantId,
  isSuperAdmin: user.isSuperAdmin,
});
```

### `setAuthCookie(res, token)`
Sets secure HTTP-only cookie with token.

```typescript
setAuthCookie(res, token);
```

## Request Objects

After authentication middleware runs, the request object has:

```typescript
interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: string;
    tenantId?: string | null;  // NULL for super admins
    isSuperAdmin?: boolean;
  };
  rlsContext: {
    tenantId: string | null;
    isSuperAdmin: boolean;
    userId?: string;
  };
}
```

## Integration with RLS

The authentication middleware automatically creates RLS context that can be used with RLS-enabled database queries:

```typescript
// In a route handler
app.get("/api/invoices", requireAuth, async (req, res) => {
  // Option 1: Use rlsContext directly
  const invoices = await withRLS(
    req.rlsContext.tenantId,
    req.rlsContext.isSuperAdmin,
    async (db) => {
      return await db.select().from(schema.invoices);
    }
  );
  
  // Option 2: Pass tenantId to storage methods (Task 4)
  // const invoices = await storage.getAllInvoices(req.user.tenantId);
  
  res.json(invoices);
});
```

## Security Features

### 1. JWT Security
- ✅ Secure secret from environment variable
- ✅ 7-day expiration
- ✅ HTTP-only cookies (no JavaScript access)
- ✅ Secure flag in production (HTTPS only)
- ✅ SameSite='lax' for CSRF protection

### 2. Tenant Isolation
- ✅ Tenant ID embedded in every JWT
- ✅ RLS context created automatically
- ✅ Database queries filtered by tenant
- ✅ Super admins can access all tenants

### 3. Role-Based Access
- ✅ Role stored in JWT
- ✅ Middleware enforces role requirements
- ✅ Super admin override for all permissions
- ✅ Tenant admin restrictions enforced

## Usage Examples

### Tenant Signup (Creates JWT automatically)
```typescript
POST /api/tenants/signup
{
  "companyName": "Acme Corp",
  "subdomain": "acme",
  "adminName": "John Doe",
  "adminEmail": "john@acme.com",
  "adminUsername": "johndoe",
  "adminPassword": "SecurePass123!"
}

// Response includes JWT in HTTP-only cookie
// Future requests automatically authenticated
```

### Protected Route
```typescript
GET /api/auth/me
Headers: Cookie: authToken=<jwt>

// Response
{
  "id": "uuid",
  "email": "john@acme.com",
  "name": "John Doe",
  "role": "admin",
  "tenantId": "tenant-uuid",
  "status": "active"
}
```

### Super Admin Route
```typescript
GET /api/admin/tenants
Headers: Cookie: authToken=<super-admin-jwt>

// Only accessible to super admins
// Returns all tenants in the system
```

## Migration Path

### Current State (Task 3 ✅)
- ✅ Authentication middleware created
- ✅ JWT includes tenantId
- ✅ RLS context automatically created
- ✅ All middleware functions implemented

### Next Steps (Task 4)
- ⏳ Refactor all storage methods to accept tenantId parameter
- ⏳ Update all route handlers to pass req.user.tenantId to storage
- ⏳ Integrate RLS middleware into database operations
- ⏳ Remove legacy single-tenant authentication routes

## Testing

```bash
# 1. Create tenant and admin user
curl -X POST http://localhost:5000/api/tenants/signup \
  -H "Content-Type: application/json" \
  -d '{
    "companyName": "Test Corp",
    "subdomain": "testcorp",
    "adminName": "Test Admin",
    "adminEmail": "admin@test.com",
    "adminUsername": "testadmin",
    "adminPassword": "Password123!"
  }' \
  -c cookies.txt

# 2. Use cookie for authenticated requests
curl http://localhost:5000/api/auth/me \
  -b cookies.txt

# 3. Verify tenant isolation
# Create another tenant and verify first tenant can't access second tenant's data
```

## Related Documentation

- **Tenant Provisioning**: `docs/TENANT_PROVISIONING.md` - How tenants and users are created
- **Row-Level Security**: `docs/ROW_LEVEL_SECURITY.md` - How database queries are filtered
- **RLS Context**: `server/rls-context.ts` - RLS context creation and usage

## Files

- **Middleware**: `server/middleware/auth.ts` - All authentication middleware
- **Routes**: `server/routes.ts` - Uses middleware to protect endpoints
- **RLS Context**: `server/rls-context.ts` - Creates database query context
