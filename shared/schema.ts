import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, pgEnum, index, uniqueIndex, check, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ===== MULTI-TENANT ARCHITECTURE =====

// Tenant/Organization Status - 8-state subscription lifecycle
export const tenantStatusEnum = pgEnum("tenant_status", [
  "trial",
  "active",
  "grace_period",
  "past_due",
  "suspended",
  "cancelled",
  "expired",
  "blocked"
]);

// Tenants (Organizations) - Main multi-tenant table
export const tenants = pgTable("tenants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(), // subdomain or unique identifier
  subdomain: text("subdomain").unique(),
  customDomain: text("custom_domain").unique(),
  
  // Contact & Business Info
  email: text("email").notNull(),
  phone: text("phone"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  country: text("country"),
  zipCode: text("zip_code"),
  taxId: text("tax_id"),
  companyLogo: text("company_logo"),
  
  // Subscription & Billing
  status: tenantStatusEnum("status").default("trial").notNull(),
  trialEndsAt: timestamp("trial_ends_at"),
  stripeCustomerId: text("stripe_customer_id").unique(),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionPlanId: varchar("subscription_plan_id"),
  subscriptionEndsAt: timestamp("subscription_ends_at"),
  billingEmail: text("billing_email"),
  
  // Usage & Limits
  maxUsers: integer("max_users").default(5),
  maxClients: integer("max_clients").default(100),
  maxInvoicesPerMonth: integer("max_invoices_per_month").default(50),
  storageLimit: integer("storage_limit_mb").default(1000), // MB
  
  // Customization Metadata (JSON)
  settings: text("settings"), // JSON: theme, locale, timezone, currency, etc.
  features: text("features"), // JSON: enabled feature flags
  metadata: text("metadata"), // JSON: custom data
  
  // Timestamps
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  deletedAt: timestamp("deleted_at"), // Soft delete
}, (table) => ({
  slugIdx: index("tenants_slug_idx").on(table.slug),
  statusIdx: index("tenants_status_idx").on(table.status),
}));

export const insertTenantSchema = createInsertSchema(tenants).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
});

export type InsertTenant = z.infer<typeof insertTenantSchema>;
export type Tenant = typeof tenants.$inferSelect;

// User Status & Roles (updated for multi-tenant)
export const userStatusEnum = pgEnum("user_status", [
  "active",
  "pending",
  "inactive",
  "suspended"
]);

export const userRoleEnum = pgEnum("user_role", [
  "super_admin",  // Platform super admin (can manage all tenants)
  "admin",        // Tenant admin
  "manager",      // Tenant manager
  "user"          // Regular tenant user
]);

// Super Admin Role Hierarchy (for platform-level access control)
// super_admin > admin > manager > viewer
export const superAdminRoleEnum = pgEnum("super_admin_role", [
  "super_admin",  // Unlimited access (global) - can do everything
  "admin",        // Manage tenants, managers, billing, and everything managers can do
  "manager",      // Manages enquiries and accept plans
  "viewer"        // Read-only access
]);

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }), // NULL for super_admin
  username: text("username").notNull(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  password: text("password"),
  googleId: text("google_id"),
  status: userStatusEnum("status").default("active").notNull(),
  role: userRoleEnum("role").default("user").notNull(),
  
  // Super admin flag (platform-level admin)
  isSuperAdmin: boolean("is_super_admin").default(false).notNull(),
  
  // Super admin role for platform-level RBAC (only used when isSuperAdmin=true)
  // Hierarchy: super_admin > admin > manager > viewer
  superAdminRole: superAdminRoleEnum("super_admin_role").default("viewer"),
  
  // User preferences
  avatar: text("avatar"),
  phone: text("phone"),
  timezone: text("timezone").default("UTC"),
  language: text("language").default("en"),
  
  // Timestamps
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("users_tenant_id_idx").on(table.tenantId),
  tenantEmailUnique: uniqueIndex("users_tenant_email_unique").on(table.tenantId, table.email),
  tenantUsernameUnique: uniqueIndex("users_tenant_username_unique").on(table.tenantId, table.username),
  googleIdUnique: uniqueIndex("users_google_id_unique").on(table.googleId),
  // Super admin emails/usernames must be globally unique (where tenantId IS NULL)
  superAdminEmailUnique: uniqueIndex("users_super_admin_email_unique").on(table.email).where(sql`${table.tenantId} IS NULL`),
  superAdminUsernameUnique: uniqueIndex("users_super_admin_username_unique").on(table.username).where(sql`${table.tenantId} IS NULL`),
  // Enforce: Super admins MUST have NULL tenantId, regular users MUST have a tenantId
  superAdminTenantCheck: check("users_super_admin_tenant_check", sql`(is_super_admin = true AND tenant_id IS NULL) OR (is_super_admin = false AND tenant_id IS NOT NULL)`),
}));

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  lastLoginAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const invitationStatusEnum = pgEnum("invitation_status", [
  "pending",
  "accepted",
  "expired",
  "cancelled"
]);

export const teamInvitations = pgTable("team_invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  role: userRoleEnum("role").notNull(),
  invitedBy: varchar("invited_by").references(() => users.id, { onDelete: "set null" }),
  status: invitationStatusEnum("status").default("pending").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  acceptedAt: timestamp("accepted_at"),
}, (table) => ({
  tenantIdIdx: index("team_invitations_tenant_id_idx").on(table.tenantId),
}));

export const insertTeamInvitationSchema = createInsertSchema(teamInvitations).omit({
  id: true,
  createdAt: true,
  acceptedAt: true,
});

export type InsertTeamInvitation = z.infer<typeof insertTeamInvitationSchema>;
export type TeamInvitation = typeof teamInvitations.$inferSelect;

export const clients = pgTable("clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  company: text("company"),
  gstNumber: text("gst_number"),
  billingAddress: text("billing_address"),
  shippingAddress: text("shipping_address"),
  city: text("city"),
  state: text("state"),
  country: text("country"),
  zipCode: text("zip_code"),
  website: text("website"),
  notes: text("notes"),
  portalEnabled: boolean("portal_enabled").default(false),
  portalLoginEmail: text("portal_login_email"),
  portalLastAccessed: timestamp("portal_last_accessed"),
  portalPreferences: jsonb("portal_preferences").$type<{ emailNotifications: boolean; paymentReminders: boolean }>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("clients_tenant_id_idx").on(table.tenantId),
}));

export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clients.$inferSelect;

export const items = pgTable("items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  sku: text("sku"),
  barcode: text("barcode"),
  description: text("description"),
  category: text("category"),
  unitCost: decimal("unit_cost", { precision: 10, scale: 2 }).notNull(),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  quantityType: text("quantity_type").default("unit"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("items_tenant_id_idx").on(table.tenantId),
  barcodeIdx: index("items_barcode_idx").on(table.barcode),
}));

export const insertItemSchema = createInsertSchema(items).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertItem = z.infer<typeof insertItemSchema>;
export type Item = typeof items.$inferSelect;

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "draft",
  "sent",
  "viewed",
  "partially_paid",
  "paid",
  "overdue",
  "cancelled"
]);

export const invoices = pgTable("invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  invoiceNumber: text("invoice_number").notNull(),
  clientId: varchar("client_id").references(() => clients.id).notNull(),
  invoiceDate: timestamp("invoice_date").notNull(),
  dueDate: timestamp("due_date").notNull(),
  status: invoiceStatusEnum("status").default("draft").notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxAmount: decimal("tax_amount", { precision: 10, scale: 2 }).default("0"),
  shippingCost: decimal("shipping_cost", { precision: 10, scale: 2 }).default("0"),
  adjustment: decimal("adjustment", { precision: 10, scale: 2 }).default("0"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  amountPaid: decimal("amount_paid", { precision: 10, scale: 2 }).default("0"),
  amountDue: decimal("amount_due", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  reference: text("reference"),
  terms: text("terms"),
  notes: text("notes"),
  attachments: text("attachments").array(),
  lateFeeApplied: decimal("late_fee_applied", { precision: 10, scale: 2 }).default("0"),
  lateFeeAppliedAt: timestamp("late_fee_applied_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("invoices_tenant_id_idx").on(table.tenantId),
  invoiceNumberUnique: uniqueIndex("invoices_invoice_number_unique").on(table.tenantId, table.invoiceNumber),
}));

export const insertInvoiceSchema = createInsertSchema(invoices).omit({
  id: true,
  tenantId: true,
  invoiceNumber: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  invoiceDate: z.coerce.date(),
  dueDate: z.coerce.date(),
});

export type InsertInvoice = z.infer<typeof insertInvoiceSchema>;
export type Invoice = typeof invoices.$inferSelect;

export const invoiceItems = pgTable("invoice_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
}, (table) => ({
  tenantIdIdx: index("invoice_items_tenant_id_idx").on(table.tenantId),
}));

export const insertInvoiceItemSchema = createInsertSchema(invoiceItems).omit({
  id: true,
  tenantId: true,
});

export type InsertInvoiceItem = z.infer<typeof insertInvoiceItemSchema>;
export type InvoiceItem = typeof invoiceItems.$inferSelect;

export const creditNoteStatusEnum = pgEnum("credit_note_status", [
  "draft",
  "issued",
  "partially_applied",
  "applied",
  "expired",
  "cancelled"
]);

export const creditReasonEnum = pgEnum("credit_reason", [
  "refund",
  "discount",
  "pricing_error",
  "quality_issue",
  "return",
  "duplicate_billing",
  "promotional",
  "goodwill",
  "other"
]);

export const creditNotes = pgTable("credit_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  creditNoteNumber: text("credit_note_number").notNull(),
  clientId: varchar("client_id").references(() => clients.id).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id),
  creditNoteDate: timestamp("credit_note_date").notNull(),
  expiresAt: timestamp("expires_at"),
  status: creditNoteStatusEnum("status").default("draft").notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxAmount: decimal("tax_amount", { precision: 10, scale: 2 }).default("0"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  remainingAmount: decimal("remaining_amount", { precision: 10, scale: 2 }),
  appliedTotal: decimal("applied_total", { precision: 10, scale: 2 }).default("0"),
  lastAppliedAt: timestamp("last_applied_at"),
  currency: text("currency").default("USD").notNull(),
  reasonType: creditReasonEnum("reason_type").default("other"),
  reason: text("reason"),
  reference: text("reference"),
  notes: text("notes"),
  autoApply: boolean("auto_apply").default(false),
  attachments: text("attachments").array(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("credit_notes_tenant_id_idx").on(table.tenantId),
  creditNoteNumberUnique: uniqueIndex("credit_notes_number_unique").on(table.tenantId, table.creditNoteNumber),
  clientIdIdx: index("credit_notes_client_id_idx").on(table.clientId),
  expiresAtIdx: index("credit_notes_expires_at_idx").on(table.expiresAt),
}));

export const insertCreditNoteSchema = createInsertSchema(creditNotes).omit({
  id: true,
  tenantId: true,
  creditNoteNumber: true,
  remainingAmount: true,
  appliedTotal: true,
  lastAppliedAt: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  creditNoteDate: z.coerce.date(),
  expiresAt: z.coerce.date().optional().nullable(),
});

export type InsertCreditNote = z.infer<typeof insertCreditNoteSchema>;
export type CreditNote = typeof creditNotes.$inferSelect;

export const creditApplications = pgTable("credit_applications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  creditNoteId: varchar("credit_note_id").references(() => creditNotes.id, { onDelete: "cascade" }).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id, { onDelete: "cascade" }).notNull(),
  amountApplied: decimal("amount_applied", { precision: 10, scale: 2 }).notNull(),
  appliedAt: timestamp("applied_at").defaultNow().notNull(),
  appliedBy: varchar("applied_by").references(() => users.id),
  notes: text("notes"),
  reversedAt: timestamp("reversed_at"),
  reversedBy: varchar("reversed_by").references(() => users.id),
  reversalReason: text("reversal_reason"),
}, (table) => ({
  tenantIdIdx: index("credit_applications_tenant_id_idx").on(table.tenantId),
  creditNoteIdIdx: index("credit_applications_credit_note_id_idx").on(table.creditNoteId),
  invoiceIdIdx: index("credit_applications_invoice_id_idx").on(table.invoiceId),
}));

export const insertCreditApplicationSchema = createInsertSchema(creditApplications).omit({
  id: true,
  tenantId: true,
  appliedAt: true,
  reversedAt: true,
  reversedBy: true,
  reversalReason: true,
});

export type InsertCreditApplication = z.infer<typeof insertCreditApplicationSchema>;
export type CreditApplication = typeof creditApplications.$inferSelect;

export const creditNoteItems = pgTable("credit_note_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  creditNoteId: varchar("credit_note_id").references(() => creditNotes.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
}, (table) => ({
  tenantIdIdx: index("credit_note_items_tenant_id_idx").on(table.tenantId),
}));

export const insertCreditNoteItemSchema = createInsertSchema(creditNoteItems).omit({
  id: true,
  tenantId: true,
  creditNoteId: true,
});

export type InsertCreditNoteItem = z.infer<typeof insertCreditNoteItemSchema>;
export type CreditNoteItem = typeof creditNoteItems.$inferSelect;

export const estimateStatusEnum = pgEnum("estimate_status", [
  "draft",
  "sent",
  "viewed",
  "accepted",
  "rejected",
  "expired",
  "converted"
]);

export const estimates = pgTable("estimates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  estimateNumber: text("estimate_number").notNull(),
  clientId: varchar("client_id").references(() => clients.id).notNull(),
  estimateDate: timestamp("estimate_date").notNull(),
  validUntil: timestamp("valid_until").notNull(),
  status: estimateStatusEnum("status").default("draft").notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxAmount: decimal("tax_amount", { precision: 10, scale: 2 }).default("0"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  notes: text("notes"),
  terms: text("terms"),
  convertedToInvoiceId: varchar("converted_to_invoice_id").references(() => invoices.id),
  currentVersion: integer("current_version").default(1), // Track current version number
  templateId: varchar("template_id"), // Reference to template used (if any)
  expiryNotificationSent: boolean("expiry_notification_sent").default(false), // Track if notification was sent
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("estimates_tenant_id_idx").on(table.tenantId),
  estimateNumberUnique: uniqueIndex("estimates_estimate_number_unique").on(table.tenantId, table.estimateNumber),
}));

export const insertEstimateSchema = createInsertSchema(estimates).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  estimateDate: z.coerce.date(),
  validUntil: z.coerce.date(),
});

export type InsertEstimate = z.infer<typeof insertEstimateSchema>;
export type Estimate = typeof estimates.$inferSelect;

export const estimateItems = pgTable("estimate_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  estimateId: varchar("estimate_id").references(() => estimates.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
}, (table) => ({
  tenantIdIdx: index("estimate_items_tenant_id_idx").on(table.tenantId),
}));

