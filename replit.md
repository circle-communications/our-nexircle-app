# SmartInvoice - Invoicing & Business Management System

## Overview

SmartInvoice is a comprehensive SaaS invoicing and business management platform built as a full-stack web application. The system provides end-to-end functionality for managing clients, creating and tracking invoices, estimates, payments, expenses, delivery notes, and recurring billing. It features a modern, responsive interface following Material Design principles combined with SaaS patterns from Linear, Stripe, and Notion.

The application is designed to be a complete business tool for managing invoicing workflows, client relationships, inventory items, and financial reporting - similar to platforms like Zoho Invoice.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build System**
- React 18+ with TypeScript for type safety and modern component patterns
- Vite as the build tool and development server for fast HMR and optimized production builds
- Wouter for lightweight client-side routing instead of React Router

**UI Component System**
- Shadcn/ui component library (New York style variant) built on Radix UI primitives
- Tailwind CSS for utility-first styling with custom design tokens
- Design system follows Material Design principles with custom spacing scale (2, 3, 4, 6, 8, 12, 16, 20)
- Inter font family for all typography (weights 300-700)
- Responsive layout system: desktop (fixed sidebar w-64), tablet (collapsible drawer), mobile (bottom navigation)

**State Management**
- TanStack Query (React Query) v5 for server state management, caching, and data fetching
- No global state library (Redux/Zustand) - leverages React Query's built-in state management
- Form state handled locally with React Hook Form + Zod validation

**Key Design Patterns**
- Component composition with Radix UI Slot pattern for flexible button/link components
- Custom hooks for responsive behavior (use-mobile, use-toast)
- Status badge system with color-coded states for invoices, estimates, and deliveries
- Empty state components for improved UX when no data exists
- KPI card components for dashboard metrics display

### Backend Architecture

**Server Framework**
- Node.js with Express.js for the REST API server
- ESM modules (type: "module") throughout the codebase
- TypeScript with strict mode enabled for type safety

**API Design**
- RESTful API following conventional HTTP methods (GET, POST, PUT, DELETE)
- Route handlers organized in `server/routes.ts` with modular endpoint definitions
- MVC-style separation: routes → storage layer → database
- Request/response logging middleware for API monitoring
- JSON body parsing with raw body capture for webhook support (Stripe integration ready)

**Storage Layer Abstraction**
- `IStorage` interface in `server/storage.ts` provides abstraction over database operations
- All database queries go through this storage layer for maintainability
- Supports complex operations like invoice creation with line items in transactions

**Advanced Filtering & Pagination Infrastructure**
- Unified server-side pagination system (`server/services/pagination.ts`) with:
  - `PaginationQuery` interface: page, perPage, sortBy, sortDirection, search, filters, dateRange, userId, userRole
  - `PaginatedResponse<T>` interface: data array + pagination metadata (page, perPage, total, totalPages)
  - Zod validation schemas for type-safe query parsing
- Paginated storage methods for all 7 finance modules:
  - `getInvoicesPaginated()`, `getEstimatesPaginated()`, `getDeliveryNotesPaginated()`, etc.
  - RBAC enforcement integrated at storage layer (returns empty for unauthorized roles)
  - Data enrichment pattern: leftJoin with related tables (e.g., invoices + clients) for display names
  - Support for search, filtering, sorting, and date range queries
- Dedicated paginated API endpoints:
  - `/api/invoices/paginated`, `/api/estimates/paginated`, etc.
  - RBAC pre-checks via `hasModuleAccess()` before storage queries
  - Query parameters: page, perPage, sortBy, sortDirection, search, status, clientId, dateFrom, dateTo
- **AdvancedDataTable Component** (`client/src/components/AdvancedDataTable.tsx`):
  - Reusable, type-safe table component with customizable columns
  - 500ms debounced search input for performance
  - Popover-based filter panel with add/remove/clear filter handlers
  - Active filter chips display with individual remove capability
  - Sort toggle on column headers (asc/desc indicators)
  - Pagination controls with page size selector (10/25/50/100 per page)
  - Loading skeleton states and empty state messages
  - Full accessibility support with data-testid attributes
- **Integration Status**:
  - ✅ Invoices: Complete with client name enrichment, all features working
  - 🔲 Estimates, Delivery Notes, Payments, Recurring Invoices, Items, Expenses: Pattern established, ready for replication

