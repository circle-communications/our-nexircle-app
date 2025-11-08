import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const userStatusEnum = pgEnum("user_status", [
  "active",
  "pending",
  "inactive",
  "suspended"
]);

export const userRoleEnum = pgEnum("user_role", [
  "admin",
  "manager",
  "user"
]);

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "trial",
  "active",
  "cancelled",
  "expired",
  "past_due"
]);

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  password: text("password"),
  googleId: text("google_id").unique(),
  status: userStatusEnum("status").default("active").notNull(),
  role: userRoleEnum("role").default("admin").notNull(),
  subscriptionStatus: subscriptionStatusEnum("subscription_status").default("trial").notNull(),
  trialEndsAt: timestamp("trial_ends_at"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionEndsAt: timestamp("subscription_ends_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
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
  email: text("email").notNull(),
  name: text("name").notNull(),
  role: userRoleEnum("role").notNull(),
  invitedBy: varchar("invited_by").references(() => users.id, { onDelete: "set null" }),
  status: invitationStatusEnum("status").default("pending").notNull(),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  acceptedAt: timestamp("accepted_at"),
});

export const insertTeamInvitationSchema = createInsertSchema(teamInvitations).omit({
  id: true,
  createdAt: true,
  acceptedAt: true,
});

export type InsertTeamInvitation = z.infer<typeof insertTeamInvitationSchema>;
export type TeamInvitation = typeof teamInvitations.$inferSelect;

