# SmartInvoice - Invoicing & Business Management System

## Overview

SmartInvoice is a comprehensive SaaS invoicing and business management platform providing end-to-end functionality for managing clients, invoices, estimates, payments, expenses, delivery notes, and recurring billing. It aims to be a complete business tool for managing invoicing workflows, client relationships, inventory items, and financial reporting, similar to platforms like Zoho Invoice. The application features a modern, responsive interface inspired by Material Design and SaaS patterns from Linear, Stripe, and Notion.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework:** React 18+ with TypeScript, Vite for fast HMR.
- **Routing:** Wouter for lightweight client-side routing.
- **UI:** Shadcn/ui (New York style variant) built on Radix UI, Tailwind CSS for styling, Material Design principles, Inter font.
- **State Management:** TanStack Query (React Query) for server state and caching; React Hook Form + Zod for form state.
- **Key Design Patterns:** Component composition, custom hooks, status badge system, empty state components, KPI cards.
- **AdvancedDataTable Component:** Reusable, type-safe table with debounced search, filter panel, sort toggles, pagination, and accessibility support.
- **Progressive Web App (PWA):**
  - **Installation:** Users can install SmartInvoice as a standalone app on Android and iOS devices
  - **Offline Support:** Service worker caches essential files for offline access
  - **App-like Experience:** Launches fullscreen without browser UI when installed
  - **Home Screen Icon:** Custom app icon for professional appearance
  - **Mobile Optimized:** Responsive design adapts to all screen sizes with touch-friendly interface

### Backend Architecture
- **Server:** Node.js with Express.js, ESM modules, TypeScript.
- **API Design:** RESTful API with MVC-style separation (routes → storage layer → database), JSON body parsing.
- **Storage Layer Abstraction:** `IStorage` interface for database operations, supporting complex transactional operations.
- **Advanced Filtering & Pagination:** Unified server-side pagination system (`PaginationQuery`, `PaginatedResponse`) with Zod validation, RBAC enforcement, data enrichment, and dedicated paginated API endpoints.
- **Recurring Invoices:** Production-ready implementation with full validation, transactional writes, and cache management. Stores complete invoice template data, supports auto-generated recurring numbers, and integrates with the frontend for creation and display.
- **Estimate to Invoice Conversion:** One-click conversion API endpoint (`/api/estimates/:id/convert`) to create invoices from estimates, updating estimate status and linking to the new invoice. Frontend implementation supports confirmation, data auto-population, and cache invalidation.
- **PDF Generation & Document Management:**
    - **Core Service:** Puppeteer for HTML-to-PDF conversion, professional HTML templates with **dynamic company branding** from database settings, QR codes, currency/date formatting. Supports Invoice, Estimate, Payment Receipt, Expense Report, and Delivery Note types with distinct themes.
    - **Company Branding:** PDFs automatically use company information (name, address, email, phone, website, tax ID, **logo**) from `company_settings` table. Settings managed via Settings → Company tab. Falls back to default values if not configured.
    - **Logo Upload:** Fully implemented using Replit Object Storage with Multer. Supports image file upload (JPEG, PNG, GIF, WebP, SVG) with 5MB limit. Files stored in public GCS bucket, accessible via `/public-objects/` routes.
    - **Document Templates:** Customizable PDF template system for branding and styling
        - **Template Management:** Create, edit, and manage custom templates for invoices and estimates
        - **Customization Options:** Primary/secondary/accent colors, font family & size, logo position, header/footer text, page margins, QR code display, company info visibility
        - **Default Templates:** Set default template per document type (invoice/estimate) with fallback to system defaults
        - **Database Schema:** `document_templates` table stores template configurations with type enum (invoice/estimate)
        - **API Endpoints:** Full CRUD operations via `/api/document-templates/*` routes with type filtering and default template management
        - **Frontend UI:** Templates tab in Settings page displays customization options, template creation interface, and feature overview
        - **Future Integration:** Template settings will be applied to PDF generation service for customized document appearance
    - **API Endpoints:** 
        - PDF Generation: `POST /api/invoices/:id/generate-pdf`, `POST /api/estimates/:id/generate-pdf`, `POST /api/payments/:id/generate-receipt-pdf`, `POST /api/expenses/:id/generate-pdf`, `POST /api/delivery-notes/:id/generate-pdf`
        - Logo Upload: `POST /api/upload-logo` (multipart/form-data)
        - Public Assets: `GET /public-objects/:filePath(*)` for serving uploaded logos
        - Document Templates: `GET /api/document-templates`, `POST /api/document-templates`, `PUT /api/document-templates/:id`, `DELETE /api/document-templates/:id`, `POST /api/document-templates/:id/set-default`
    - **Frontend:** "Download PDF" buttons with loading states and toast notifications on Invoice, Estimate, Payment, Expense, and Delivery Note detail pages. Company settings page includes logo upload with preview. Templates management UI in Settings → Templates tab.
