# SmartInvoice - Multi-Tenant SaaS Invoicing Platform

## Overview
SmartInvoice is a comprehensive multi-tenant SaaS invoicing and business management platform with complete tenant isolation using Row-Level Security (RLS). It features a fully isolated super admin control panel with dual-channel authentication, enquiry/lead management, platform-wide billing, tenant usage monitoring, subscription plan management, audit logging, and automated tenant provisioning with trial period tracking. The platform provides end-to-end functionality for managing clients, invoices, estimates, payments, expenses, delivery notes, and recurring billing.

## User Preferences
Preferred communication style: Simple, everyday language.

## Recent Platform Updates (November 2025)
### Super Admin Control Panel - Fully Operational
- **✅ Authentication System**: Dual-channel authentication (tenant + super admin) with isolated session cookies
- **✅ Auto Token Injection**: Automatic Authorization header injection for all `/api/superadmin/*` endpoints in queryClient
- **✅ Dashboard**: Real-time tenant statistics, revenue metrics, MRR tracking, growth indicators
- **✅ Tenant Management**: View, create, update, suspend/activate tenants, manage subscriptions
- **✅ Enquiry System**: Lead/enquiry management with status tracking (new, contacted, qualified, converted, lost)
- **✅ Plans Management**: Create/edit subscription plans (monthly/annual), Stripe integration fields made nullable for manual plan creation
- **✅ Platform Billing**: Invoice generation for tenant subscriptions, payment tracking, revenue stats
- **✅ Usage Monitoring**: Storage usage, API call tracking, tenant limits enforcement
- **✅ Audit Logging**: Comprehensive activity tracking for all super admin actions

### Technical Fixes Implemented
- **Schema Updates**: Made `stripePriceId` and `stripeProductId` nullable in subscription_plans table to support manual plan creation
- **API Request Standardization**: Updated all super admin mutations to use `apiRequest(method, url, data)` signature
- **Data Mapping**: Backend route handlers now properly map frontend plan data (monthlyPrice, annualPrice) to database schema (price, interval)
- **SuperAdminLayout Fix**: Corrected auth endpoint from `/api/auth/me` to `/api/superadmin/me`

## System Architecture
### Frontend Architecture
- **Framework & UI:** React 18+ with TypeScript, Vite, Wouter for routing, Shadcn/ui (New York style), Tailwind CSS, Material Design principles.
- **State Management:** TanStack Query for server state, React Hook Form + Zod for form state.
- **Key Design Patterns:** Component composition, custom hooks, AdvancedDataTable for robust data display.
- **Progressive Web App (PWA):** Installable, offline support via service worker, app-like experience, mobile optimized.

### Backend Architecture
- **Server:** Node.js with Express.js, TypeScript.
- **API Design:** RESTful API with MVC-style, `IStorage` abstraction for database operations, advanced filtering and pagination.
- **Core Features:** Production-ready recurring invoices, one-click estimate to invoice conversion.
- **PDF Generation & Document Management:**
    - Puppeteer for HTML-to-PDF, dynamic company branding (logo, details) from settings.
    - Customizable document templates for invoices and estimates with CRUD operations via API and frontend UI.
    - Logo upload using Replit Object Storage to GCS.