export const clients = pgTable("clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clients.$inferSelect;

export const items = pgTable("items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  sku: text("sku"),
  description: text("description"),
  category: text("category"),
  unitCost: decimal("unit_cost", { precision: 10, scale: 2 }).notNull(),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  quantityType: text("quantity_type").default("unit"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertItemSchema = createInsertSchema(items).omit({
  id: true,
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
  invoiceNumber: text("invoice_number").notNull().unique(),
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertInvoiceSchema = createInsertSchema(invoices).omit({
  id: true,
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
  invoiceId: varchar("invoice_id").references(() => invoices.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
});

export const insertInvoiceItemSchema = createInsertSchema(invoiceItems).omit({
  id: true,
});

export type InsertInvoiceItem = z.infer<typeof insertInvoiceItemSchema>;
export type InvoiceItem = typeof invoiceItems.$inferSelect;

export const creditNoteStatusEnum = pgEnum("credit_note_status", [
  "draft",
  "issued",
  "applied",
  "cancelled"
]);

export const creditNotes = pgTable("credit_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  creditNoteNumber: text("credit_note_number").notNull().unique(),
  clientId: varchar("client_id").references(() => clients.id).notNull(),
  invoiceId: varchar("invoice_id").references(() => invoices.id),
  creditNoteDate: timestamp("credit_note_date").notNull(),
  status: creditNoteStatusEnum("status").default("draft").notNull(),
  subtotal: decimal("subtotal", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxAmount: decimal("tax_amount", { precision: 10, scale: 2 }).default("0"),
  total: decimal("total", { precision: 10, scale: 2 }).notNull(),
  currency: text("currency").default("USD").notNull(),
  reason: text("reason"),
  reference: text("reference"),
  notes: text("notes"),
  attachments: text("attachments").array(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertCreditNoteSchema = createInsertSchema(creditNotes).omit({
  id: true,
  creditNoteNumber: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  creditNoteDate: z.coerce.date(),
});

export type InsertCreditNote = z.infer<typeof insertCreditNoteSchema>;
export type CreditNote = typeof creditNotes.$inferSelect;

export const creditNoteItems = pgTable("credit_note_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  creditNoteId: varchar("credit_note_id").references(() => creditNotes.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
});

export const insertCreditNoteItemSchema = createInsertSchema(creditNoteItems).omit({
  id: true,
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
  estimateNumber: text("estimate_number").notNull().unique(),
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertEstimateSchema = createInsertSchema(estimates).omit({
  id: true,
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
  estimateId: varchar("estimate_id").references(() => estimates.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
});

export const insertEstimateItemSchema = createInsertSchema(estimateItems).omit({
  id: true,
});

export type InsertEstimateItem = z.infer<typeof insertEstimateItemSchema>;
export type EstimateItem = typeof estimateItems.$inferSelect;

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
  invoiceId: varchar("invoice_id").references(() => invoices.id).notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  paymentDate: timestamp("payment_date").notNull(),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  reference: text("reference"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPaymentSchema = createInsertSchema(payments).omit({
  id: true,
  createdAt: true,
}).extend({
  paymentDate: z.coerce.date(),
});

export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type Payment = typeof payments.$inferSelect;

export const expenses = pgTable("expenses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  category: text("category").notNull(),
  vendor: text("vendor").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  expenseDate: timestamp("expense_date").notNull(),
  description: text("description").notNull(),
  billNumber: text("bill_number"),
  attachment: text("attachment"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertExpenseSchema = createInsertSchema(expenses).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  expenseDate: z.coerce.date(),
});

export type InsertExpense = z.infer<typeof insertExpenseSchema>;
export type Expense = typeof expenses.$inferSelect;

export const recurringFrequencyEnum = pgEnum("recurring_frequency", [
  "daily",
  "weekly",
  "monthly",
  "quarterly",
  "yearly"
]);

export const recurringExpenses = pgTable("recurring_expenses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  recurringNumber: text("recurring_number").notNull().unique(),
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
});

export const insertRecurringExpenseSchema = createInsertSchema(recurringExpenses).omit({
  id: true,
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
  clientId: varchar("client_id").references(() => clients.id).notNull(),
  recurringNumber: text("recurring_number").notNull().unique(),
  frequency: recurringFrequencyEnum("frequency").notNull(),
  startDate: timestamp("start_date").notNull(),
  endDate: timestamp("end_date"),
  nextInvoiceDate: timestamp("next_invoice_date").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  // Invoice template fields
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertRecurringInvoiceSchema = createInsertSchema(recurringInvoices).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  recurringNumber: z.string().optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  nextInvoiceDate: z.coerce.date(),
});

export type InsertRecurringInvoice = z.infer<typeof insertRecurringInvoiceSchema>;
export type RecurringInvoice = typeof recurringInvoices.$inferSelect;

export const recurringInvoiceItems = pgTable("recurring_invoice_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  recurringInvoiceId: varchar("recurring_invoice_id").references(() => recurringInvoices.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantity: decimal("quantity", { precision: 10, scale: 2 }).notNull(),
  rate: decimal("rate", { precision: 10, scale: 2 }).notNull(),
  discount: decimal("discount", { precision: 10, scale: 2 }).default("0"),
  taxRate: decimal("tax_rate", { precision: 5, scale: 2 }).default("0"),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
});

export const insertRecurringInvoiceItemSchema = createInsertSchema(recurringInvoiceItems).omit({
  id: true,
});

export type InsertRecurringInvoiceItem = z.infer<typeof insertRecurringInvoiceItemSchema>;
export type RecurringInvoiceItem = typeof recurringInvoiceItems.$inferSelect;

export const integrationProviderEnum = pgEnum("integration_provider", [
  "stripe",
  "paypal",
  "razorpay",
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
  provider: integrationProviderEnum("provider").notNull(),
  name: text("name").notNull(),
  status: integrationStatusEnum("status").default("inactive").notNull(),
  isEnabled: boolean("is_enabled").default(false).notNull(),
  config: text("config"),
  errorMessage: text("error_message"),
  lastSyncedAt: timestamp("last_synced_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertIntegrationSchema = createInsertSchema(integrations).omit({
  id: true,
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
  integrationId: varchar("integration_id").references(() => integrations.id).notNull(),
  eventType: integrationEventTypeEnum("event_type").notNull(),
  entityType: text("entity_type"),
  entityId: varchar("entity_id"),
  status: text("status").notNull(),
  payload: text("payload"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertIntegrationEventSchema = createInsertSchema(integrationEvents).omit({
  id: true,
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
  deliveryNoteNumber: text("delivery_note_number").notNull().unique(),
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertDeliveryNoteSchema = createInsertSchema(deliveryNotes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  deliveryDate: z.coerce.date(),
  receivedDate: z.coerce.date().optional(),
});

export type InsertDeliveryNote = z.infer<typeof insertDeliveryNoteSchema>;
export type DeliveryNote = typeof deliveryNotes.$inferSelect;

export const deliveryNoteItems = pgTable("delivery_note_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }).notNull(),
  itemId: varchar("item_id").references(() => items.id),
  itemName: text("item_name").notNull(),
  description: text("description"),
  quantityOrdered: decimal("quantity_ordered", { precision: 10, scale: 2 }).notNull(),
  quantityDelivered: decimal("quantity_delivered", { precision: 10, scale: 2 }).notNull(),
  unit: text("unit").default("unit"),
  serialNumbers: text("serial_numbers").array(),
  batchNumber: text("batch_number"),
  remarks: text("remarks"),
});

export const insertDeliveryNoteItemSchema = createInsertSchema(deliveryNoteItems).omit({
  id: true,
});

export type InsertDeliveryNoteItem = z.infer<typeof insertDeliveryNoteItemSchema>;
export type DeliveryNoteItem = typeof deliveryNoteItems.$inferSelect;

export const deliveryProofs = pgTable("delivery_proofs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }).notNull(),
  proofType: proofTypeEnum("proof_type").notNull(),
  fileUrl: text("file_url"),
  gpsLat: decimal("gps_lat", { precision: 10, scale: 8 }),
  gpsLng: decimal("gps_lng", { precision: 11, scale: 8 }),
  metadata: text("metadata"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDeliveryProofSchema = createInsertSchema(deliveryProofs).omit({
  id: true,
  createdAt: true,
});

export type InsertDeliveryProof = z.infer<typeof insertDeliveryProofSchema>;
export type DeliveryProof = typeof deliveryProofs.$inferSelect;

export const deliveryEvents = pgTable("delivery_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }).notNull(),
  eventType: deliveryEventTypeEnum("event_type").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  gpsLat: decimal("gps_lat", { precision: 10, scale: 8 }),
  gpsLng: decimal("gps_lng", { precision: 11, scale: 8 }),
  remarks: text("remarks"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDeliveryEventSchema = createInsertSchema(deliveryEvents).omit({
  id: true,
  createdAt: true,
});

export type InsertDeliveryEvent = z.infer<typeof insertDeliveryEventSchema>;
export type DeliveryEvent = typeof deliveryEvents.$inferSelect;

export const deliveryQrCodes = pgTable("delivery_qr_codes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  deliveryNoteId: varchar("delivery_note_id").references(() => deliveryNotes.id, { onDelete: "cascade" }).notNull(),
  qrData: text("qr_data").notNull().unique(),
  qrImageUrl: text("qr_image_url"),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertDeliveryQrCodeSchema = createInsertSchema(deliveryQrCodes).omit({
  id: true,
  createdAt: true,
});

export type InsertDeliveryQrCode = z.infer<typeof insertDeliveryQrCodeSchema>;
export type DeliveryQrCode = typeof deliveryQrCodes.$inferSelect;

// Advanced List Management System Tables

export const userPreferences = pgTable("user_preferences", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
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
});

export const insertUserPreferenceSchema = createInsertSchema(userPreferences).omit({
  id: true,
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
});

export const insertSavedViewSchema = createInsertSchema(savedViews).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSavedView = z.infer<typeof insertSavedViewSchema>;
export type SavedView = typeof savedViews.$inferSelect;

export const smartFilters = pgTable("smart_filters", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  module: moduleTypeEnum("module").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  filterConfig: text("filter_config").notNull(), // JSON string of smart filter logic
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSmartFilterSchema = createInsertSchema(smartFilters).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSmartFilter = z.infer<typeof insertSmartFilterSchema>;
export type SmartFilter = typeof smartFilters.$inferSelect;

export const roleAssignments = pgTable("role_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  role: userRoleEnum("role").notNull(),
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
});

export const insertRoleAssignmentSchema = createInsertSchema(roleAssignments).omit({
  id: true,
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
  userId: varchar("user_id").references(() => users.id),
  action: auditActionEnum("action").notNull(),
  module: moduleTypeEnum("module"),
  entityId: varchar("entity_id"),
  entityType: text("entity_type"),
  details: text("details"), // JSON string with action details
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertAuditLogSchema = createInsertSchema(auditLog).omit({
  id: true,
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
});

export const insertPdfDocumentSchema = createInsertSchema(pdfDocuments).omit({
  id: true,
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
});

export const insertDocumentSendLogSchema = createInsertSchema(documentSendLogs).omit({
  id: true,
  createdAt: true,
});

export type InsertDocumentSendLog = z.infer<typeof insertDocumentSendLogSchema>;
export type DocumentSendLog = typeof documentSendLogs.$inferSelect;

// Company Settings (for PDF branding and organization info)
export const companySettings = pgTable("company_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertCompanySettingsSchema = createInsertSchema(companySettings).omit({
  id: true,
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

export const documentTemplates = pgTable("document_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: documentTemplateTypeEnum("type").notNull(),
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertDocumentTemplateSchema = createInsertSchema(documentTemplates).omit({
  id: true,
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
  url: text("url").notNull(),
  events: text("events").notNull(), // JSON array of subscribed events
  secret: text("secret").notNull(), // For HMAC signature verification
  isEnabled: boolean("is_enabled").default(true).notNull(),
  description: text("description"),
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertWebhookSubscriptionSchema = createInsertSchema(webhookSubscriptions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertWebhookSubscription = z.infer<typeof insertWebhookSubscriptionSchema>;
export type WebhookSubscription = typeof webhookSubscriptions.$inferSelect;

export const webhookLogs = pgTable("webhook_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  subscriptionId: varchar("subscription_id").references(() => webhookSubscriptions.id, { onDelete: "cascade" }).notNull(),
  event: text("event").notNull(), // Event type that was sent
  payload: text("payload").notNull(), // JSON payload that was sent
  httpStatus: integer("http_status"), // HTTP response status code
  responseBody: text("response_body"), // Response from the webhook endpoint
  errorMessage: text("error_message"),
  attemptNumber: integer("attempt_number").default(1).notNull(),
  nextRetryAt: timestamp("next_retry_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertWebhookLogSchema = createInsertSchema(webhookLogs).omit({
  id: true,
  createdAt: true,
});

export type InsertWebhookLog = z.infer<typeof insertWebhookLogSchema>;
export type WebhookLog = typeof webhookLogs.$inferSelect;

// Short Links for QR Code Verification
export const shortLinks = pgTable("short_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  token: varchar("token").notNull().unique(), // Short alphanumeric token
  documentType: documentTypeEnum("document_type").notNull(),
  documentId: varchar("document_id").notNull(),
  purpose: text("purpose").notNull(), // "delivery_confirmation", "payment_receipt", etc.
  expiresAt: timestamp("expires_at"),
  accessCount: integer("access_count").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertShortLinkSchema = createInsertSchema(shortLinks).omit({
  id: true,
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
});

export const insertPaymentLinkSchema = createInsertSchema(paymentLinks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPaymentLink = z.infer<typeof insertPaymentLinkSchema>;
export type PaymentLink = typeof paymentLinks.$inferSelect;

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
});

export const insertDocumentSignatureSchema = createInsertSchema(documentSignatures).omit({
  id: true,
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
});

export const insertPaymentReminderRuleSchema = createInsertSchema(paymentReminderRules).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPaymentReminderRule = z.infer<typeof insertPaymentReminderRuleSchema>;
export type PaymentReminderRule = typeof paymentReminderRules.$inferSelect;

export const paymentReminderLogs = pgTable("payment_reminder_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  invoiceId: varchar("invoice_id").references(() => invoices.id).notNull(),
  ruleId: varchar("rule_id").references(() => paymentReminderRules.id),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
  method: text("method").notNull(), // 'email' or 'whatsapp'
  status: reminderStatusEnum("status").notNull(),
  recipientEmail: text("recipient_email"),
  recipientPhone: text("recipient_phone"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPaymentReminderLogSchema = createInsertSchema(paymentReminderLogs).omit({
  id: true,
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
});

export const insertClientPortalUserSchema = createInsertSchema(clientPortalUsers).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertClientPortalUser = z.infer<typeof insertClientPortalUserSchema>;
export type ClientPortalUser = typeof clientPortalUsers.$inferSelect;

export const clientPortalSessions = pgTable("client_portal_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  portalUserId: varchar("portal_user_id").references(() => clientPortalUsers.id, { onDelete: "cascade" }).notNull(),
  refreshTokenHash: text("refresh_token_hash").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  userAgent: text("user_agent"),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertClientPortalSessionSchema = createInsertSchema(clientPortalSessions).omit({
  id: true,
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
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

export const timeEntries = pgTable("time_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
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
});

export const insertTimeEntrySchema = createInsertSchema(timeEntries).omit({
  id: true,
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

export const subscriptionPlans = pgTable("subscription_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  stripePriceId: text("stripe_price_id").notNull().unique(),
  stripeProductId: text("stripe_product_id").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("USD").notNull(),
  interval: planIntervalEnum("interval").notNull(),
  trialDays: integer("trial_days").default(15).notNull(),
  features: text("features"), // JSON array of features
  isActive: boolean("is_active").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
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