export const insertEstimateItemSchema = createInsertSchema(estimateItems).omit({
  id: true,
  tenantId: true,
});

export type InsertEstimateItem = z.infer<typeof insertEstimateItemSchema>;
export type EstimateItem = typeof estimateItems.$inferSelect;

// Estimate Versions for tracking revision history
export const estimateVersions = pgTable("estimate_versions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  estimateId: varchar("estimate_id").references(() => estimates.id, { onDelete: "cascade" }).notNull(),
  versionNumber: integer("version_number").notNull(),
  clientId: varchar("client_id").notNull(),
  estimateDate: timestamp("estimate_date").notNull(),
  validUntil: timestamp("valid_until").notNull(),
  status: text("status").notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxAmount: decimal("tax_amount", { precision: 10, scale: 2 }).default("0"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  notes: text("notes"),
  terms: text("terms"),
  items: jsonb("items").notNull(), // Stores the line items as JSON
  changeNote: text("change_note"), // Description of what changed
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("estimate_versions_tenant_id_idx").on(table.tenantId),
  estimateIdIdx: index("estimate_versions_estimate_id_idx").on(table.estimateId),
}));

export const insertEstimateVersionSchema = createInsertSchema(estimateVersions).omit({
  id: true,
  createdAt: true,
});

export type InsertEstimateVersion = z.infer<typeof insertEstimateVersionSchema>;
export type EstimateVersion = typeof estimateVersions.$inferSelect;

// Estimate Templates for reusable estimate configurations
export const estimateTemplates = pgTable("estimate_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  validityDays: integer("validity_days").default(30), // Default validity period
  notes: text("notes"),
  terms: text("terms"),
  items: jsonb("items").notNull(), // Template line items
  isDefault: boolean("is_default").default(false),
  usageCount: integer("usage_count").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("estimate_templates_tenant_id_idx").on(table.tenantId),
}));

export const insertEstimateTemplateSchema = createInsertSchema(estimateTemplates).omit({
  id: true,
  tenantId: true,
  usageCount: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertEstimateTemplate = z.infer<typeof insertEstimateTemplateSchema>;
export type EstimateTemplate = typeof estimateTemplates.$inferSelect;

// Estimate Expiry Notification Settings
export const estimateExpirySettings = pgTable("estimate_expiry_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull().unique(),
  enabled: boolean("enabled").default(true),
  daysBeforeExpiry: integer("days_before_expiry").default(3), // Send notification X days before
  sendToClient: boolean("send_to_client").default(true),
  sendToOwner: boolean("send_to_owner").default(true),
  emailSubject: text("email_subject").default("Your estimate is expiring soon"),
  emailTemplate: text("email_template"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("estimate_expiry_settings_tenant_id_idx").on(table.tenantId),
}));

export const insertEstimateExpirySettingsSchema = createInsertSchema(estimateExpirySettings).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertEstimateExpirySettings = z.infer<typeof insertEstimateExpirySettingsSchema>;
export type EstimateExpirySettings = typeof estimateExpirySettings.$inferSelect;

// Estimate Expiry Notifications Log
export const estimateExpiryNotifications = pgTable("estimate_expiry_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  estimateId: varchar("estimate_id").references(() => estimates.id, { onDelete: "cascade" }).notNull(),
  notificationType: text("notification_type").notNull(), // "expiry_warning", "expired"
  recipientEmail: text("recipient_email").notNull(),
  recipientType: text("recipient_type").notNull(), // "client", "owner"
  sentAt: timestamp("sent_at").defaultNow().notNull(),
  status: text("status").default("sent"), // "sent", "failed"
  errorMessage: text("error_message"),
}, (table) => ({
  tenantIdIdx: index("estimate_expiry_notifications_tenant_id_idx").on(table.tenantId),
  estimateIdIdx: index("estimate_expiry_notifications_estimate_id_idx").on(table.estimateId),
}));

export const insertEstimateExpiryNotificationSchema = createInsertSchema(estimateExpiryNotifications).omit({
  id: true,
  sentAt: true,
});

export type InsertEstimateExpiryNotification = z.infer<typeof insertEstimateExpiryNotificationSchema>;
export type EstimateExpiryNotification = typeof estimateExpiryNotifications.$inferSelect;

export const paymentMethodEnum = pgEnum("payment_method", [
  "bank_transfer",
  "credit_card",
  "paypal",
  "stripe",
  "cash",
  "check"
]);

export const payments = pgTable("payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD"),
  exchangeRate: decimal("exchange_rate", { precision: 10, scale: 6 }).default("1"),
  amountInBaseCurrency: decimal("amount_in_base_currency", { precision: 10, scale: 2 }),
  paymentDate: timestamp("payment_date").notNull(),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  reference: text("reference"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("payments_tenant_id_idx").on(table.tenantId),
}));

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  tenantId: true,
  createdAt: true,
}).extend({
  paymentDate: z.coerce.date(),
});

export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof payments.$inferSelect;

// Expense approval status enum
export const expenseApprovalStatusEnum = pgEnum("expense_approval_status", [
  "draft",
  "pending",
  "approved",
  "rejected",
  "cancelled"
]);

// Expense type enum (regular vs mileage)
export const expenseTypeEnum = pgEnum("expense_type", [
  "regular",
  "mileage"
]);

export const expenses = pgTable("expenses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  category: text("category").notNull(),
  categoryId: varchar("category_id"),
  vendor: text("vendor").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD"),
  exchangeRate: decimal("exchange_rate", { precision: 10, scale: 6 }).default("1"),
  amountInBaseCurrency: decimal("amount_in_base_currency", { precision: 10, scale: 2 }),
  expenseDate: timestamp("expense_date").notNull(),
  description: text("description").notNull(),
  billNumber: text("bill_number"),
  attachment: text("attachment"),
  expenseType: expenseTypeEnum("expense_type").default("regular").notNull(),
  approvalStatus: expenseApprovalStatusEnum("approval_status").default("draft").notNull(),
  submittedBy: varchar("submitted_by"),
  submittedAt: timestamp("submitted_at"),
  // Mileage tracking fields (for mileage expenses)
  mileageEntryId: varchar("mileage_entry_id"),
  // Recurring expense reference
  recurringExpenseId: varchar("recurring_expense_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("expenses_tenant_id_idx").on(table.tenantId),
}));

export const insertExpenseSchema = createInsertSchema(expenses).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  expenseDate: z.coerce.date(),
  submittedAt: z.coerce.date().optional(),
});

export type InsertExpense = z.infer<typeof insertExpenseSchema>;
export type Expense = typeof expenses.$inferSelect;

// Custom expense categories per tenant
export const expenseCategories = pgTable("expense_categories", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").default("#6366f1"),
  icon: text("icon").default("folder"),
  isActive: boolean("is_active").default(true).notNull(),
  isDefault: boolean("is_default").default(false).notNull(),
  budgetLimit: decimal("budget_limit", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("expense_categories_tenant_id_idx").on(table.tenantId),
  nameIdx: uniqueIndex("expense_categories_name_unique").on(table.tenantId, table.name),
}));

export const insertExpenseCategorySchema = createInsertSchema(expenseCategories).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertExpenseCategory = z.infer<typeof insertExpenseCategorySchema>;
export type ExpenseCategory = typeof expenseCategories.$inferSelect;

// Mileage entries for travel expense tracking
export const mileageEntries = pgTable("mileage_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  origin: text("origin").notNull(),
  destination: text("destination").notNull(),
  distance: decimal("distance", { precision: 10, scale: 2 }).notNull(),
  distanceUnit: text("distance_unit").default("miles").notNull(),
  ratePerUnit: decimal("rate_per_unit", { precision: 10, scale: 4 }).notNull(),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  travelDate: timestamp("travel_date").notNull(),
  purpose: text("purpose").notNull(),
  isRoundTrip: boolean("is_round_trip").default(false).notNull(),
  vehicleType: text("vehicle_type").default("car"),
  notes: text("notes"),
  expenseId: varchar("expense_id"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("mileage_entries_tenant_id_idx").on(table.tenantId),
}));

export const insertMileageEntrySchema = createInsertSchema(mileageEntries).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  travelDate: z.coerce.date(),
});

export type InsertMileageEntry = z.infer<typeof insertMileageEntrySchema>;
export type MileageEntry = typeof mileageEntries.$inferSelect;

// Expense approvals for multi-level workflow
export const expenseApprovals = pgTable("expense_approvals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  expenseId: varchar("expense_id").references(() => expenses.id, { onDelete: "cascade" }).notNull(),
  approverUserId: varchar("approver_user_id").notNull(),
  approvalLevel: integer("approval_level").notNull(),
  status: expenseApprovalStatusEnum("status").default("pending").notNull(),
  comments: text("comments"),
  approvedAt: timestamp("approved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("expense_approvals_tenant_id_idx").on(table.tenantId),
  expenseIdIdx: index("expense_approvals_expense_id_idx").on(table.expenseId),
}));

export const insertExpenseApprovalSchema = createInsertSchema(expenseApprovals).omit({
  id: true,
  tenantId: true,
  createdAt: true,
}).extend({
  approvedAt: z.coerce.date().optional(),
});

export type InsertExpenseApproval = z.infer<typeof insertExpenseApprovalSchema>;
export type ExpenseApproval = typeof expenseApprovals.$inferSelect;

// Expense approval rules for configuring workflow
export const expenseApprovalRules = pgTable("expense_approval_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  minAmount: decimal("min_amount", { precision: 10, scale: 2 }).notNull(),
  maxAmount: decimal("max_amount", { precision: 10, scale: 2 }),
  approverRole: text("approver_role").notNull(),
  approvalLevel: integer("approval_level").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("expense_approval_rules_tenant_id_idx").on(table.tenantId),
}));

export const insertExpenseApprovalRuleSchema = createInsertSchema(expenseApprovalRules).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertExpenseApprovalRule = z.infer<typeof insertExpenseApprovalRuleSchema>;
export type ExpenseApprovalRule = typeof expenseApprovalRules.$inferSelect;

export const recurringFrequencyEnum = pgEnum("recurring_frequency", [
  "daily",
  "weekly",
  "bi_weekly",
  "monthly",
  "quarterly",
  "semi_annually",
  "yearly",
  "custom"
]);

export const customIntervalUnitEnum = pgEnum("custom_interval_unit", [
  "days",
  "weeks",
  "months",
  "years"
]);

export const prorationMethodEnum = pgEnum("proration_method", [
  "none",
  "daily",
  "calendar_days"
]);

export const recurringExpenses = pgTable("recurring_expenses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  recurringNumber: text("recurring_number").notNull(),
  category: text("category").notNull(),
  vendor: text("vendor").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  frequency: recurringFrequencyEnum("frequency").notNull(),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  nextExpenseDate: timestamp("next_expense_date").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  description: text("description"),
  billNumber: text("bill_number"),
  attachment: text("attachment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("recurring_expenses_tenant_id_idx").on(table.tenantId),
  recurringNumberUnique: uniqueIndex("recurring_expenses_number_unique").on(table.tenantId, table.recurringNumber),
}));

export const insertRecurringExpenseSchema = createInsertSchema(recurringExpenses).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  recurringNumber: z.string().optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  nextExpenseDate: z.coerce.date(),
});

export type InsertRecurringExpense = z.infer<typeof insertRecurringExpenseSchema>;
export type RecurringExpense = typeof recurringExpenses.$inferSelect;

export const recurringInvoices = pgTable("recurring_invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  clientId: varchar("client_id").references(() => clients.id).notNull(),
  recurringNumber: text("recurring_number").notNull(),
  frequency: recurringFrequencyEnum("frequency").notNull(),
  customIntervalValue: integer("custom_interval_value"),
  customIntervalUnit: customIntervalUnitEnum("custom_interval_unit"),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  nextInvoiceDate: timestamp("next_invoice_date").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  isPaused: boolean("is_paused").default(false).notNull(),
  pausedAt: timestamp("paused_at"),
  pausedReason: text("paused_reason"),
  resumedAt: timestamp("resumed_at"),
  skippedDates: text("skipped_dates").array(),
  autoPaymentEnabled: boolean("auto_payment_enabled").default(false).notNull(),
  savedPaymentMethodId: text("saved_payment_method_id"),
  lastAutoPaymentAttempt: timestamp("last_auto_payment_attempt"),
  autoPaymentFailureCount: integer("auto_payment_failure_count").default(0),
  autoPaymentFailureReason: text("auto_payment_failure_reason"),
  enableProration: boolean("enable_proration").default(false).notNull(),
  prorationMethod: prorationMethodEnum("proration_method").default("none"),
  originalTotal: decimal("original_total", { precision: 10, scale: 2 }),
  lastProratedAmount: decimal("last_prorated_amount", { precision: 10, scale: 2 }),
  lastProrationDate: timestamp("last_proration_date"),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxAmount: decimal("tax_amount", { precision: 10, scale: 2 }).default("0"),
  shippingCost: decimal("shipping_cost", { precision: 10, scale: 2 }).default("0"),
  adjustment: decimal("adjustment", { precision: 10, scale: 2 }).default("0"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  reference: text("reference"),
  terms: text("terms"),
  notes: text("notes"),
  attachments: text("attachments").array(),
  invoicesGenerated: integer("invoices_generated").default(0),
  totalAmountBilled: decimal("total_amount_billed", { precision: 10, scale: 2 }).default("0"),
  lastInvoiceGeneratedAt: timestamp("last_invoice_generated_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("recurring_invoices_tenant_id_idx").on(table.tenantId),
  recurringNumberUnique: uniqueIndex("recurring_invoices_number_unique").on(table.tenantId, table.recurringNumber),
}));

export const insertRecurringInvoiceSchema = createInsertSchema(recurringInvoices).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
  invoicesGenerated: true,
  totalAmountBilled: true,
  lastInvoiceGeneratedAt: true,
  lastAutoPaymentAttempt: true,
  autoPaymentFailureCount: true,
  autoPaymentFailureReason: true,
  lastProratedAmount: true,
  lastProrationDate: true,
  resumedAt: true,
}).extend({
  recurringNumber: z.string().optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  nextInvoiceDate: z.coerce.date(),
  pausedAt: z.coerce.date().optional(),
});

export type InsertRecurringInvoice = z.infer<typeof insertRecurringInvoiceSchema>;
export type RecurringInvoice = typeof recurringInvoices.$inferSelect;

export const recurringInvoiceItems = pgTable("recurring_invoice_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  recurringInvoiceId: varchar("recurring_invoice_id").references(() => recurringInvoices.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
}, (table) => ({
  tenantIdIdx: index("recurring_invoice_items_tenant_id_idx").on(table.tenantId),
}));

