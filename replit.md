# Nexircle - Multi-Tenant SaaS Invoicing Platform

## Overview
Nexircle is a comprehensive multi-tenant SaaS invoicing and business management platform designed for complete tenant isolation using Row-Level Security (RLS). It offers a fully isolated super admin control panel with dual-channel authentication, encompassing enquiry/lead management, platform-wide billing, tenant usage monitoring, subscription plan management, audit logging, and automated tenant provisioning with trial period tracking. The platform provides end-to-end functionality for managing clients, invoices, estimates, payments, expenses, delivery notes, and recurring billing, aiming to capture the market for efficient, scalable business invoicing solutions.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture
### Frontend Architecture
- **Framework & UI:** React 18+ with TypeScript, Vite, Wouter for routing, Shadcn/ui (New York style), Tailwind CSS, Material Design principles.
- **State Management:** TanStack Query for server state, React Hook Form + Zod for form state.
- **Key Design Patterns:** Component composition, custom hooks, AdvancedDataTable.
- **Progressive Web App (PWA):** Installable, offline support, mobile optimized.

### Backend Architecture
- **Server:** Node.js with Express.js, TypeScript.
- **API Design:** RESTful API with MVC-style, `IStorage` abstraction, advanced filtering and pagination.
- **Core Features:** Recurring invoices, one-click estimate to invoice conversion.
- **PDF Generation & Document Management:** Puppeteer for HTML-to-PDF, dynamic company branding, customizable document templates, logo upload to GCS via Replit Object Storage.
- **Email Delivery System:** Multi-provider (SendGrid, Resend, Mailgun, SMTP) with HTML templates, PDF attachments, and send logs.
- **Payment Link System:** Multi-provider (Stripe, PayPal, Razorpay) for generating payment links with QR codes.
- **Document Manager:** Unified view for all document types.
- **Currency Management:** Global company setting, historical preservation, dynamic symbol display.
- **Auto Payment Reminders:** Configurable rules, multi-channel (email, WhatsApp via Meta Cloud API), custom templates, tracking.
- **Partial Payments & Ledger:** Support for partial payments, automatic invoice status updates, comprehensive payment history.
- **Enhanced Financial Analytics:** Two-tier dashboard with KPI cards and responsive visualization grid. Features 12-month historical trends, period-over-period comparisons, client segmentation (VIP/Regular/Occasional), payment reliability bands, and a Top Clients Leaderboard.
- **Customer Portal:** Magic link authentication, client-scoped dashboard showing invoices, estimates, payments, outstanding balance, and overdue items. Clients can view and approve/decline estimates.
- **Automated Tenant Provisioning:** Welcome emails for new tenants, background trial monitor for reminders and automatic suspension, default trial tier limits and settings.
- **Subscription Lifecycle Management:** 8-state subscription lifecycle (trial, active, grace_period, past_due, suspended, cancelled, expired, blocked) with automated status transitions, in-app tenant notifications via bell icon, email announcements for status changes, and centralized access control middleware enforcing restrictions per status. Super admin controls include force suspend, extend trial, block, reactivate, and viewing subscription events/payments audit logs.
- **Plan Limits Enforcement System:** Tenant-level subscription plan enforcement where all usage metrics, limits, and features are strictly derived from subscription plans (not tenant table columns). Key components:
    - **Plan Limits Service (`server/services/plan-limits.ts`):** Single source of truth for plan limits and features, parsing from JSON fields in subscription_plans table (features and limits columns). Provides limit checking methods for all resource types (users, clients, invoices, estimates, items, projects, recurring invoices, integrations).
    - **Plan Enforcement Middleware (`server/middleware/plan-enforcement.ts`):** Express middleware with `requirePlanLimit(resourceType)` and `requireFeature(featureKey)` functions. Returns HTTP 402 Payment Required with `upgradeRequired` flag when limits are violated. Fails closed (returns 503) on service errors to prevent bypass.
    - **Usage Tracking:** Storage layer methods track tenant usage: `getTenantUserCount`, `getTenantClientCount`, `getTenantInvoiceCountSince`, `getTenantEstimateCountSince`, `getTenantItemCount`, `getTenantProjectCount`, `getTenantActiveRecurringInvoiceCount`, `getTenantActiveIntegrationCount`.
    - **API Enforcement:** Middleware applied to all creation routes (clients, invoices, estimates, items, projects, recurring invoices, team invitations, integrations) with feature-based checks for projects (projectManagement), recurring invoices (recurringInvoices), and team management (teamManagement).
    - **Frontend Integration:** `useSubscriptionStatus` hook provides plan enforcement data with helper methods (`hasFeature`, `getUsagePercentage`, `isNearLimit`, `isAtLimit`, `canCreate*` flags) for UI limit display and feature gating.
    - **Trial Status:** Special TRIAL_LIMITS and TRIAL_FEATURES separate from free tier defaults. Super admins bypass all plan limit checks.

### Data Storage
- **Database:** PostgreSQL (Neon serverless) via Drizzle ORM.
- **Data Models:** Comprehensive models for Users, Clients, Invoices, Estimates, Payments, Expenses, Recurring Invoices, Delivery Notes, and specific tables for various platform functionalities.
- **Schema Patterns:** UUIDs, timestamps, enums, decimal monetary fields, foreign keys.
- **Auto-Generated Numbering:** YYYYMMDD-XXX format for documents.

### Authentication & Authorization
- **Dual-Channel Authentication:**
    - **Tenant Authentication:** JWT-based, 7-day token expiry in httpOnly cookies, Bcrypt password hashing.
    - **Super Admin Authentication:** Isolated system, separate httpOnly cookie, dedicated login, NULL tenantId.
    - **Isolation:** Mutually exclusive sessions, no cross-contamination.
- **Google OAuth Integration:** Passport.js strategy, conditional enablement, account linking for existing users, new Google users get trial period.
- **User Profile Management:** Editable profile information (name, username, email, password change), security features for password changes, uniqueness validation.
- **Super Admin RBAC System:** 4-Tier Role Hierarchy (super_admin, admin, manager, viewer) with granular permissions (`resource:action`). Backend middleware enforces permissions, frontend conditionally displays elements.
- **Three-Role System (Tenant):** Admin, Manager, User roles with RBAC.
- **Team Invitations:** Email-based, secure single-use tokens for onboarding.
- **Security:** HTTPS, httpOnly cookies, credential-based fetches, webhook signature verification, bcrypt password hashing.

## External Dependencies
- **Email Providers:** SendGrid, Resend.
- **Payment Processing:** Stripe.
- **UI Component Libraries:** Radix UI, Lucide React, CMDK, React Day Picker, Embla Carousel.
- **Developer Tools & Utilities:** Class Variance Authority (CVA), clsx, tailwind-merge, date-fns, Nanoid.
- **Replit-specific Dev Tools:** `@replit/vite-plugin-runtime-error-modal`, `@replit/vite-plugin-cartographer`, `@replit/vite-plugin-dev-banner`.
- **Build & Development Tools:** ESBuild, TSX, Autoprefixer, PostCSS, Drizzle Kit.