- **Email Delivery System:**
    - **Service Layer:** Multi-provider email service with PDF attachment support (SendGrid, Resend, Mailgun, SMTP)
    - **Configuration:** Set `SENDGRID_API_KEY` and `SENDGRID_FROM_EMAIL`, or `RESEND_API_KEY` and `RESEND_FROM_EMAIL`, or `MAILGUN_API_KEY` and `MAILGUN_DOMAIN` to enable email sending
    - **Mock Mode:** Falls back to console logging when no provider is configured
    - **Templates:** Professional HTML email templates for invoices and estimates with inline styling
    - **Tracking:** Document send logs table tracks all sent emails with status, delivery timestamps, and provider metadata
    - **Frontend Integration:** SendEmailDialog component on Invoice/Estimate detail pages with email preview and send functionality
- **Payment Link System:**
    - **Service Layer:** Multi-provider payment link generation (Stripe, PayPal, Razorpay) with QR code support
    - **API:** Payment link creation, retrieval, and QR code generation endpoints
    - **Frontend Integration:** GeneratePaymentLinkDialog component on Invoice detail pages for creating and displaying payment links with QR codes
- **Document Manager:**
    - **Unified View:** Single page displaying all document types (Invoices, Estimates, Payments, Expenses, Delivery Notes) with type filtering
    - **Search & Filter:** Real-time search by document number, client name, or amount with status filtering
    - **Quick Actions:** View, edit, and delete actions for each document type with appropriate navigation
- **Currency Management:**
    - **Global Configuration:** Single currency setting in Company Settings (Settings → Company tab) applies to all new invoices and estimates
    - **Historical Preservation:** Existing documents retain their original currency, preventing unintended retroactive changes
    - **Form Safety:** Invoice/Estimate forms disable submission until currency is loaded, with clear error states and recovery guidance
    - **Supported Currencies:** USD, EUR, GBP, INR, CAD, AUD, JPY, CNY with extensible architecture
    - **Dynamic Symbols:** Currency symbols (₹, €, £, $, etc.) displayed throughout app based on company settings
- **Auto Payment Reminders:**
    - **Configurable Rules:** Create reminder rules for before due, on due, and after due dates with customizable day offsets
    - **Multi-Channel:** Send reminders via email and/or WhatsApp (requires Meta WhatsApp Cloud API credentials: WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN)
    - **WhatsApp Integration:** Official Meta WhatsApp Cloud API for direct WhatsApp messaging, template support, and phone number normalization
    - **Custom Templates:** Define custom message templates with dynamic invoice data
    - **Tracking:** Full audit trail of sent reminders with status and delivery tracking
    - **Frontend UI:** Integrated into Settings page as "Payment Reminders" tab for managing reminder rules with setup instructions
    - **Note:** WhatsApp integration requires Meta Business App setup (free for most use cases)
- **Partial Payments & Ledger:**
    - **Partial Payment Support:** Enhanced payment recording to handle partial invoice payments
    - **Auto Status Updates:** Invoice status automatically updates to "partially_paid" when partial payments are recorded
    - **Payment Ledger:** Comprehensive view showing all payments against an invoice with running balance
    - **Payment History:** Track payment method, date, amount, and reference for all transactions