export const insertRecurringInvoiceItemSchema = createInsertSchema(recurringInvoiceItems).omit({
  id: true,
  tenantId: true,
});

export type InsertRecurringInvoiceItem = z.infer<typeof insertRecurringInvoiceItemSchema>;
export type RecurringInvoiceItem = typeof recurringInvoiceItems.$inferSelect;

export const integrationProviderEnum = pgEnum("integration_provider", [
  "stripe",
  "paypal",
  "razorpay",
  "phonepe",
  "gmail",
  "outlook",
  "sendgrid",
  "resend",
  "whatsapp",
  "google_drive",
  "dropbox",
  "accounting_sync",
  "inventory_sync",
  "crm_sync"
]);

export const integrationStatusEnum = pgEnum("integration_status", [
  "active",
  "inactive",
  "error"
]);

export const integrations = pgTable("integrations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  provider: integrationProviderEnum("provider").notNull(),
  name: text("name").notNull(),
  status: integrationStatusEnum("status").default("inactive").notNull(),
  isEnabled: boolean("is_enabled").default(false).notNull(),
  config: text("config"),
  errorMessage: text("error_message"),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("integrations_tenant_id_idx").on(table.tenantId),
}));

export const insertIntegrationSchema = createInsertSchema(integrations).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertIntegration = z.infer<typeof insertIntegrationSchema>;
export type Integration = typeof integrations.$inferSelect;

export const integrationEventTypeEnum = pgEnum("integration_event_type", [
  "payment_created",
  "payment_succeeded",
  "payment_failed",
  "email_sent",
  "email_failed",
  "notification_sent",
  "notification_failed",
  "sync_completed",
  "sync_failed"
]);

export const integrationEvents = pgTable("integration_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  integrationId: varchar("integration_id").references(() => integrations.id).notNull(),
  eventType: integrationEventTypeEnum("event_type").notNull(),
  entityType: text("entity_type"),
  entityId: varchar("entity_id"),
  status: text("status").notNull(),
  payload: text("payload"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("integration_events_tenant_id_idx").on(table.tenantId),
}));

export const insertIntegrationEventSchema = createInsertSchema(integrationEvents).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertIntegrationEvent = z.infer<typeof insertIntegrationEventSchema>;
export type IntegrationEvent = typeof integrationEvents.$inferSelect;

export const deliveryNoteStatusEnum = pgEnum("delivery_note_status", [
  "draft",
  "dispatched",
  "out_for_delivery",
  "delivered",
  "returned",
  "cancelled"
]);

export const proofTypeEnum = pgEnum("proof_type", [
  "photo",
  "signature",
  "gps",
  "qr_confirmation"
]);

export const deliveryEventTypeEnum = pgEnum("delivery_event_type", [
  "assigned",
  "dispatched",
  "attempted",
  "out_for_delivery",
  "delivered",
  "failed",
  "returned"
]);

export const deliveryNotes = pgTable("delivery_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  deliveryNoteNumber: text("delivery_note_number").notNull(),
  clientId: varchar("client_id").references(() => clients.id).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id),
  assignedTo: varchar("assigned_to").references(() => users.id),
  salesOrderId: varchar("sales_order_id"),
  warehouseId: varchar("warehouse_id"),
  deliveryDate: timestamp("delivery_date").notNull(),
  status: deliveryNoteStatusEnum("status").default("draft").notNull(),
  deliveryAddress: text("delivery_address").notNull(),
  gpsLat: decimal("gps_lat", { precision: 10, scale: 8 }),
  gpsLng: decimal("gps_lng", { precision: 11, scale: 8 }),
  contactPerson: text("contact_person"),
  contactPhone: text("contact_phone"),
  deliveredBy: text("delivered_by"),
  receivedBy: text("received_by"),
  receivedDate: timestamp("received_date"),
  trackingNumber: text("tracking_number"),
  vehicleNumber: text("vehicle_number"),
  driverName: text("driver_name"),
  driverPhone: text("driver_phone"),
  totalItems: integer("total_items").default(0),
  notes: text("notes"),
  specialInstructions: text("special_instructions"),
  signature: text("signature"),
  signatureUrl: text("signature_url"),
  signerName: text("signer_name"),
  signedAt: timestamp("signed_at"),
  isPartialDelivery: boolean("is_partial_delivery").default(false),
  parentDeliveryId: varchar("parent_delivery_id"),
  deliverySequence: integer("delivery_sequence").default(1),
  routeGroupId: varchar("route_group_id"),
  routeSequence: integer("route_sequence"),
  estimatedArrival: timestamp("estimated_arrival"),
  actualArrival: timestamp("actual_arrival"),
  distanceFromPrevious: decimal("distance_from_previous", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("delivery_notes_tenant_id_idx").on(table.tenantId),
  deliveryNoteNumberUnique: uniqueIndex("delivery_notes_number_unique").on(table.tenantId, table.deliveryNoteNumber),
  routeGroupIdx: index("delivery_notes_route_group_idx").on(table.routeGroupId),
}));

export const insertDeliveryNoteSchema = createInsertSchema(deliveryNotes).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  deliveryDate: z.coerce.date(),
  receivedDate: z.coerce.date().optional(),
  signedAt: z.coerce.date().optional(),
  estimatedArrival: z.coerce.date().optional(),
  actualArrival: z.coerce.date().optional(),
});

export type InsertDeliveryNote = z.infer<typeof insertDeliveryNoteSchema>;
export type DeliveryNote = typeof deliveryNotes.$inferSelect;

export const deliveryNoteItems = pgTable("delivery_note_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantityOrdered: decimal("quantity_ordered", { precision: 10, scale: 2 }).notNull(),
  quantityDelivered: decimal("quantity_delivered", { precision: 10, scale: 2 }).notNull(),
  quantityPending: decimal("quantity_pending", { precision: 10, scale: 2 }).default("0"),
  quantityPreviouslyDelivered: decimal("quantity_previously_delivered", { precision: 10, scale: 2 }).default("0"),
  sourceOrderItemId: varchar("source_order_item_id"),
  unit: text("unit").default("unit"),
  serialNumbers: text("serial_numbers").array(),
  batchNumber: text("batch_number"),
  barcode: text("barcode"),
  sku: text("sku"),
  scannedAt: timestamp("scanned_at"),
  scannedBy: varchar("scanned_by").references(() => users.id),
  remarks: text("remarks"),
}, (table) => ({
  tenantIdIdx: index("delivery_note_items_tenant_id_idx").on(table.tenantId),
  barcodeIdx: index("delivery_note_items_barcode_idx").on(table.barcode),
}));

export const insertDeliveryNoteItemSchema = createInsertSchema(deliveryNoteItems).omit({
  id: true,
  tenantId: true,
  deliveryNoteId: true,
});

export type InsertDeliveryNoteItem = z.infer<typeof insertDeliveryNoteItemSchema>;
export type DeliveryNoteItem = typeof deliveryNoteItems.$inferSelect;

export const deliveryProofs = pgTable("delivery_proofs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }).notNull(),
  proofType: proofTypeEnum("proof_type").notNull(),
  fileUrl: text("file_url"),
  gpsLat: decimal("gps_lat", { precision: 10, scale: 8 }),
  gpsLng: decimal("gps_lng", { precision: 11, scale: 8 }),
  metadata: text("metadata"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("delivery_proofs_tenant_id_idx").on(table.tenantId),
}));

export const insertDeliveryProofSchema = createInsertSchema(deliveryProofs).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertDeliveryProof = z.infer<typeof insertDeliveryProofSchema>;
export type DeliveryProof = typeof deliveryProofs.$inferSelect;

export const deliveryEvents = pgTable("delivery_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }).notNull(),
  eventType: deliveryEventTypeEnum("event_type").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  gpsLat: decimal("gps_lat", { precision: 10, scale: 8 }),
  gpsLng: decimal("gps_lng", { precision: 11, scale: 8 }),
  remarks: text("remarks"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("delivery_events_tenant_id_idx").on(table.tenantId),
}));

export const insertDeliveryEventSchema = createInsertSchema(deliveryEvents).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertDeliveryEvent = z.infer<typeof insertDeliveryEventSchema>;
export type DeliveryEvent = typeof deliveryEvents.$inferSelect;

export const deliveryQrCodes = pgTable("delivery_qr_codes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }).notNull(),
  qrData: text("qr_data").notNull().unique(),
  qrImageUrl: text("qr_image_url"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("delivery_qr_codes_tenant_id_idx").on(table.tenantId),
}));

export const insertDeliveryQrCodeSchema = createInsertSchema(deliveryQrCodes).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertDeliveryQrCode = z.infer<typeof insertDeliveryQrCodeSchema>;
export type DeliveryQrCode = typeof deliveryQrCodes.$inferSelect;

// Delivery Route Groups for Route Optimization
export const routeStatusEnum = pgEnum("route_status", [
  "planning",
  "optimized",
  "in_progress",
  "completed",
  "cancelled"
]);

export const deliveryRoutes = pgTable("delivery_routes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  routeName: text("route_name").notNull(),
  routeDate: timestamp("route_date").notNull(),
  status: routeStatusEnum("status").default("planning").notNull(),
  assignedDriverId: varchar("assigned_driver_id").references(() => users.id),
  driverName: text("driver_name"),
  vehicleNumber: text("vehicle_number"),
  startAddress: text("start_address"),
  startLat: decimal("start_lat", { precision: 10, scale: 8 }),
  startLng: decimal("start_lng", { precision: 11, scale: 8 }),
  endAddress: text("end_address"),
  endLat: decimal("end_lat", { precision: 10, scale: 8 }),
  endLng: decimal("end_lng", { precision: 11, scale: 8 }),
  totalDistance: decimal("total_distance", { precision: 10, scale: 2 }),
  totalDuration: integer("total_duration"),
  totalStops: integer("total_stops").default(0),
  completedStops: integer("completed_stops").default(0),
  optimizationAlgorithm: text("optimization_algorithm").default("nearest_neighbor"),
  notes: text("notes"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("delivery_routes_tenant_id_idx").on(table.tenantId),
  routeDateIdx: index("delivery_routes_date_idx").on(table.routeDate),
}));

export const insertDeliveryRouteSchema = createInsertSchema(deliveryRoutes).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  routeDate: z.coerce.date(),
});

export type InsertDeliveryRoute = z.infer<typeof insertDeliveryRouteSchema>;
export type DeliveryRoute = typeof deliveryRoutes.$inferSelect;

// Barcode Scan Events for Audit Trail
export const scanEventTypeEnum = pgEnum("scan_event_type", [
  "item_added",
  "item_verified",
  "item_removed",
  "batch_scan",
  "error"
]);

export const barcodeScanEvents = pgTable("barcode_scan_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }),
  deliveryNoteItemId: varchar("delivery_note_item_id").references(() => deliveryNoteItems.id, { onDelete: "cascade" }),
  itemId: varchar("item_id").references(() => items.id),
  barcodeType: text("barcode_type").notNull(),
  barcodeValue: text("barcode_value").notNull(),
  eventType: scanEventTypeEnum("event_type").notNull(),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).default("1"),
  gpsLat: decimal("gps_lat", { precision: 10, scale: 8 }),
  gpsLng: decimal("gps_lng", { precision: 11, scale: 8 }),
  deviceInfo: text("device_info"),
  errorMessage: text("error_message"),
  scannedBy: varchar("scanned_by").references(() => users.id),
  scannedAt: timestamp("scanned_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("barcode_scan_events_tenant_id_idx").on(table.tenantId),
  barcodeValueIdx: index("barcode_scan_events_barcode_idx").on(table.barcodeValue),
  deliveryNoteIdx: index("barcode_scan_events_delivery_note_idx").on(table.deliveryNoteId),
}));

export const insertBarcodeScanEventSchema = createInsertSchema(barcodeScanEvents).omit({
  id: true,
  tenantId: true,
  scannedAt: true,
});

export type InsertBarcodeScanEvent = z.infer<typeof insertBarcodeScanEventSchema>;
export type BarcodeScanEvent = typeof barcodeScanEvents.$inferSelect;

// Partial Delivery Fulfillment History
export const fulfillmentHistory = pgTable("fulfillment_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  sourceOrderItemId: varchar("source_order_item_id"),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }).notNull(),
  deliveryNoteItemId: varchar("delivery_note_item_id").references(() => deliveryNoteItems.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  quantityFulfilled: decimal("quantity_fulfilled", { precision: 10, scale: 2 }).notNull(),
  cumulativeFulfilled: decimal("cumulative_fulfilled", { precision: 10, scale: 2 }).notNull(),
  remainingQuantity: decimal("remaining_quantity", { precision: 10, scale: 2 }).notNull(),
  fulfillmentPercentage: decimal("fulfillment_percentage", { precision: 5, scale: 2 }),
  notes: text("notes"),
  fulfilledBy: varchar("fulfilled_by").references(() => users.id),
  fulfilledAt: timestamp("fulfilled_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("fulfillment_history_tenant_id_idx").on(table.tenantId),
  sourceOrderItemIdx: index("fulfillment_history_source_order_idx").on(table.sourceOrderItemId),
}));

export const insertFulfillmentHistorySchema = createInsertSchema(fulfillmentHistory).omit({
  id: true,
  tenantId: true,
  fulfilledAt: true,
});

export type InsertFulfillmentHistory = z.infer<typeof insertFulfillmentHistorySchema>;
export type FulfillmentHistory = typeof fulfillmentHistory.$inferSelect;

// Advanced List Management System Tables

export const userPreferences = pgTable("user_preferences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  defaultRecordsPerPage: integer("default_records_per_page").default(25),
  dateFormat: text("date_format").default("MM/DD/YYYY"),
  timezone: text("timezone").default("UTC"),
  currency: text("currency").default("USD"),
  theme: text("theme").default("light"),
  emailNotifications: boolean("email_notifications").default(true),
  pushNotifications: boolean("push_notifications").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("user_preferences_tenant_id_idx").on(table.tenantId),
}));

export const insertUserPreferenceSchema = createInsertSchema(userPreferences).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertUserPreference = z.infer<typeof insertUserPreferenceSchema>;
export type UserPreference = typeof userPreferences.$inferSelect;

export const moduleTypeEnum = pgEnum("module_type", [
  "invoices",
  "estimates",
  "delivery_notes",
  "payments",
  "recurring_invoices",
  "items",
  "expenses"
]);

export const savedViews = pgTable("saved_views", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  module: moduleTypeEnum("module").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  filters: text("filters").notNull(), // JSON string of filter configuration
  sortBy: text("sort_by"),
  sortDirection: text("sort_direction").default("asc"),
  columns: text("columns").array(), // Array of column names to display
  isDefault: boolean("is_default").default(false),
  isPublic: boolean("is_public").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("saved_views_tenant_id_idx").on(table.tenantId),
  moduleIdx: index("saved_views_tenant_module_idx").on(table.tenantId, table.module),
}));