- **Email Delivery System:** Multi-provider (SendGrid, Resend, Mailgun, SMTP) with HTML templates, PDF attachments, and send logs.
- **Payment Link System:** Multi-provider (Stripe, PayPal, Razorpay) for generating payment links with QR codes.
- **Document Manager:** Unified view for all document types with search, filter, and quick actions.
- **Currency Management:** Global company setting for currency, historical preservation for existing documents, dynamic symbol display.
- **Auto Payment Reminders:** Configurable rules (before/on/after due date), multi-channel (email, WhatsApp via Meta Cloud API), custom templates, and tracking.
- **Partial Payments & Ledger:** Support for partial payments, automatic invoice status updates, and comprehensive payment history.
- **Enhanced Financial Analytics (Completed Nov 2025):**
    - **Two-Tier Dashboard Layout:** KPI cards strip with inline sparklines followed by 2x2 responsive visualization grid
    - **Advanced Backend Metrics:** 12-month historical trends (revenue, payments, client growth), period-over-period comparisons with percentage changes, client segmentation (VIP/Regular/Occasional tiers based on revenue), payment reliability bands (Excellent/Good/Fair/Poor), Herfindahl concentration index, monthly revenue arrays per client for sparkline visualization
    - **Interactive KPI Cards:** Total Clients, Active Clients (with growth trend), Total Revenue (with period delta), Average Payment Time - all with inline sparkline trend visualizations
    - **Visualization Components:**
        - Revenue vs Payment Trends: Combo chart (Recharts) showing revenue bars with payment time line overlay
        - Client Tier Distribution: Horizontal stacked bar showing VIP/Regular/Occasional revenue shares
        - Payment Reliability: Donut chart with legend showing client health by payment behavior
        - Top Clients Leaderboard: Top 5 clients with individual revenue sparklines
    - **API Endpoint:** `/api/analytics/client-analytics` returns comprehensive analytics payload with trends, comparisons, segmentation, and reliability metrics
    - **Design Principles:** Modular component architecture, responsive grid layouts (lg:grid-cols-2), consistent spacing, type-safe data flow, empty state handling
- **Customer Portal (Fully Implemented Nov 2025):**
    - **Authentication:** Magic link system with JWT tokens, 7-day session expiry in httpOnly cookies
    - **Dashboard:** Financial summary showing total invoices, estimates, payments, outstanding balance, and overdue items
    - **Invoice Viewing:** Clients can view all their invoices with details (number, dates, status, amounts)
    - **Estimate Management:** View estimates and approve/decline directly from the portal
    - **Security:** Strict client-scoped data access - clients only see their own data
    - **Session Management:** Portal session stored separately from admin sessions
    - **Admin Control:** Enable/disable portal access per client, generate magic links
    - **Routes:**
        - `/client-portal/login?token=XXX` - Magic link login
        - `/client-portal/dashboard` - Client dashboard
        - `/client-portal/invoices` - View all invoices
        - `/client-portal/estimates` - View and manage estimates
- **Automated Tenant Provisioning (Completed Nov 2025):**
    - **Welcome Email System:** Professional HTML email template sent to new tenant admins after signup
        - Branded design with company details, subdomain, and trial period information
        - Quick start guide highlighting key features (invoicing, client management, estimates, etc.)
        - Direct login link for immediate access
        - Graceful fallback when email provider not configured (logs to console)
    - **Background Trial Monitor:** Automated service checking trial status every 24 hours
        - Detects trials expiring in 7 days and 3 days, sends reminder emails
        - Automatically suspends tenants when trial period ends
        - Sends expiration notification with upgrade instructions
        - Runs as background job started with server initialization
    - **Default Settings:** Trial tier limits automatically set during provisioning
        - 5 max users, 100 max clients, 50 invoices/month, 1GB storage
        - 15-day trial period with automatic expiration tracking
        - Status transitions: trial → active (on upgrade) or trial → suspended (on expiration)
    - **Service Files:** 
        - `server/services/tenant-provisioning.ts` - Core provisioning logic with validation
        - `server/services/trial-monitor.ts` - Background job for trial management
        - `server/services/emailService.ts` - Email template creation and delivery
    - **Integration:** Trial monitor auto-starts in `server/index.ts`, welcome email sent during signup flow

### Data Storage
- **Database:** PostgreSQL (Neon serverless) via Drizzle ORM for type-safe queries and migrations.
- **Data Models:** Comprehensive models including Users, Clients, Invoices, Estimates, Payments, Expenses, Recurring Invoices, Delivery Notes, and specific tables for Delivery & Tracking, Communication, Payments, Integrations, Multi-Currency, Settings, Security, and Customer Portal.
- **Schema Patterns:** UUIDs, timestamps, enums, decimal monetary fields, foreign keys.
- **Auto-Generated Numbering:** YYYYMMDD-XXX format for key documents.