- **Customer Portal (Simplified Version):**
    - **Purpose:** Self-service portal for clients to view invoices, estimates, and approve estimates without admin login
    - **Authentication:** Magic link-based authentication with JWT tokens (7-day expiration), secure httpOnly cookies, cryptographically secure invite tokens
    - **Data Isolation:** Strict client-scoped data access via JWT-verified sessions, prevents tenant data exposure
    - **Portal Features:**
        - **Dashboard:** Summary of invoices, estimates, payments with financial overview (total invoiced, paid, outstanding)
        - **Invoice Viewing:** List and view all invoices with status badges, amounts, and dates
        - **Estimate Management:** View estimates and approve/decline with confirmation dialogs
        - **Payment History:** View all payments made (viewing only in simplified version)
    - **Admin Management:**
        - Enable/disable portal access per client from Client Detail page
        - Magic link generation with copy-to-clipboard functionality
        - View last portal access timestamp
        - Email requirement validation (client must have email to enable portal)
    - **Backend API:** Dedicated `/api/portal/*` endpoints with authentication middleware and client data isolation
    - **Frontend Routes:** Separate portal routes (`/client-portal/*`) independent from admin authentication
    - **Database Schema:** `client_portal_users` and `client_portal_sessions` tables for portal-specific authentication
    - **Future Enhancements:** Payment processing, document downloads, communication with business owner (deferred to phase 2)

### Data Storage
- **Database:** PostgreSQL (Neon serverless PostgreSQL) for primary storage.
- **ORM & Schema:** Drizzle ORM for type-safe queries and schema definitions, Drizzle Kit for migrations. Zod schemas for runtime validation.
- **Data Models:** 
  - **Core:** Users, Clients, Items, Invoices, Estimates, Payments, Expenses, Recurring Invoices, Delivery Notes
  - **Delivery & Tracking:** Delivery QR Codes, Delivery Proofs, Delivery Events, Short Links
  - **Communication:** Document Send Logs (email/WhatsApp/SMS), PDF Documents
  - **Payments:** Payment Links (Stripe/PayPal/Razorpay)
  - **Integrations:** Webhooks (Subscriptions & Logs), Document Signatures (E-signature tracking)
  - **Multi-Currency:** Currencies table with exchange rates; **Global currency management** via company_settings with application-wide enforcement
  - **Settings:** Company Settings (with global currency selector), User Preferences, Saved Views, Smart Filters
  - **Security:** Role Assignments, Audit Log
  - **Customer Portal:** Client Portal Users (authentication), Client Portal Sessions (session management); Clients table extended with `portalEnabled`, `portalLastAccessed` fields
- **Schema Patterns:** UUID primary keys, timestamps, enum types for statuses, decimal fields for monetary amounts, foreign key relationships.
- **Auto-Generated Numbering:** YYYYMMDD-XXX format for invoices, estimates, and recurring invoices, with daily serial counter reset.

### Authentication & Authorization
- **Authentication:** User authentication with username/password, bcrypt password hashing (10 rounds), session-based authentication.
- **Three-Role System:** Simplified role-based access control with three roles:
  - **Admin:** Full system access, can manage team members and send invitations
  - **Manager:** Can manage business operations (clients, invoices, estimates, etc.)
  - **User:** Limited access for basic operations
- **Team Invitations:** 
  - **Email-Based Invitations:** Admins can invite team members via email with role assignment
  - **Secure Token System:** Cryptographically secure tokens (crypto.randomUUID()) with 7-day expiration
  - **Single-Use Tokens:** Invitations can only be accepted once with automatic status tracking
  - **Account Creation Flow:** Invited users create accounts via secure invitation link
  - **Password Security:** All passwords hashed with bcrypt before storage
  - **Admin-Only Access:** Only admin users can create, view, and delete invitations
- **RBAC Enforcement:** Two-layer enforcement (API and storage layers) with database-level role enum validation
- **Security:** HTTPS, credential-based fetches, webhook signature verification, bcrypt password hashing, admin-gated invitation system.

## External Dependencies

- **Email Providers:** SendGrid, Resend (configurable via `integrations` table).
- **Payment Processing:** Stripe (`@stripe/stripe-js`, `@stripe/react-stripe-js`).
- **UI Component Libraries:** Radix UI, Lucide React, CMDK, React Day Picker, Embla Carousel.
- **Developer Tools & Utilities:** Class Variance Authority (CVA), clsx, tailwind-merge, date-fns, Nanoid.
- **Replit-specific Dev Tools:** `@replit/vite-plugin-runtime-error-modal`, `@replit/vite-plugin-cartographer`, `@replit/vite-plugin-dev-banner`.
- **Build & Development Tools:** ESBuild, TSX, Autoprefixer, PostCSS, Drizzle Kit.