export const insertSavedViewSchema = createInsertSchema(savedViews).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSavedView = z.infer<typeof insertSavedViewSchema>;
export type SavedView = typeof savedViews.$inferSelect;

export const smartFilters = pgTable("smart_filters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  module: moduleTypeEnum("module").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  filterConfig: text("filter_config").notNull(), // JSON string of smart filter logic
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("smart_filters_tenant_id_idx").on(table.tenantId),
  moduleIdx: index("smart_filters_tenant_module_idx").on(table.tenantId, table.module),
}));

export const insertSmartFilterSchema = createInsertSchema(smartFilters).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSmartFilter = z.infer<typeof insertSmartFilterSchema>;
export type SmartFilter = typeof smartFilters.$inferSelect;

export const roleAssignments = pgTable("role_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  role: userRoleEnum("role").notNull(),
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("role_assignments_tenant_id_idx").on(table.tenantId),
}));

export const insertRoleAssignmentSchema = createInsertSchema(roleAssignments).omit({
  id: true,
  tenantId: true,
  assignedAt: true,
});

export type InsertRoleAssignment = z.infer<typeof insertRoleAssignmentSchema>;
export type RoleAssignment = typeof roleAssignments.$inferSelect;

export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "read",
  "update",
  "delete",
  "export",
  "import",
  "login",
  "logout",
  "filter",
  "sort"
]);

export const auditLog = pgTable("audit_log", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id),
  action: auditActionEnum("action").notNull(),
  module: moduleTypeEnum("module"),
  entityId: varchar("entity_id"),
  entityType: text("entity_type"),
  details: text("details"), // JSON string with action details
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("audit_log_tenant_id_idx").on(table.tenantId),
}));

export const insertAuditLogSchema = createInsertSchema(auditLog).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLog.$inferSelect;

// PDF Document Types
export const documentTypeEnum = pgEnum("document_type", [
  "invoice",
  "estimate",
  "expense",
  "payment_receipt",
  "delivery_note"
]);

export const pdfDocuments = pgTable("pdf_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  type: documentTypeEnum("type").notNull(),
  referenceId: varchar("reference_id").notNull(), // ID of invoice, estimate, etc.
  referenceNumber: text("reference_number"), // Invoice number, estimate number, etc.
  fileName: text("file_name").notNull(),
  fileUrl: text("file_url"), // Object storage path or external URL
  fileSize: integer("file_size"), // Size in bytes
  mimeType: text("mime_type").default("application/pdf"),
  generatedBy: varchar("generated_by").references(() => users.id),
  metadata: text("metadata"), // JSON string with additional data
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("pdf_documents_tenant_id_idx").on(table.tenantId),
}));

export const insertPdfDocumentSchema = createInsertSchema(pdfDocuments).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPdfDocument = z.infer<typeof insertPdfDocumentSchema>;
export type PdfDocument = typeof pdfDocuments.$inferSelect;

// Document Send Logs (email/WhatsApp tracking)
export const sendMethodEnum = pgEnum("send_method", [
  "email",
  "whatsapp",
  "sms"
]);

export const sendStatusEnum = pgEnum("send_status", [
  "pending",
  "sent",
  "delivered",
  "failed",
  "bounced"
]);

export const documentSendLogs = pgTable("document_send_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  documentId: varchar("document_id").references(() => pdfDocuments.id, { onDelete: "cascade" }).notNull(),
  method: sendMethodEnum("method").notNull(),
  recipient: text("recipient").notNull(), // Email address or phone number
  status: sendStatusEnum("status").default("pending").notNull(),
  sentBy: varchar("sent_by").references(() => users.id),
  sentAt: timestamp("sent_at"),
  deliveredAt: timestamp("delivered_at"),
  errorMessage: text("error_message"),
  metadata: text("metadata"), // JSON with provider response, message ID, etc.
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("document_send_logs_tenant_id_idx").on(table.tenantId),
}));

export const insertDocumentSendLogSchema = createInsertSchema(documentSendLogs).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertDocumentSendLog = z.infer<typeof insertDocumentSendLogSchema>;
export type DocumentSendLog = typeof documentSendLogs.$inferSelect;

// Company Settings (for PDF branding and organization info)
export const companySettings = pgTable("company_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull().unique(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  website: text("website"),
  address: text("address"),
  city: text("city"),
  state: text("state"),
  zipCode: text("zip_code"),
  country: text("country").default("USA"),
  taxId: text("tax_id"),
  logoUrl: text("logo_url"),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  lateFeeEnabled: boolean("late_fee_enabled").default(false),
  lateFeeType: text("late_fee_type").default("percentage"),
  lateFeeAmount: decimal("late_fee_amount", { precision: 10, scale: 2 }).default("0"),
  lateFeeGracePeriodDays: integer("late_fee_grace_period_days").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertCompanySettingsSchema = createInsertSchema(companySettings).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export const updateCompanySettingsSchema = insertCompanySettingsSchema.partial();

export type InsertCompanySettings = z.infer<typeof insertCompanySettingsSchema>;
export type UpdateCompanySettings = z.infer<typeof updateCompanySettingsSchema>;
export type CompanySettings = typeof companySettings.$inferSelect;

// Document Templates for PDF Customization
export const documentTemplateTypeEnum = pgEnum("document_template_type", [
  "invoice",
  "estimate",
]);

export const templateStyleEnum = pgEnum("template_style", [
  "classic",
  "modern",
  "minimalist",
  "professional",
]);

export const documentTemplates = pgTable("document_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  type: documentTemplateTypeEnum("type").notNull(),
  templateStyle: varchar("template_style", { length: 20 }).default("classic"),
  isDefault: boolean("is_default").default(false).notNull(),
  primaryColor: varchar("primary_color", { length: 7 }).default("#7c3aed").notNull(),
  secondaryColor: varchar("secondary_color", { length: 7 }).default("#333333"),
  accentColor: varchar("accent_color", { length: 7 }).default("#666666"),
  fontFamily: varchar("font_family", { length: 100 }).default("Segoe UI, sans-serif").notNull(),
  fontSize: integer("font_size").default(12).notNull(),
  showLogo: boolean("show_logo").default(true).notNull(),
  logoPosition: varchar("logo_position", { length: 20 }).default("left"),
  showCompanyInfo: boolean("show_company_info").default(true).notNull(),
  showQrCode: boolean("show_qr_code").default(true).notNull(),
  headerText: text("header_text"),
  footerText: text("footer_text"),
  termsAndConditions: text("terms_and_conditions"),
  pageMarginTop: integer("page_margin_top").default(20),
  pageMarginBottom: integer("page_margin_bottom").default(20),
  pageMarginLeft: integer("page_margin_left").default(20),
  pageMarginRight: integer("page_margin_right").default(20),
  customLayout: text("custom_layout"),
  headerLayout: varchar("header_layout", { length: 50 }).default("logo-left"),
  itemTableStyle: varchar("item_table_style", { length: 50 }).default("bordered"),
  showItemDescription: boolean("show_item_description").default(true),
  showItemQuantity: boolean("show_item_quantity").default(true),
  showItemRate: boolean("show_item_rate").default(true),
  showTaxBreakdown: boolean("show_tax_breakdown").default(true),
  showPaymentInfo: boolean("show_payment_info").default(true),
  showDueDate: boolean("show_due_date").default(true),
  showInvoiceNumber: boolean("show_invoice_number").default(true),
  numberPrefix: varchar("number_prefix", { length: 20 }),
  labelInvoiceNumber: varchar("label_invoice_number", { length: 50 }).default("Invoice #"),
  labelDueDate: varchar("label_due_date", { length: 50 }).default("Due Date"),
  labelSubtotal: varchar("label_subtotal", { length: 50 }).default("Subtotal"),
  labelTax: varchar("label_tax", { length: 50 }).default("Tax"),
  labelTotal: varchar("label_total", { length: 50 }).default("Total"),
  labelAmountDue: varchar("label_amount_due", { length: 50 }).default("Amount Due"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("document_templates_tenant_id_idx").on(table.tenantId),
  typeIdx: index("document_templates_tenant_type_idx").on(table.tenantId, table.type),
}));

export const insertDocumentTemplateSchema = createInsertSchema(documentTemplates).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export const updateDocumentTemplateSchema = insertDocumentTemplateSchema.partial();

export type InsertDocumentTemplate = z.infer<typeof insertDocumentTemplateSchema>;
export type UpdateDocumentTemplate = z.infer<typeof updateDocumentTemplateSchema>;
export type DocumentTemplate = typeof documentTemplates.$inferSelect;

// Webhook System
export const webhookEventEnum = pgEnum("webhook_event", [
  "document.created",
  "document.sent",
  "document.paid",
  "invoice.created",
  "invoice.sent",
  "invoice.paid",
  "invoice.overdue",
  "estimate.created",
  "estimate.sent",
  "estimate.accepted",
  "payment.received",
  "payment.failed",
  "client.created",
  "client.updated"
]);

export const webhookSubscriptions = pgTable("webhook_subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  url: text("url").notNull(),
  events: text("events").notNull(), // JSON array of subscribed events
  secret: text("secret").notNull(), // For HMAC signature verification
  isEnabled: boolean("is_enabled").default(true).notNull(),
  description: text("description"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("webhook_subscriptions_tenant_id_idx").on(table.tenantId),
}));

export const insertWebhookSubscriptionSchema = createInsertSchema(webhookSubscriptions).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertWebhookSubscription = z.infer<typeof insertWebhookSubscriptionSchema>;
export type WebhookSubscription = typeof webhookSubscriptions.$inferSelect;

export const webhookLogs = pgTable("webhook_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  subscriptionId: varchar("subscription_id").references(() => webhookSubscriptions.id, { onDelete: "cascade" }).notNull(),
  event: text("event").notNull(), // Event type that was sent
  payload: text("payload").notNull(), // JSON payload that was sent
  httpStatus: integer("http_status"), // HTTP response status code
  responseBody: text("response_body"), // Response from the webhook endpoint
  errorMessage: text("error_message"),
  attemptNumber: integer("attempt_number").default(1).notNull(),
  nextRetryAt: timestamp("next_retry_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("webhook_logs_tenant_id_idx").on(table.tenantId),
}));

export const insertWebhookLogSchema = createInsertSchema(webhookLogs).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertWebhookLog = z.infer<typeof insertWebhookLogSchema>;
export type WebhookLog = typeof webhookLogs.$inferSelect;

// Short Links for QR Code Verification
export const shortLinks = pgTable("short_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  token: varchar("token").notNull().unique(), // Short alphanumeric token
  documentType: documentTypeEnum("document_type").notNull(),
  documentId: varchar("document_id").notNull(),
  purpose: text("purpose").notNull(), // "delivery_confirmation", "payment_receipt", etc.
  expiresAt: timestamp("expires_at"),
  accessCount: integer("access_count").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("short_links_tenant_id_idx").on(table.tenantId),
}));

export const insertShortLinkSchema = createInsertSchema(shortLinks).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  accessCount: true,
});

export type InsertShortLink = z.infer<typeof insertShortLinkSchema>;
export type ShortLink = typeof shortLinks.$inferSelect;

// Payment Links (Stripe, PayPal integration)
export const paymentProviderEnum = pgEnum("payment_provider", [
  "stripe",
  "paypal",
  "razorpay",
  "phonepe",
  "square"
]);

export const paymentLinkStatusEnum = pgEnum("payment_link_status", [
  "active",
  "paid",
  "expired",
  "cancelled"
]);

export const paymentLinks = pgTable("payment_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id, { onDelete: "cascade" }).notNull(),
  provider: paymentProviderEnum("provider").notNull(),
  paymentLinkId: text("payment_link_id").notNull(), // External provider's link ID
  paymentUrl: text("payment_url").notNull(), // Public payment URL
  qrCodeUrl: text("qr_code_url"), // QR code image for payment link
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  status: paymentLinkStatusEnum("status").default("active").notNull(),
  expiresAt: timestamp("expires_at"),
  paidAt: timestamp("paid_at"),
  metadata: text("metadata"), // JSON with provider-specific data
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("payment_links_tenant_id_idx").on(table.tenantId),
}));

export const insertPaymentLinkSchema = createInsertSchema(paymentLinks).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPaymentLink = z.infer<typeof insertPaymentLinkSchema>;
export type PaymentLink = typeof paymentLinks.$inferSelect;

// Payment Refunds
export const refundStatusEnum = pgEnum("refund_status", [
  "pending",
  "processing",
  "completed",
  "failed",
  "cancelled"
]);

export const refunds = pgTable("refunds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  paymentId: varchar("payment_id").references(() => payments.id, { onDelete: "cascade" }).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id, { onDelete: "cascade" }).notNull(),
  provider: paymentProviderEnum("provider").notNull(),
  providerRefundId: text("provider_refund_id"), // External refund ID from payment provider
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  reason: text("reason"),
  status: refundStatusEnum("status").default("pending").notNull(),
  processedBy: varchar("processed_by").references(() => users.id, { onDelete: "set null" }),
  processedAt: timestamp("processed_at"),
  failureReason: text("failure_reason"),
  metadata: text("metadata"), // JSON with provider-specific data
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("refunds_tenant_id_idx").on(table.tenantId),
  paymentIdIdx: index("refunds_payment_id_idx").on(table.paymentId),
  statusIdx: index("refunds_status_idx").on(table.status),
}));

export const insertRefundSchema = createInsertSchema(refunds).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertRefund = z.infer<typeof insertRefundSchema>;
export type Refund = typeof refunds.$inferSelect;

// Currencies for Multi-Currency Support
export const currencies = pgTable("currencies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: text("code").notNull().unique(), // ISO 4217 code (USD, EUR, GBP, INR, etc.)
  name: text("name").notNull(), // Full name (US Dollar, Euro, etc.)
  symbol: text("symbol").notNull(), // Currency symbol ($, €, £, ₹, etc.)
  exchangeRate: decimal("exchange_rate", { precision: 10, scale: 6 }).notNull(), // Rate against base currency
  isActive: boolean("is_active").default(true).notNull(),
  isBaseCurrency: boolean("is_base_currency").default(false).notNull(), // Only one should be true
  decimalPlaces: integer("decimal_places").default(2).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCurrencySchema = createInsertSchema(currencies).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCurrency = z.infer<typeof insertCurrencySchema>;
export type Currency = typeof currencies.$inferSelect;

// Document Signatures (E-signature tracking)
export const signatureStatusEnum = pgEnum("signature_status", [
  "pending",
  "sent",
  "viewed",
  "signed",
  "declined",
  "expired"
]);

export const documentSignatures = pgTable("document_signatures", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  documentType: documentTypeEnum("document_type").notNull(),
  documentId: varchar("document_id").notNull(),
  signerName: text("signer_name").notNull(),
  signerEmail: text("signer_email").notNull(),
  status: signatureStatusEnum("status").default("pending").notNull(),
  signatureUrl: text("signature_url"), // URL to signature image/data
  signedDocumentUrl: text("signed_document_url"), // URL to fully signed PDF
  ipAddress: text("ip_address"), // IP address when signed
  userAgent: text("user_agent"), // Browser/device info
  sentAt: timestamp("sent_at"),
  viewedAt: timestamp("viewed_at"),
  signedAt: timestamp("signed_at"),
  expiresAt: timestamp("expires_at"),
  metadata: text("metadata"), // JSON with DocuSign/ZohoSign API data
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("document_signatures_tenant_id_idx").on(table.tenantId),
}));