### Authentication & Authorization
- **Dual-Channel Authentication Architecture (Completed Nov 2025):**
    - **Tenant Authentication (Channel 1):**
        - JWT-based authentication with 7-day token expiry stored in httpOnly cookies
        - Bcrypt password hashing with 10 rounds for security
        - Session cookie name: "authToken", httpOnly, 7-day expiry
        - Endpoints: POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
        - Frontend: AuthProvider context, ProtectedRoute component for route guarding
        - All tenant users must have valid tenantId (database constraint enforced)
    - **Super Admin Authentication (Channel 2):**
        - Completely isolated authentication system for platform administrators
        - Session cookie name: "superAuthToken", httpOnly, 7-day expiry (separate from tenant cookies)
        - Endpoints: POST /api/superadmin/login, POST /api/superadmin/logout, GET /api/superadmin/me
        - Frontend: SuperAdminAuthProvider context, ProtectedSuperAdminRoute component
        - Super admins must have NULL tenantId (database constraint enforced)
        - Dedicated login page: /superadmin/login (standalone, outside tenant application shell)
        - Platform-wide access: RLS context created with tenantId=null and isSuperAdmin=true
        - **Credentials:** superadmin@platform.local / SuperAdmin123!
    - **Authentication Isolation:**
        - Mutually exclusive sessions: authToken for tenants, superAuthToken for super admins
        - Tenant endpoints reject super admin cookies (and vice versa)
        - No session cross-contamination or authentication bypass
        - Database CHECK constraint: `(is_super_admin = false OR tenant_id IS NULL)`
    - **Production requirement:** Strong SESSION_SECRET environment variable (currently using default "supersecretkey" in dev)
- **Google OAuth Integration (Completed Nov 2025):**
    - Passport.js Google OAuth 2.0 strategy with passport-google-oauth20
    - Conditional feature: Only enabled when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are configured
    - Google users created without passwords (password field null), identified by googleId
    - Account linking: Existing email accounts automatically linked to Google ID upon first Google login
    - New Google users receive 15-day trial period
    - Frontend: "Continue with Google" button conditionally shown via /api/auth/google/status endpoint
    - Login endpoint protection: Prevents crashes for passwordless Google accounts, returns helpful error directing users to Google sign-in
    - Fallback handlers: Returns 503 with clear error message when OAuth credentials missing
    - Routes: /api/auth/google (initiate), /api/auth/google/callback (return), /api/auth/google/status (check config)
- **User Profile Management (Completed Nov 2025):**
    - **Header UserMenu Component:** Avatar dropdown in top-right header showing user name, email, with Edit Profile and Logout options
    - **Profile Settings Tab:** First tab in Settings page allowing users to edit their profile information
    - **Editable Fields:** Full name, username, email address, password change (with current password verification)
    - **Security Features:** Current password required for password changes, prevents Google OAuth users from changing passwords, email/username uniqueness validation
    - **API Endpoint:** PUT /api/profile with requireAuth middleware, bcrypt password hashing (10 rounds)
    - **Real-time Updates:** Uses TanStack Query to refetch user data after profile updates, success toasts for user feedback
- **Three-Role System:** Admin, Manager, User roles with RBAC enforced at API and storage layers.
- **Team Invitations:** Email-based, secure single-use tokens with 7-day expiration for new team member onboarding.
- **Security:** HTTPS, httpOnly cookies prevent XSS attacks, credential-based fetches, webhook signature verification, bcrypt password hashing.
- **Testing Notes:** Automated e2e tests currently blocked by Stripe initialization. Manual verification recommended until SKIP_STRIPE flag is implemented.

## External Dependencies
- **Email Providers:** SendGrid, Resend.
- **Payment Processing:** Stripe.
- **UI Component Libraries:** Radix UI, Lucide React, CMDK, React Day Picker, Embla Carousel.
- **Developer Tools & Utilities:** Class Variance Authority (CVA), clsx, tailwind-merge, date-fns, Nanoid.
- **Replit-specific Dev Tools:** `@replit/vite-plugin-runtime-error-modal`, `@replit/vite-plugin-cartographer`, `@replit/vite-plugin-dev-banner`.
- **Build & Development Tools:** ESBuild, TSX, Autoprefixer, PostCSS, Drizzle Kit.