# Tenant Provisioning System

## Overview

Complete multi-tenant provisioning workflow that creates isolated tenants with admin users, default settings, and trial subscriptions.

## Features

### ✅ Tenant Creation
- Automatic tenant ID generation
- Subdomain allocation and validation
- Company information setup
- 15-day trial period by default

### ✅ Admin User Creation
- First user automatically gets admin role
- Secure password hashing (bcrypt)
- JWT-based authentication
- Tenant-scoped access

### ✅ Subdomain Validation
- Format validation (lowercase, numbers, hyphens)
- Length restrictions (3-63 characters)
- Reserved subdomain protection
- Uniqueness checking

### ✅ Default Configuration
- Trial tier (5 users max)
- Active status
- Timezone and language settings
- Company contact information

## API Endpoints

### Check Subdomain Availability

```http
GET /api/tenants/check-subdomain/:subdomain
```

**Response:**
```json
{
  "available": true,
  "error": null
}
```

### Tenant Signup

```http
POST /api/tenants/signup
```

**Request Body:**
```json
{
  "companyName": "Acme Corporation",
  "subdomain": "acme",
  "adminName": "John Doe",
  "adminEmail": "john@acme.com",
  "adminUsername": "johndoe",
  "adminPassword": "SecurePass123!",
  "phone": "+1-555-0100",
  "address": "123 Main St, City, ST 12345",
  "website": "https://acme.com",
  "timezone": "America/New_York",
  "language": "en"
}
```

**Response:**
```json
{
  "tenant": {
    "id": "uuid-here",
    "name": "Acme Corporation",
    "subdomain": "acme",
    "subscriptionTier": "trial",
    "trialEndsAt": "2025-12-04T00:00:00.000Z",
    "status": "active"
  },
  "user": {
    "id": "uuid-here",
    "name": "John Doe",
    "email": "john@acme.com",
    "role": "admin",
    "tenantId": "uuid-here"
  },
  "message": "Welcome to Acme Corporation! Your 15-day free trial has started."
}
```

## Validation Rules

### Subdomain
- ✅ 3-63 characters
- ✅ Lowercase letters, numbers, hyphens only
- ✅ Cannot start or end with hyphen
- ✅ Must be unique
- ❌ Reserved words not allowed: `www`, `api`, `admin`, `app`, etc.

### Admin Email
- ✅ Valid email format
- ✅ Must be unique across all tenants

### Admin Username
- ✅ Minimum 3 characters
- ✅ Must be unique across all tenants

### Password
- ✅ Minimum 8 characters
- ✅ Automatically hashed with bcrypt

## Service Layer

The `TenantProvisioningService` provides:

```typescript
import { tenantProvisioning } from './services/tenant-provisioning';

// Validate subdomain
const validation = await tenantProvisioning.validateSubdomain('acme');

// Provision complete tenant
const result = await tenantProvisioning.provisionTenant({
  companyName: 'Acme Corporation',
  subdomain: 'acme',
  adminName: 'John Doe',
  adminEmail: 'john@acme.com',
  adminUsername: 'johndoe',
  adminPassword: 'SecurePass123!',
});

// Deactivate tenant (TODO: Implement storage method)
await tenantProvisioning.deactivateTenant(tenantId, 'Reason');

// Reactivate tenant (TODO: Implement storage method)
await tenantProvisioning.reactivateTenant(tenantId);
```

## Security Features

1. **Password Security**
   - Bcrypt hashing (10 rounds)
   - Never stored in plain text
   - Never returned in API responses

2. **JWT Authentication**
   - 7-day expiration
   - Includes tenant ID for multi-tenant isolation
   - Secure httpOnly cookies

3. **Validation**
   - All inputs validated with Zod schemas
   - Duplicate checking for emails and usernames
   - Subdomain format enforcement

4. **Tenant Isolation**
   - Every user belongs to exactly one tenant
   - Tenant ID embedded in JWT
   - Row-Level Security enforces data isolation

## Trial Period

- **Duration:** 15 days from signup
- **Max Users:** 5
- **Subscription Tier:** `trial`
- **Status:** `active`

After trial expiration:
- Users can upgrade to paid plans
- Or tenant can be deactivated

## Future Enhancements (TODO)

1. **Tenant Settings**
   - Implement `createTenantSettings()` in storage
   - Default invoice templates
   - Email templates
   - Branding customization

2. **Feature Flags**
   - Implement `createTenantFeatureFlag()` in storage
   - Per-tenant feature toggles
   - Plan-based access control

3. **Audit Logging**
   - Implement `createTenantAuditLog()` in storage
   - Track all tenant operations
   - Compliance and security monitoring

4. **Tenant Management**
   - Implement `updateTenant()` in storage
   - Suspend/reactivate tenants
   - Upgrade/downgrade plans
   - Usage tracking

## Example Flow

```
┌─────────────────┐
│  User Signup    │
│  Form (Web)     │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────┐
│ POST /api/tenants/signup    │
│                             │
│ Validates:                  │
│ - Subdomain availability    │
│ - Email uniqueness          │
│ - Username uniqueness       │
│ - Password strength         │
└────────┬────────────────────┘
         │
         ▼
┌─────────────────────────────┐
│ TenantProvisioningService   │
│                             │
│ Creates:                    │
│ 1. Tenant record            │
│ 2. Admin user               │
│ 3. Default settings (TODO)  │
│ 4. Feature flags (TODO)     │
│ 5. Audit log (TODO)         │
└────────┬────────────────────┘
         │
         ▼
┌─────────────────────────────┐
│ JWT Token Generated         │
│ - userId                    │
│ - email                     │
│ - role                      │
│ - tenantId ⭐              │
└────────┬────────────────────┘
         │
         ▼
┌─────────────────────────────┐
│ User Logged In              │
│ - Authenticated             │
│ - Tenant-scoped             │
│ - Ready to use app          │
└─────────────────────────────┘
```

## Integration with RLS

The tenant provisioning system works seamlessly with Row-Level Security:

1. **Tenant Created** → Has unique ID
2. **Admin User Created** → Linked to tenant via `tenantId`
3. **JWT Issued** → Contains `tenantId`
4. **RLS Activated** → All queries filtered by tenant
5. **Data Isolated** → User only sees their tenant's data

See `docs/ROW_LEVEL_SECURITY.md` for RLS implementation details.