export const insertDocumentSignatureSchema = createInsertSchema(documentSignatures).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertDocumentSignature = z.infer<typeof insertDocumentSignatureSchema>;
export type DocumentSignature = typeof documentSignatures.$inferSelect;

// Payment Reminder System
export const reminderTypeEnum = pgEnum("reminder_type", [
  "before_due",
  "on_due",
  "after_due"
]);

export const reminderStatusEnum = pgEnum("reminder_status", [
  "sent",
  "failed",
  "pending"
]);

export const paymentReminderRules = pgTable("payment_reminder_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  ruleName: text("rule_name").notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  reminderType: reminderTypeEnum("reminder_type").notNull(),
  daysOffset: integer("days_offset").notNull(), // 0 for on_due, positive for days before/after
  sendEmail: boolean("send_email").default(true).notNull(),
  sendWhatsApp: boolean("send_whatsapp").default(false).notNull(),
  emailSubject: text("email_subject"),
  messageTemplate: text("message_template").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("payment_reminder_rules_tenant_id_idx").on(table.tenantId),
}));

export const insertPaymentReminderRuleSchema = createInsertSchema(paymentReminderRules).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPaymentReminderRule = z.infer<typeof insertPaymentReminderRuleSchema>;
export type PaymentReminderRule = typeof paymentReminderRules.$inferSelect;

export const paymentReminderLogs = pgTable("payment_reminder_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id).notNull(),
  ruleId: varchar("rule_id").references(() => paymentReminderRules.id),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
  method: text("method").notNull(), // 'email' or 'whatsapp'
  status: reminderStatusEnum("status").notNull(),
  recipientEmail: text("recipient_email"),
  recipientPhone: text("recipient_phone"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("payment_reminder_logs_tenant_id_idx").on(table.tenantId),
}));

export const insertPaymentReminderLogSchema = createInsertSchema(paymentReminderLogs).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertPaymentReminderLog = z.infer<typeof insertPaymentReminderLogSchema>;
export type PaymentReminderLog = typeof paymentReminderLogs.$inferSelect;

// Customer Portal Tables
export const portalUserStatusEnum = pgEnum("portal_user_status", [
  "invited",
  "active",
  "suspended"
]);

export const clientPortalUsers = pgTable("client_portal_users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull().unique(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  inviteToken: text("invite_token"),
  inviteTokenHash: text("invite_token_hash"),
  inviteExpiresAt: timestamp("invite_expires_at"),
  passcodeHash: text("passcode_hash"),
  status: portalUserStatusEnum("status").default("invited").notNull(),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("client_portal_users_tenant_id_idx").on(table.tenantId),
}));

export const insertClientPortalUserSchema = createInsertSchema(clientPortalUsers).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertClientPortalUser = z.infer<typeof insertClientPortalUserSchema>;
export type ClientPortalUser = typeof clientPortalUsers.$inferSelect;

export const clientPortalSessions = pgTable("client_portal_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  portalUserId: varchar("portal_user_id").references(() => clientPortalUsers.id, { onDelete: "cascade" }).notNull(),
  refreshTokenHash: text("refresh_token_hash").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("client_portal_sessions_tenant_id_idx").on(table.tenantId),
}));

export const insertClientPortalSessionSchema = createInsertSchema(clientPortalSessions).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertClientPortalSession = z.infer<typeof insertClientPortalSessionSchema>;
export type ClientPortalSession = typeof clientPortalSessions.$inferSelect;

// ===== PROJECTS & TIME TRACKING =====

export const projectStatusEnum = pgEnum("project_status", [
  "active",
  "on_hold",
  "completed",
  "cancelled"
]);

export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  description: text("description"),
  hourlyRate: decimal("hourly_rate", { precision: 10, scale: 2 }),
  budget: decimal("budget", { precision: 10, scale: 2 }),
  status: projectStatusEnum("status").default("active").notNull(),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("projects_tenant_id_idx").on(table.tenantId),
}));

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  startDate: z.coerce.date().optional().nullable(),
  endDate: z.coerce.date().optional().nullable(),
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

export const timeEntries = pgTable("time_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  projectId: varchar("project_id").references(() => projects.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  taskDescription: text("task_description").notNull(),
  hours: decimal("hours", { precision: 10, scale: 2 }).notNull(),
  date: timestamp("date").notNull(),
  billable: boolean("billable").default(true).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id, { onDelete: "set null" }),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("time_entries_tenant_id_idx").on(table.tenantId),
}));

export const insertTimeEntrySchema = createInsertSchema(timeEntries).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTimeEntry = z.infer<typeof insertTimeEntrySchema>;
export type TimeEntry = typeof timeEntries.$inferSelect;

// Subscription Plans
export const planIntervalEnum = pgEnum("plan_interval", [
  "month",
  "year"
]);

// Pricing model types
export const pricingModelEnum = pgEnum("pricing_model", [
  "flat",       // Fixed price per plan
  "per_user",   // Price × active users
  "tiered",     // Price changes at defined usage ranges
  "usage"       // Pay-as-you-go based on usage
]);

// Plan tier/category
export const planTierEnum = pgEnum("plan_tier", [
  "free",
  "starter",
  "standard", 
  "professional",
  "premium",
  "enterprise"
]);

// Support levels
export const supportLevelEnum = pgEnum("support_level", [
  "community",
  "email",
  "priority",
  "dedicated"
]);

export const subscriptionPlans = pgTable("subscription_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  displayName: text("display_name").notNull(),
  description: text("description"),
  tier: planTierEnum("tier").default("standard").notNull(),
  
  // Pricing configuration
  pricingModel: pricingModelEnum("pricing_model").default("flat").notNull(),
  monthlyPrice: decimal("monthly_price", { precision: 10, scale: 2 }).default("0").notNull(),
  yearlyPrice: decimal("yearly_price", { precision: 10, scale: 2 }), // Null means no yearly option
  yearlyDiscount: integer("yearly_discount").default(0), // Percentage discount for yearly
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  
  // Per-user pricing (if pricingModel = 'per_user')
  pricePerUser: decimal("price_per_user", { precision: 10, scale: 2 }),
  includedUsers: integer("included_users").default(1), // Base users included in plan
  
  // Tiered pricing tiers (JSON array for pricingModel = 'tiered')
  // Format: [{ "from": 0, "to": 100, "price": 10 }, { "from": 101, "to": 500, "price": 8 }]
  pricingTiers: text("pricing_tiers"),
  
  // Usage-based pricing (if pricingModel = 'usage')
  usageMetric: text("usage_metric"), // 'api_calls', 'invoices', 'storage_gb'
  usageUnitPrice: decimal("usage_unit_price", { precision: 10, scale: 4 }),
  includedUsage: integer("included_usage").default(0),
  
  // Legacy field for backward compatibility
  price: decimal("price", { precision: 10, scale: 2 }).notNull().default("0"),
  interval: planIntervalEnum("interval").default("month").notNull(),
  
  // Trial configuration
  trialDays: integer("trial_days").default(15).notNull(),
  trialIncludesAllFeatures: boolean("trial_includes_all_features").default(true),
  
  // Stripe integration
  stripePriceIdMonthly: text("stripe_price_id_monthly"),
  stripePriceIdYearly: text("stripe_price_id_yearly"),
  stripeProductId: text("stripe_product_id"),
  
  // Features as JSON object with boolean flags
  // e.g., { "recurring_invoices": true, "multi_currency": true, "api_access": false }
  features: text("features"),
  
  // Limits as JSON object
  // e.g., { "max_users": 5, "max_invoices": 100, "max_clients": 50, "storage_gb": 10 }
  limits: text("limits"),
  
  // Support level
  supportLevel: supportLevelEnum("support_level").default("email"),
  
  // Overage pricing (for when limits are exceeded)
  overageCharges: text("overage_charges"), // JSON: { "per_extra_user": 5, "per_gb": 2, "per_invoice": 0.10 }
  allowOverage: boolean("allow_overage").default(false),
  
  // Plan visibility and status
  isActive: boolean("is_active").default(true).notNull(),
  isPublic: boolean("is_public").default(true), // Show in plan comparison
  requiresContact: boolean("requires_contact").default(false), // Enterprise - manual sales
  sortOrder: integer("sort_order").default(0).notNull(),
  
  // Metadata
  badge: text("badge"), // e.g., "Most Popular", "Best Value"
  color: text("color"), // Theme color for plan card
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSubscriptionPlanSchema = createInsertSchema(subscriptionPlans).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSubscriptionPlan = z.infer<typeof insertSubscriptionPlanSchema>;
export type SubscriptionPlan = typeof subscriptionPlans.$inferSelect;

// Platform Payment Methods - Configurable by super admin for tenant subscription billing
export const platformPaymentMethods = pgTable("platform_payment_methods", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  methodKey: varchar("method_key", { length: 50 }).notNull().unique(), // e.g., 'card', 'google_pay', 'upi', 'sepa'
  displayName: text("display_name").notNull(), // e.g., 'Credit/Debit Card', 'Google Pay'
  stripePaymentMethodType: varchar("stripe_payment_method_type", { length: 50 }), // Stripe's payment_method_types value
  description: text("description"),
  icon: text("icon"), // Icon name or URL
  
  // Configuration
  isEnabled: boolean("is_enabled").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  
  // Regional/currency restrictions
  supportedCurrencies: text("supported_currencies"), // JSON array: ["USD", "EUR", "INR"]
  supportedCountries: text("supported_countries"), // JSON array: ["US", "IN", "DE"]
  
  // Metadata
  metadata: text("metadata"), // JSON object for additional config
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertPlatformPaymentMethodSchema = createInsertSchema(platformPaymentMethods).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPlatformPaymentMethod = z.infer<typeof insertPlatformPaymentMethodSchema>;
export type PlatformPaymentMethod = typeof platformPaymentMethods.$inferSelect;

// Plan feature definitions (master list of all possible features)
export const planFeatureDefinitions = pgTable("plan_feature_definitions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(), // 'recurring_invoices', 'multi_currency', etc.
  name: text("name").notNull(),
  description: text("description"),
  category: text("category"), // 'core', 'advanced', 'enterprise'
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPlanFeatureDefinitionSchema = createInsertSchema(planFeatureDefinitions).omit({
  id: true,
  createdAt: true,
});

export type InsertPlanFeatureDefinition = z.infer<typeof insertPlanFeatureDefinitionSchema>;
export type PlanFeatureDefinition = typeof planFeatureDefinitions.$inferSelect;

// Tenant subscriptions (tracks which plan each tenant is on)
// 8-state subscription lifecycle - each tenant must have exactly ONE subscription record
export const tenantSubscriptionStatusEnum = pgEnum("tenant_subscription_status", [
  "trial",
  "active",
  "grace_period",
  "past_due",
  "suspended",
  "cancelled",
  "expired",
  "blocked"
]);

export const tenantSubscriptions = pgTable("tenant_subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  planId: varchar("plan_id").references(() => subscriptionPlans.id, { onDelete: "set null" }),
  
  // Subscription status - 8-state lifecycle
  status: tenantSubscriptionStatusEnum("status").default("trial").notNull(),
  billingInterval: planIntervalEnum("billing_interval").default("month").notNull(),
  
  // Dates
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  trialStart: timestamp("trial_start"),
  trialEnd: timestamp("trial_end"),
  graceEnd: timestamp("grace_end"),
  cancelledAt: timestamp("cancelled_at"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false),
  
  // Blocked status
  blockedReason: text("blocked_reason"),
  
  // Usage tracking
  currentUserCount: integer("current_user_count").default(0),
  currentStorageUsed: integer("current_storage_used").default(0), // in MB
  currentInvoiceCount: integer("current_invoice_count").default(0),
  currentApiCalls: integer("current_api_calls").default(0),
  
  // Pricing at time of subscription (locked in price)
  lockedPrice: decimal("locked_price", { precision: 10, scale: 2 }),
  lockedPricePerUser: decimal("locked_price_per_user", { precision: 10, scale: 2 }),
  
  // Stripe integration
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripeCustomerId: text("stripe_customer_id"),
  
  // Discount/coupon
  couponCode: text("coupon_code"),
  discountPercent: integer("discount_percent").default(0),
  discountEndDate: timestamp("discount_end_date"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdUnique: uniqueIndex("tenant_subscriptions_tenant_id_unique").on(table.tenantId),
  planIdIdx: index("tenant_subscriptions_plan_id_idx").on(table.planId),
  statusIdx: index("tenant_subscriptions_status_idx").on(table.status),
}));

export const insertTenantSubscriptionSchema = createInsertSchema(tenantSubscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTenantSubscription = z.infer<typeof insertTenantSubscriptionSchema>;
export type TenantSubscription = typeof tenantSubscriptions.$inferSelect;

// Plan change history (tracks upgrades/downgrades)
export const planChangeTypeEnum = pgEnum("plan_change_type", [
  "upgrade",
  "downgrade",
  "trial_conversion",
  "cancellation",
  "reactivation"
]);

export const planChangeHistory = pgTable("plan_change_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  previousPlanId: varchar("previous_plan_id").references(() => subscriptionPlans.id, { onDelete: "set null" }),
  newPlanId: varchar("new_plan_id").references(() => subscriptionPlans.id, { onDelete: "set null" }),
  changeType: planChangeTypeEnum("change_type").notNull(),
  
  // Proration details
  proratedAmount: decimal("prorated_amount", { precision: 10, scale: 2 }),
  effectiveDate: timestamp("effective_date").notNull(),
  processedAt: timestamp("processed_at"),
  
  // Who initiated
  initiatedBy: varchar("initiated_by").references(() => users.id, { onDelete: "set null" }),
  reason: text("reason"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("plan_change_history_tenant_id_idx").on(table.tenantId),
  changeTypeIdx: index("plan_change_history_type_idx").on(table.changeType),
}));

export const insertPlanChangeHistorySchema = createInsertSchema(planChangeHistory).omit({
  id: true,
  createdAt: true,
});

export type InsertPlanChangeHistory = z.infer<typeof insertPlanChangeHistorySchema>;
export type PlanChangeHistory = typeof planChangeHistory.$inferSelect;

// Promotional codes / Coupons
export const couponTypeEnum = pgEnum("coupon_type", [
  "percent_off",
  "amount_off",
  "trial_extension"
]);

export const coupons = pgTable("coupons", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  
  // Discount type
  type: couponTypeEnum("type").notNull(),
  percentOff: integer("percent_off"), // if type = 'percent_off'
  amountOff: decimal("amount_off", { precision: 10, scale: 2 }), // if type = 'amount_off'
  currency: varchar("currency", { length: 3 }).default("USD"),
  trialDaysExtension: integer("trial_days_extension"), // if type = 'trial_extension'
  
  // Duration
  durationMonths: integer("duration_months"), // null = forever
  
  // Restrictions
  applicablePlanIds: text("applicable_plan_ids"), // JSON array of plan IDs, null = all plans
  maxRedemptions: integer("max_redemptions"),
  currentRedemptions: integer("current_redemptions").default(0),
  validFrom: timestamp("valid_from"),
  validUntil: timestamp("valid_until"),
  
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  codeIdx: index("coupons_code_idx").on(table.code),
}));

