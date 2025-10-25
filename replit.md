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
- **Estimates**: Quote management with conversion to invoice capability
- **Payments**: Payment records linked to invoices with multiple payment methods
- **Expenses**: Business expense tracking with categories and attachments
- **Recurring Invoices**: Automated billing schedules (daily/weekly/monthly/yearly)
- **Delivery Notes**: Shipment tracking with proof of delivery, GPS, signatures
- **Integrations**: Third-party service configurations (email providers, payment gateways)

**Schema Patterns**
- UUID primary keys using `gen_random_uuid()`
- Timestamps (createdAt, updatedAt) on all major entities
- Enum types for statuses (invoice: draft/sent/paid/overdue; estimate: draft/sent/accepted/rejected)
- Decimal fields for monetary amounts to avoid floating-point errors
- Foreign key relationships with cascading constraints

### Authentication & Authorization

**Current Implementation**
- Basic user authentication structure with username/password fields
- Password storage prepared for bcrypt hashing
- Session-based authentication ready (connect-pg-simple for PostgreSQL session store)
- Role-based access mentioned in requirements (Admin/Accountant/Client) but not yet fully implemented

**Security Considerations**
- HTTPS enforced in production
- Credential-based fetch requests throughout frontend
- Raw body capture for webhook signature verification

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