### Data Storage

**Database**
- PostgreSQL as the primary relational database
- Neon serverless PostgreSQL for cloud-native deployment with connection pooling
- WebSocket-based connection using `@neondatabase/serverless` driver

**ORM & Schema Management**
- Drizzle ORM for type-safe database queries and schema definitions
- Schema defined in `shared/schema.ts` with PostgreSQL-specific types
- Drizzle Kit for migrations management (output: `./migrations` directory)
- Zod schemas generated from Drizzle schemas for runtime validation

**Data Models**
Core entities include:
- **Users**: Authentication and user accounts
- **Clients**: Customer information with billing/shipping addresses, GST/VAT details
- **Items**: Product/service catalog with SKU, pricing, tax rates
- **Invoices**: Invoice headers with line items (separate table), status tracking, payment tracking
- **Estimates**: Quote management with one-click conversion to invoice capability, including "converted" status tracking and convertedToInvoiceId reference
- **Payments**: Payment records linked to invoices with multiple payment methods
- **Expenses**: Business expense tracking with categories and attachments
- **Recurring Invoices**: Automated billing schedules with complete invoice template data including line items (separate table), amounts, tax, terms, and notes
- **Delivery Notes**: Shipment tracking with proof of delivery, GPS, signatures
- **Integrations**: Third-party service configurations (email providers, payment gateways)

**Schema Patterns**
- UUID primary keys using `gen_random_uuid()`
- Timestamps (createdAt, updatedAt) on all major entities
- Enum types for statuses (invoice: draft/sent/paid/overdue; estimate: draft/sent/accepted/rejected/converted)
- Decimal fields for monetary amounts to avoid floating-point errors
- Foreign key relationships with cascading constraints

**Auto-Generated Numbering System (YYYYMMDD-XXX)**
- Implemented across invoices, estimates, and recurring invoices
- Format: `YYYYMMDD-XXX` where XXX is a 3-digit daily serial number (001, 002, etc.)
- Backend auto-generates on creation using date-based sequential numbering
- Daily serial counter resets each day starting from 001
- Frontend displays disabled "Auto-generated (YYYYMMDD-XXX)" field in forms
- Database enforces uniqueness with NOT NULL and UNIQUE constraints
- Methods: `generateInvoiceNumber()`, `generateEstimateNumber()`, `generateRecurringInvoiceNumber()`

**Recurring Invoices Architecture**
- **Production-Ready Implementation** with full validation, transactions, and cache management
- Stores complete invoice template data (not JSON) for automated billing
- Schema includes all invoice fields: subtotal, discount, taxAmount, shippingCost, adjustment, total, currency, reference, terms, notes, attachments
- Separate `recurring_invoice_items` table for line items with cascade delete
- Line items structure matches `invoice_items` exactly: itemId, itemName, description, quantity, rate, discount, taxRate, amount
- **Storage Layer** (`createRecurringInvoice(recurringInvoice, items: Omit<InsertRecurringInvoiceItem, 'recurringInvoiceId'>[])`):
  - Transactional atomic writes using `db.transaction()` for data integrity
  - Auto-generated `recurringNumber` follows YYYYMMDD-XXX format
  - Accepts items without recurringInvoiceId (assigned by backend)
- **API Layer** (`POST /api/recurring-invoices`):
  - Validates recurring invoice using `insertRecurringInvoiceSchema`
  - Validates line items using `insertRecurringInvoiceItemSchema.omit({ recurringInvoiceId: true })`
  - Enforces minimum 1 item requirement
  - Returns detailed Zod validation errors on malformed requests
- **Frontend** (`RecurringInvoiceForm.tsx`) matches `InvoiceForm.tsx` structure:
  - Add/remove line items with auto-calculation
  - Item selection from catalog with auto-population
  - Real-time subtotal, tax, and total calculations
  - Recurring-specific fields: frequency (daily/weekly/monthly/quarterly/yearly), startDate, endDate, nextInvoiceDate, isActive
  - Cache invalidation for both `/api/recurring-invoices` and `/api/recurring-invoices/paginated`
- **List Page** (`RecurringInvoices.tsx`): Table mirrors invoice page layout with columns for Recurring #, Client, Frequency, Next Invoice, Template Total, Subtotal, and Status
- Payment features intentionally excluded (N/A for templates; active for generated invoices only)