export const insertCouponSchema = createInsertSchema(coupons).omit({
  id: true,
  currentRedemptions: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCoupon = z.infer<typeof insertCouponSchema>;
export type Coupon = typeof coupons.$inferSelect;

// ===== TENANT CUSTOMIZATION & FEATURE FLAGS =====

// Document Templates per Tenant (like Zoho customization)
export const tenantTemplates = pgTable("tenant_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  templateType: text("template_type").notNull(), // 'invoice', 'estimate', 'credit_note', 'delivery_note'
  name: text("name").notNull(),
  isDefault: boolean("is_default").default(false).notNull(),
  htmlContent: text("html_content"), // Custom HTML template
  cssStyles: text("css_styles"), // Custom CSS
  headerContent: text("header_content"), // Custom header
  footerContent: text("footer_content"), // Custom footer
  logoUrl: text("logo_url"),
  metadata: text("metadata"), // JSON with additional customizations
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("tenant_templates_tenant_id_idx").on(table.tenantId),
  typeIdx: index("tenant_templates_type_idx").on(table.tenantId, table.templateType),
}));

export const insertTenantTemplateSchema = createInsertSchema(tenantTemplates).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTenantTemplate = z.infer<typeof insertTenantTemplateSchema>;
export type TenantTemplate = typeof tenantTemplates.$inferSelect;

// Tenant Settings (Business Rules, Taxes, Workflows)
export const tenantSettings = pgTable("tenant_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull().unique(),
  
  // Business Info
  businessName: text("business_name"),
  businessEmail: text("business_email"),
  businessPhone: text("business_phone"),
  businessAddress: text("business_address"),
  taxId: text("tax_id"),
  logoUrl: text("logo_url"),
  
  // Regional Settings
  defaultCurrency: text("default_currency").default("USD"),
  timezone: text("timezone").default("UTC"),
  dateFormat: text("date_format").default("MM/DD/YYYY"),
  timeFormat: text("time_format").default("12h"),
  language: text("language").default("en"),
  
  // Business Rules
  defaultTaxRate: decimal("default_tax_rate", { precision: 5, scale: 2 }).default("0"),
  defaultPaymentTerms: integer("default_payment_terms_days").default(30),
  invoicePrefix: text("invoice_prefix").default("INV"),
  estimatePrefix: text("estimate_prefix").default("EST"),
  
  // Email & Notification Settings
  sendEmailNotifications: boolean("send_email_notifications").default(true),
  sendPaymentReminders: boolean("send_payment_reminders").default(true),
  reminderDaysBefore: integer("reminder_days_before").default(3),
  
  // Custom Fields & Metadata
  customFields: text("custom_fields"), // JSON
  workflowRules: text("workflow_rules"), // JSON
  integrationConfig: text("integration_config"), // JSON
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("tenant_settings_tenant_id_idx").on(table.tenantId),
}));

export const insertTenantSettingsSchema = createInsertSchema(tenantSettings).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTenantSettings = z.infer<typeof insertTenantSettingsSchema>;
export type TenantSettings = typeof tenantSettings.$inferSelect;

// ===== BILLING & SUBSCRIPTION EVENTS =====

export const billingEventTypeEnum = pgEnum("billing_event_type", [
  "subscription_created",
  "subscription_updated",
  "subscription_cancelled",
  "subscription_renewed",
  "payment_succeeded",
  "payment_failed",
  "invoice_created",
  "invoice_paid",
  "invoice_payment_failed",
  "trial_will_end",
  "trial_ended",
  "usage_limit_reached",
  "usage_limit_exceeded"
]);

// Billing Events (Stripe Webhooks & Internal Events)
export const billingEvents = pgTable("billing_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
  eventType: billingEventTypeEnum("event_type").notNull(),
  stripeEventId: text("stripe_event_id").unique(), // Stripe event ID for deduplication
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripeInvoiceId: text("stripe_invoice_id"),
  amount: decimal("amount", { precision: 10, scale: 2 }),
  currency: text("currency"),
  status: text("status"),
  payload: text("payload"), // JSON with full event data
  processedAt: timestamp("processed_at"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("billing_events_tenant_id_idx").on(table.tenantId),
  eventTypeIdx: index("billing_events_event_type_idx").on(table.eventType),
  stripeEventIdx: index("billing_events_stripe_event_idx").on(table.stripeEventId),
}));

export const insertBillingEventSchema = createInsertSchema(billingEvents).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertBillingEvent = z.infer<typeof insertBillingEventSchema>;
export type BillingEvent = typeof billingEvents.$inferSelect;

// ===== USAGE TRACKING & METERING =====

export const usageMetricEnum = pgEnum("usage_metric", [
  "invoices_created",
  "estimates_created",
  "clients_added",
  "users_added",
  "api_calls",
  "storage_used_mb",
  "emails_sent",
  "sms_sent"
]);

// Tenant Usage Logs (for metering & billing)
export const tenantUsageLogs = pgTable("tenant_usage_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  metric: usageMetricEnum("metric").notNull(),
  value: integer("value").notNull(), // Increment amount
  resourceId: varchar("resource_id"), // ID of the created resource (invoice, client, etc.)
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  metadata: text("metadata"), // JSON with additional context
  recordedAt: timestamp("recorded_at").defaultNow().notNull(),
}, (table) => ({
  tenantMetricIdx: index("usage_logs_tenant_metric_idx").on(table.tenantId, table.metric),
  recordedAtIdx: index("usage_logs_recorded_at_idx").on(table.recordedAt),
}));

export const insertTenantUsageLogSchema = createInsertSchema(tenantUsageLogs).omit({
  id: true,
  tenantId: true,
  recordedAt: true,
});

export type InsertTenantUsageLog = z.infer<typeof insertTenantUsageLogSchema>;
export type TenantUsageLog = typeof tenantUsageLogs.$inferSelect;

// ===== AUDIT LOGGING =====

export const tenantAuditActionEnum = pgEnum("tenant_audit_action", [
  "create",
  "update",
  "delete",
  "login",
  "logout",
  "export",
  "import",
  "send_email",
  "payment_received",
  "settings_changed",
  "user_invited",
  "user_removed",
  "permission_changed"
]);

// Audit Logs (Security & Compliance)
export const tenantAuditLogs = pgTable("tenant_audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  action: tenantAuditActionEnum("action").notNull(),
  resourceType: text("resource_type"), // 'invoice', 'client', 'user', 'settings', etc.
  resourceId: varchar("resource_id"),
  description: text("description").notNull(),
  changes: text("changes"), // JSON with before/after values
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  metadata: text("metadata"), // JSON with additional context
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("audit_logs_tenant_id_idx").on(table.tenantId),
  userIdIdx: index("audit_logs_user_id_idx").on(table.userId),
  actionIdx: index("audit_logs_action_idx").on(table.action),
  createdAtIdx: index("audit_logs_created_at_idx").on(table.createdAt),
}));

export const insertTenantAuditLogSchema = createInsertSchema(tenantAuditLogs).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertTenantAuditLog = z.infer<typeof insertTenantAuditLogSchema>;
export type TenantAuditLog = typeof tenantAuditLogs.$inferSelect;

// ===== API RATE LIMITING =====

// API Rate Limits per Tenant
export const tenantRateLimits = pgTable("tenant_rate_limits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  endpoint: text("endpoint").notNull(), // API endpoint pattern
  maxRequests: integer("max_requests").notNull(), // Max requests per window
  windowSeconds: integer("window_seconds").notNull(), // Time window in seconds
  currentCount: integer("current_count").default(0).notNull(),
  windowStartedAt: timestamp("window_started_at").defaultNow().notNull(),
  lastRequestAt: timestamp("last_request_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantEndpointIdx: index("rate_limits_tenant_endpoint_idx").on(table.tenantId, table.endpoint),
}));

export const insertTenantRateLimitSchema = createInsertSchema(tenantRateLimits).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTenantRateLimit = z.infer<typeof insertTenantRateLimitSchema>;
export type TenantRateLimit = typeof tenantRateLimits.$inferSelect;

// ===== SUPER ADMIN CONTROL PANEL =====

// Enquiry Status
export const enquiryStatusEnum = pgEnum("enquiry_status", [
  "new",
  "contacted",
  "qualified",
  "proposal_sent",
  "negotiating",
  "converted",
  "rejected",
  "archived"
]);

// Enquiries/Leads Management
export const enquiries = pgTable("enquiries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  companyName: text("company_name").notNull(),
  contactName: text("contact_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  website: text("website"),
  industry: text("industry"),
  companySize: text("company_size"), // '1-10', '11-50', '51-200', '201-500', '500+'
  country: text("country"),
  
  // Lead details
  status: enquiryStatusEnum("status").default("new").notNull(),
  source: text("source"), // 'website', 'referral', 'advertising', 'cold_outreach', etc.
  expectedRevenue: decimal("expected_revenue", { precision: 10, scale: 2 }),
  notes: text("notes"),
  
  // Assignment & tracking
  assignedToUserId: varchar("assigned_to_user_id").references(() => users.id, { onDelete: "set null" }),
  lastContactedAt: timestamp("last_contacted_at"),
  nextFollowUpAt: timestamp("next_follow_up_at"),
  
  // Conversion tracking
  convertedToTenantId: varchar("converted_to_tenant_id").references(() => tenants.id, { onDelete: "set null" }),
  convertedAt: timestamp("converted_at"),
  convertedByUserId: varchar("converted_by_user_id").references(() => users.id, { onDelete: "set null" }),
  
  // Metadata
  metadata: text("metadata"), // JSON with custom fields
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  statusIdx: index("enquiries_status_idx").on(table.status),
  emailIdx: index("enquiries_email_idx").on(table.email),
  createdAtIdx: index("enquiries_created_at_idx").on(table.createdAt),
}));

export const insertEnquirySchema = createInsertSchema(enquiries).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertEnquiry = z.infer<typeof insertEnquirySchema>;
export type Enquiry = typeof enquiries.$inferSelect;

// Platform Audit Actions (Super Admin specific)
export const platformAuditActionEnum = pgEnum("platform_audit_action", [
  "tenant_created",
  "tenant_suspended",
  "tenant_activated",
  "tenant_deleted",
  "tenant_plan_changed",
  "enquiry_created",
  "enquiry_converted",
  "plan_created",
  "plan_updated",
  "plan_deleted",
  "platform_settings_changed",
  "super_admin_login",
  "bulk_operation",
  "data_export",
  "system_maintenance",
  "subscription_reminder_sent",
  "subscription_expired",
  "credit_issued",
  "invoice_refunded"
]);

// Platform-wide Audit Logs (Super Admin actions)
export const platformAuditLogs = pgTable("platform_audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  adminUserId: varchar("admin_user_id").references(() => users.id, { onDelete: "set null" }).notNull(),
  action: platformAuditActionEnum("action").notNull(),
  resourceType: text("resource_type"), // 'tenant', 'enquiry', 'plan', 'system', etc.
  resourceId: varchar("resource_id"),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "set null" }), // For tenant-specific admin actions
  description: text("description").notNull(),
  changes: text("changes"), // JSON with before/after values
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  metadata: text("metadata"), // JSON with additional context
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  adminUserIdIdx: index("platform_audit_logs_admin_user_id_idx").on(table.adminUserId),
  actionIdx: index("platform_audit_logs_action_idx").on(table.action),
  tenantIdIdx: index("platform_audit_logs_tenant_id_idx").on(table.tenantId),
  createdAtIdx: index("platform_audit_logs_created_at_idx").on(table.createdAt),
}));

export const insertPlatformAuditLogSchema = createInsertSchema(platformAuditLogs).omit({
  id: true,
  createdAt: true,
});

export type InsertPlatformAuditLog = z.infer<typeof insertPlatformAuditLogSchema>;
export type PlatformAuditLog = typeof platformAuditLogs.$inferSelect;

// Platform Billing/Invoices (for charging tenants)
export const platformInvoiceStatusEnum = pgEnum("platform_invoice_status", [
  "draft",
  "pending",
  "paid",
  "overdue",
  "cancelled",
  "refunded"
]);

export const platformInvoices = pgTable("platform_invoices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  invoiceNumber: text("invoice_number").notNull().unique(),
  
  // Billing details
  planId: varchar("plan_id").references(() => subscriptionPlans.id, { onDelete: "set null" }),
  billingPeriodStart: timestamp("billing_period_start").notNull(),
  billingPeriodEnd: timestamp("billing_period_end").notNull(),
  
  // Amounts
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  tax: decimal("tax", { precision: 10, scale: 2 }).default("0").notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0").notNull(),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  
  // Payment tracking
  status: platformInvoiceStatusEnum("status").default("pending").notNull(),
  dueDate: timestamp("due_date").notNull(),
  paidAt: timestamp("paid_at"),
  paidAmount: decimal("paid_amount", { precision: 10, scale: 2 }),
  
  // Stripe integration
  stripeInvoiceId: text("stripe_invoice_id").unique(),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  
  // Additional info
  notes: text("notes"),
  metadata: text("metadata"), // JSON with line items, usage details, etc.
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("platform_invoices_tenant_id_idx").on(table.tenantId),
  statusIdx: index("platform_invoices_status_idx").on(table.status),
  dueDateIdx: index("platform_invoices_due_date_idx").on(table.dueDate),
  createdAtIdx: index("platform_invoices_created_at_idx").on(table.createdAt),
}));

export const insertPlatformInvoiceSchema = createInsertSchema(platformInvoices).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPlatformInvoice = z.infer<typeof insertPlatformInvoiceSchema>;
export type PlatformInvoice = typeof platformInvoices.$inferSelect;

// ===== IN-APP NOTIFICATIONS =====

export const notificationTypeEnum = pgEnum("notification_type", [
  "invoice_due_soon",
  "invoice_overdue",
  "payment_received",
  "estimate_accepted",
  "estimate_rejected",
  "recurring_invoice_generated",
  "system"
]);

export const notifications = pgTable("notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  type: notificationTypeEnum("type").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  link: text("link"),
  relatedEntityType: text("related_entity_type"),
  relatedEntityId: varchar("related_entity_id"),
  isRead: boolean("is_read").default(false).notNull(),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("notifications_tenant_id_idx").on(table.tenantId),
  userIdIdx: index("notifications_user_id_idx").on(table.userId),
  isReadIdx: index("notifications_is_read_idx").on(table.isRead),
}));

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  createdAt: true,
  readAt: true,
});

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

// Pagination and Filtering Types
export interface PaginationParams {
  page: number;
  perPage: number;
}

export interface SortParams {
  sortBy?: string;
  sortDirection?: "asc" | "desc";
}

export interface FilterParams {
  search?: string;
  status?: string;
  dateFrom?: Date;
  dateTo?: Date;
  clientId?: string;
  [key: string]: any;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    perPage: number;
    total: number;
    totalPages: number;
  };
}

// Bulk Import Schemas for Items and Clients
export const itemImportRowSchema = z.object({
  name: z.string().min(1, "Name is required"),
  sku: z.string().optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  unitCost: z.union([z.string(), z.number()]).transform(val => String(val)),
  taxRate: z.union([z.string(), z.number()]).optional().transform(val => val ? String(val) : "0"),
  quantityType: z.string().optional().default("unit"),
});

export type ItemImportRow = z.infer<typeof itemImportRowSchema>;

export const clientImportRowSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email format"),
  phone: z.string().optional(),
  company: z.string().optional(),
  gstNumber: z.string().optional(),
  billingAddress: z.string().optional(),
  shippingAddress: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  zipCode: z.string().optional(),
  website: z.string().optional(),
  notes: z.string().optional(),
});

export type ClientImportRow = z.infer<typeof clientImportRowSchema>;

export interface BulkImportResult<T> {
  success: boolean;
  imported: number;
  failed: number;
  errors: Array<{ row: number; error: string; data?: Partial<T> }>;
  createdRecords: T[];
}

// ===== SCHEDULED BATCH EMAIL DELIVERY =====

export const scheduledEmailStatusEnum = pgEnum("scheduled_email_status", [
  "pending",
  "processing",
  "sent",
  "failed",
  "cancelled"
]);

export const scheduledEmailTypeEnum = pgEnum("scheduled_email_type", [
  "invoice",
  "estimate",
  "payment_receipt",
  "reminder"
]);

export const scheduledEmails = pgTable("scheduled_emails", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  emailType: scheduledEmailTypeEnum("email_type").notNull(),
  documentIds: text("document_ids").array().notNull(), // Array of invoice/estimate IDs
  scheduledAt: timestamp("scheduled_at").notNull(),
  status: scheduledEmailStatusEnum("status").default("pending").notNull(),
  subject: text("subject"),
  customMessage: text("custom_message"),
  recipientEmails: text("recipient_emails").array(), // Optional override of client emails
  sentCount: integer("sent_count").default(0),
  failedCount: integer("failed_count").default(0),
  errorDetails: text("error_details"), // JSON with detailed error info
  processedAt: timestamp("processed_at"),
  createdBy: varchar("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("scheduled_emails_tenant_id_idx").on(table.tenantId),
  statusIdx: index("scheduled_emails_status_idx").on(table.status),
  scheduledAtIdx: index("scheduled_emails_scheduled_at_idx").on(table.scheduledAt),
}));

export const insertScheduledEmailSchema = createInsertSchema(scheduledEmails).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
  processedAt: true,
}).extend({
  scheduledAt: z.coerce.date(),
});

export type InsertScheduledEmail = z.infer<typeof insertScheduledEmailSchema>;
export type ScheduledEmail = typeof scheduledEmails.$inferSelect;

// ===== REGIONAL TAX COMPLIANCE =====

export const taxRegionEnum = pgEnum("tax_region", [
  "india_gst",
  "eu_vat",
  "us_sales_tax",
  "uk_vat",
  "australia_gst",
  "canada_gst_hst",
  "custom"
]);

export const taxConfigurations = pgTable("tax_configurations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(), // e.g., "Standard GST", "VAT 20%"
  region: taxRegionEnum("region").notNull(),
  taxCode: text("tax_code"), // e.g., "GST", "VAT", "HST"
  rate: decimal("rate", { precision: 5, scale: 2 }).notNull(), // Tax rate percentage
  isCompound: boolean("is_compound").default(false), // For compound taxes
  description: text("description"),
  // Regional specific fields (JSON)
  regionSettings: text("region_settings"), // JSON with region-specific config
  isDefault: boolean("is_default").default(false),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("tax_configurations_tenant_id_idx").on(table.tenantId),
  regionIdx: index("tax_configurations_region_idx").on(table.region),
}));

export const insertTaxConfigurationSchema = createInsertSchema(taxConfigurations).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTaxConfiguration = z.infer<typeof insertTaxConfigurationSchema>;
export type TaxConfiguration = typeof taxConfigurations.$inferSelect;

// Tax Filing Reminders
export const taxFilingReminderStatusEnum = pgEnum("tax_filing_reminder_status", [
  "pending",
  "sent",
  "acknowledged",
  "completed"
]);

export const taxFilingReminders = pgTable("tax_filing_reminders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  taxConfigId: varchar("tax_config_id").references(() => taxConfigurations.id, { onDelete: "cascade" }),
  filingPeriod: text("filing_period").notNull(), // e.g., "Q1 2024", "March 2024"
  dueDate: timestamp("due_date").notNull(),
  reminderDate: timestamp("reminder_date").notNull(),
  status: taxFilingReminderStatusEnum("status").default("pending").notNull(),
  estimatedAmount: decimal("estimated_amount", { precision: 12, scale: 2 }),
  notes: text("notes"),
  sendEmail: boolean("send_email").default(true),
  sentAt: timestamp("sent_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("tax_filing_reminders_tenant_id_idx").on(table.tenantId),
  dueDateIdx: index("tax_filing_reminders_due_date_idx").on(table.dueDate),
  statusIdx: index("tax_filing_reminders_status_idx").on(table.status),
}));

export const insertTaxFilingReminderSchema = createInsertSchema(taxFilingReminders).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
  sentAt: true,
  completedAt: true,
}).extend({
  dueDate: z.coerce.date(),
  reminderDate: z.coerce.date(),
});

export type InsertTaxFilingReminder = z.infer<typeof insertTaxFilingReminderSchema>;
export type TaxFilingReminder = typeof taxFilingReminders.$inferSelect;

// ===== ANOMALY DETECTION =====

export const auditResourceTypeEnum = pgEnum("audit_resource_type", [
  "invoice",
  "estimate",
  "payment",
  "expense",
  "client",
  "item",
  "user",
  "settings",
  "recurring_invoice",
  "delivery_note",
  "tax_configuration"
]);

// Anomaly Alerts
export const anomalySeverityEnum = pgEnum("anomaly_severity", [
  "low",
  "medium",
  "high",
  "critical"
]);

export const anomalyTypeEnum = pgEnum("anomaly_type", [
  "unusual_amount",
  "unusual_frequency",
  "suspicious_login",
  "bulk_deletion",
  "after_hours_activity",
  "unusual_export",
  "duplicate_entry",
  "rapid_changes"
]);

export const anomalyAlerts = pgTable("anomaly_alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  anomalyType: anomalyTypeEnum("anomaly_type").notNull(),
  severity: anomalySeverityEnum("severity").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  relatedResourceType: auditResourceTypeEnum("related_resource_type"),
  relatedResourceId: varchar("related_resource_id"),
  detectionDetails: text("detection_details"), // JSON with detection parameters
  isResolved: boolean("is_resolved").default(false),
  resolvedBy: varchar("resolved_by").references(() => users.id, { onDelete: "set null" }),
  resolvedAt: timestamp("resolved_at"),
  resolutionNotes: text("resolution_notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("anomaly_alerts_tenant_id_idx").on(table.tenantId),
  severityIdx: index("anomaly_alerts_severity_idx").on(table.severity),
  isResolvedIdx: index("anomaly_alerts_is_resolved_idx").on(table.isResolved),
  createdAtIdx: index("anomaly_alerts_created_at_idx").on(table.createdAt),
}));

export const insertAnomalyAlertSchema = createInsertSchema(anomalyAlerts).omit({
  id: true,
  createdAt: true,
  resolvedAt: true,
  resolvedBy: true,
  resolutionNotes: true,
  isResolved: true,
});

export type InsertAnomalyAlert = z.infer<typeof insertAnomalyAlertSchema>;
export type AnomalyAlert = typeof anomalyAlerts.$inferSelect;

// ===== SUPPORT TICKETS (Client Portal) =====

export const supportTicketStatusEnum = pgEnum("support_ticket_status", [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed"
]);

export const supportTicketPriorityEnum = pgEnum("support_ticket_priority", [
  "low",
  "medium",
  "high",
  "urgent"
]);

export const supportTickets = pgTable("support_tickets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  ticketNumber: text("ticket_number").notNull(),
  subject: text("subject").notNull(),
  description: text("description").notNull(),
  status: supportTicketStatusEnum("status").default("open").notNull(),
  priority: supportTicketPriorityEnum("priority").default("medium").notNull(),
  category: text("category"),
  assignedTo: varchar("assigned_to").references(() => users.id, { onDelete: "set null" }),
  resolvedAt: timestamp("resolved_at"),
  closedAt: timestamp("closed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("support_tickets_tenant_id_idx").on(table.tenantId),
  clientIdIdx: index("support_tickets_client_id_idx").on(table.clientId),
  statusIdx: index("support_tickets_status_idx").on(table.status),
}));

export const insertSupportTicketSchema = createInsertSchema(supportTickets).omit({
  id: true,
  tenantId: true,
  ticketNumber: true,
  createdAt: true,
  updatedAt: true,
  resolvedAt: true,
  closedAt: true,
});

export type InsertSupportTicket = z.infer<typeof insertSupportTicketSchema>;
export type SupportTicket = typeof supportTickets.$inferSelect;

// Support Ticket Messages
export const supportTicketMessages = pgTable("support_ticket_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ticketId: varchar("ticket_id").references(() => supportTickets.id, { onDelete: "cascade" }).notNull(),
  senderType: text("sender_type").notNull(), // 'client' or 'staff'
  senderId: varchar("sender_id").notNull(), // client ID or user ID
  senderName: text("sender_name").notNull(),
  message: text("message").notNull(),
  attachments: text("attachments"), // JSON array of file URLs
  isInternal: boolean("is_internal").default(false), // Internal staff notes
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  ticketIdIdx: index("support_ticket_messages_ticket_id_idx").on(table.ticketId),
}));

export const insertSupportTicketMessageSchema = createInsertSchema(supportTicketMessages).omit({
  id: true,
  createdAt: true,
});

export type InsertSupportTicketMessage = z.infer<typeof insertSupportTicketMessageSchema>;
export type SupportTicketMessage = typeof supportTicketMessages.$inferSelect;

// Custom Reports
export const reportFrequencyEnum = pgEnum("report_frequency", ["daily", "weekly", "monthly", "quarterly"]);
export const reportStatusEnum = pgEnum("report_status", ["draft", "active", "paused"]);

export const customReports = pgTable("custom_reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  description: text("description"),
  reportType: text("report_type").notNull(), // 'invoices', 'payments', 'expenses', 'clients', 'custom'
  fields: text("fields").notNull(), // JSON array of selected fields
  filters: text("filters"), // JSON object of filter conditions
  groupBy: text("group_by"), // JSON array of grouping fields
  sortBy: text("sort_by"), // JSON object with field and direction
  chartType: text("chart_type"), // 'bar', 'line', 'pie', 'table'
  createdBy: varchar("created_by").references(() => users.id, { onDelete: "set null" }),
  isShared: boolean("is_shared").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("custom_reports_tenant_id_idx").on(table.tenantId),
}));

export const insertCustomReportSchema = createInsertSchema(customReports).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCustomReport = z.infer<typeof insertCustomReportSchema>;
export type CustomReport = typeof customReports.$inferSelect;

// Scheduled Reports
export const scheduledReports = pgTable("scheduled_reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  reportId: varchar("report_id").references(() => customReports.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  reportType: text("report_type").notNull(), // 'pl_statement', 'tax_summary', 'cash_flow', 'custom'
  frequency: reportFrequencyEnum("frequency").default("monthly").notNull(),
  dayOfWeek: integer("day_of_week"), // 0-6 for weekly
  dayOfMonth: integer("day_of_month"), // 1-31 for monthly
  hour: integer("hour").default(9), // Hour of day to send (0-23)
  recipients: text("recipients").notNull(), // JSON array of email addresses
  status: reportStatusEnum("status").default("active").notNull(),
  format: text("format").default("pdf"), // 'pdf', 'csv', 'excel'
  lastSentAt: timestamp("last_sent_at"),
  nextRunAt: timestamp("next_run_at"),
  createdBy: varchar("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("scheduled_reports_tenant_id_idx").on(table.tenantId),
  nextRunIdx: index("scheduled_reports_next_run_idx").on(table.nextRunAt),
}));