**Estimate to Invoice Conversion**
- **One-Click Conversion**: Estimates can be converted to invoices with a single button click
- **API Endpoint** (`POST /api/estimates/:id/convert`):
  - Accepts `invoiceData` and `invoiceItems` in request body
  - Creates new invoice with auto-generated invoice number
  - Copies all financial data: subtotal, discount, taxAmount, shippingCost, adjustment, total
  - Updates estimate status to "converted" and sets `convertedToInvoiceId` reference
  - Returns newly created invoice with all items
- **Frontend Implementation** (`EstimateDetail.tsx`):
  - "Convert to Invoice" button with FileCheck icon (only shown when status is not "converted")
  - Confirmation dialog prevents accidental conversions
  - Auto-populates invoice data: clientId, subtotal, discount, tax, shipping, adjustment, total, terms, notes
  - Maps estimate items to invoice items preserving all line item details
  - Sets invoice date to current date, due date to 30 days from now
  - Loading state during conversion with disabled button
  - Redirects to newly created invoice detail page upon success
  - Invalidates both estimate and invoice caches for real-time UI updates
- **Status Badge Support**: 
  - StatusBadge component supports "converted" status for estimates
  - Uses same green color scheme as "accepted" status
  - Displayed on both estimate list page and detail page
- **UI Consistency**: All estimate pages (list and detail) display "converted" status badge when conversion is complete

### Authentication & Authorization

**Current Implementation**
- Basic user authentication structure with username/password fields
- Password storage prepared for bcrypt hashing
- Session-based authentication ready (connect-pg-simple for PostgreSQL session store)
- **Role-Based Access Control (RBAC)** fully implemented with two-layer enforcement:
  - API layer: `hasModuleAccess()` checks before processing requests (returns 403 if denied)
  - Storage layer: `getRoleBasedFilter()` applies row-level security based on user role
  - Supported roles: Admin, Manager, Accountant, Sales, Viewer, Driver, Client
  - Module-level permissions enforced across all 7 finance modules (Invoices, Estimates, Delivery Notes, Payments, Recurring Invoices, Items, Expenses)
- **Development Testing**: X-User-Role header allows role simulation when NODE_ENV=development (ENV-gated for security)
- Mock `getUserContext()` currently returns admin by default; needs replacement with real session/token auth

**Security Considerations**
- HTTPS enforced in production
- Credential-based fetch requests throughout frontend
- Raw body capture for webhook signature verification
- Two-layer RBAC prevents unauthorized access at both API and data levels

### External Dependencies

**Third-Party Services & Integrations**

**Email Providers**
- SendGrid integration for transactional emails (invoice/estimate delivery)
- Resend as alternative email provider
- Email template generation for invoices and estimates
- Provider abstraction layer supports multiple email services
- Configuration stored in integrations table with enable/disable flags

**Payment Processing**
- Stripe integration prepared (`@stripe/stripe-js`, `@stripe/react-stripe-js` packages installed)
- Webhook support with raw body parsing for signature verification
- Multiple payment methods supported: bank transfer, credit card, cash, check, PayPal, Stripe

**UI Component Libraries**
- Radix UI primitives for accessible, unstyled components (20+ components)
- Lucide React for icon system
- CMDK for command palette functionality
- React Day Picker for calendar/date selection
- Embla Carousel for carousel components

**Developer Tools & Utilities**
- Class Variance Authority (CVA) for component variant management
- clsx + tailwind-merge for conditional className composition
- date-fns for date manipulation and formatting
- Nanoid for unique ID generation

**Development Environment (Replit-specific)**
- `@replit/vite-plugin-runtime-error-modal` for error overlay
- `@replit/vite-plugin-cartographer` for development tooling
- `@replit/vite-plugin-dev-banner` for development mode indicators

**Build & Development Tools**
- ESBuild for server bundling in production
- TSX for TypeScript execution in development
- Autoprefixer + PostCSS for CSS processing
- Drizzle Kit for database schema management

**Deployment Readiness**
- Environment variable configuration via `.env`
- Separate build scripts for client (Vite) and server (ESBuild)
- Production-ready with NODE_ENV distinction
- Database URL configuration for deployment flexibility