export const insertScheduledReportSchema = createInsertSchema(scheduledReports).omit({
  id: true,
  tenantId: true,
  lastSentAt: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertScheduledReport = z.infer<typeof insertScheduledReportSchema>;
export type ScheduledReport = typeof scheduledReports.$inferSelect;

// Portal Branding
export const portalBranding = pgTable("portal_branding", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull().unique(),
  primaryColor: text("primary_color").default("#3b82f6"),
  secondaryColor: text("secondary_color").default("#64748b"),
  accentColor: text("accent_color").default("#8b5cf6"),
  logoUrl: text("logo_url"),
  faviconUrl: text("favicon_url"),
  customDomain: text("custom_domain"),
  welcomeMessage: text("welcome_message"),
  footerText: text("footer_text"),
  supportEmail: text("support_email"),
  supportPhone: text("support_phone"),
  socialLinks: text("social_links"), // JSON object with social media links
  customCss: text("custom_css"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("portal_branding_tenant_id_idx").on(table.tenantId),
}));

export const insertPortalBrandingSchema = createInsertSchema(portalBranding).omit({
  id: true,
  tenantId: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPortalBranding = z.infer<typeof insertPortalBrandingSchema>;
export type PortalBranding = typeof portalBranding.$inferSelect;

// Autopay Enrollments
export const autopayStatusEnum = pgEnum("autopay_status", ["active", "paused", "cancelled"]);

export const autopayEnrollments = pgTable("autopay_enrollments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "cascade" }).notNull(),
  paymentMethod: text("payment_method").notNull(), // 'stripe', 'paypal', etc.
  paymentMethodId: text("payment_method_id"), // Stripe payment method ID
  lastFourDigits: text("last_four_digits"),
  cardBrand: text("card_brand"),
  maxAmount: decimal("max_amount", { precision: 10, scale: 2 }), // Optional max per transaction
  status: autopayStatusEnum("status").default("active").notNull(),
  enrolledAt: timestamp("enrolled_at").defaultNow().notNull(),
  lastChargeAt: timestamp("last_charge_at"),
  lastChargeAmount: decimal("last_charge_amount", { precision: 10, scale: 2 }),
  failedAttempts: integer("failed_attempts").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantClientIdx: index("autopay_enrollments_tenant_client_idx").on(table.tenantId, table.clientId),
  statusIdx: index("autopay_enrollments_status_idx").on(table.status),
}));

export const insertAutopayEnrollmentSchema = createInsertSchema(autopayEnrollments).omit({
  id: true,
  tenantId: true,
  enrolledAt: true,
  lastChargeAt: true,
  failedAttempts: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAutopayEnrollment = z.infer<typeof insertAutopayEnrollmentSchema>;
export type AutopayEnrollment = typeof autopayEnrollments.$inferSelect;

// ===== SUPER ADMIN MODULE =====

// Tenant Metrics Daily - for analytics dashboard
export const tenantMetricsDaily = pgTable("tenant_metrics_daily", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  date: timestamp("date").notNull(),
  
  // Revenue Metrics
  totalRevenue: decimal("total_revenue", { precision: 12, scale: 2 }).default("0"),
  invoicedAmount: decimal("invoiced_amount", { precision: 12, scale: 2 }).default("0"),
  collectedAmount: decimal("collected_amount", { precision: 12, scale: 2 }).default("0"),
  outstandingAmount: decimal("outstanding_amount", { precision: 12, scale: 2 }).default("0"),
  
  // Activity Metrics
  invoiceCount: integer("invoice_count").default(0),
  paymentCount: integer("payment_count").default(0),
  clientCount: integer("client_count").default(0),
  activeUsers: integer("active_users").default(0),
  
  // Churn Indicators
  overdueInvoices: integer("overdue_invoices").default(0),
  overdueAmount: decimal("overdue_amount", { precision: 12, scale: 2 }).default("0"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantDateIdx: uniqueIndex("tenant_metrics_daily_tenant_date_idx").on(table.tenantId, table.date),
  dateIdx: index("tenant_metrics_daily_date_idx").on(table.date),
}));

export const insertTenantMetricsDailySchema = createInsertSchema(tenantMetricsDaily).omit({
  id: true,
  createdAt: true,
});

export type InsertTenantMetricsDaily = z.infer<typeof insertTenantMetricsDailySchema>;
export type TenantMetricsDaily = typeof tenantMetricsDaily.$inferSelect;

// Tenant Announcements - for bulk communications
export const announcementAudienceEnum = pgEnum("announcement_audience", [
  "all",          // All tenants
  "active",       // Active subscriptions only
  "trial",        // Trial period tenants
  "suspended",    // Suspended tenants
  "selected"      // Manually selected tenants
]);

export const announcementTypeEnum = pgEnum("announcement_type", [
  "info",
  "warning",
  "critical",
  "feature",
  "maintenance"
]);

export const tenantAnnouncements = pgTable("tenant_announcements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  content: text("content").notNull(),
  htmlContent: text("html_content"),
  
  type: announcementTypeEnum("type").default("info").notNull(),
  audience: announcementAudienceEnum("audience").default("all").notNull(),
  selectedTenantIds: text("selected_tenant_ids"), // JSON array for 'selected' audience
  
  // Delivery options
  sendEmail: boolean("send_email").default(false),
  sendInApp: boolean("send_in_app").default(true),
  
  // Scheduling
  scheduledAt: timestamp("scheduled_at"),
  sentAt: timestamp("sent_at"),
  expiresAt: timestamp("expires_at"),
  
  // Status tracking
  isDraft: boolean("is_draft").default(true),
  recipientCount: integer("recipient_count").default(0),
  readCount: integer("read_count").default(0),
  
  createdBy: varchar("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  sentAtIdx: index("tenant_announcements_sent_at_idx").on(table.sentAt),
  typeIdx: index("tenant_announcements_type_idx").on(table.type),
}));

export const insertTenantAnnouncementSchema = createInsertSchema(tenantAnnouncements).omit({
  id: true,
  sentAt: true,
  recipientCount: true,
  readCount: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTenantAnnouncement = z.infer<typeof insertTenantAnnouncementSchema>;
export type TenantAnnouncement = typeof tenantAnnouncements.$inferSelect;

// Announcement Read Tracking
export const tenantAnnouncementReads = pgTable("tenant_announcement_reads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  announcementId: varchar("announcement_id").references(() => tenantAnnouncements.id, { onDelete: "cascade" }).notNull(),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  readAt: timestamp("read_at").defaultNow().notNull(),
  emailDeliveredAt: timestamp("email_delivered_at"),
  emailOpenedAt: timestamp("email_opened_at"),
}, (table) => ({
  announcementTenantIdx: uniqueIndex("tenant_announcement_reads_unique_idx").on(table.announcementId, table.tenantId),
}));

export const insertTenantAnnouncementReadSchema = createInsertSchema(tenantAnnouncementReads).omit({
  id: true,
  readAt: true,
});

export type InsertTenantAnnouncementRead = z.infer<typeof insertTenantAnnouncementReadSchema>;
export type TenantAnnouncementRead = typeof tenantAnnouncementReads.$inferSelect;

// Feature Flags - per-tenant feature control
export const featureFlagStatusEnum = pgEnum("feature_flag_status", [
  "enabled",
  "disabled",
  "beta",       // Available for beta testers
  "enterprise"  // Enterprise plan only
]);

export const tenantFeatureFlags = pgTable("tenant_feature_flags", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  
  featureKey: text("feature_key").notNull(), // e.g., 'recurring_invoices', 'customer_portal', 'api_access'
  featureName: text("feature_name").notNull(),
  description: text("description"),
  
  status: featureFlagStatusEnum("status").default("disabled").notNull(),
  enabledAt: timestamp("enabled_at"),
  disabledAt: timestamp("disabled_at"),
  
  // Rollout control
  rolloutPercentage: integer("rollout_percentage").default(100), // 0-100
  
  // Metadata
  updatedBy: varchar("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  tenantFeatureIdx: uniqueIndex("tenant_feature_flags_unique_idx").on(table.tenantId, table.featureKey),
  featureKeyIdx: index("tenant_feature_flags_feature_key_idx").on(table.featureKey),
}));

export const insertTenantFeatureFlagSchema = createInsertSchema(tenantFeatureFlags).omit({
  id: true,
  enabledAt: true,
  disabledAt: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertTenantFeatureFlag = z.infer<typeof insertTenantFeatureFlagSchema>;
export type TenantFeatureFlag = typeof tenantFeatureFlags.$inferSelect;

// Global Feature Definitions (master list of available features)
export const featureDefinitions = pgTable("feature_definitions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  featureKey: text("feature_key").notNull().unique(),
  featureName: text("feature_name").notNull(),
  description: text("description"),
  category: text("category"), // 'billing', 'reporting', 'integrations', 'advanced'
  defaultStatus: featureFlagStatusEnum("default_status").default("enabled").notNull(),
  isCore: boolean("is_core").default(false), // Core features cannot be disabled
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertFeatureDefinitionSchema = createInsertSchema(featureDefinitions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertFeatureDefinition = z.infer<typeof insertFeatureDefinitionSchema>;
export type FeatureDefinition = typeof featureDefinitions.$inferSelect;

// Impersonation Sessions - for support access
export const impersonationSessions = pgTable("impersonation_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  
  // Super Admin who initiated impersonation
  superAdminId: varchar("super_admin_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  superAdminEmail: text("super_admin_email").notNull(),
  
  // Target tenant and user
  targetTenantId: varchar("target_tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  targetTenantName: text("target_tenant_name").notNull(),
  targetUserId: varchar("target_user_id").references(() => users.id, { onDelete: "set null" }),
  targetUserEmail: text("target_user_email"),
  
  // Session details
  token: text("token").notNull().unique(),
  reason: text("reason"), // Why impersonation was initiated
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  
  // Timing
  startedAt: timestamp("started_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  endedAt: timestamp("ended_at"),
  
  // Status
  isActive: boolean("is_active").default(true),
  actionsPerformed: integer("actions_performed").default(0),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  superAdminIdx: index("impersonation_sessions_super_admin_idx").on(table.superAdminId),
  targetTenantIdx: index("impersonation_sessions_target_tenant_idx").on(table.targetTenantId),
  tokenIdx: index("impersonation_sessions_token_idx").on(table.token),
  activeIdx: index("impersonation_sessions_active_idx").on(table.isActive),
}));

export const insertImpersonationSessionSchema = createInsertSchema(impersonationSessions).omit({
  id: true,
  startedAt: true,
  endedAt: true,
  actionsPerformed: true,
  createdAt: true,
});

export type InsertImpersonationSession = z.infer<typeof insertImpersonationSessionSchema>;
export type ImpersonationSession = typeof impersonationSessions.$inferSelect;

// Exchange Rates Table for multi-currency support
export const exchangeRates = pgTable("exchange_rates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  baseCurrency: varchar("base_currency", { length: 3 }).notNull(),
  targetCurrency: varchar("target_currency", { length: 3 }).notNull(),
  rate: decimal("rate", { precision: 15, scale: 6 }).notNull(),
  effectiveDate: timestamp("effective_date").defaultNow().notNull(),
  source: text("source").default("manual"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("exchange_rates_tenant_id_idx").on(table.tenantId),
  currencyPairIdx: index("exchange_rates_currency_pair_idx").on(table.baseCurrency, table.targetCurrency),
  effectiveDateIdx: index("exchange_rates_effective_date_idx").on(table.effectiveDate),
}));

export const insertExchangeRateSchema = createInsertSchema(exchangeRates).omit({
  id: true,
  tenantId: true,
  createdAt: true,
});

export type InsertExchangeRate = z.infer<typeof insertExchangeRateSchema>;
export type ExchangeRate = typeof exchangeRates.$inferSelect;

// ===== SUBSCRIPTION LIFECYCLE SYSTEM =====

// Subscription payment status
export const subscriptionPaymentStatusEnum = pgEnum("subscription_payment_status", [
  "pending",
  "success",
  "failed",
  "refunded"
]);

// Subscription payments (payment history for subscriptions)
export const subscriptionPayments = pgTable("subscription_payments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  subscriptionId: varchar("subscription_id").references(() => tenantSubscriptions.id, { onDelete: "set null" }),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  status: subscriptionPaymentStatusEnum("status").default("pending").notNull(),
  gateway: text("gateway"), // stripe, paypal, razorpay, etc.
  transactionId: text("transaction_id"),
  failureReason: text("failure_reason"),
  metadata: text("metadata"), // JSON: additional payment details
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("subscription_payments_tenant_id_idx").on(table.tenantId),
  subscriptionIdIdx: index("subscription_payments_subscription_id_idx").on(table.subscriptionId),
  statusIdx: index("subscription_payments_status_idx").on(table.status),
}));

export const insertSubscriptionPaymentSchema = createInsertSchema(subscriptionPayments).omit({
  id: true,
  createdAt: true,
});

export type InsertSubscriptionPayment = z.infer<typeof insertSubscriptionPaymentSchema>;
export type SubscriptionPayment = typeof subscriptionPayments.$inferSelect;

// Subscription event types for audit logging
export const subscriptionEventTypeEnum = pgEnum("subscription_event_type", [
  "trial_started",
  "trial_ending",
  "trial_expired",
  "payment_success",
  "payment_failed",
  "grace_period_started",
  "past_due_started",
  "suspended",
  "reactivated",
  "cancelled",
  "expired",
  "blocked",
  "unblocked",
  "plan_upgraded",
  "plan_downgraded"
]);

// Subscription events (audit log for all subscription changes)
export const subscriptionEvents = pgTable("subscription_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  subscriptionId: varchar("subscription_id").references(() => tenantSubscriptions.id, { onDelete: "set null" }),
  eventType: subscriptionEventTypeEnum("event_type").notNull(),
  oldStatus: text("old_status"),
  newStatus: text("new_status"),
  triggeredBy: text("triggered_by").default("system"), // system, admin, user
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  metadata: text("metadata"), // JSON: additional event details
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("subscription_events_tenant_id_idx").on(table.tenantId),
  eventTypeIdx: index("subscription_events_event_type_idx").on(table.eventType),
  createdAtIdx: index("subscription_events_created_at_idx").on(table.createdAt),
}));

export const insertSubscriptionEventSchema = createInsertSchema(subscriptionEvents).omit({
  id: true,
  createdAt: true,
});

export type InsertSubscriptionEvent = z.infer<typeof insertSubscriptionEventSchema>;
export type SubscriptionEvent = typeof subscriptionEvents.$inferSelect;

// Tenant notification types
export const tenantNotificationTypeEnum = pgEnum("tenant_notification_type", [
  "info",
  "warning",
  "critical",
  "success"
]);

// Tenant notifications (in-app notifications per tenant)
export const tenantNotifications = pgTable("tenant_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }).notNull(),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }), // null = all users in tenant
  title: text("title").notNull(),
  message: text("message").notNull(),
  type: tenantNotificationTypeEnum("type").default("info").notNull(),
  isRead: boolean("is_read").default(false).notNull(),
  actionUrl: text("action_url"), // optional link to relevant page
  actionLabel: text("action_label"), // optional button text
  metadata: text("metadata"), // JSON: additional context
  expiresAt: timestamp("expires_at"), // optional auto-dismiss
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  tenantIdIdx: index("tenant_notifications_tenant_id_idx").on(table.tenantId),
  userIdIdx: index("tenant_notifications_user_id_idx").on(table.userId),
  isReadIdx: index("tenant_notifications_is_read_idx").on(table.isRead),
  createdAtIdx: index("tenant_notifications_created_at_idx").on(table.createdAt),
}));

export const insertTenantNotificationSchema = createInsertSchema(tenantNotifications).omit({
  id: true,
  createdAt: true,
});

export type InsertTenantNotification = z.infer<typeof insertTenantNotificationSchema>;
export type TenantNotification = typeof tenantNotifications.$inferSelect;
