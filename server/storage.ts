import { eq, desc, asc, and, or, gte, lte, sql, inArray, isNotNull, notInArray } from "drizzle-orm";
import { db } from "./db";
import * as schema from "@shared/schema";
import type {
  Tenant, InsertTenant,
  User, InsertUser,
  Client, InsertClient,
  Item, InsertItem,
  Invoice, InsertInvoice,
  InvoiceItem, InsertInvoiceItem,
  Estimate, InsertEstimate,
  EstimateItem, InsertEstimateItem,
  Payment, InsertPayment,
  Expense, InsertExpense,
  RecurringExpense, InsertRecurringExpense,
  RecurringInvoice, InsertRecurringInvoice,
  RecurringInvoiceItem, InsertRecurringInvoiceItem,
  CreditNote, InsertCreditNote,
  CreditNoteItem, InsertCreditNoteItem,
  CreditApplication, InsertCreditApplication,
  Integration, InsertIntegration,
  IntegrationEvent, InsertIntegrationEvent,
  DeliveryNote, InsertDeliveryNote,
  DeliveryNoteItem, InsertDeliveryNoteItem,
  DeliveryProof, InsertDeliveryProof,
  DeliveryEvent, InsertDeliveryEvent,
  DeliveryQrCode, InsertDeliveryQrCode,
  PaginatedResponse,
  UserPreference, InsertUserPreference,
  SavedView, InsertSavedView,
  SmartFilter, InsertSmartFilter,
  RoleAssignment, InsertRoleAssignment,
  AuditLog, InsertAuditLog,
  CompanySettings, UpdateCompanySettings,
  DocumentTemplate, InsertDocumentTemplate, UpdateDocumentTemplate,
  PaymentReminderRule, InsertPaymentReminderRule,
  PaymentReminderLog, InsertPaymentReminderLog,
  ExpenseCategory, InsertExpenseCategory,
  MileageEntry, InsertMileageEntry,
  ExpenseApproval, InsertExpenseApproval,
  ExpenseApprovalRule, InsertExpenseApprovalRule,
  TenantSubscription, InsertTenantSubscription
} from "@shared/schema";
import type { PaginationQuery } from "./services/pagination";
import type { RLSContext } from "./rls-context";
import { requireTenant } from "./rls-context";

export interface IStorage {
  // Tenant operations (Super Admin only - no tenant isolation needed)
  getAllTenants(): Promise<Tenant[]>;
  getTenant(id: string): Promise<Tenant | undefined>;
  getTenantBySubdomain(subdomain: string): Promise<Tenant | undefined>;
  createTenant(tenant: InsertTenant): Promise<Tenant>;
  updateTenant(id: string, tenant: Partial<InsertTenant>): Promise<Tenant | undefined>;
  deleteTenant(id: string): Promise<boolean>;

  // User operations - Tenant-scoped CRUD (require ctx with tenant)
  getAllUsers(ctx: RLSContext): Promise<User[]>;
  getUser(ctx: RLSContext, id: string): Promise<User | undefined>;
  updateUser(ctx: RLSContext, id: string, user: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(ctx: RLSContext, id: string): Promise<boolean>;
  getUserByUsername(ctx: RLSContext, username: string): Promise<User | undefined>;
  
  // User operations - Auth/Provisioning helpers (no tenant validation)
  getUserForLogin(email: string): Promise<User | undefined>;
  getUserForOAuth(googleId: string): Promise<User | undefined>;
  getUserById(id: string): Promise<User | undefined>; // Get current user by ID (no tenant filter) - used for /api/auth/me
  updateUserById(id: string, user: Partial<InsertUser>): Promise<User | undefined>; // Update current user (no tenant filter) - used for /api/profile
  createUserForProvisioning(user: InsertUser): Promise<User>; // Used during signup/invitation before tenant context exists
  getUserByUsernameGlobal(username: string): Promise<User | undefined>; // Used during signup validation
  getUserByEmailGlobal(email: string): Promise<User | undefined>; // Used during signup validation

  // Clients - Tenant-scoped CRUD
  getAllClients(ctx: RLSContext): Promise<Client[]>;
  getClient(ctx: RLSContext, id: string): Promise<Client | undefined>;
  createClient(ctx: RLSContext, client: InsertClient): Promise<Client>;
  updateClient(ctx: RLSContext, id: string, client: Partial<InsertClient>): Promise<Client | undefined>;
  deleteClient(ctx: RLSContext, id: string): Promise<boolean>;
  bulkInsertClients(ctx: RLSContext, clientsData: InsertClient[]): Promise<Client[]>;
  getClientStats(ctx: RLSContext): Promise<{
    total: number;
    withInvoices: number;
    totalRevenue: string;
    averageRevenue: string;
  }>;
  getClientLedger(ctx: RLSContext, clientId: string): Promise<{
    client: Client;
    totalInvoiced: string;
    totalPaid: string;
    outstandingBalance: string;
    invoices: Array<Invoice & { paymentHistory: Payment[] }>;
  }>;
  getPartialPayments(ctx: RLSContext): Promise<Array<Invoice & { clientName: string }>>;

  // Items - Tenant-scoped CRUD
  getAllItems(ctx: RLSContext): Promise<Item[]>;
  getItem(ctx: RLSContext, id: string): Promise<Item | undefined>;
  createItem(ctx: RLSContext, item: InsertItem): Promise<Item>;
  updateItem(ctx: RLSContext, id: string, item: Partial<InsertItem>): Promise<Item | undefined>;
  deleteItem(ctx: RLSContext, id: string): Promise<boolean>;
  bulkInsertItems(ctx: RLSContext, itemsData: InsertItem[]): Promise<Item[]>;
  getItemStats(ctx: RLSContext): Promise<{
    total: number;
    totalValue: string;
    averagePrice: string;
    mostUsed: Array<{ itemId: string; itemName: string; usageCount: number }>;
  }>;

  // Invoices - Tenant-scoped CRUD
  getAllInvoices(ctx: RLSContext): Promise<Invoice[]>;
  getInvoice(ctx: RLSContext, id: string): Promise<Invoice | undefined>;
  getInvoiceWithItems(ctx: RLSContext, id: string): Promise<{ invoice: Invoice; items: InvoiceItem[]; client: Client | null } | undefined>;
  createInvoice(ctx: RLSContext, invoice: InsertInvoice, items: InsertInvoiceItem[]): Promise<Invoice>;
  updateInvoice(ctx: RLSContext, id: string, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined>;
  updateInvoiceStatus(ctx: RLSContext, id: string, status: string, amountPaid: string, amountDue: string): Promise<void>;
  updateInvoicePaymentStatus(ctx: RLSContext, invoiceId: string): Promise<void>;
  deleteInvoice(ctx: RLSContext, id: string): Promise<boolean>;
  getInvoicesByClient(ctx: RLSContext, clientId: string): Promise<Invoice[]>;
  getInvoiceStats(ctx: RLSContext): Promise<{
    total: number;
    paid: number;
    overdue: number;
    draft: number;
    totalRevenue: string;
  }>;

  // Estimates - Tenant-scoped CRUD
  getAllEstimates(ctx: RLSContext): Promise<Estimate[]>;
  getEstimate(ctx: RLSContext, id: string): Promise<Estimate | undefined>;
  getEstimateWithItems(ctx: RLSContext, id: string): Promise<{ estimate: Estimate; items: EstimateItem[]; client: Client | null } | undefined>;
  createEstimate(ctx: RLSContext, estimate: InsertEstimate, items: InsertEstimateItem[]): Promise<Estimate>;
  updateEstimate(ctx: RLSContext, id: string, estimate: Partial<InsertEstimate>): Promise<Estimate | undefined>;
  deleteEstimate(ctx: RLSContext, id: string): Promise<boolean>;
  convertEstimateToInvoice(ctx: RLSContext, estimateId: string, invoiceData: InsertInvoice, invoiceItems: InsertInvoiceItem[]): Promise<Invoice>;
  getEstimateStats(ctx: RLSContext): Promise<{
    total: number;
    draft: number;
    sent: number;
    accepted: number;
    rejected: number;
    converted: number;
    totalValue: string;
  }>;
  getEstimateItems(ctx: RLSContext, estimateId: string): Promise<EstimateItem[]>;
  deleteEstimateItems(ctx: RLSContext, estimateId: string): Promise<void>;
  createEstimateItem(ctx: RLSContext, item: InsertEstimateItem & { estimateId: string }): Promise<EstimateItem>;

  // Estimate Versioning
  getEstimateVersions(ctx: RLSContext, estimateId: string): Promise<any[]>;
  getEstimateVersion(ctx: RLSContext, versionId: string): Promise<any | undefined>;
  getEstimateVersionByNumber(ctx: RLSContext, estimateId: string, versionNumber: number): Promise<any | undefined>;
  createEstimateVersion(ctx: RLSContext, version: any): Promise<any>;

  // Estimate Templates
  getEstimateTemplates(ctx: RLSContext): Promise<any[]>;
  getEstimateTemplate(ctx: RLSContext, id: string): Promise<any | undefined>;
  createEstimateTemplate(ctx: RLSContext, template: any): Promise<any>;
  updateEstimateTemplate(ctx: RLSContext, id: string, template: any): Promise<any | undefined>;
  deleteEstimateTemplate(ctx: RLSContext, id: string): Promise<boolean>;
  incrementTemplateUsage(ctx: RLSContext, id: string): Promise<void>;

  // Estimate Expiry Settings
  getEstimateExpirySettings(ctx: RLSContext): Promise<any | undefined>;
  upsertEstimateExpirySettings(ctx: RLSContext, settings: any): Promise<any>;
  getExpiringEstimates(ctx: RLSContext, daysBeforeExpiry: number): Promise<any[]>;
  markEstimateExpiryNotificationSent(ctx: RLSContext, estimateId: string): Promise<void>;
  createEstimateExpiryNotification(ctx: RLSContext, notification: any): Promise<any>;

  // Payments - Tenant-scoped CRUD
  getAllPayments(ctx: RLSContext): Promise<Payment[]>;
  getPayment(ctx: RLSContext, id: string): Promise<Payment | undefined>;
  getPaymentsByInvoice(ctx: RLSContext, invoiceId: string): Promise<Payment[]>;
  createPayment(ctx: RLSContext, payment: InsertPayment): Promise<Payment>;
  deletePayment(ctx: RLSContext, id: string): Promise<boolean>;
  getPaymentStats(ctx: RLSContext): Promise<{
    total: number;
    totalAmount: string;
    byMethod: Record<string, { count: number; amount: string }>;
  }>;

  createPaymentLink(ctx: RLSContext, link: any): Promise<any>;
  getPaymentLinksByInvoice(ctx: RLSContext, invoiceId: string): Promise<any[]>;
  getAllPaymentLinks(ctx?: RLSContext): Promise<any[]>;
  updatePaymentLinkStatus(id: string, status: string): Promise<any>;

  // Refunds - Tenant-scoped CRUD
  getAllRefunds(ctx: RLSContext): Promise<any[]>;
  getRefund(ctx: RLSContext, id: string): Promise<any | undefined>;
  getRefundsByPayment(ctx: RLSContext, paymentId: string): Promise<any[]>;
  getRefundsByInvoice(ctx: RLSContext, invoiceId: string): Promise<any[]>;
  createRefund(ctx: RLSContext, refund: any): Promise<any>;
  updateRefund(ctx: RLSContext, id: string, refund: Partial<any>): Promise<any | undefined>;
  processRefund(ctx: RLSContext, id: string, userId: string): Promise<any>;

  getAllExpenses(ctx: RLSContext): Promise<Expense[]>;
  getExpense(ctx: RLSContext, id: string): Promise<Expense | undefined>;
  createExpense(ctx: RLSContext, expense: InsertExpense): Promise<Expense>;
  updateExpense(ctx: RLSContext, id: string, expense: Partial<InsertExpense>): Promise<Expense | undefined>;
  deleteExpense(ctx: RLSContext, id: string): Promise<boolean>;
  getExpenseStats(ctx: RLSContext): Promise<{ total: number; totalAmount: string }>;
  
  // Expense Categories - Custom categorization with reporting
  getAllExpenseCategories(ctx: RLSContext): Promise<ExpenseCategory[]>;
  getExpenseCategory(ctx: RLSContext, id: string): Promise<ExpenseCategory | undefined>;
  createExpenseCategory(ctx: RLSContext, category: InsertExpenseCategory): Promise<ExpenseCategory>;
  updateExpenseCategory(ctx: RLSContext, id: string, category: Partial<InsertExpenseCategory>): Promise<ExpenseCategory | undefined>;
  deleteExpenseCategory(ctx: RLSContext, id: string): Promise<boolean>;
  getExpenseCategoryStats(ctx: RLSContext): Promise<Array<{ categoryId: string; categoryName: string; totalAmount: string; count: number; budgetLimit: string | null }>>;
  
  // Mileage Tracking - Travel expenses with distance calculation
  getAllMileageEntries(ctx: RLSContext): Promise<MileageEntry[]>;
  getMileageEntry(ctx: RLSContext, id: string): Promise<MileageEntry | undefined>;
  createMileageEntry(ctx: RLSContext, entry: InsertMileageEntry): Promise<MileageEntry>;
  updateMileageEntry(ctx: RLSContext, id: string, entry: Partial<InsertMileageEntry>): Promise<MileageEntry | undefined>;
  deleteMileageEntry(ctx: RLSContext, id: string): Promise<boolean>;
  getMileageStats(ctx: RLSContext): Promise<{ totalDistance: string; totalAmount: string; count: number }>;
  
  // Expense Approvals - Multi-level approval workflow
  getExpenseApprovals(ctx: RLSContext, expenseId: string): Promise<ExpenseApproval[]>;
  createExpenseApproval(ctx: RLSContext, approval: InsertExpenseApproval): Promise<ExpenseApproval>;
  updateExpenseApproval(ctx: RLSContext, id: string, approval: Partial<InsertExpenseApproval>): Promise<ExpenseApproval | undefined>;
  getPendingApprovals(ctx: RLSContext, approverId: string): Promise<Array<{ expense: Expense; approval: ExpenseApproval }>>;
  submitExpenseForApproval(ctx: RLSContext, expenseId: string, submitterId: string): Promise<Expense>;
  approveExpense(ctx: RLSContext, expenseId: string, approverId: string, comments?: string): Promise<ExpenseApproval>;
  rejectExpense(ctx: RLSContext, expenseId: string, approverId: string, comments: string): Promise<ExpenseApproval>;
  
  // Expense Approval Rules - Configuration for approval workflow
  getAllExpenseApprovalRules(ctx: RLSContext): Promise<ExpenseApprovalRule[]>;
  getExpenseApprovalRule(ctx: RLSContext, id: string): Promise<ExpenseApprovalRule | undefined>;
  createExpenseApprovalRule(ctx: RLSContext, rule: InsertExpenseApprovalRule): Promise<ExpenseApprovalRule>;
  updateExpenseApprovalRule(ctx: RLSContext, id: string, rule: Partial<InsertExpenseApprovalRule>): Promise<ExpenseApprovalRule | undefined>;
  deleteExpenseApprovalRule(ctx: RLSContext, id: string): Promise<boolean>;
  
  // Recurring Expenses - Enhanced operations
  getDueRecurringExpenses(ctx: RLSContext): Promise<RecurringExpense[]>;
  processRecurringExpense(ctx: RLSContext, recurringExpenseId: string): Promise<Expense>;

  getAllRecurringInvoices(ctx: RLSContext): Promise<RecurringInvoice[]>;
  getRecurringInvoice(ctx: RLSContext, id: string): Promise<RecurringInvoice | undefined>;
  getRecurringInvoiceWithItems(ctx: RLSContext, id: string): Promise<{ recurringInvoice: RecurringInvoice; items: RecurringInvoiceItem[] } | undefined>;
  createRecurringInvoice(ctx: RLSContext, recurringInvoice: InsertRecurringInvoice, items: Omit<InsertRecurringInvoiceItem, 'recurringInvoiceId'>[]): Promise<RecurringInvoice>;
  updateRecurringInvoice(ctx: RLSContext, id: string, recurringInvoice: Partial<InsertRecurringInvoice>): Promise<RecurringInvoice | undefined>;
  deleteRecurringInvoice(ctx: RLSContext, id: string): Promise<boolean>;
  getRecurringInvoiceStats(ctx: RLSContext): Promise<{
    total: number;
    active: number;
    paused: number;
    totalValue: string;
    byFrequency: Record<string, number>;
  }>;
  
  // Recurring Invoice Enhanced Operations
  pauseRecurringInvoice(ctx: RLSContext, id: string, reason?: string): Promise<RecurringInvoice | undefined>;
  resumeRecurringInvoice(ctx: RLSContext, id: string): Promise<RecurringInvoice | undefined>;
  skipNextInvoice(ctx: RLSContext, id: string): Promise<RecurringInvoice | undefined>;
  getDueRecurringInvoices(ctx: RLSContext): Promise<RecurringInvoice[]>;
  processRecurringInvoice(ctx: RLSContext, recurringInvoiceId: string, prorationAmount?: string): Promise<Invoice>;
  calculateProration(ctx: RLSContext, id: string, newTotal: string): Promise<{ proratedAmount: string; daysRemaining: number; totalDays: number }>;
  updateRecurringInvoicePaymentMethod(ctx: RLSContext, id: string, paymentMethodId: string): Promise<RecurringInvoice | undefined>;
  recordAutoPaymentAttempt(ctx: RLSContext, id: string, success: boolean, failureReason?: string): Promise<RecurringInvoice | undefined>;
  getRecurringInvoicesForAutoPayment(ctx: RLSContext): Promise<RecurringInvoice[]>;

  getAllDeliveryNotes(ctx: RLSContext): Promise<DeliveryNote[]>;
  getDeliveryNote(ctx: RLSContext, id: string): Promise<DeliveryNote | undefined>;
  getDeliveryNoteWithItems(ctx: RLSContext, id: string): Promise<{ deliveryNote: DeliveryNote; items: DeliveryNoteItem[] } | undefined>;
  createDeliveryNote(ctx: RLSContext, deliveryNote: InsertDeliveryNote, items: InsertDeliveryNoteItem[]): Promise<DeliveryNote>;
  updateDeliveryNote(ctx: RLSContext, id: string, deliveryNote: Partial<InsertDeliveryNote>): Promise<DeliveryNote | undefined>;
  updateDeliveryNoteWithItems(ctx: RLSContext, id: string, deliveryNote: Partial<InsertDeliveryNote>, items: InsertDeliveryNoteItem[]): Promise<DeliveryNote>;
  deleteDeliveryNote(ctx: RLSContext, id: string): Promise<boolean>;
  getDeliveryNotesByClient(ctx: RLSContext, clientId: string): Promise<DeliveryNote[]>;
  getDeliveryNoteStats(ctx: RLSContext): Promise<{
    total: number;
    pending: number;
    inTransit: number;
    delivered: number;
    failed: number;
  }>;

  createDeliveryProof(ctx: RLSContext, proof: InsertDeliveryProof): Promise<DeliveryProof>;
  getDeliveryProofs(ctx: RLSContext, deliveryNoteId: string): Promise<DeliveryProof[]>;
  deleteDeliveryProof(ctx: RLSContext, id: string): Promise<boolean>;

  createDeliveryEvent(ctx: RLSContext, event: InsertDeliveryEvent): Promise<DeliveryEvent>;
  getDeliveryEvents(ctx: RLSContext, deliveryNoteId: string): Promise<DeliveryEvent[]>;
  getDeliveryEventTimeline(ctx: RLSContext, deliveryNoteId: string): Promise<DeliveryEvent[]>;

  createDeliveryQrCode(ctx: RLSContext, qrCode: InsertDeliveryQrCode): Promise<DeliveryQrCode>;
  getDeliveryQrCode(ctx: RLSContext, deliveryNoteId: string): Promise<DeliveryQrCode | undefined>;
  getDeliveryQrCodeByToken(ctx: RLSContext, qrData: string): Promise<DeliveryQrCode | undefined>;
  validateDeliveryQrCode(ctx: RLSContext, qrData: string): Promise<{ valid: boolean; deliveryNoteId?: string }>;

  // Delivery Note Enhanced Operations
  saveDeliverySignature(ctx: RLSContext, id: string, signatureData: { signatureUrl: string; signerName: string; signedAt: Date }): Promise<DeliveryNote | undefined>;
  getPartialDeliveries(ctx: RLSContext, sourceOrderId: string): Promise<DeliveryNote[]>;
  createPartialDelivery(ctx: RLSContext, parentDeliveryId: string, items: InsertDeliveryNoteItem[]): Promise<DeliveryNote>;
  getDeliveryFulfillmentStatus(ctx: RLSContext, sourceOrderItemId: string): Promise<{ totalOrdered: string; totalDelivered: string; pending: string; deliveries: DeliveryNote[] }>;
  
  // Delivery Routes
  createDeliveryRoute(ctx: RLSContext, route: schema.InsertDeliveryRoute): Promise<schema.DeliveryRoute>;
  getDeliveryRoute(ctx: RLSContext, id: string): Promise<schema.DeliveryRoute | undefined>;
  getAllDeliveryRoutes(ctx: RLSContext): Promise<schema.DeliveryRoute[]>;
  getDeliveryRoutesByDate(ctx: RLSContext, date: Date): Promise<schema.DeliveryRoute[]>;
  updateDeliveryRoute(ctx: RLSContext, id: string, route: Partial<schema.InsertDeliveryRoute>): Promise<schema.DeliveryRoute | undefined>;
  deleteDeliveryRoute(ctx: RLSContext, id: string): Promise<boolean>;
  addDeliveriesToRoute(ctx: RLSContext, routeId: string, deliveryNoteIds: string[]): Promise<DeliveryNote[]>;
  optimizeRoute(ctx: RLSContext, routeId: string): Promise<{ route: schema.DeliveryRoute; stops: DeliveryNote[] }>;
  getDeliveriesForRouteOptimization(ctx: RLSContext, date: Date, driverId?: string): Promise<DeliveryNote[]>;
  
  // Barcode Scanning
  recordBarcodeScan(ctx: RLSContext, scan: schema.InsertBarcodeScanEvent): Promise<schema.BarcodeScanEvent>;
  getBarcodeScansByDeliveryNote(ctx: RLSContext, deliveryNoteId: string): Promise<schema.BarcodeScanEvent[]>;
  getItemByBarcode(ctx: RLSContext, barcode: string): Promise<Item | undefined>;
  
  // Fulfillment History
  recordFulfillment(ctx: RLSContext, fulfillment: schema.InsertFulfillmentHistory): Promise<schema.FulfillmentHistory>;
  getFulfillmentHistory(ctx: RLSContext, sourceOrderItemId: string): Promise<schema.FulfillmentHistory[]>;

  // Credit Notes - Tenant-scoped CRUD
  getAllCreditNotes(ctx: RLSContext): Promise<CreditNote[]>;
  getCreditNote(ctx: RLSContext, id: string): Promise<CreditNote | undefined>;
  getCreditNoteWithItems(ctx: RLSContext, id: string): Promise<{ creditNote: CreditNote; items: CreditNoteItem[]; client: Client | null } | undefined>;
  createCreditNote(ctx: RLSContext, creditNote: InsertCreditNote, items: InsertCreditNoteItem[]): Promise<CreditNote>;
  updateCreditNote(ctx: RLSContext, id: string, creditNote: Partial<InsertCreditNote>): Promise<CreditNote | undefined>;
  deleteCreditNote(ctx: RLSContext, id: string): Promise<boolean>;
  getCreditNotesByClient(ctx: RLSContext, clientId: string): Promise<CreditNote[]>;
  getCreditNoteStats(ctx: RLSContext): Promise<{
    total: number;
    draft: number;
    issued: number;
    applied: number;
    cancelled: number;
    totalValue: string;
  }>;
  
  // Credit Note Enhanced Operations
  getAvailableCredits(ctx: RLSContext, clientId?: string): Promise<CreditNote[]>;
  getClientCreditBalance(ctx: RLSContext, clientId: string): Promise<{ available: string; applied: string; expired: string; total: string }>;
  getAllClientCreditBalances(ctx: RLSContext): Promise<Array<{ clientId: string; clientName: string; available: string; creditCount: number }>>;
  applyCreditToInvoice(ctx: RLSContext, creditNoteId: string, invoiceId: string, amount: string, appliedBy?: string): Promise<CreditApplication>;
  autoApplyCreditsToInvoice(ctx: RLSContext, invoiceId: string): Promise<CreditApplication[]>;
  getCreditApplications(ctx: RLSContext, creditNoteId: string): Promise<CreditApplication[]>;
  getCreditApplicationsForInvoice(ctx: RLSContext, invoiceId: string): Promise<CreditApplication[]>;
  reverseCreditApplication(ctx: RLSContext, applicationId: string, reason: string, reversedBy?: string): Promise<CreditApplication | undefined>;
  getExpiringCredits(ctx: RLSContext, days: number): Promise<CreditNote[]>;
  processExpiredCredits(ctx: RLSContext): Promise<number>;

  // Analytics - Tenant-scoped
  getRevenueByClient(ctx: RLSContext): Promise<Array<{ clientId: string; clientName: string; revenue: string }>>;
  getExpensesByCategory(ctx: RLSContext): Promise<Array<{ category: string; totalAmount: string }>>;

  getAllIntegrations(ctx: RLSContext): Promise<Integration[]>;
  getIntegration(ctx: RLSContext, id: string): Promise<Integration | undefined>;
  getIntegrationByProvider(ctx: RLSContext, provider: string): Promise<Integration | undefined>;
  createIntegration(ctx: RLSContext, integration: InsertIntegration): Promise<Integration>;
  updateIntegration(ctx: RLSContext, id: string, integration: Partial<InsertIntegration>): Promise<Integration | undefined>;
  deleteIntegration(ctx: RLSContext, id: string): Promise<boolean>;
  
  logIntegrationEvent(ctx: RLSContext, event: InsertIntegrationEvent): Promise<IntegrationEvent>;
  getIntegrationEvents(ctx: RLSContext, integrationId: string): Promise<IntegrationEvent[]>;

  // Advanced List Management - Paginated Queries
  getInvoicesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Invoice>>;
  getEstimatesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Estimate>>;
  getDeliveryNotesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<DeliveryNote>>;
  getPaymentsPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Payment>>;
  getRecurringInvoicesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<RecurringInvoice>>;
  getItemsPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Item>>;
  getExpensesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Expense>>;
  getClientsPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Client>>;

  // User Preferences & Settings
  getUserPreference(ctx: RLSContext, userId: string): Promise<UserPreference | undefined>;
  createUserPreference(ctx: RLSContext, pref: InsertUserPreference): Promise<UserPreference>;
  updateUserPreference(ctx: RLSContext, userId: string, pref: Partial<InsertUserPreference>): Promise<UserPreference | undefined>;

  // Saved Views
  getSavedViews(ctx: RLSContext, userId: string, module: string): Promise<SavedView[]>;
  getSavedView(ctx: RLSContext, id: string): Promise<SavedView | undefined>;
  createSavedView(ctx: RLSContext, view: InsertSavedView): Promise<SavedView>;
  updateSavedView(ctx: RLSContext, id: string, view: Partial<InsertSavedView>): Promise<SavedView | undefined>;
  deleteSavedView(ctx: RLSContext, id: string): Promise<boolean>;

  // Smart Filters
  getSmartFilters(module: string): Promise<SmartFilter[]>;
  createSmartFilter(filter: InsertSmartFilter): Promise<SmartFilter>;
  
  // Role Assignments
  getUserRoles(userId: string): Promise<RoleAssignment[]>;
  createRoleAssignment(assignment: InsertRoleAssignment): Promise<RoleAssignment>;
  deleteRoleAssignment(id: string): Promise<boolean>;
  
  // Team Invitations
  getAllTeamInvitations(): Promise<schema.TeamInvitation[]>;
  getTeamInvitation(id: string): Promise<schema.TeamInvitation | undefined>;
  getTeamInvitationByToken(token: string): Promise<schema.TeamInvitation | undefined>;
  getTeamInvitationByEmail(email: string): Promise<schema.TeamInvitation | undefined>;
  createTeamInvitation(invitation: schema.InsertTeamInvitation): Promise<schema.TeamInvitation>;
  updateTeamInvitation(id: string, invitation: Partial<schema.InsertTeamInvitation>): Promise<schema.TeamInvitation | undefined>;
  deleteTeamInvitation(id: string): Promise<boolean>;
  acceptTeamInvitation(token: string, userId: string): Promise<schema.TeamInvitation | undefined>;
  
  // Audit Log
  logAudit(log: InsertAuditLog): Promise<AuditLog>;
  getAuditLogs(userId?: string, module?: string, limit?: number): Promise<AuditLog[]>;
  
  // Company Settings
  getCompanySettings(ctx: RLSContext): Promise<CompanySettings | undefined>;
  updateCompanySettings(ctx: RLSContext, settings: UpdateCompanySettings): Promise<CompanySettings>;

  // Document Templates
  getAllDocumentTemplates(ctx: RLSContext, type?: "invoice" | "estimate"): Promise<DocumentTemplate[]>;
  getDocumentTemplate(ctx: RLSContext, id: string): Promise<DocumentTemplate | undefined>;
  getDefaultDocumentTemplate(ctx: RLSContext, type: "invoice" | "estimate"): Promise<DocumentTemplate | undefined>;
  createDocumentTemplate(ctx: RLSContext, template: InsertDocumentTemplate): Promise<DocumentTemplate>;
  updateDocumentTemplate(ctx: RLSContext, id: string, template: Partial<InsertDocumentTemplate>): Promise<DocumentTemplate | undefined>;
  deleteDocumentTemplate(ctx: RLSContext, id: string): Promise<boolean>;
  setDefaultDocumentTemplate(ctx: RLSContext, id: string, type: "invoice" | "estimate"): Promise<void>;

  // Payment Reminder Rules
  getAllPaymentReminderRules(ctx: RLSContext): Promise<PaymentReminderRule[]>;
  getPaymentReminderRule(ctx: RLSContext, id: string): Promise<PaymentReminderRule | undefined>;
  createPaymentReminderRule(ctx: RLSContext, rule: InsertPaymentReminderRule): Promise<PaymentReminderRule>;
  updatePaymentReminderRule(ctx: RLSContext, id: string, rule: Partial<InsertPaymentReminderRule>): Promise<PaymentReminderRule | undefined>;
  deletePaymentReminderRule(ctx: RLSContext, id: string): Promise<boolean>;
  
  // Payment Reminder Logs
  createPaymentReminderLog(ctx: RLSContext, log: InsertPaymentReminderLog): Promise<PaymentReminderLog>;
  getPaymentReminderLogsByInvoice(ctx: RLSContext, invoiceId: string): Promise<PaymentReminderLog[]>;

  // Bulk Operations
  bulkDeleteInvoices(ctx: RLSContext, ids: string[]): Promise<number>;
  bulkDeleteEstimates(ctx: RLSContext, ids: string[]): Promise<number>;
  bulkDeletePayments(ctx: RLSContext, ids: string[]): Promise<number>;
  bulkDeleteRecurringInvoices(ctx: RLSContext, ids: string[]): Promise<number>;
  bulkDeleteDeliveryNotes(ctx: RLSContext, ids: string[]): Promise<number>;
  bulkDeleteExpenses(ctx: RLSContext, ids: string[]): Promise<number>;

  // Webhook Management
  getAllWebhookSubscriptions(ctx: RLSContext): Promise<any[]>;
  getWebhookSubscription(ctx: RLSContext, id: string): Promise<any | undefined>;
  createWebhookSubscription(ctx: RLSContext, subscription: any): Promise<any>;
  updateWebhookSubscription(ctx: RLSContext, id: string, subscription: any): Promise<any | undefined>;
  deleteWebhookSubscription(ctx: RLSContext, id: string): Promise<boolean>;
  createWebhookLog(ctx: RLSContext, log: any): Promise<any>;
  getWebhookLogs(ctx: RLSContext, subscriptionId: string): Promise<any[]>;

  // Short Links
  createShortLink(ctx: RLSContext, link: any): Promise<any>;
  getShortLinkByToken(ctx: RLSContext, token: string): Promise<any | undefined>;
  incrementShortLinkAccess(ctx: RLSContext, id: string): Promise<void>;

  // Document Send Logs
  logDocumentSend(log: any): Promise<any>;
  getDocumentSendLogs(documentId: string): Promise<any[]>;

  // Advanced Analytics
  getRevenueHeatmap(ctx: RLSContext, period: 'daily' | 'weekly' | 'monthly', startDate?: string, endDate?: string): Promise<Array<{ date: string; revenue: string; count: number }>>;
  getSalesByProduct(ctx: RLSContext): Promise<Array<{ itemId: string; itemName: string; quantity: number; revenue: string }>>;
  getAgingReport(ctx: RLSContext): Promise<Array<{ invoiceId: string; clientName: string; invoiceNumber: string; dueDate: string; amountDue: string; daysOverdue: number }>>;
  getProfitMarginAnalytics(ctx: RLSContext): Promise<Array<{ invoiceId: string; invoiceNumber: string; clientName: string; revenue: string; costs: string; profit: string; margin: number }>>;

  // Customer Portal
  createPortalUser(ctx: RLSContext, user: schema.InsertClientPortalUser): Promise<schema.ClientPortalUser>;
  getPortalUserByEmail(ctx: RLSContext, email: string): Promise<schema.ClientPortalUser | undefined>;
  getPortalUserByToken(token: string): Promise<schema.ClientPortalUser | undefined>; // Tenant-neutral for magic link auth
  getPortalUserByClientId(ctx: RLSContext, clientId: string): Promise<schema.ClientPortalUser | undefined>;
  updatePortalUser(ctx: RLSContext, id: string, user: Partial<schema.InsertClientPortalUser>): Promise<schema.ClientPortalUser | undefined>;
  enableClientPortal(ctx: RLSContext, clientId: string, email: string): Promise<schema.ClientPortalUser>;
  disableClientPortal(ctx: RLSContext, clientId: string): Promise<boolean>;
  
  createPortalSession(ctx: RLSContext, session: schema.InsertClientPortalSession): Promise<schema.ClientPortalSession>;
  getPortalSession(ctx: RLSContext, id: string): Promise<schema.ClientPortalSession | undefined>;
  deletePortalSession(ctx: RLSContext, id: string): Promise<boolean>;
  deletePortalSessionsByUser(ctx: RLSContext, userId: string): Promise<number>;
  
  getPortalInvoicesByClient(ctx: RLSContext, clientId: string): Promise<Invoice[]>;
  getPortalEstimatesByClient(ctx: RLSContext, clientId: string): Promise<schema.Estimate[]>;
  getPortalPaymentsByClient(ctx: RLSContext, clientId: string): Promise<Payment[]>;
  approveEstimate(ctx: RLSContext, estimateId: string, clientId: string): Promise<schema.Estimate | undefined>;
  declineEstimate(ctx: RLSContext, estimateId: string, clientId: string): Promise<schema.Estimate | undefined>;

  // Projects & Time Tracking
  getAllProjects(ctx: RLSContext): Promise<schema.Project[]>;
  getProject(ctx: RLSContext, id: string): Promise<schema.Project | undefined>;
  getProjectWithClient(ctx: RLSContext, id: string): Promise<{ project: schema.Project; client: Client | null } | undefined>;
  createProject(ctx: RLSContext, project: schema.InsertProject): Promise<schema.Project>;
  updateProject(ctx: RLSContext, id: string, project: Partial<schema.InsertProject>): Promise<schema.Project | undefined>;
  deleteProject(ctx: RLSContext, id: string): Promise<boolean>;
  getProjectsByClient(ctx: RLSContext, clientId: string): Promise<schema.Project[]>;
  getProjectStats(ctx: RLSContext, projectId: string): Promise<{
    totalHours: string;
    billableHours: string;
    unbilledHours: string;
    totalCost: string;
  }>;

  getAllTimeEntries(ctx: RLSContext): Promise<schema.TimeEntry[]>;
  getTimeEntry(ctx: RLSContext, id: string): Promise<schema.TimeEntry | undefined>;
  getTimeEntriesByProject(ctx: RLSContext, projectId: string): Promise<schema.TimeEntry[]>;
  getTimeEntriesByUser(ctx: RLSContext, userId: string): Promise<schema.TimeEntry[]>;
  getUnbilledTimeEntries(ctx: RLSContext, projectId?: string): Promise<schema.TimeEntry[]>;
  createTimeEntry(ctx: RLSContext, timeEntry: schema.InsertTimeEntry): Promise<schema.TimeEntry>;
  updateTimeEntry(ctx: RLSContext, id: string, timeEntry: Partial<schema.InsertTimeEntry>): Promise<schema.TimeEntry | undefined>;
  deleteTimeEntry(ctx: RLSContext, id: string): Promise<boolean>;
  markTimeEntriesAsBilled(ctx: RLSContext, timeEntryIds: string[], invoiceId: string): Promise<boolean>;

  // In-App Notifications
  getUserNotifications(ctx: RLSContext, userId: string, limit?: number): Promise<schema.Notification[]>;
  getUnreadNotificationCount(ctx: RLSContext, userId: string): Promise<number>;
  createNotification(ctx: RLSContext, notification: schema.InsertNotification): Promise<schema.Notification>;
  markNotificationAsRead(ctx: RLSContext, id: string, userId: string): Promise<schema.Notification | undefined>;
  markAllNotificationsAsRead(ctx: RLSContext, userId: string): Promise<number>;
  deleteNotification(ctx: RLSContext, id: string, userId: string): Promise<boolean>;
  createDueDateNotifications(ctx: RLSContext): Promise<number>;

  // ========== SUPER ADMIN CONTROL PANEL ==========
  
  // Enquiries/Leads Management
  getAllEnquiries(): Promise<schema.Enquiry[]>;
  getEnquiry(id: string): Promise<schema.Enquiry | undefined>;
  getEnquiryByConvertedTenantId(tenantId: string): Promise<schema.Enquiry | undefined>;
  createEnquiry(enquiry: schema.InsertEnquiry): Promise<schema.Enquiry>;
  updateEnquiry(id: string, enquiry: Partial<schema.InsertEnquiry>): Promise<schema.Enquiry | undefined>;
  deleteEnquiry(id: string): Promise<boolean>;
  convertEnquiryToTenant(enquiryId: string, tenantData: schema.InsertTenant, adminUserData: schema.InsertUser): Promise<{ tenant: Tenant; user: User }>;
  
  // Platform Audit Logs
  getAllPlatformAuditLogs(limit?: number): Promise<schema.PlatformAuditLog[]>;
  createPlatformAuditLog(log: schema.InsertPlatformAuditLog): Promise<schema.PlatformAuditLog>;
  getPlatformAuditLogsByTenant(tenantId: string, limit?: number): Promise<schema.PlatformAuditLog[]>;
  getPlatformAuditLogsByAction(action: string, limit?: number): Promise<schema.PlatformAuditLog[]>;
  
  // Platform Invoices (for billing tenants)
  getAllPlatformInvoices(): Promise<schema.PlatformInvoice[]>;
  getPlatformInvoice(id: string): Promise<schema.PlatformInvoice | undefined>;
  getPlatformInvoicesByTenant(tenantId: string): Promise<schema.PlatformInvoice[]>;
  createPlatformInvoice(invoice: schema.InsertPlatformInvoice): Promise<schema.PlatformInvoice>;
  updatePlatformInvoice(id: string, invoice: Partial<schema.InsertPlatformInvoice>): Promise<schema.PlatformInvoice | undefined>;
  deletePlatformInvoice(id: string): Promise<boolean>;
  markPlatformInvoicePaid(id: string, paidAmount: string, paidAt: Date): Promise<schema.PlatformInvoice | undefined>;
  getPlatformBillingStats(): Promise<{
    totalRevenue: string;
    pendingRevenue: string;
    paidInvoices: number;
    unpaidInvoices: number;
    overdueInvoices: number;
  }>;
  
  // Usage Monitoring
  getPlatformUsageStats(): Promise<{
    totalStorage: number;
    totalStorageLimit: number;
    avgStoragePerTenant: number;
    totalApiCalls: number;
    tenantCount: number;
  }>;
  getAllTenantUsage(): Promise<Array<{
    tenantId: string;
    tenantName: string;
    userCount: number;
    clientCount: number;
    invoiceCount: number;
    storageUsed: number;
    storageLimit: number;
    apiCallsThisMonth: number;
    apiCallLimit: number;
    status: string;
  }>>;
  
  // Tenant Statistics (for Super Admin Dashboard)
  getTenantStatistics(): Promise<{
    total: number;
    active: number;
    trial: number;
    suspended: number;
    cancelled: number;
    totalRevenue: string;
    mrr: string; // Monthly Recurring Revenue
    newThisMonth: number;
    churnThisMonth: number;
  }>;
  
  // Tenant Management (Super Admin operations)
  suspendTenant(tenantId: string, reason?: string): Promise<Tenant | undefined>;
  activateTenant(tenantId: string): Promise<Tenant | undefined>;
  upgradeTenantPlan(tenantId: string, planId: string, options?: {
    billingCycle?: 'monthly' | 'annual';
  }): Promise<Tenant | undefined>;
  getTenantUsageStats(tenantId: string): Promise<{
    userCount: number;
    clientCount: number;
    invoiceCount: number;
    storageUsed: number; // in MB
    apiCallsThisMonth: number;
  }>;
  
  // Subscription Plans Management
  getAllSubscriptionPlans(): Promise<schema.SubscriptionPlan[]>;
  getSubscriptionPlan(id: string): Promise<schema.SubscriptionPlan | undefined>;
  createSubscriptionPlan(plan: schema.InsertSubscriptionPlan): Promise<schema.SubscriptionPlan>;
  updateSubscriptionPlan(id: string, plan: Partial<schema.InsertSubscriptionPlan>): Promise<schema.SubscriptionPlan | undefined>;
  deleteSubscriptionPlan(id: string): Promise<boolean>;

  // Scheduled Emails (Batch Email Delivery)
  createScheduledEmail(ctx: RLSContext, email: schema.InsertScheduledEmail): Promise<schema.ScheduledEmail>;
  getScheduledEmails(ctx: RLSContext): Promise<schema.ScheduledEmail[]>;
  getScheduledEmail(ctx: RLSContext, id: string): Promise<schema.ScheduledEmail | undefined>;
  updateScheduledEmail(ctx: RLSContext, id: string, data: Partial<schema.InsertScheduledEmail>): Promise<schema.ScheduledEmail | undefined>;
  deleteScheduledEmail(ctx: RLSContext, id: string): Promise<boolean>;
  getPendingScheduledEmails(): Promise<schema.ScheduledEmail[]>;
  cancelScheduledEmail(ctx: RLSContext, id: string): Promise<schema.ScheduledEmail | undefined>;

  // Regional Tax Compliance
  getAllTaxConfigurations(ctx: RLSContext): Promise<schema.TaxConfiguration[]>;
  getTaxConfiguration(ctx: RLSContext, id: string): Promise<schema.TaxConfiguration | undefined>;
  getTaxConfigurationsByRegion(ctx: RLSContext, region: string): Promise<schema.TaxConfiguration[]>;
  getDefaultTaxConfiguration(ctx: RLSContext): Promise<schema.TaxConfiguration | undefined>;
  createTaxConfiguration(ctx: RLSContext, config: schema.InsertTaxConfiguration): Promise<schema.TaxConfiguration>;
  updateTaxConfiguration(ctx: RLSContext, id: string, config: Partial<schema.InsertTaxConfiguration>): Promise<schema.TaxConfiguration | undefined>;
  deleteTaxConfiguration(ctx: RLSContext, id: string): Promise<boolean>;
  setDefaultTaxConfiguration(ctx: RLSContext, id: string): Promise<schema.TaxConfiguration | undefined>;

  // Tax Filing Reminders
  getAllTaxFilingReminders(ctx: RLSContext): Promise<schema.TaxFilingReminder[]>;
  getTaxFilingReminder(ctx: RLSContext, id: string): Promise<schema.TaxFilingReminder | undefined>;
  getTaxFilingRemindersByStatus(ctx: RLSContext, status: string): Promise<schema.TaxFilingReminder[]>;
  getUpcomingTaxFilingReminders(ctx: RLSContext, days?: number): Promise<schema.TaxFilingReminder[]>;
  createTaxFilingReminder(ctx: RLSContext, reminder: schema.InsertTaxFilingReminder): Promise<schema.TaxFilingReminder>;
  updateTaxFilingReminder(ctx: RLSContext, id: string, reminder: Partial<schema.InsertTaxFilingReminder>): Promise<schema.TaxFilingReminder | undefined>;
  deleteTaxFilingReminder(ctx: RLSContext, id: string): Promise<boolean>;
  markTaxFilingReminderCompleted(ctx: RLSContext, id: string): Promise<schema.TaxFilingReminder | undefined>;

  // ===== SUPER ADMIN MODULE =====
  
  // Tenant Metrics (Super Admin Analytics)
  getTenantMetricsDaily(tenantId: string, startDate: Date, endDate: Date): Promise<schema.TenantMetricsDaily[]>;
  upsertTenantMetricsDaily(metric: schema.InsertTenantMetricsDaily): Promise<schema.TenantMetricsDaily>;
  getPlatformMetrics(startDate: Date, endDate: Date): Promise<{
    totalRevenue: string;
    totalInvoiced: string;
    totalCollected: string;
    revenueGrowth: number;
    tenantGrowth: number;
    churnRate: number;
    activeTenantsCount: number;
    newTenantsThisPeriod: number;
    cancelledTenantsThisPeriod: number;
  }>;
  getTenantRevenueRanking(limit?: number): Promise<Array<{
    tenantId: string;
    tenantName: string;
    totalRevenue: string;
    invoiceCount: number;
    clientCount: number;
  }>>;
  
  // Tenant Announcements (Super Admin)
  getAllAnnouncements(): Promise<schema.TenantAnnouncement[]>;
  getAnnouncement(id: string): Promise<schema.TenantAnnouncement | undefined>;
  createAnnouncement(announcement: schema.InsertTenantAnnouncement): Promise<schema.TenantAnnouncement>;
  updateAnnouncement(id: string, announcement: Partial<schema.InsertTenantAnnouncement>): Promise<schema.TenantAnnouncement | undefined>;
  deleteAnnouncement(id: string): Promise<boolean>;
  sendAnnouncement(id: string): Promise<schema.TenantAnnouncement | undefined>;
  getAnnouncementRecipients(id: string): Promise<Tenant[]>;
  markAnnouncementRead(announcementId: string, tenantId: string, userId?: string): Promise<schema.TenantAnnouncementRead>;
  getUnreadAnnouncements(tenantId: string): Promise<schema.TenantAnnouncement[]>;
  
  // Feature Flags (Super Admin)
  getAllFeatureDefinitions(): Promise<schema.FeatureDefinition[]>;
  getFeatureDefinition(id: string): Promise<schema.FeatureDefinition | undefined>;
  createFeatureDefinition(feature: schema.InsertFeatureDefinition): Promise<schema.FeatureDefinition>;
  updateFeatureDefinition(id: string, feature: Partial<schema.InsertFeatureDefinition>): Promise<schema.FeatureDefinition | undefined>;
  deleteFeatureDefinition(id: string): Promise<boolean>;
  getTenantFeatureFlags(tenantId: string): Promise<schema.TenantFeatureFlag[]>;
  setTenantFeatureFlag(tenantId: string, flag: schema.InsertTenantFeatureFlag): Promise<schema.TenantFeatureFlag>;
  removeTenantFeatureFlag(tenantId: string, featureKey: string): Promise<boolean>;
  bulkSetFeatureFlags(tenantIds: string[], featureKey: string, status: string): Promise<number>;
  
  // Impersonation Sessions (Super Admin)
  createImpersonationSession(session: schema.InsertImpersonationSession): Promise<schema.ImpersonationSession>;
  getImpersonationSession(id: string): Promise<schema.ImpersonationSession | undefined>;
  getImpersonationSessionByToken(token: string): Promise<schema.ImpersonationSession | undefined>;
  endImpersonationSession(id: string): Promise<schema.ImpersonationSession | undefined>;
  getActiveImpersonationSessions(): Promise<schema.ImpersonationSession[]>;
  getImpersonationHistory(superAdminId?: string): Promise<schema.ImpersonationSession[]>;
  incrementImpersonationActions(id: string): Promise<void>;
  
  // ========== SUBSCRIPTION LIFECYCLE ==========
  
  // Subscription Payments
  getSubscriptionPayments(tenantId: string): Promise<schema.SubscriptionPayment[]>;
  createSubscriptionPayment(payment: schema.InsertSubscriptionPayment): Promise<schema.SubscriptionPayment>;
  updateSubscriptionPaymentStatus(id: string, status: string, failureReason?: string): Promise<schema.SubscriptionPayment | undefined>;
  
  // Subscription Events (Audit Log)
  getSubscriptionEvents(tenantId: string, limit?: number): Promise<schema.SubscriptionEvent[]>;
  createSubscriptionEvent(event: schema.InsertSubscriptionEvent): Promise<schema.SubscriptionEvent>;
  getSubscriptionEventsByType(eventType: string, limit?: number): Promise<schema.SubscriptionEvent[]>;
  
  // Tenant Notifications (In-App)
  getTenantNotifications(tenantId: string, userId?: string): Promise<schema.TenantNotification[]>;
  getUnreadNotificationCount(tenantId: string, userId?: string): Promise<number>;
  createTenantNotification(notification: schema.InsertTenantNotification): Promise<schema.TenantNotification>;
  markNotificationRead(id: string): Promise<schema.TenantNotification | undefined>;
  markAllNotificationsRead(tenantId: string, userId?: string): Promise<number>;
  deleteTenantNotification(id: string): Promise<boolean>;
  
  // Tenant Subscriptions - Each tenant has exactly one subscription record
  getTenantSubscription(tenantId: string): Promise<TenantSubscription | undefined>;
  createTenantSubscription(subscription: InsertTenantSubscription): Promise<TenantSubscription>;
  updateTenantSubscription(tenantId: string, subscription: Partial<InsertTenantSubscription>): Promise<TenantSubscription | undefined>;
  updateTenantSubscriptionStatus(tenantId: string, status: string): Promise<TenantSubscription | undefined>;
  
  // Plan Change History
  createPlanChangeHistory(history: schema.InsertPlanChangeHistory): Promise<schema.PlanChangeHistory>;
  
  // ========== PLATFORM PAYMENT METHODS ==========
  getPlatformPaymentMethods(): Promise<schema.PlatformPaymentMethod[]>;
  getEnabledPlatformPaymentMethods(): Promise<schema.PlatformPaymentMethod[]>;
  getPlatformPaymentMethod(id: string): Promise<schema.PlatformPaymentMethod | undefined>;
  getPlatformPaymentMethodByKey(methodKey: string): Promise<schema.PlatformPaymentMethod | undefined>;
  createPlatformPaymentMethod(method: schema.InsertPlatformPaymentMethod): Promise<schema.PlatformPaymentMethod>;
  updatePlatformPaymentMethod(id: string, method: Partial<schema.InsertPlatformPaymentMethod>): Promise<schema.PlatformPaymentMethod | undefined>;
  deletePlatformPaymentMethod(id: string): Promise<boolean>;
  
  // ========== PLAN LIMIT USAGE TRACKING ==========
  getTenantUserCount(tenantId: string): Promise<number>;
  getTenantClientCount(tenantId: string): Promise<number>;
  getTenantInvoiceCountSince(tenantId: string, since: Date): Promise<number>;
  getTenantEstimateCountSince(tenantId: string, since: Date): Promise<number>;
  getTenantItemCount(tenantId: string): Promise<number>;
  getTenantProjectCount(tenantId: string): Promise<number>;
  getTenantActiveRecurringInvoiceCount(tenantId: string): Promise<number>;
  getTenantActiveIntegrationCount(tenantId: string): Promise<number>;
}

export class DatabaseStorage implements IStorage {
  // ========== TENANT OPERATIONS ==========

  async getAllTenants(): Promise<Tenant[]> {
    return await db.select().from(schema.tenants).orderBy(desc(schema.tenants.createdAt));
  }

  async getTenant(id: string): Promise<Tenant | undefined> {
    const result = await db.select().from(schema.tenants).where(eq(schema.tenants.id, id));
    return result[0];
  }

  async getTenantBySubdomain(subdomain: string): Promise<Tenant | undefined> {
    const result = await db.select().from(schema.tenants).where(eq(schema.tenants.subdomain, subdomain));
    return result[0];
  }

  async createTenant(tenant: InsertTenant): Promise<Tenant> {
    const result = await db.insert(schema.tenants).values(tenant).returning();
    return result[0];
  }

  async updateTenant(id: string, tenant: Partial<InsertTenant>): Promise<Tenant | undefined> {
    const result = await db
      .update(schema.tenants)
      .set({ ...tenant, updatedAt: new Date() })
      .where(eq(schema.tenants.id, id))
      .returning();
    return result[0];
  }

  async deleteTenant(id: string): Promise<boolean> {
    const result = await db.delete(schema.tenants).where(eq(schema.tenants.id, id)).returning();
    return result.length > 0;
  }

  // ========== USER OPERATIONS ==========

  async getAllUsers(ctx: RLSContext): Promise<User[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.tenantId, tenantId));
  }

  async getUser(ctx: RLSContext, id: string): Promise<User | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .select()
      .from(schema.users)
      .where(and(
        eq(schema.users.id, id),
        eq(schema.users.tenantId, tenantId)
      ));
    return result[0];
  }

  async getUserForLogin(email: string): Promise<User | undefined> {
    const result = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    return result[0];
  }

  async getUserForOAuth(googleId: string): Promise<User | undefined> {
    const result = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.googleId, googleId));
    return result[0];
  }

  async getUserById(id: string): Promise<User | undefined> {
    // Get user by ID without tenant filtering - used for /api/auth/me
    // Safe because this is only called for the authenticated user's own profile
    const result = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, id));
    return result[0];
  }

  async updateUserById(id: string, user: Partial<InsertUser>): Promise<User | undefined> {
    // Update user by ID without tenant filtering - used for /api/profile
    // Safe because this is only called for the authenticated user's own profile
    const { password, ...updateData } = user;
    
    if (Object.keys(updateData).length === 0) {
      return this.getUserById(id);
    }
    
    const result = await db
      .update(schema.users)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(schema.users.id, id))
      .returning();
    return result[0];
  }

  async getUserByUsername(ctx: RLSContext, username: string): Promise<User | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .select()
      .from(schema.users)
      .where(and(
        eq(schema.users.username, username),
        eq(schema.users.tenantId, tenantId)
      ));
    return result[0];
  }

  async createUser(ctx: RLSContext, insertUser: InsertUser): Promise<User> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .insert(schema.users)
      .values({ ...insertUser, tenantId })
      .returning();
    return result[0];
  }

  async updateUser(ctx: RLSContext, id: string, user: Partial<InsertUser>): Promise<User | undefined> {
    const tenantId = requireTenant(ctx);
    const { password, ...updateData } = user;
    
    if (Object.keys(updateData).length === 0) {
      return this.getUser(ctx, id);
    }
    
    const result = await db
      .update(schema.users)
      .set({ ...updateData, updatedAt: new Date() })
      .where(and(
        eq(schema.users.id, id),
        eq(schema.users.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deleteUser(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .delete(schema.users)
      .where(and(
        eq(schema.users.id, id),
        eq(schema.users.tenantId, tenantId)
      ))
      .returning();
    return result.length > 0;
  }

  // ========== USER PROVISIONING OPERATIONS (NO TENANT VALIDATION) ==========

  async createUserForProvisioning(user: InsertUser): Promise<User> {
    // Provisioning helper for signup/invitation - requires tenantId to be set
    // Validates that user belongs to a tenant (enforces multi-tenant architecture)
    if (!user.tenantId) {
      throw new Error(
        'Cannot create user without tenant. All users must belong to a tenant organization. ' +
        'Use /api/tenants/signup to create a tenant with admin user, or /api/team-invitations to add users to existing tenants.'
      );
    }
    const result = await db.insert(schema.users).values(user).returning();
    return result[0];
  }

  async getUserByUsernameGlobal(username: string): Promise<User | undefined> {
    // NO tenant filtering - used during signup validation to check global username uniqueness
    const result = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, username));
    return result[0];
  }

  async getUserByEmailGlobal(email: string): Promise<User | undefined> {
    // NO tenant filtering - used during signup validation to check global email uniqueness
    const result = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    return result[0];
  }

  // ========== CLIENT OPERATIONS ==========

  async getAllClients(ctx: RLSContext): Promise<Client[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.clients)
      .where(eq(schema.clients.tenantId, tenantId))
      .orderBy(desc(schema.clients.createdAt));
  }

  async getClient(ctx: RLSContext, id: string): Promise<Client | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.clients)
      .where(and(eq(schema.clients.id, id), eq(schema.clients.tenantId, tenantId)));
    return result[0];
  }

  async createClient(ctx: RLSContext, client: InsertClient): Promise<Client> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.clients).values({ ...client, tenantId }).returning();
    return result[0];
  }

  async updateClient(ctx: RLSContext, id: string, client: Partial<InsertClient>): Promise<Client | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.clients)
      .set({ ...client, updatedAt: new Date() })
      .where(and(eq(schema.clients.id, id), eq(schema.clients.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async deleteClient(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.clients)
      .where(and(eq(schema.clients.id, id), eq(schema.clients.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  async bulkInsertClients(ctx: RLSContext, clientsData: InsertClient[]): Promise<Client[]> {
    const tenantId = requireTenant(ctx);
    if (clientsData.length === 0) return [];
    
    const clientsWithTenant = clientsData.map(client => ({
      ...client,
      tenantId,
    }));
    
    const result = await db.insert(schema.clients).values(clientsWithTenant).returning();
    return result;
  }

  async getAllItems(ctx: RLSContext): Promise<Item[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.items)
      .where(eq(schema.items.tenantId, tenantId))
      .orderBy(desc(schema.items.createdAt));
  }

  async getItem(ctx: RLSContext, id: string): Promise<Item | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.items)
      .where(and(eq(schema.items.id, id), eq(schema.items.tenantId, tenantId)));
    return result[0];
  }

  async createItem(ctx: RLSContext, item: InsertItem): Promise<Item> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.items).values({ ...item, tenantId }).returning();
    return result[0];
  }

  async updateItem(ctx: RLSContext, id: string, item: Partial<InsertItem>): Promise<Item | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.items)
      .set({ ...item, updatedAt: new Date() })
      .where(and(eq(schema.items.id, id), eq(schema.items.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async deleteItem(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.items)
      .where(and(eq(schema.items.id, id), eq(schema.items.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  async bulkInsertItems(ctx: RLSContext, itemsData: InsertItem[]): Promise<Item[]> {
    const tenantId = requireTenant(ctx);
    if (itemsData.length === 0) return [];
    
    const itemsWithTenant = itemsData.map(item => ({
      ...item,
      tenantId,
    }));
    
    const result = await db.insert(schema.items).values(itemsWithTenant).returning();
    return result;
  }

  async getAllInvoices(ctx: RLSContext): Promise<Invoice[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.invoices)
      .where(eq(schema.invoices.tenantId, tenantId))
      .orderBy(desc(schema.invoices.invoiceDate));
  }

  async getInvoice(ctx: RLSContext, id: string): Promise<Invoice | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.invoices)
      .where(and(eq(schema.invoices.id, id), eq(schema.invoices.tenantId, tenantId)));
    return result[0];
  }

  async getInvoiceWithItems(ctx: RLSContext, id: string): Promise<{ invoice: Invoice; items: InvoiceItem[]; client: Client | null } | undefined> {
    const tenantId = requireTenant(ctx);
    const invoice = await this.getInvoice(ctx, id);
    if (!invoice) return undefined;

    const items = await db
      .select()
      .from(schema.invoiceItems)
      .where(and(
        eq(schema.invoiceItems.invoiceId, id),
        eq(schema.invoiceItems.tenantId, tenantId)
      ));

    // Fetch client information
    const client = invoice.clientId ? await this.getClient(ctx, invoice.clientId) : null;

    return { invoice, items, client: client || null };
  }

  private async generateInvoiceNumber(tenantId: string): Promise<string> {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const datePrefix = `${year}${month}${day}`;
    
    // Find all invoices with today's date prefix for this tenant
    const todayInvoices = await db
      .select({ invoiceNumber: schema.invoices.invoiceNumber })
      .from(schema.invoices)
      .where(and(
        sql`${schema.invoices.invoiceNumber} LIKE ${`${datePrefix}-%`}`,
        eq(schema.invoices.tenantId, tenantId)
      ))
      .orderBy(desc(schema.invoices.invoiceNumber));
    
    // Extract the highest serial number for today
    let nextSerial = 1;
    if (todayInvoices.length > 0) {
      const lastInvoiceNumber = todayInvoices[0].invoiceNumber;
      const serialPart = lastInvoiceNumber.split('-')[1];
      if (serialPart) {
        nextSerial = parseInt(serialPart, 10) + 1;
      }
    }
    
    // Format: YYYYMMDD-XXX (e.g., 20251027-001)
    return `${datePrefix}-${String(nextSerial).padStart(3, '0')}`;
  }

  async createInvoice(ctx: RLSContext, invoice: InsertInvoice, items: InsertInvoiceItem[]): Promise<Invoice> {
    const tenantId = requireTenant(ctx);
    // Auto-generate invoice number
    const invoiceNumber = await this.generateInvoiceNumber(tenantId);
    
    const result = await db.insert(schema.invoices).values({
      ...invoice,
      invoiceNumber,
      tenantId,
    }).returning();
    const createdInvoice = result[0];

    const itemsWithInvoiceId = items.map(item => ({
      ...item,
      invoiceId: createdInvoice.id,
      tenantId,
    }));

    await db.insert(schema.invoiceItems).values(itemsWithInvoiceId);

    return createdInvoice;
  }

  async updateInvoice(ctx: RLSContext, id: string, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.invoices)
      .set({ ...invoice, updatedAt: new Date() })
      .where(and(eq(schema.invoices.id, id), eq(schema.invoices.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async updateInvoiceStatus(ctx: RLSContext, id: string, status: string, amountPaid: string, amountDue: string): Promise<void> {
    const tenantId = requireTenant(ctx);
    await db
      .update(schema.invoices)
      .set({ 
        status: status as any,
        amountPaid,
        amountDue,
        updatedAt: new Date()
      })
      .where(and(eq(schema.invoices.id, id), eq(schema.invoices.tenantId, tenantId)));
  }

  async updateInvoicePaymentStatus(ctx: RLSContext, invoiceId: string): Promise<void> {
    const tenantId = requireTenant(ctx);
    // Get the invoice
    const invoice = await this.getInvoice(ctx, invoiceId);
    if (!invoice) return;

    // Get all payments for this invoice
    const payments = await this.getPaymentsByInvoice(ctx, invoiceId);
    
    // Calculate total paid
    const totalPaid = payments.reduce((sum, payment) => {
      return sum + parseFloat(payment.amount);
    }, 0);

    const invoiceTotal = parseFloat(invoice.total);
    const amountDue = Math.max(0, invoiceTotal - totalPaid);

    // Determine new status
    let newStatus: string = invoice.status;
    
    if (totalPaid >= invoiceTotal) {
      // Fully paid
      newStatus = "paid";
    } else if (totalPaid > 0) {
      // Partially paid
      newStatus = "partially_paid";
    } else if (invoice.status === "partially_paid" || invoice.status === "paid") {
      // No payments but was previously marked as paid/partially_paid
      // Check if it's overdue
      const dueDate = new Date(invoice.dueDate);
      const now = new Date();
      if (now > dueDate) {
        newStatus = "overdue";
      } else {
        newStatus = "sent";
      }
    }

    // Update invoice
    await this.updateInvoiceStatus(
      ctx,
      invoiceId,
      newStatus,
      totalPaid.toFixed(2),
      amountDue.toFixed(2)
    );
  }

  async deleteInvoice(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.invoices)
      .where(and(eq(schema.invoices.id, id), eq(schema.invoices.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  async getInvoicesByClient(ctx: RLSContext, clientId: string): Promise<Invoice[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.invoices)
      .where(and(
        eq(schema.invoices.clientId, clientId),
        eq(schema.invoices.tenantId, tenantId)
      ))
      .orderBy(desc(schema.invoices.invoiceDate));
  }

  async getInvoiceStats(ctx: RLSContext): Promise<{
    total: number;
    paid: number;
    overdue: number;
    draft: number;
    totalRevenue: string;
  }> {
    const tenantId = requireTenant(ctx);
    const allInvoices = await this.getAllInvoices(ctx);
    const now = new Date();
    
    // Exclude draft invoices from dashboard statistics
    const activeInvoices = allInvoices.filter(inv => inv.status !== 'draft');

    return {
      total: activeInvoices.length,
      paid: activeInvoices.filter(inv => inv.status === 'paid').length,
      overdue: activeInvoices.filter(inv => 
        inv.status !== 'paid' && 
        inv.status !== 'cancelled' && 
        new Date(inv.dueDate) < now
      ).length,
      draft: allInvoices.filter(inv => inv.status === 'draft').length,
      totalRevenue: activeInvoices
        .filter(inv => inv.status === 'paid')
        .reduce((sum, inv) => sum + parseFloat(inv.total), 0)
        .toFixed(2)
    };
  }

  async getAllEstimates(ctx: RLSContext): Promise<Estimate[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.estimates)
      .where(eq(schema.estimates.tenantId, tenantId))
      .orderBy(desc(schema.estimates.estimateDate));
  }

  async getEstimate(ctx: RLSContext, id: string): Promise<Estimate | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.estimates)
      .where(and(eq(schema.estimates.id, id), eq(schema.estimates.tenantId, tenantId)));
    return result[0];
  }

  async getEstimateWithItems(ctx: RLSContext, id: string): Promise<{ estimate: Estimate; items: EstimateItem[]; client: Client | null } | undefined> {
    const tenantId = requireTenant(ctx);
    const estimate = await this.getEstimate(ctx, id);
    if (!estimate) return undefined;

    const items = await db
      .select()
      .from(schema.estimateItems)
      .where(and(
        eq(schema.estimateItems.estimateId, id),
        eq(schema.estimateItems.tenantId, tenantId)
      ));

    // Fetch client information
    const client = estimate.clientId ? await this.getClient(ctx, estimate.clientId) : null;

    return { estimate, items, client: client || null };
  }

  private async generateEstimateNumber(tenantId: string): Promise<string> {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const datePrefix = `${year}${month}${day}`;
    
    // Find all estimates with today's date prefix for this tenant
    const todayEstimates = await db
      .select({ estimateNumber: schema.estimates.estimateNumber })
      .from(schema.estimates)
      .where(and(
        sql`${schema.estimates.estimateNumber} LIKE ${`${datePrefix}-%`}`,
        eq(schema.estimates.tenantId, tenantId)
      ))
      .orderBy(desc(schema.estimates.estimateNumber));
    
    // Extract the highest serial number for today
    let nextSerial = 1;
    if (todayEstimates.length > 0) {
      const lastEstimateNumber = todayEstimates[0].estimateNumber;
      const serialPart = lastEstimateNumber.split('-')[1];
      if (serialPart) {
        nextSerial = parseInt(serialPart, 10) + 1;
      }
    }
    
    // Format: YYYYMMDD-XXX (e.g., 20251027-001)
    return `${datePrefix}-${String(nextSerial).padStart(3, '0')}`;
  }

  async createEstimate(ctx: RLSContext, estimate: InsertEstimate, items: InsertEstimateItem[]): Promise<Estimate> {
    const tenantId = requireTenant(ctx);
    // Auto-generate estimate number if not provided
    const estimateNumber = estimate.estimateNumber || await this.generateEstimateNumber(tenantId);
    
    const result = await db.insert(schema.estimates).values({
      ...estimate,
      estimateNumber,
      tenantId,
    }).returning();
    const createdEstimate = result[0];

    const itemsWithEstimateId = items.map(item => ({
      ...item,
      estimateId: createdEstimate.id,
      tenantId,
    }));

    await db.insert(schema.estimateItems).values(itemsWithEstimateId);

    return createdEstimate;
  }

  async updateEstimate(ctx: RLSContext, id: string, estimate: Partial<InsertEstimate>): Promise<Estimate | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.estimates)
      .set({ ...estimate, updatedAt: new Date() })
      .where(and(eq(schema.estimates.id, id), eq(schema.estimates.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async deleteEstimate(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.estimates)
      .where(and(eq(schema.estimates.id, id), eq(schema.estimates.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  async convertEstimateToInvoice(
    ctx: RLSContext,
    estimateId: string,
    invoiceData: InsertInvoice,
    invoiceItems: InsertInvoiceItem[]
  ): Promise<Invoice> {
    const tenantId = requireTenant(ctx);
    const invoice = await this.createInvoice(ctx, invoiceData, invoiceItems);

    await db
      .update(schema.estimates)
      .set({
        status: 'converted',
        convertedToInvoiceId: invoice.id,
        updatedAt: new Date()
      })
      .where(and(eq(schema.estimates.id, estimateId), eq(schema.estimates.tenantId, tenantId)));

    return invoice;
  }

  async getAllPayments(ctx: RLSContext): Promise<Payment[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.payments)
      .where(eq(schema.payments.tenantId, tenantId))
      .orderBy(desc(schema.payments.paymentDate));
  }

  async getPayment(ctx: RLSContext, id: string): Promise<Payment | undefined> {
    const tenantId = requireTenant(ctx);
    const results = await db
      .select()
      .from(schema.payments)
      .where(and(
        eq(schema.payments.id, id),
        eq(schema.payments.tenantId, tenantId)
      ))
      .limit(1);
    return results[0];
  }

  async getPaymentsByInvoice(ctx: RLSContext, invoiceId: string): Promise<Payment[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.payments)
      .where(and(
        eq(schema.payments.invoiceId, invoiceId),
        eq(schema.payments.tenantId, tenantId)
      ))
      .orderBy(desc(schema.payments.paymentDate));
  }

  async createPayment(ctx: RLSContext, payment: InsertPayment): Promise<Payment> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.payments).values({ ...payment, tenantId }).returning();
    const createdPayment = result[0];

    const invoice = await this.getInvoice(ctx, payment.invoiceId);
    if (invoice) {
      const currentAmountPaid = invoice.amountPaid || "0";
      const newAmountPaid = (parseFloat(currentAmountPaid) + parseFloat(payment.amount as string)).toFixed(2);
      const newAmountDue = (parseFloat(invoice.total) - parseFloat(newAmountPaid)).toFixed(2);
      
      let newStatus = invoice.status;
      if (parseFloat(newAmountDue) <= 0) {
        newStatus = 'paid';
      } else if (parseFloat(newAmountPaid) > 0) {
        newStatus = 'partially_paid';
      }

      await this.updateInvoiceStatus(ctx, payment.invoiceId, newStatus, newAmountPaid, newAmountDue);
    }

    return createdPayment;
  }

  async deletePayment(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.payments)
      .where(and(eq(schema.payments.id, id), eq(schema.payments.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  async getAllExpenses(ctx: RLSContext): Promise<Expense[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.expenses)
      .where(eq(schema.expenses.tenantId, tenantId))
      .orderBy(desc(schema.expenses.expenseDate));
  }

  async getExpense(ctx: RLSContext, id: string): Promise<Expense | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.expenses)
      .where(and(eq(schema.expenses.id, id), eq(schema.expenses.tenantId, tenantId)));
    return result[0];
  }

  async createExpense(ctx: RLSContext, expense: InsertExpense): Promise<Expense> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.expenses).values({ ...expense, tenantId }).returning();
    return result[0];
  }

  async updateExpense(ctx: RLSContext, id: string, expense: Partial<InsertExpense>): Promise<Expense | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.expenses)
      .set({ ...expense, updatedAt: new Date() })
      .where(and(eq(schema.expenses.id, id), eq(schema.expenses.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async deleteExpense(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.expenses)
      .where(and(eq(schema.expenses.id, id), eq(schema.expenses.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  async getExpenseStats(ctx: RLSContext): Promise<{ total: number; totalAmount: string }> {
    const allExpenses = await this.getAllExpenses(ctx);
    return {
      total: allExpenses.length,
      totalAmount: allExpenses
        .reduce((sum, exp) => sum + parseFloat(exp.amount), 0)
        .toFixed(2)
    };
  }

  // ========== EXPENSE CATEGORIES ==========
  
  async getAllExpenseCategories(ctx: RLSContext): Promise<ExpenseCategory[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.expenseCategories)
      .where(eq(schema.expenseCategories.tenantId, tenantId))
      .orderBy(asc(schema.expenseCategories.name));
  }

  async getExpenseCategory(ctx: RLSContext, id: string): Promise<ExpenseCategory | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.expenseCategories)
      .where(and(eq(schema.expenseCategories.id, id), eq(schema.expenseCategories.tenantId, tenantId)));
    return result[0];
  }

  async createExpenseCategory(ctx: RLSContext, category: InsertExpenseCategory): Promise<ExpenseCategory> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.expenseCategories).values({ ...category, tenantId }).returning();
    return result[0];
  }

  async updateExpenseCategory(ctx: RLSContext, id: string, category: Partial<InsertExpenseCategory>): Promise<ExpenseCategory | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.expenseCategories)
      .set({ ...category, updatedAt: new Date() })
      .where(and(eq(schema.expenseCategories.id, id), eq(schema.expenseCategories.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async deleteExpenseCategory(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.expenseCategories)
      .where(and(eq(schema.expenseCategories.id, id), eq(schema.expenseCategories.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  async getExpenseCategoryStats(ctx: RLSContext): Promise<Array<{ categoryId: string; categoryName: string; totalAmount: string; count: number; budgetLimit: string | null }>> {
    const tenantId = requireTenant(ctx);
    const categories = await this.getAllExpenseCategories(ctx);
    const expenses = await this.getAllExpenses(ctx);
    
    return categories.map(cat => {
      const catExpenses = expenses.filter(exp => exp.categoryId === cat.id || exp.category === cat.name);
      return {
        categoryId: cat.id,
        categoryName: cat.name,
        totalAmount: catExpenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0).toFixed(2),
        count: catExpenses.length,
        budgetLimit: cat.budgetLimit
      };
    });
  }

  // ========== MILEAGE TRACKING ==========
  
  async getAllMileageEntries(ctx: RLSContext): Promise<MileageEntry[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.mileageEntries)
      .where(eq(schema.mileageEntries.tenantId, tenantId))
      .orderBy(desc(schema.mileageEntries.travelDate));
  }

  async getMileageEntry(ctx: RLSContext, id: string): Promise<MileageEntry | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.mileageEntries)
      .where(and(eq(schema.mileageEntries.id, id), eq(schema.mileageEntries.tenantId, tenantId)));
    return result[0];
  }

  async createMileageEntry(ctx: RLSContext, entry: InsertMileageEntry): Promise<MileageEntry> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.mileageEntries).values({ ...entry, tenantId }).returning();
    return result[0];
  }

  async updateMileageEntry(ctx: RLSContext, id: string, entry: Partial<InsertMileageEntry>): Promise<MileageEntry | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.mileageEntries)
      .set({ ...entry, updatedAt: new Date() })
      .where(and(eq(schema.mileageEntries.id, id), eq(schema.mileageEntries.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async deleteMileageEntry(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.mileageEntries)
      .where(and(eq(schema.mileageEntries.id, id), eq(schema.mileageEntries.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  async getMileageStats(ctx: RLSContext): Promise<{ totalDistance: string; totalAmount: string; count: number }> {
    const entries = await this.getAllMileageEntries(ctx);
    return {
      totalDistance: entries.reduce((sum, e) => sum + parseFloat(e.distance), 0).toFixed(2),
      totalAmount: entries.reduce((sum, e) => sum + parseFloat(e.totalAmount), 0).toFixed(2),
      count: entries.length
    };
  }

  // ========== EXPENSE APPROVALS ==========
  
  async getExpenseApprovals(ctx: RLSContext, expenseId: string): Promise<ExpenseApproval[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.expenseApprovals)
      .where(and(
        eq(schema.expenseApprovals.expenseId, expenseId),
        eq(schema.expenseApprovals.tenantId, tenantId)
      ))
      .orderBy(asc(schema.expenseApprovals.approvalLevel));
  }

  async createExpenseApproval(ctx: RLSContext, approval: InsertExpenseApproval): Promise<ExpenseApproval> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.expenseApprovals).values({ ...approval, tenantId }).returning();
    return result[0];
  }

  async updateExpenseApproval(ctx: RLSContext, id: string, approval: Partial<InsertExpenseApproval>): Promise<ExpenseApproval | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.expenseApprovals)
      .set(approval)
      .where(and(eq(schema.expenseApprovals.id, id), eq(schema.expenseApprovals.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async getPendingApprovals(ctx: RLSContext, approverId: string): Promise<Array<{ expense: Expense; approval: ExpenseApproval }>> {
    const tenantId = requireTenant(ctx);
    const pendingApprovals = await db.select().from(schema.expenseApprovals)
      .where(and(
        eq(schema.expenseApprovals.approverUserId, approverId),
        eq(schema.expenseApprovals.status, "pending"),
        eq(schema.expenseApprovals.tenantId, tenantId)
      ));
    
    const results: Array<{ expense: Expense; approval: ExpenseApproval }> = [];
    for (const approval of pendingApprovals) {
      const expense = await this.getExpense(ctx, approval.expenseId);
      if (expense) {
        results.push({ expense, approval });
      }
    }
    return results;
  }

  async submitExpenseForApproval(ctx: RLSContext, expenseId: string, submitterId: string): Promise<Expense> {
    const tenantId = requireTenant(ctx);
    const expense = await this.getExpense(ctx, expenseId);
    if (!expense) throw new Error("Expense not found");
    
    // Get approval rules based on expense amount
    const rules = await this.getAllExpenseApprovalRules(ctx);
    const applicableRules = rules
      .filter(r => r.isActive && parseFloat(expense.amount) >= parseFloat(r.minAmount) && 
        (!r.maxAmount || parseFloat(expense.amount) <= parseFloat(r.maxAmount)))
      .sort((a, b) => a.approvalLevel - b.approvalLevel);
    
    // Create approval entries for each level
    for (const rule of applicableRules) {
      await this.createExpenseApproval(ctx, {
        expenseId,
        approverUserId: rule.approverRole, // Will be resolved to actual user in route handler
        approvalLevel: rule.approvalLevel,
        status: "pending"
      });
    }
    
    // Update expense status to pending
    const updated = await this.updateExpense(ctx, expenseId, {
      approvalStatus: "pending",
      submittedBy: submitterId,
      submittedAt: new Date()
    });
    
    return updated!;
  }

  async approveExpense(ctx: RLSContext, expenseId: string, approverId: string, comments?: string): Promise<ExpenseApproval> {
    const tenantId = requireTenant(ctx);
    
    // Find pending approval for this approver
    const approvals = await this.getExpenseApprovals(ctx, expenseId);
    const pendingApproval = approvals.find(a => a.approverUserId === approverId && a.status === "pending");
    if (!pendingApproval) throw new Error("No pending approval found for this approver");
    
    // Update approval
    const updated = await this.updateExpenseApproval(ctx, pendingApproval.id, {
      status: "approved",
      comments,
      approvedAt: new Date()
    });
    
    // Check if all approvals are complete
    const allApprovals = await this.getExpenseApprovals(ctx, expenseId);
    const allApproved = allApprovals.every(a => a.status === "approved");
    
    if (allApproved) {
      await this.updateExpense(ctx, expenseId, { approvalStatus: "approved" });
    }
    
    return updated!;
  }

  async rejectExpense(ctx: RLSContext, expenseId: string, approverId: string, comments: string): Promise<ExpenseApproval> {
    const tenantId = requireTenant(ctx);
    
    // Find pending approval for this approver
    const approvals = await this.getExpenseApprovals(ctx, expenseId);
    const pendingApproval = approvals.find(a => a.approverUserId === approverId && a.status === "pending");
    if (!pendingApproval) throw new Error("No pending approval found for this approver");
    
    // Update approval
    const updated = await this.updateExpenseApproval(ctx, pendingApproval.id, {
      status: "rejected",
      comments,
      approvedAt: new Date()
    });
    
    // Update expense status to rejected
    await this.updateExpense(ctx, expenseId, { approvalStatus: "rejected" });
    
    return updated!;
  }

  // ========== EXPENSE APPROVAL RULES ==========
  
  async getAllExpenseApprovalRules(ctx: RLSContext): Promise<ExpenseApprovalRule[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.expenseApprovalRules)
      .where(eq(schema.expenseApprovalRules.tenantId, tenantId))
      .orderBy(asc(schema.expenseApprovalRules.approvalLevel));
  }

  async getExpenseApprovalRule(ctx: RLSContext, id: string): Promise<ExpenseApprovalRule | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.expenseApprovalRules)
      .where(and(eq(schema.expenseApprovalRules.id, id), eq(schema.expenseApprovalRules.tenantId, tenantId)));
    return result[0];
  }

  async createExpenseApprovalRule(ctx: RLSContext, rule: InsertExpenseApprovalRule): Promise<ExpenseApprovalRule> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.expenseApprovalRules).values({ ...rule, tenantId }).returning();
    return result[0];
  }

  async updateExpenseApprovalRule(ctx: RLSContext, id: string, rule: Partial<InsertExpenseApprovalRule>): Promise<ExpenseApprovalRule | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.expenseApprovalRules)
      .set({ ...rule, updatedAt: new Date() })
      .where(and(eq(schema.expenseApprovalRules.id, id), eq(schema.expenseApprovalRules.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async deleteExpenseApprovalRule(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.expenseApprovalRules)
      .where(and(eq(schema.expenseApprovalRules.id, id), eq(schema.expenseApprovalRules.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  // ========== RECURRING EXPENSES ==========
  
  async getDueRecurringExpenses(ctx: RLSContext): Promise<RecurringExpense[]> {
    const tenantId = requireTenant(ctx);
    const now = new Date();
    return await db.select().from(schema.recurringExpenses)
      .where(and(
        eq(schema.recurringExpenses.tenantId, tenantId),
        eq(schema.recurringExpenses.isActive, true),
        lte(schema.recurringExpenses.nextExpenseDate, now)
      ));
  }

  async processRecurringExpense(ctx: RLSContext, recurringExpenseId: string): Promise<Expense> {
    const tenantId = requireTenant(ctx);
    const recurring = await db.select().from(schema.recurringExpenses)
      .where(and(
        eq(schema.recurringExpenses.id, recurringExpenseId),
        eq(schema.recurringExpenses.tenantId, tenantId)
      ));
    
    if (!recurring[0]) throw new Error("Recurring expense not found");
    const rec = recurring[0];
    
    // Create the expense
    const expense = await this.createExpense(ctx, {
      category: rec.category,
      vendor: rec.vendor,
      amount: rec.amount,
      expenseDate: new Date(),
      description: rec.description || `Auto-created from recurring expense ${rec.recurringNumber}`,
      billNumber: rec.billNumber,
      attachment: rec.attachment,
      recurringExpenseId: rec.id,
      expenseType: "regular",
      approvalStatus: "draft"
    });
    
    // Calculate next expense date based on frequency
    const nextDate = new Date(rec.nextExpenseDate);
    switch (rec.frequency) {
      case "daily": nextDate.setDate(nextDate.getDate() + 1); break;
      case "weekly": nextDate.setDate(nextDate.getDate() + 7); break;
      case "monthly": nextDate.setMonth(nextDate.getMonth() + 1); break;
      case "quarterly": nextDate.setMonth(nextDate.getMonth() + 3); break;
      case "yearly": nextDate.setFullYear(nextDate.getFullYear() + 1); break;
    }
    
    // Check if we've exceeded end date
    if (rec.endDate && nextDate > rec.endDate) {
      await db.update(schema.recurringExpenses)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(schema.recurringExpenses.id, recurringExpenseId));
    } else {
      await db.update(schema.recurringExpenses)
        .set({ nextExpenseDate: nextDate, updatedAt: new Date() })
        .where(eq(schema.recurringExpenses.id, recurringExpenseId));
    }
    
    return expense;
  }

  async getEstimateStats(ctx: RLSContext): Promise<{
    total: number;
    draft: number;
    sent: number;
    accepted: number;
    rejected: number;
    converted: number;
    totalValue: string;
  }> {
    const tenantId = requireTenant(ctx);
    const allEstimates = await this.getAllEstimates(ctx);
    return {
      total: allEstimates.length,
      draft: allEstimates.filter(e => e.status === 'draft').length,
      sent: allEstimates.filter(e => e.status === 'sent').length,
      accepted: allEstimates.filter(e => e.status === 'accepted').length,
      rejected: allEstimates.filter(e => e.status === 'rejected').length,
      converted: allEstimates.filter(e => e.status === 'converted').length,
      totalValue: allEstimates
        .reduce((sum, est) => sum + parseFloat(est.total || "0"), 0)
        .toFixed(2)
    };
  }

  async getEstimateItems(ctx: RLSContext, estimateId: string): Promise<EstimateItem[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.estimateItems)
      .where(and(
        eq(schema.estimateItems.estimateId, estimateId),
        eq(schema.estimateItems.tenantId, tenantId)
      ));
  }

  async deleteEstimateItems(ctx: RLSContext, estimateId: string): Promise<void> {
    const tenantId = requireTenant(ctx);
    await db.delete(schema.estimateItems)
      .where(and(
        eq(schema.estimateItems.estimateId, estimateId),
        eq(schema.estimateItems.tenantId, tenantId)
      ));
  }

  async createEstimateItem(ctx: RLSContext, item: InsertEstimateItem & { estimateId: string }): Promise<EstimateItem> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.estimateItems).values({ ...item, tenantId }).returning();
    return result[0];
  }

  // ========== ESTIMATE VERSIONING ==========
  
  async getEstimateVersions(ctx: RLSContext, estimateId: string): Promise<any[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.estimateVersions)
      .where(and(
        eq(schema.estimateVersions.estimateId, estimateId),
        eq(schema.estimateVersions.tenantId, tenantId)
      ))
      .orderBy(desc(schema.estimateVersions.versionNumber));
  }

  async getEstimateVersion(ctx: RLSContext, versionId: string): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.estimateVersions)
      .where(and(
        eq(schema.estimateVersions.id, versionId),
        eq(schema.estimateVersions.tenantId, tenantId)
      ))
      .limit(1);
    return result[0];
  }

  async getEstimateVersionByNumber(ctx: RLSContext, estimateId: string, versionNumber: number): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.estimateVersions)
      .where(and(
        eq(schema.estimateVersions.estimateId, estimateId),
        eq(schema.estimateVersions.versionNumber, versionNumber),
        eq(schema.estimateVersions.tenantId, tenantId)
      ))
      .limit(1);
    return result[0];
  }

  async createEstimateVersion(ctx: RLSContext, version: any): Promise<any> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.estimateVersions).values({ ...version, tenantId }).returning();
    return result[0];
  }

  // ========== ESTIMATE TEMPLATES ==========

  async getEstimateTemplates(ctx: RLSContext): Promise<any[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.estimateTemplates)
      .where(eq(schema.estimateTemplates.tenantId, tenantId))
      .orderBy(desc(schema.estimateTemplates.createdAt));
  }

  async getEstimateTemplate(ctx: RLSContext, id: string): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.estimateTemplates)
      .where(and(
        eq(schema.estimateTemplates.id, id),
        eq(schema.estimateTemplates.tenantId, tenantId)
      ))
      .limit(1);
    return result[0];
  }

  async createEstimateTemplate(ctx: RLSContext, template: any): Promise<any> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.estimateTemplates).values({ ...template, tenantId }).returning();
    return result[0];
  }

  async updateEstimateTemplate(ctx: RLSContext, id: string, template: any): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.estimateTemplates)
      .set({ ...template, updatedAt: new Date() })
      .where(and(
        eq(schema.estimateTemplates.id, id),
        eq(schema.estimateTemplates.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deleteEstimateTemplate(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.estimateTemplates)
      .where(and(
        eq(schema.estimateTemplates.id, id),
        eq(schema.estimateTemplates.tenantId, tenantId)
      ))
      .returning();
    return result.length > 0;
  }

  async incrementTemplateUsage(ctx: RLSContext, id: string): Promise<void> {
    const tenantId = requireTenant(ctx);
    await db.update(schema.estimateTemplates)
      .set({ usageCount: sql`${schema.estimateTemplates.usageCount} + 1` })
      .where(and(
        eq(schema.estimateTemplates.id, id),
        eq(schema.estimateTemplates.tenantId, tenantId)
      ));
  }

  // ========== ESTIMATE EXPIRY SETTINGS ==========

  async getEstimateExpirySettings(ctx: RLSContext): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.estimateExpirySettings)
      .where(eq(schema.estimateExpirySettings.tenantId, tenantId))
      .limit(1);
    return result[0];
  }

  async upsertEstimateExpirySettings(ctx: RLSContext, settings: any): Promise<any> {
    const tenantId = requireTenant(ctx);
    const existing = await this.getEstimateExpirySettings(ctx);
    
    if (existing) {
      const result = await db.update(schema.estimateExpirySettings)
        .set({ ...settings, updatedAt: new Date() })
        .where(eq(schema.estimateExpirySettings.tenantId, tenantId))
        .returning();
      return result[0];
    } else {
      const result = await db.insert(schema.estimateExpirySettings)
        .values({ ...settings, tenantId })
        .returning();
      return result[0];
    }
  }

  async getExpiringEstimates(ctx: RLSContext, daysBeforeExpiry: number): Promise<any[]> {
    const tenantId = requireTenant(ctx);
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + daysBeforeExpiry);
    
    return await db.select().from(schema.estimates)
      .where(and(
        eq(schema.estimates.tenantId, tenantId),
        sql`${schema.estimates.validUntil} <= ${expiryDate}`,
        sql`${schema.estimates.validUntil} > NOW()`,
        eq(schema.estimates.expiryNotificationSent, false),
        sql`${schema.estimates.status} IN ('draft', 'sent', 'viewed')`
      ));
  }

  async markEstimateExpiryNotificationSent(ctx: RLSContext, estimateId: string): Promise<void> {
    const tenantId = requireTenant(ctx);
    await db.update(schema.estimates)
      .set({ expiryNotificationSent: true })
      .where(and(
        eq(schema.estimates.id, estimateId),
        eq(schema.estimates.tenantId, tenantId)
      ));
  }

  async createEstimateExpiryNotification(ctx: RLSContext, notification: any): Promise<any> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.estimateExpiryNotifications)
      .values({ ...notification, tenantId })
      .returning();
    return result[0];
  }

  async getPaymentStats(ctx: RLSContext): Promise<{
    total: number;
    totalAmount: string;
    byMethod: Record<string, { count: number; amount: string }>;
  }> {
    const tenantId = requireTenant(ctx);
    const allPayments = await this.getAllPayments(ctx);
    const byMethod: Record<string, { count: number; amount: number }> = {};
    
    allPayments.forEach(payment => {
      const method = payment.paymentMethod;
      if (!byMethod[method]) {
        byMethod[method] = { count: 0, amount: 0 };
      }
      byMethod[method].count++;
      byMethod[method].amount += parseFloat(payment.amount);
    });

    const byMethodFormatted: Record<string, { count: number; amount: string }> = {};
    Object.entries(byMethod).forEach(([method, stats]) => {
      byMethodFormatted[method] = {
        count: stats.count,
        amount: stats.amount.toFixed(2)
      };
    });

    return {
      total: allPayments.length,
      totalAmount: allPayments
        .reduce((sum, p) => sum + parseFloat(p.amount), 0)
        .toFixed(2),
      byMethod: byMethodFormatted
    };
  }

  async createPaymentLink(ctx: RLSContext, link: any): Promise<any> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.paymentLinks).values({ ...link, tenantId }).returning();
    return result[0];
  }

  async getPaymentLinksByInvoice(ctx: RLSContext, invoiceId: string): Promise<any[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.paymentLinks)
      .where(and(
        eq(schema.paymentLinks.invoiceId, invoiceId),
        eq(schema.paymentLinks.tenantId, tenantId)
      ))
      .orderBy(desc(schema.paymentLinks.createdAt));
  }

  async getAllPaymentLinks(ctx?: RLSContext): Promise<any[]> {
    // For webhook handlers, we need to access all payment links without tenant context
    if (ctx?.tenantId) {
      const tenantId = requireTenant(ctx);
      return await db.select().from(schema.paymentLinks)
        .where(eq(schema.paymentLinks.tenantId, tenantId))
        .orderBy(desc(schema.paymentLinks.createdAt));
    }
    // Global access for webhooks
    return await db.select().from(schema.paymentLinks)
      .orderBy(desc(schema.paymentLinks.createdAt));
  }

  async updatePaymentLinkStatus(id: string, status: string): Promise<any> {
    const result = await db.update(schema.paymentLinks)
      .set({ status: status as any, updatedAt: new Date(), paidAt: status === 'paid' ? new Date() : undefined })
      .where(eq(schema.paymentLinks.id, id))
      .returning();
    return result[0];
  }

  // Refund methods
  async getAllRefunds(ctx: RLSContext): Promise<any[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.refunds)
      .where(eq(schema.refunds.tenantId, tenantId))
      .orderBy(desc(schema.refunds.createdAt));
  }

  async getRefund(ctx: RLSContext, id: string): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.refunds)
      .where(and(
        eq(schema.refunds.id, id),
        eq(schema.refunds.tenantId, tenantId)
      ));
    return result[0];
  }

  async getRefundsByPayment(ctx: RLSContext, paymentId: string): Promise<any[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.refunds)
      .where(and(
        eq(schema.refunds.paymentId, paymentId),
        eq(schema.refunds.tenantId, tenantId)
      ))
      .orderBy(desc(schema.refunds.createdAt));
  }

  async getRefundsByInvoice(ctx: RLSContext, invoiceId: string): Promise<any[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.refunds)
      .where(and(
        eq(schema.refunds.invoiceId, invoiceId),
        eq(schema.refunds.tenantId, tenantId)
      ))
      .orderBy(desc(schema.refunds.createdAt));
  }

  async createRefund(ctx: RLSContext, refund: any): Promise<any> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.refunds).values({ ...refund, tenantId }).returning();
    return result[0];
  }

  async updateRefund(ctx: RLSContext, id: string, refund: Partial<any>): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.refunds)
      .set({ ...refund, updatedAt: new Date() })
      .where(and(
        eq(schema.refunds.id, id),
        eq(schema.refunds.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async processRefund(ctx: RLSContext, id: string, userId: string): Promise<any> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.refunds)
      .set({ 
        status: 'processing',
        processedBy: userId,
        processedAt: new Date(),
        updatedAt: new Date()
      })
      .where(and(
        eq(schema.refunds.id, id),
        eq(schema.refunds.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async getClientStats(ctx: RLSContext): Promise<{
    total: number;
    withInvoices: number;
    totalRevenue: string;
    averageRevenue: string;
  }> {
    const tenantId = requireTenant(ctx);
    const allClients = await this.getAllClients(ctx);
    const allInvoices = await this.getAllInvoices(ctx);
    
    const clientsWithInvoices = new Set(
      allInvoices
        .filter(inv => inv.status === 'paid')
        .map(inv => inv.clientId)
    );

    const totalRevenue = allInvoices
      .filter(inv => inv.status === 'paid')
      .reduce((sum, inv) => sum + parseFloat(inv.amountPaid || "0"), 0);

    const averageRevenue = clientsWithInvoices.size > 0
      ? (totalRevenue / clientsWithInvoices.size)
      : 0;

    return {
      total: allClients.length,
      withInvoices: clientsWithInvoices.size,
      totalRevenue: totalRevenue.toFixed(2),
      averageRevenue: averageRevenue.toFixed(2)
    };
  }

  async getClientLedger(ctx: RLSContext, clientId: string): Promise<{
    client: Client;
    totalInvoiced: string;
    totalPaid: string;
    outstandingBalance: string;
    invoices: Array<Invoice & { paymentHistory: Payment[] }>;
  }> {
    const tenantId = requireTenant(ctx);
    const client = await this.getClient(ctx, clientId);
    if (!client) {
      throw new Error("Client not found");
    }

    const invoices = await this.getInvoicesByClient(ctx, clientId);
    
    // Get payment history for each invoice
    const invoicesWithPayments = await Promise.all(
      invoices.map(async (invoice) => {
        const paymentHistory = await this.getPaymentsByInvoice(ctx, invoice.id);
        return { ...invoice, paymentHistory };
      })
    );

    const totalInvoiced = invoices.reduce((sum, inv) => 
      sum + parseFloat(inv.total), 0
    );
    
    const totalPaid = invoices.reduce((sum, inv) => 
      sum + parseFloat(inv.amountPaid || "0"), 0
    );
    
    const outstandingBalance = totalInvoiced - totalPaid;

    return {
      client,
      totalInvoiced: totalInvoiced.toFixed(2),
      totalPaid: totalPaid.toFixed(2),
      outstandingBalance: outstandingBalance.toFixed(2),
      invoices: invoicesWithPayments,
    };
  }

  async getPartialPayments(ctx: RLSContext): Promise<Array<Invoice & { clientName: string }>> {
    const tenantId = requireTenant(ctx);
    const partiallyPaidInvoices = await db
      .select()
      .from(schema.invoices)
      .where(and(
        eq(schema.invoices.status, "partially_paid"),
        eq(schema.invoices.tenantId, tenantId)
      ))
      .orderBy(desc(schema.invoices.dueDate));

    const enrichedInvoices = await Promise.all(
      partiallyPaidInvoices.map(async (invoice) => {
        const client = await this.getClient(ctx, invoice.clientId);
        return {
          ...invoice,
          clientName: client?.name || "Unknown Client",
        };
      })
    );

    return enrichedInvoices;
  }

  async getItemStats(ctx: RLSContext): Promise<{
    total: number;
    totalValue: string;
    averagePrice: string;
    mostUsed: Array<{ itemId: string; itemName: string; usageCount: number }>;
  }> {
    const tenantId = requireTenant(ctx);
    const allItems = await this.getAllItems(ctx);
    
    // Get usage count from invoice items (filtered by tenant)
    const invoiceItems = await db.select().from(schema.invoiceItems)
      .where(eq(schema.invoiceItems.tenantId, tenantId));
    const usageMap = new Map<string, number>();
    
    invoiceItems.forEach(item => {
      if (item.itemId) {
        usageMap.set(item.itemId, (usageMap.get(item.itemId) || 0) + 1);
      }
    });

    const mostUsed = allItems
      .map(item => ({
        itemId: item.id,
        itemName: item.name,
        usageCount: usageMap.get(item.id) || 0
      }))
      .sort((a, b) => b.usageCount - a.usageCount)
      .slice(0, 5);

    const totalValue = allItems
      .reduce((sum, item) => sum + parseFloat(item.unitCost || "0"), 0);

    const averagePrice = allItems.length > 0
      ? (totalValue / allItems.length)
      : 0;

    return {
      total: allItems.length,
      totalValue: totalValue.toFixed(2),
      averagePrice: averagePrice.toFixed(2),
      mostUsed
    };
  }

  async getRecurringInvoiceStats(ctx: RLSContext): Promise<{
    total: number;
    active: number;
    paused: number;
    totalValue: string;
    byFrequency: Record<string, number>;
  }> {
    const tenantId = requireTenant(ctx);
    const allRecurring = await this.getAllRecurringInvoices(ctx);
    const byFrequency: Record<string, number> = {};
    
    allRecurring.forEach(ri => {
      byFrequency[ri.frequency] = (byFrequency[ri.frequency] || 0) + 1;
    });

    return {
      total: allRecurring.length,
      active: allRecurring.filter(ri => ri.isActive).length,
      paused: allRecurring.filter(ri => !ri.isActive).length,
      totalValue: allRecurring
        .reduce((sum, ri) => sum + parseFloat(ri.total || "0"), 0)
        .toFixed(2),
      byFrequency
    };
  }

  async getDeliveryNoteStats(ctx: RLSContext): Promise<{
    total: number;
    pending: number;
    inTransit: number;
    delivered: number;
    failed: number;
  }> {
    const allDeliveries = await this.getAllDeliveryNotes(ctx);
    return {
      total: allDeliveries.length,
      pending: allDeliveries.filter(d => d.status === 'draft').length,
      inTransit: allDeliveries.filter(d => d.status === 'dispatched').length,
      delivered: allDeliveries.filter(d => d.status === 'delivered').length,
      failed: allDeliveries.filter(d => d.status === 'cancelled').length
    };
  }

  async getAllCreditNotes(ctx: RLSContext): Promise<CreditNote[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.creditNotes)
      .where(eq(schema.creditNotes.tenantId, tenantId))
      .orderBy(desc(schema.creditNotes.createdAt));
  }

  async getCreditNote(ctx: RLSContext, id: string): Promise<CreditNote | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.creditNotes)
      .where(and(eq(schema.creditNotes.id, id), eq(schema.creditNotes.tenantId, tenantId)));
    return result[0];
  }

  async getCreditNoteWithItems(ctx: RLSContext, id: string): Promise<{ creditNote: CreditNote; items: CreditNoteItem[]; client: Client | null } | undefined> {
    const tenantId = requireTenant(ctx);
    const creditNote = await this.getCreditNote(ctx, id);
    if (!creditNote) return undefined;

    const items = await db
      .select()
      .from(schema.creditNoteItems)
      .where(and(
        eq(schema.creditNoteItems.creditNoteId, id),
        eq(schema.creditNoteItems.tenantId, tenantId)
      ));

    const client = await this.getClient(ctx, creditNote.clientId);

    return { creditNote, items, client: client || null };
  }

  async createCreditNote(ctx: RLSContext, creditNote: InsertCreditNote, items: InsertCreditNoteItem[]): Promise<CreditNote> {
    const tenantId = requireTenant(ctx);
    const creditNoteNumber = await this.generateCreditNoteNumber(tenantId);

    const [newCreditNote] = await db
      .insert(schema.creditNotes)
      .values({
        ...creditNote,
        creditNoteNumber,
        tenantId,
      })
      .returning();

    if (items.length > 0) {
      const itemsWithCreditNoteId = items.map(item => ({
        ...item,
        creditNoteId: newCreditNote.id,
        tenantId,
      }));

      await db.insert(schema.creditNoteItems).values(itemsWithCreditNoteId);
    }

    return newCreditNote;
  }

  async updateCreditNote(ctx: RLSContext, id: string, creditNote: Partial<InsertCreditNote>): Promise<CreditNote | undefined> {
    const tenantId = requireTenant(ctx);
    const [updated] = await db
      .update(schema.creditNotes)
      .set({
        ...creditNote,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.creditNotes.id, id), eq(schema.creditNotes.tenantId, tenantId)))
      .returning();

    return updated;
  }

  async deleteCreditNote(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.creditNotes)
      .where(and(eq(schema.creditNotes.id, id), eq(schema.creditNotes.tenantId, tenantId)));
    return result.rowCount! > 0;
  }

  async getCreditNotesByClient(ctx: RLSContext, clientId: string): Promise<CreditNote[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.creditNotes)
      .where(and(
        eq(schema.creditNotes.clientId, clientId),
        eq(schema.creditNotes.tenantId, tenantId)
      ))
      .orderBy(desc(schema.creditNotes.createdAt));
  }

  async getCreditNoteStats(ctx: RLSContext): Promise<{
    total: number;
    draft: number;
    issued: number;
    applied: number;
    cancelled: number;
    totalValue: string;
  }> {
    const tenantId = requireTenant(ctx);
    const allCreditNotes = await this.getAllCreditNotes(ctx);
    const totalValue = allCreditNotes.reduce(
      (sum, creditNote) => sum + parseFloat(creditNote.total),
      0
    );

    return {
      total: allCreditNotes.length,
      draft: allCreditNotes.filter(cn => cn.status === 'draft').length,
      issued: allCreditNotes.filter(cn => cn.status === 'issued').length,
      applied: allCreditNotes.filter(cn => cn.status === 'applied').length,
      cancelled: allCreditNotes.filter(cn => cn.status === 'cancelled').length,
      totalValue: totalValue.toFixed(2),
    };
  }

  async getAvailableCredits(ctx: RLSContext, clientId?: string): Promise<CreditNote[]> {
    const tenantId = requireTenant(ctx);
    const now = new Date();
    
    const conditions = [
      eq(schema.creditNotes.tenantId, tenantId),
      or(
        eq(schema.creditNotes.status, 'issued'),
        eq(schema.creditNotes.status, 'partially_applied')
      ),
    ];
    
    if (clientId) {
      conditions.push(eq(schema.creditNotes.clientId, clientId));
    }
    
    const credits = await db.select()
      .from(schema.creditNotes)
      .where(and(...conditions))
      .orderBy(asc(schema.creditNotes.expiresAt), asc(schema.creditNotes.creditNoteDate));
    
    return credits.filter(cn => {
      const remaining = parseFloat(cn.remainingAmount || cn.total);
      const notExpired = !cn.expiresAt || new Date(cn.expiresAt) > now;
      return remaining > 0 && notExpired;
    });
  }

  async getClientCreditBalance(ctx: RLSContext, clientId: string): Promise<{ available: string; applied: string; expired: string; total: string }> {
    const tenantId = requireTenant(ctx);
    const now = new Date();
    
    const allCredits = await db.select()
      .from(schema.creditNotes)
      .where(and(
        eq(schema.creditNotes.tenantId, tenantId),
        eq(schema.creditNotes.clientId, clientId)
      ));
    
    let available = 0;
    let applied = 0;
    let expired = 0;
    let total = 0;
    
    for (const cn of allCredits) {
      const cnTotal = parseFloat(cn.total);
      const cnApplied = parseFloat(cn.appliedTotal || '0');
      const cnRemaining = parseFloat(cn.remainingAmount || cn.total);
      
      total += cnTotal;
      applied += cnApplied;
      
      if (cn.status === 'expired' || (cn.expiresAt && new Date(cn.expiresAt) <= now)) {
        expired += cnRemaining;
      } else if (cn.status === 'issued' || cn.status === 'partially_applied') {
        available += cnRemaining;
      }
    }
    
    return {
      available: available.toFixed(2),
      applied: applied.toFixed(2),
      expired: expired.toFixed(2),
      total: total.toFixed(2),
    };
  }

  async getAllClientCreditBalances(ctx: RLSContext): Promise<Array<{ clientId: string; clientName: string; available: string; creditCount: number }>> {
    const tenantId = requireTenant(ctx);
    const clients = await this.getAllClients(ctx);
    const availableCredits = await this.getAvailableCredits(ctx);
    
    const clientBalances = new Map<string, { available: number; count: number }>();
    
    for (const credit of availableCredits) {
      const existing = clientBalances.get(credit.clientId) || { available: 0, count: 0 };
      existing.available += parseFloat(credit.remainingAmount || credit.total);
      existing.count += 1;
      clientBalances.set(credit.clientId, existing);
    }
    
    const result = [];
    for (const [clientId, balance] of clientBalances) {
      const client = clients.find(c => c.id === clientId);
      if (client && balance.available > 0) {
        result.push({
          clientId,
          clientName: client.name,
          available: balance.available.toFixed(2),
          creditCount: balance.count,
        });
      }
    }
    
    return result.sort((a, b) => parseFloat(b.available) - parseFloat(a.available));
  }

  async applyCreditToInvoice(ctx: RLSContext, creditNoteId: string, invoiceId: string, amount: string, appliedBy?: string): Promise<CreditApplication> {
    const tenantId = requireTenant(ctx);
    
    const creditNote = await this.getCreditNote(ctx, creditNoteId);
    if (!creditNote) throw new Error('Credit note not found');
    
    const invoice = await this.getInvoice(ctx, invoiceId);
    if (!invoice) throw new Error('Invoice not found');
    
    if (creditNote.clientId !== invoice.clientId) {
      throw new Error('Credit note and invoice must belong to the same client');
    }
    
    const amountNum = parseFloat(amount);
    const remainingCredit = parseFloat(creditNote.remainingAmount || creditNote.total);
    
    if (amountNum > remainingCredit) {
      throw new Error('Amount exceeds available credit');
    }
    
    const invoiceBalance = parseFloat(invoice.total) - parseFloat(invoice.amountPaid || '0');
    if (amountNum > invoiceBalance) {
      throw new Error('Amount exceeds invoice balance');
    }
    
    const [application] = await db.insert(schema.creditApplications).values({
      tenantId,
      creditNoteId,
      invoiceId,
      amountApplied: amount,
      appliedBy,
    }).returning();
    
    const newRemainingCredit = (remainingCredit - amountNum).toFixed(2);
    const newAppliedTotal = (parseFloat(creditNote.appliedTotal || '0') + amountNum).toFixed(2);
    const newStatus = parseFloat(newRemainingCredit) <= 0 ? 'applied' : 'partially_applied';
    
    await db.update(schema.creditNotes)
      .set({
        remainingAmount: newRemainingCredit,
        appliedTotal: newAppliedTotal,
        lastAppliedAt: new Date(),
        status: newStatus,
        updatedAt: new Date(),
      })
      .where(eq(schema.creditNotes.id, creditNoteId));
    
    const newPaidAmount = (parseFloat(invoice.amountPaid || '0') + amountNum).toFixed(2);
    const newInvoiceStatus = parseFloat(newPaidAmount) >= parseFloat(invoice.total) ? 'paid' : 
      parseFloat(newPaidAmount) > 0 ? 'partially_paid' : invoice.status;
    
    await db.update(schema.invoices)
      .set({
        amountPaid: newPaidAmount,
        status: newInvoiceStatus,
        updatedAt: new Date(),
      })
      .where(eq(schema.invoices.id, invoiceId));
    
    return application;
  }

  async autoApplyCreditsToInvoice(ctx: RLSContext, invoiceId: string): Promise<CreditApplication[]> {
    const invoice = await this.getInvoice(ctx, invoiceId);
    if (!invoice) throw new Error('Invoice not found');
    
    const applications: CreditApplication[] = [];
    let remainingBalance = parseFloat(invoice.total) - parseFloat(invoice.amountPaid || '0');
    
    if (remainingBalance <= 0) return applications;
    
    const availableCredits = await this.getAvailableCredits(ctx, invoice.clientId);
    const autoApplyCredits = availableCredits.filter(cn => cn.autoApply);
    
    for (const credit of autoApplyCredits) {
      if (remainingBalance <= 0) break;
      
      const creditRemaining = parseFloat(credit.remainingAmount || credit.total);
      const amountToApply = Math.min(creditRemaining, remainingBalance);
      
      if (amountToApply > 0) {
        const application = await this.applyCreditToInvoice(
          ctx,
          credit.id,
          invoiceId,
          amountToApply.toFixed(2)
        );
        applications.push(application);
        remainingBalance -= amountToApply;
      }
    }
    
    return applications;
  }

  async getCreditApplications(ctx: RLSContext, creditNoteId: string): Promise<CreditApplication[]> {
    const tenantId = requireTenant(ctx);
    return db.select()
      .from(schema.creditApplications)
      .where(and(
        eq(schema.creditApplications.creditNoteId, creditNoteId),
        eq(schema.creditApplications.tenantId, tenantId)
      ))
      .orderBy(desc(schema.creditApplications.appliedAt));
  }

  async getCreditApplicationsForInvoice(ctx: RLSContext, invoiceId: string): Promise<CreditApplication[]> {
    const tenantId = requireTenant(ctx);
    return db.select()
      .from(schema.creditApplications)
      .where(and(
        eq(schema.creditApplications.invoiceId, invoiceId),
        eq(schema.creditApplications.tenantId, tenantId)
      ))
      .orderBy(desc(schema.creditApplications.appliedAt));
  }

  async reverseCreditApplication(ctx: RLSContext, applicationId: string, reason: string, reversedBy?: string): Promise<CreditApplication | undefined> {
    const tenantId = requireTenant(ctx);
    
    const [application] = await db.select()
      .from(schema.creditApplications)
      .where(and(
        eq(schema.creditApplications.id, applicationId),
        eq(schema.creditApplications.tenantId, tenantId)
      ));
    
    if (!application || application.reversedAt) return undefined;
    
    const amount = parseFloat(application.amountApplied);
    
    const creditNote = await this.getCreditNote(ctx, application.creditNoteId);
    if (creditNote) {
      const newRemaining = (parseFloat(creditNote.remainingAmount || '0') + amount).toFixed(2);
      const newApplied = (parseFloat(creditNote.appliedTotal || '0') - amount).toFixed(2);
      const newStatus = parseFloat(newApplied) <= 0 ? 'issued' : 'partially_applied';
      
      await db.update(schema.creditNotes)
        .set({
          remainingAmount: newRemaining,
          appliedTotal: newApplied,
          status: newStatus,
          updatedAt: new Date(),
        })
        .where(eq(schema.creditNotes.id, application.creditNoteId));
    }
    
    const invoice = await this.getInvoice(ctx, application.invoiceId);
    if (invoice) {
      const newPaidAmount = (parseFloat(invoice.amountPaid || '0') - amount).toFixed(2);
      const newStatus = parseFloat(newPaidAmount) <= 0 ? 'sent' : 'partially_paid';
      
      await db.update(schema.invoices)
        .set({
          amountPaid: newPaidAmount,
          status: newStatus,
          updatedAt: new Date(),
        })
        .where(eq(schema.invoices.id, application.invoiceId));
    }
    
    const [updated] = await db.update(schema.creditApplications)
      .set({
        reversedAt: new Date(),
        reversedBy,
        reversalReason: reason,
      })
      .where(eq(schema.creditApplications.id, applicationId))
      .returning();
    
    return updated;
  }

  async getExpiringCredits(ctx: RLSContext, days: number): Promise<CreditNote[]> {
    const tenantId = requireTenant(ctx);
    const now = new Date();
    const futureDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
    
    return db.select()
      .from(schema.creditNotes)
      .where(and(
        eq(schema.creditNotes.tenantId, tenantId),
        or(
          eq(schema.creditNotes.status, 'issued'),
          eq(schema.creditNotes.status, 'partially_applied')
        ),
        gte(schema.creditNotes.expiresAt, now),
        lte(schema.creditNotes.expiresAt, futureDate)
      ))
      .orderBy(asc(schema.creditNotes.expiresAt));
  }

  async processExpiredCredits(ctx: RLSContext): Promise<number> {
    const tenantId = requireTenant(ctx);
    const now = new Date();
    
    const result = await db.update(schema.creditNotes)
      .set({
        status: 'expired',
        updatedAt: now,
      })
      .where(and(
        eq(schema.creditNotes.tenantId, tenantId),
        or(
          eq(schema.creditNotes.status, 'issued'),
          eq(schema.creditNotes.status, 'partially_applied')
        ),
        lte(schema.creditNotes.expiresAt, now)
      ));
    
    return result.rowCount || 0;
  }

  private async generateCreditNoteNumber(tenantId: string): Promise<string> {
    const today = new Date();
    const datePrefix = today.toISOString().slice(0, 10).replace(/-/g, '');
    
    const existingCreditNotes = await db
      .select()
      .from(schema.creditNotes)
      .where(and(
        sql`${schema.creditNotes.creditNoteNumber} LIKE ${datePrefix + '-%'}`,
        eq(schema.creditNotes.tenantId, tenantId)
      ));
    
    const dailySequence = existingCreditNotes.length + 1;
    const sequenceNumber = dailySequence.toString().padStart(3, '0');
    
    return `${datePrefix}-${sequenceNumber}`;
  }

  async getAllRecurringInvoices(ctx: RLSContext): Promise<RecurringInvoice[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.recurringInvoices)
      .where(eq(schema.recurringInvoices.tenantId, tenantId))
      .orderBy(desc(schema.recurringInvoices.createdAt));
  }

  async getRecurringInvoice(ctx: RLSContext, id: string): Promise<RecurringInvoice | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.recurringInvoices)
      .where(and(eq(schema.recurringInvoices.id, id), eq(schema.recurringInvoices.tenantId, tenantId)));
    return result[0];
  }

  async getRecurringInvoiceWithItems(ctx: RLSContext, id: string): Promise<{ recurringInvoice: RecurringInvoice; items: RecurringInvoiceItem[] } | undefined> {
    const tenantId = requireTenant(ctx);
    const recurringInvoice = await this.getRecurringInvoice(ctx, id);
    if (!recurringInvoice) return undefined;

    const items = await db
      .select()
      .from(schema.recurringInvoiceItems)
      .where(and(
        eq(schema.recurringInvoiceItems.recurringInvoiceId, id),
        eq(schema.recurringInvoiceItems.tenantId, tenantId)
      ));

    return { recurringInvoice, items };
  }

  private async generateRecurringInvoiceNumber(): Promise<string> {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const datePrefix = `${year}${month}${day}`;
    
    // Find all recurring invoices with today's date prefix
    const todayRecurringInvoices = await db
      .select({ recurringNumber: schema.recurringInvoices.recurringNumber })
      .from(schema.recurringInvoices)
      .where(sql`${schema.recurringInvoices.recurringNumber} LIKE ${`${datePrefix}-%`}`)
      .orderBy(desc(schema.recurringInvoices.recurringNumber));
    
    // Extract the highest serial number for today
    let nextSerial = 1;
    if (todayRecurringInvoices.length > 0) {
      const lastRecurringNumber = todayRecurringInvoices[0].recurringNumber;
      const serialPart = lastRecurringNumber.split('-')[1];
      if (serialPart) {
        nextSerial = parseInt(serialPart, 10) + 1;
      }
    }
    
    // Format: YYYYMMDD-XXX (e.g., 20251027-001)
    return `${datePrefix}-${String(nextSerial).padStart(3, '0')}`;
  }

  async createRecurringInvoice(ctx: RLSContext, recurringInvoice: InsertRecurringInvoice, items: Omit<InsertRecurringInvoiceItem, 'recurringInvoiceId'>[]): Promise<RecurringInvoice> {
    const tenantId = requireTenant(ctx);
    // Auto-generate recurring invoice number if not provided
    const recurringNumber = recurringInvoice.recurringNumber || await this.generateRecurringInvoiceNumber();
    
    // Use transaction to ensure atomic creation
    return await db.transaction(async (tx) => {
      const result = await tx.insert(schema.recurringInvoices).values({
        ...recurringInvoice,
        recurringNumber,
        tenantId,
      }).returning();
      const createdRecurringInvoice = result[0];

      const itemsWithRecurringInvoiceId = items.map(item => ({
        ...item,
        recurringInvoiceId: createdRecurringInvoice.id,
        tenantId,
      }));

      await tx.insert(schema.recurringInvoiceItems).values(itemsWithRecurringInvoiceId);

      return createdRecurringInvoice;
    });
  }

  async updateRecurringInvoice(ctx: RLSContext, id: string, recurringInvoice: Partial<InsertRecurringInvoice>): Promise<RecurringInvoice | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.recurringInvoices)
      .set({ ...recurringInvoice, updatedAt: new Date() })
      .where(and(eq(schema.recurringInvoices.id, id), eq(schema.recurringInvoices.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async deleteRecurringInvoice(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.recurringInvoices)
      .where(and(eq(schema.recurringInvoices.id, id), eq(schema.recurringInvoices.tenantId, tenantId)))
      .returning();
    return result.length > 0;
  }

  async pauseRecurringInvoice(ctx: RLSContext, id: string, reason?: string): Promise<RecurringInvoice | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.recurringInvoices)
      .set({
        isPaused: true,
        pausedAt: new Date(),
        pausedReason: reason || null,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.recurringInvoices.id, id), eq(schema.recurringInvoices.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async resumeRecurringInvoice(ctx: RLSContext, id: string): Promise<RecurringInvoice | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.recurringInvoices)
      .set({
        isPaused: false,
        pausedAt: null,
        pausedReason: null,
        resumedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(schema.recurringInvoices.id, id), eq(schema.recurringInvoices.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async skipNextInvoice(ctx: RLSContext, id: string): Promise<RecurringInvoice | undefined> {
    const tenantId = requireTenant(ctx);
    const recurringInvoice = await this.getRecurringInvoice(ctx, id);
    if (!recurringInvoice) return undefined;

    const skippedDate = recurringInvoice.nextInvoiceDate.toISOString();
    const existingSkipped = recurringInvoice.skippedDates || [];
    const newSkippedDates = [...existingSkipped, skippedDate];
    const nextDate = this.calculateNextInvoiceDate(
      recurringInvoice.nextInvoiceDate,
      recurringInvoice.frequency,
      recurringInvoice.customIntervalValue || undefined,
      recurringInvoice.customIntervalUnit || undefined
    );

    const result = await db
      .update(schema.recurringInvoices)
      .set({
        skippedDates: newSkippedDates,
        nextInvoiceDate: nextDate,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.recurringInvoices.id, id), eq(schema.recurringInvoices.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  private calculateNextInvoiceDate(
    currentDate: Date,
    frequency: string,
    customIntervalValue?: number,
    customIntervalUnit?: string
  ): Date {
    const next = new Date(currentDate);
    switch (frequency) {
      case "daily":
        next.setDate(next.getDate() + 1);
        break;
      case "weekly":
        next.setDate(next.getDate() + 7);
        break;
      case "bi_weekly":
        next.setDate(next.getDate() + 14);
        break;
      case "monthly":
        next.setMonth(next.getMonth() + 1);
        break;
      case "quarterly":
        next.setMonth(next.getMonth() + 3);
        break;
      case "semi_annually":
        next.setMonth(next.getMonth() + 6);
        break;
      case "yearly":
        next.setFullYear(next.getFullYear() + 1);
        break;
      case "custom":
        if (customIntervalValue && customIntervalUnit) {
          switch (customIntervalUnit) {
            case "days":
              next.setDate(next.getDate() + customIntervalValue);
              break;
            case "weeks":
              next.setDate(next.getDate() + customIntervalValue * 7);
              break;
            case "months":
              next.setMonth(next.getMonth() + customIntervalValue);
              break;
            case "years":
              next.setFullYear(next.getFullYear() + customIntervalValue);
              break;
          }
        }
        break;
    }
    return next;
  }

  async getDueRecurringInvoices(ctx: RLSContext): Promise<RecurringInvoice[]> {
    const tenantId = requireTenant(ctx);
    const now = new Date();
    return await db
      .select()
      .from(schema.recurringInvoices)
      .where(
        and(
          eq(schema.recurringInvoices.tenantId, tenantId),
          eq(schema.recurringInvoices.isActive, true),
          eq(schema.recurringInvoices.isPaused, false),
          sql`${schema.recurringInvoices.nextInvoiceDate} <= ${now}`
        )
      );
  }

  async processRecurringInvoice(ctx: RLSContext, recurringInvoiceId: string, prorationAmount?: string): Promise<Invoice> {
    const tenantId = requireTenant(ctx);
    const recurringInvoice = await this.getRecurringInvoiceWithItems(ctx, recurringInvoiceId);
    if (!recurringInvoice) {
      throw new Error("Recurring invoice not found");
    }

    const { recurringInvoice: ri, items } = recurringInvoice;
    const total = prorationAmount || ri.total;

    const invoiceData = {
      clientId: ri.clientId,
      invoiceNumber: await this.generateInvoiceNumber(tenantId),
      invoiceDate: new Date(),
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      status: "pending" as const,
      subtotal: prorationAmount || ri.subtotal,
      discount: prorationAmount ? "0" : ri.discount,
      taxAmount: prorationAmount ? "0" : ri.taxAmount,
      shippingCost: prorationAmount ? "0" : ri.shippingCost,
      adjustment: prorationAmount ? "0" : ri.adjustment,
      total,
      currency: ri.currency,
      reference: ri.reference,
      terms: ri.terms,
      notes: ri.notes ? `${ri.notes} (Auto-generated from recurring invoice ${ri.recurringNumber})` : `Auto-generated from recurring invoice ${ri.recurringNumber}`,
    };

    const invoiceItems = items.map(item => ({
      itemId: item.itemId,
      itemName: item.itemName,
      description: item.description,
      quantity: item.quantity,
      rate: item.rate,
      discount: item.discount,
      taxRate: item.taxRate,
      amount: item.amount,
    }));

    const newInvoice = await this.createInvoice(ctx, invoiceData as any, invoiceItems as any);

    const nextDate = this.calculateNextInvoiceDate(
      ri.nextInvoiceDate,
      ri.frequency,
      ri.customIntervalValue || undefined,
      ri.customIntervalUnit || undefined
    );

    await db
      .update(schema.recurringInvoices)
      .set({
        nextInvoiceDate: nextDate,
        invoicesGenerated: sql`${schema.recurringInvoices.invoicesGenerated} + 1`,
        totalAmountBilled: sql`${schema.recurringInvoices.totalAmountBilled} + ${total}`,
        lastInvoiceGeneratedAt: new Date(),
        lastProratedAmount: prorationAmount || null,
        lastProrationDate: prorationAmount ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.recurringInvoices.id, recurringInvoiceId), eq(schema.recurringInvoices.tenantId, tenantId)));

    return newInvoice;
  }

  async calculateProration(ctx: RLSContext, id: string, newTotal: string): Promise<{ proratedAmount: string; daysRemaining: number; totalDays: number }> {
    const recurringInvoice = await this.getRecurringInvoice(ctx, id);
    if (!recurringInvoice) {
      throw new Error("Recurring invoice not found");
    }

    const now = new Date();
    const lastDate = recurringInvoice.lastInvoiceGeneratedAt || recurringInvoice.startDate;
    const nextDate = recurringInvoice.nextInvoiceDate;

    const totalDays = Math.ceil((nextDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    const daysRemaining = Math.max(0, Math.ceil((nextDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));

    const dailyRate = parseFloat(newTotal) / totalDays;
    const proratedAmount = (dailyRate * daysRemaining).toFixed(2);

    return { proratedAmount, daysRemaining, totalDays };
  }

  async updateRecurringInvoicePaymentMethod(ctx: RLSContext, id: string, paymentMethodId: string): Promise<RecurringInvoice | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.recurringInvoices)
      .set({
        savedPaymentMethodId: paymentMethodId,
        updatedAt: new Date(),
      })
      .where(and(eq(schema.recurringInvoices.id, id), eq(schema.recurringInvoices.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async recordAutoPaymentAttempt(ctx: RLSContext, id: string, success: boolean, failureReason?: string): Promise<RecurringInvoice | undefined> {
    const tenantId = requireTenant(ctx);
    const updateData: any = {
      lastAutoPaymentAttempt: new Date(),
      updatedAt: new Date(),
    };

    if (success) {
      updateData.autoPaymentFailureCount = 0;
      updateData.autoPaymentFailureReason = null;
    } else {
      updateData.autoPaymentFailureCount = sql`${schema.recurringInvoices.autoPaymentFailureCount} + 1`;
      updateData.autoPaymentFailureReason = failureReason || "Unknown error";
    }

    const result = await db
      .update(schema.recurringInvoices)
      .set(updateData)
      .where(and(eq(schema.recurringInvoices.id, id), eq(schema.recurringInvoices.tenantId, tenantId)))
      .returning();
    return result[0];
  }

  async getRecurringInvoicesForAutoPayment(ctx: RLSContext): Promise<RecurringInvoice[]> {
    const tenantId = requireTenant(ctx);
    const now = new Date();
    return await db
      .select()
      .from(schema.recurringInvoices)
      .where(
        and(
          eq(schema.recurringInvoices.tenantId, tenantId),
          eq(schema.recurringInvoices.isActive, true),
          eq(schema.recurringInvoices.isPaused, false),
          eq(schema.recurringInvoices.autoPaymentEnabled, true),
          sql`${schema.recurringInvoices.savedPaymentMethodId} IS NOT NULL`,
          sql`${schema.recurringInvoices.nextInvoiceDate} <= ${now}`
        )
      );
  }

  async getAllRecurringExpenses(): Promise<RecurringExpense[]> {
    return await db.select().from(schema.recurringExpenses).orderBy(desc(schema.recurringExpenses.createdAt));
  }

  async getRecurringExpense(id: string): Promise<RecurringExpense | undefined> {
    const result = await db.select().from(schema.recurringExpenses).where(eq(schema.recurringExpenses.id, id));
    return result[0];
  }

  private async generateRecurringExpenseNumber(): Promise<string> {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const datePrefix = `${year}${month}${day}`;
    
    const todayRecurringExpenses = await db
      .select({ recurringNumber: schema.recurringExpenses.recurringNumber })
      .from(schema.recurringExpenses)
      .where(sql`${schema.recurringExpenses.recurringNumber} LIKE ${`${datePrefix}-%`}`)
      .orderBy(desc(schema.recurringExpenses.recurringNumber));
    
    let nextSerial = 1;
    if (todayRecurringExpenses.length > 0) {
      const lastRecurringNumber = todayRecurringExpenses[0].recurringNumber;
      const serialPart = lastRecurringNumber.split('-')[1];
      if (serialPart) {
        nextSerial = parseInt(serialPart, 10) + 1;
      }
    }
    
    return `${datePrefix}-${String(nextSerial).padStart(3, '0')}`;
  }

  async createRecurringExpense(recurringExpense: InsertRecurringExpense): Promise<RecurringExpense> {
    const recurringNumber = recurringExpense.recurringNumber || await this.generateRecurringExpenseNumber();
    
    const result = await db.insert(schema.recurringExpenses).values({
      ...recurringExpense,
      recurringNumber,
    }).returning();
    
    return result[0];
  }

  async updateRecurringExpense(id: string, recurringExpense: Partial<InsertRecurringExpense>): Promise<RecurringExpense | undefined> {
    const result = await db
      .update(schema.recurringExpenses)
      .set({ ...recurringExpense, updatedAt: new Date() })
      .where(eq(schema.recurringExpenses.id, id))
      .returning();
    return result[0];
  }

  async deleteRecurringExpense(id: string): Promise<boolean> {
    const result = await db.delete(schema.recurringExpenses).where(eq(schema.recurringExpenses.id, id)).returning();
    return result.length > 0;
  }

  async getAllDeliveryNotes(ctx: RLSContext): Promise<DeliveryNote[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.deliveryNotes)
      .where(eq(schema.deliveryNotes.tenantId, tenantId))
      .orderBy(desc(schema.deliveryNotes.deliveryDate));
  }

  async getDeliveryNote(ctx: RLSContext, id: string): Promise<DeliveryNote | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .select()
      .from(schema.deliveryNotes)
      .where(and(
        eq(schema.deliveryNotes.id, id),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ));
    return result[0];
  }

  async getDeliveryNoteWithItems(ctx: RLSContext, id: string): Promise<{ deliveryNote: DeliveryNote; items: DeliveryNoteItem[] } | undefined> {
    const deliveryNote = await this.getDeliveryNote(ctx, id);
    if (!deliveryNote) return undefined;

    const items = await db
      .select()
      .from(schema.deliveryNoteItems)
      .where(eq(schema.deliveryNoteItems.deliveryNoteId, id));

    return { deliveryNote, items };
  }

  async createDeliveryNote(ctx: RLSContext, deliveryNote: InsertDeliveryNote, items: InsertDeliveryNoteItem[]): Promise<DeliveryNote> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.deliveryNotes).values({
      ...deliveryNote,
      tenantId,
    }).returning();
    const createdDeliveryNote = result[0];

    const itemsWithDeliveryNoteId = items.map(item => ({
      ...item,
      tenantId,
      deliveryNoteId: createdDeliveryNote.id
    }));

    await db.insert(schema.deliveryNoteItems).values(itemsWithDeliveryNoteId);

    return createdDeliveryNote;
  }

  async updateDeliveryNote(ctx: RLSContext, id: string, deliveryNote: Partial<InsertDeliveryNote>): Promise<DeliveryNote | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.deliveryNotes)
      .set({ ...deliveryNote, updatedAt: new Date() })
      .where(and(
        eq(schema.deliveryNotes.id, id),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async updateDeliveryNoteWithItems(ctx: RLSContext, id: string, deliveryNote: Partial<InsertDeliveryNote>, items: InsertDeliveryNoteItem[]): Promise<DeliveryNote> {
    const tenantId = requireTenant(ctx);
    
    // Update delivery note
    const result = await db
      .update(schema.deliveryNotes)
      .set({ ...deliveryNote, updatedAt: new Date() })
      .where(and(
        eq(schema.deliveryNotes.id, id),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ))
      .returning();
    
    const updatedDeliveryNote = result[0];
    if (!updatedDeliveryNote) {
      throw new Error("Delivery note not found");
    }

    // Delete existing items
    await db.delete(schema.deliveryNoteItems).where(eq(schema.deliveryNoteItems.deliveryNoteId, id));

    // Insert new items
    if (items.length > 0) {
      const itemsWithDeliveryNoteId = items.map(item => ({
        ...item,
        tenantId,
        deliveryNoteId: id
      }));
      await db.insert(schema.deliveryNoteItems).values(itemsWithDeliveryNoteId);
    }

    return updatedDeliveryNote;
  }

  async deleteDeliveryNote(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .delete(schema.deliveryNotes)
      .where(and(
        eq(schema.deliveryNotes.id, id),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ))
      .returning();
    return result.length > 0;
  }

  async getDeliveryNotesByClient(ctx: RLSContext, clientId: string): Promise<DeliveryNote[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.deliveryNotes)
      .where(and(
        eq(schema.deliveryNotes.clientId, clientId),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ))
      .orderBy(desc(schema.deliveryNotes.deliveryDate));
  }

  async createDeliveryProof(ctx: RLSContext, proof: InsertDeliveryProof): Promise<DeliveryProof> {
    // Validate that delivery note exists and belongs to tenant
    const deliveryNote = await this.getDeliveryNote(ctx, proof.deliveryNoteId);
    if (!deliveryNote) {
      throw new Error("Delivery note not found or access denied");
    }
    
    const result = await db.insert(schema.deliveryProofs).values(proof).returning();
    return result[0];
  }

  async getDeliveryProofs(ctx: RLSContext, deliveryNoteId: string): Promise<DeliveryProof[]> {
    // Validate that delivery note exists and belongs to tenant
    const deliveryNote = await this.getDeliveryNote(ctx, deliveryNoteId);
    if (!deliveryNote) {
      return [];
    }
    
    return await db
      .select()
      .from(schema.deliveryProofs)
      .where(eq(schema.deliveryProofs.deliveryNoteId, deliveryNoteId))
      .orderBy(desc(schema.deliveryProofs.createdAt));
  }

  async deleteDeliveryProof(ctx: RLSContext, id: string): Promise<boolean> {
    // First get the proof to validate tenant access via delivery note
    const proof = await db.select().from(schema.deliveryProofs).where(eq(schema.deliveryProofs.id, id));
    if (proof.length === 0) return false;
    
    const deliveryNote = await this.getDeliveryNote(ctx, proof[0].deliveryNoteId);
    if (!deliveryNote) {
      throw new Error("Access denied");
    }
    
    const result = await db.delete(schema.deliveryProofs).where(eq(schema.deliveryProofs.id, id)).returning();
    return result.length > 0;
  }

  async createDeliveryEvent(ctx: RLSContext, event: InsertDeliveryEvent): Promise<DeliveryEvent> {
    // Validate that delivery note exists and belongs to tenant
    const deliveryNote = await this.getDeliveryNote(ctx, event.deliveryNoteId);
    if (!deliveryNote) {
      throw new Error("Delivery note not found or access denied");
    }
    
    const result = await db.insert(schema.deliveryEvents).values(event).returning();
    return result[0];
  }

  async getDeliveryEvents(ctx: RLSContext, deliveryNoteId: string): Promise<DeliveryEvent[]> {
    // Validate that delivery note exists and belongs to tenant
    const deliveryNote = await this.getDeliveryNote(ctx, deliveryNoteId);
    if (!deliveryNote) {
      return [];
    }
    
    return await db
      .select()
      .from(schema.deliveryEvents)
      .where(eq(schema.deliveryEvents.deliveryNoteId, deliveryNoteId))
      .orderBy(desc(schema.deliveryEvents.timestamp));
  }

  async getDeliveryEventTimeline(ctx: RLSContext, deliveryNoteId: string): Promise<DeliveryEvent[]> {
    // Validate that delivery note exists and belongs to tenant
    const deliveryNote = await this.getDeliveryNote(ctx, deliveryNoteId);
    if (!deliveryNote) {
      return [];
    }
    
    return await db
      .select()
      .from(schema.deliveryEvents)
      .where(eq(schema.deliveryEvents.deliveryNoteId, deliveryNoteId))
      .orderBy(schema.deliveryEvents.timestamp);
  }

  async createDeliveryQrCode(ctx: RLSContext, qrCode: InsertDeliveryQrCode): Promise<DeliveryQrCode> {
    // Validate that delivery note exists and belongs to tenant
    const deliveryNote = await this.getDeliveryNote(ctx, qrCode.deliveryNoteId);
    if (!deliveryNote) {
      throw new Error("Delivery note not found or access denied");
    }
    
    const result = await db.insert(schema.deliveryQrCodes).values(qrCode).returning();
    return result[0];
  }

  async getDeliveryQrCode(ctx: RLSContext, deliveryNoteId: string): Promise<DeliveryQrCode | undefined> {
    // Validate that delivery note exists and belongs to tenant
    const deliveryNote = await this.getDeliveryNote(ctx, deliveryNoteId);
    if (!deliveryNote) {
      return undefined;
    }
    
    const result = await db
      .select()
      .from(schema.deliveryQrCodes)
      .where(eq(schema.deliveryQrCodes.deliveryNoteId, deliveryNoteId))
      .orderBy(desc(schema.deliveryQrCodes.createdAt))
      .limit(1);
    return result[0];
  }

  async getDeliveryQrCodeByToken(ctx: RLSContext, qrData: string): Promise<DeliveryQrCode | undefined> {
    const tenantId = requireTenant(ctx);
    
    // Join with delivery notes to ensure tenant isolation
    const result = await db
      .select({
        id: schema.deliveryQrCodes.id,
        tenantId: schema.deliveryQrCodes.tenantId,
        deliveryNoteId: schema.deliveryQrCodes.deliveryNoteId,
        qrData: schema.deliveryQrCodes.qrData,
        qrImageUrl: schema.deliveryQrCodes.qrImageUrl,
        createdAt: schema.deliveryQrCodes.createdAt,
        expiresAt: schema.deliveryQrCodes.expiresAt,
      })
      .from(schema.deliveryQrCodes)
      .innerJoin(schema.deliveryNotes, eq(schema.deliveryQrCodes.deliveryNoteId, schema.deliveryNotes.id))
      .where(and(
        eq(schema.deliveryQrCodes.qrData, qrData),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ));
    
    return result[0];
  }

  async validateDeliveryQrCode(ctx: RLSContext, qrData: string): Promise<{ valid: boolean; deliveryNoteId?: string }> {
    const qrCode = await this.getDeliveryQrCodeByToken(ctx, qrData);
    
    if (!qrCode) {
      return { valid: false };
    }

    if (qrCode.expiresAt && new Date(qrCode.expiresAt) < new Date()) {
      return { valid: false };
    }

    return { valid: true, deliveryNoteId: qrCode.deliveryNoteId };
  }

  // Enhanced Delivery Operations
  async saveDeliverySignature(ctx: RLSContext, id: string, signatureData: { signatureUrl: string; signerName: string; signedAt: Date }): Promise<DeliveryNote | undefined> {
    const tenantId = requireTenant(ctx);
    const [updated] = await db.update(schema.deliveryNotes)
      .set({
        signatureUrl: signatureData.signatureUrl,
        signerName: signatureData.signerName,
        signedAt: signatureData.signedAt,
        updatedAt: new Date(),
      })
      .where(and(
        eq(schema.deliveryNotes.id, id),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ))
      .returning();
    return updated;
  }

  async getPartialDeliveries(ctx: RLSContext, sourceOrderId: string): Promise<DeliveryNote[]> {
    const tenantId = requireTenant(ctx);
    return db.select()
      .from(schema.deliveryNotes)
      .where(and(
        eq(schema.deliveryNotes.salesOrderId, sourceOrderId),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ))
      .orderBy(schema.deliveryNotes.deliverySequence);
  }

  async createPartialDelivery(ctx: RLSContext, parentDeliveryId: string, items: InsertDeliveryNoteItem[]): Promise<DeliveryNote> {
    const tenantId = requireTenant(ctx);
    const parent = await this.getDeliveryNote(ctx, parentDeliveryId);
    if (!parent) throw new Error('Parent delivery note not found');

    const existingPartials = await db.select()
      .from(schema.deliveryNotes)
      .where(and(
        eq(schema.deliveryNotes.parentDeliveryId, parentDeliveryId),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ));
    
    const sequence = existingPartials.length + 2;
    const deliveryNoteNumber = `${parent.deliveryNoteNumber}-P${sequence}`;

    const [newDelivery] = await db.insert(schema.deliveryNotes).values({
      tenantId,
      deliveryNoteNumber,
      clientId: parent.clientId,
      invoiceId: parent.invoiceId,
      salesOrderId: parent.salesOrderId,
      deliveryDate: new Date(),
      status: 'draft',
      deliveryAddress: parent.deliveryAddress,
      contactPerson: parent.contactPerson,
      contactPhone: parent.contactPhone,
      isPartialDelivery: true,
      parentDeliveryId,
      deliverySequence: sequence,
    }).returning();

    if (items.length > 0) {
      await db.insert(schema.deliveryNoteItems).values(
        items.map(item => ({
          ...item,
          tenantId,
          deliveryNoteId: newDelivery.id,
        }))
      );
    }

    return newDelivery;
  }

  async getDeliveryFulfillmentStatus(ctx: RLSContext, sourceOrderItemId: string): Promise<{ totalOrdered: string; totalDelivered: string; pending: string; deliveries: DeliveryNote[] }> {
    const tenantId = requireTenant(ctx);
    
    const items = await db.select()
      .from(schema.deliveryNoteItems)
      .innerJoin(schema.deliveryNotes, eq(schema.deliveryNoteItems.deliveryNoteId, schema.deliveryNotes.id))
      .where(and(
        eq(schema.deliveryNoteItems.sourceOrderItemId, sourceOrderItemId),
        eq(schema.deliveryNoteItems.tenantId, tenantId)
      ));

    let totalOrdered = 0;
    let totalDelivered = 0;
    const deliveryIds = new Set<string>();

    for (const item of items) {
      totalOrdered = Math.max(totalOrdered, parseFloat(item.delivery_note_items.quantityOrdered || '0'));
      totalDelivered += parseFloat(item.delivery_note_items.quantityDelivered || '0');
      deliveryIds.add(item.delivery_notes.id);
    }

    const deliveries: DeliveryNote[] = [];
    for (const id of Array.from(deliveryIds)) {
      const delivery = await this.getDeliveryNote(ctx, id);
      if (delivery) deliveries.push(delivery);
    }

    return {
      totalOrdered: totalOrdered.toFixed(2),
      totalDelivered: totalDelivered.toFixed(2),
      pending: (totalOrdered - totalDelivered).toFixed(2),
      deliveries,
    };
  }

  // Delivery Routes
  async createDeliveryRoute(ctx: RLSContext, route: schema.InsertDeliveryRoute): Promise<schema.DeliveryRoute> {
    const tenantId = requireTenant(ctx);
    const [created] = await db.insert(schema.deliveryRoutes).values({
      ...route,
      tenantId,
    }).returning();
    return created;
  }

  async getDeliveryRoute(ctx: RLSContext, id: string): Promise<schema.DeliveryRoute | undefined> {
    const tenantId = requireTenant(ctx);
    const [route] = await db.select()
      .from(schema.deliveryRoutes)
      .where(and(
        eq(schema.deliveryRoutes.id, id),
        eq(schema.deliveryRoutes.tenantId, tenantId)
      ));
    return route;
  }

  async getAllDeliveryRoutes(ctx: RLSContext): Promise<schema.DeliveryRoute[]> {
    const tenantId = requireTenant(ctx);
    return db.select()
      .from(schema.deliveryRoutes)
      .where(eq(schema.deliveryRoutes.tenantId, tenantId))
      .orderBy(desc(schema.deliveryRoutes.routeDate));
  }

  async getDeliveryRoutesByDate(ctx: RLSContext, date: Date): Promise<schema.DeliveryRoute[]> {
    const tenantId = requireTenant(ctx);
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    return db.select()
      .from(schema.deliveryRoutes)
      .where(and(
        eq(schema.deliveryRoutes.tenantId, tenantId),
        gte(schema.deliveryRoutes.routeDate, startOfDay),
        lte(schema.deliveryRoutes.routeDate, endOfDay)
      ));
  }

  async updateDeliveryRoute(ctx: RLSContext, id: string, route: Partial<schema.InsertDeliveryRoute>): Promise<schema.DeliveryRoute | undefined> {
    const tenantId = requireTenant(ctx);
    const [updated] = await db.update(schema.deliveryRoutes)
      .set({ ...route, updatedAt: new Date() })
      .where(and(
        eq(schema.deliveryRoutes.id, id),
        eq(schema.deliveryRoutes.tenantId, tenantId)
      ))
      .returning();
    return updated;
  }

  async deleteDeliveryRoute(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    await db.update(schema.deliveryNotes)
      .set({ routeGroupId: null, routeSequence: null })
      .where(and(
        eq(schema.deliveryNotes.routeGroupId, id),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ));
    
    const result = await db.delete(schema.deliveryRoutes)
      .where(and(
        eq(schema.deliveryRoutes.id, id),
        eq(schema.deliveryRoutes.tenantId, tenantId)
      ));
    return true;
  }

  async addDeliveriesToRoute(ctx: RLSContext, routeId: string, deliveryNoteIds: string[]): Promise<DeliveryNote[]> {
    const tenantId = requireTenant(ctx);
    const route = await this.getDeliveryRoute(ctx, routeId);
    if (!route) throw new Error('Route not found');

    const existingCount = await db.select()
      .from(schema.deliveryNotes)
      .where(and(
        eq(schema.deliveryNotes.routeGroupId, routeId),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ));

    let sequence = existingCount.length + 1;
    const updated: DeliveryNote[] = [];

    for (const id of deliveryNoteIds) {
      const [delivery] = await db.update(schema.deliveryNotes)
        .set({ routeGroupId: routeId, routeSequence: sequence++ })
        .where(and(
          eq(schema.deliveryNotes.id, id),
          eq(schema.deliveryNotes.tenantId, tenantId)
        ))
        .returning();
      if (delivery) updated.push(delivery);
    }

    await this.updateDeliveryRoute(ctx, routeId, { totalStops: sequence - 1 });
    return updated;
  }

  async optimizeRoute(ctx: RLSContext, routeId: string): Promise<{ route: schema.DeliveryRoute; stops: DeliveryNote[] }> {
    const tenantId = requireTenant(ctx);
    const route = await this.getDeliveryRoute(ctx, routeId);
    if (!route) throw new Error('Route not found');

    const stops = await db.select()
      .from(schema.deliveryNotes)
      .where(and(
        eq(schema.deliveryNotes.routeGroupId, routeId),
        eq(schema.deliveryNotes.tenantId, tenantId)
      ));

    const stopsWithCoords = stops.filter(s => s.gpsLat && s.gpsLng);
    
    if (stopsWithCoords.length > 1 && route.startLat && route.startLng) {
      const startLat = parseFloat(route.startLat);
      const startLng = parseFloat(route.startLng);
      
      const sorted = stopsWithCoords.sort((a, b) => {
        const distA = Math.sqrt(
          Math.pow(parseFloat(a.gpsLat!) - startLat, 2) +
          Math.pow(parseFloat(a.gpsLng!) - startLng, 2)
        );
        const distB = Math.sqrt(
          Math.pow(parseFloat(b.gpsLat!) - startLat, 2) +
          Math.pow(parseFloat(b.gpsLng!) - startLng, 2)
        );
        return distA - distB;
      });

      for (let i = 0; i < sorted.length; i++) {
        await db.update(schema.deliveryNotes)
          .set({ routeSequence: i + 1 })
          .where(eq(schema.deliveryNotes.id, sorted[i].id));
      }
    }

    const [updatedRoute] = await db.update(schema.deliveryRoutes)
      .set({ status: 'optimized', updatedAt: new Date() })
      .where(eq(schema.deliveryRoutes.id, routeId))
      .returning();

    const optimizedStops = await db.select()
      .from(schema.deliveryNotes)
      .where(eq(schema.deliveryNotes.routeGroupId, routeId))
      .orderBy(schema.deliveryNotes.routeSequence);

    return { route: updatedRoute, stops: optimizedStops };
  }

  async getDeliveriesForRouteOptimization(ctx: RLSContext, date: Date, driverId?: string): Promise<DeliveryNote[]> {
    const tenantId = requireTenant(ctx);
    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const conditions = [
      eq(schema.deliveryNotes.tenantId, tenantId),
      gte(schema.deliveryNotes.deliveryDate, startOfDay),
      lte(schema.deliveryNotes.deliveryDate, endOfDay),
      or(
        eq(schema.deliveryNotes.status, 'draft'),
        eq(schema.deliveryNotes.status, 'dispatched')
      ),
    ];

    if (driverId) {
      conditions.push(eq(schema.deliveryNotes.assignedTo, driverId));
    }

    return db.select()
      .from(schema.deliveryNotes)
      .where(and(...conditions));
  }

  // Barcode Scanning
  async recordBarcodeScan(ctx: RLSContext, scan: schema.InsertBarcodeScanEvent): Promise<schema.BarcodeScanEvent> {
    const tenantId = requireTenant(ctx);
    const [created] = await db.insert(schema.barcodeScanEvents).values({
      ...scan,
      tenantId,
    }).returning();
    return created;
  }

  async getBarcodeScansByDeliveryNote(ctx: RLSContext, deliveryNoteId: string): Promise<schema.BarcodeScanEvent[]> {
    const tenantId = requireTenant(ctx);
    return db.select()
      .from(schema.barcodeScanEvents)
      .where(and(
        eq(schema.barcodeScanEvents.deliveryNoteId, deliveryNoteId),
        eq(schema.barcodeScanEvents.tenantId, tenantId)
      ))
      .orderBy(desc(schema.barcodeScanEvents.scannedAt));
  }

  async getItemByBarcode(ctx: RLSContext, barcode: string): Promise<Item | undefined> {
    const tenantId = requireTenant(ctx);
    const [item] = await db.select()
      .from(schema.items)
      .where(and(
        or(
          eq(schema.items.sku, barcode),
          eq(schema.items.barcode, barcode)
        ),
        eq(schema.items.tenantId, tenantId)
      ));
    return item;
  }

  // Fulfillment History
  async recordFulfillment(ctx: RLSContext, fulfillment: schema.InsertFulfillmentHistory): Promise<schema.FulfillmentHistory> {
    const tenantId = requireTenant(ctx);
    const [created] = await db.insert(schema.fulfillmentHistory).values({
      ...fulfillment,
      tenantId,
    }).returning();
    return created;
  }

  async getFulfillmentHistory(ctx: RLSContext, sourceOrderItemId: string): Promise<schema.FulfillmentHistory[]> {
    const tenantId = requireTenant(ctx);
    return db.select()
      .from(schema.fulfillmentHistory)
      .where(and(
        eq(schema.fulfillmentHistory.sourceOrderItemId, sourceOrderItemId),
        eq(schema.fulfillmentHistory.tenantId, tenantId)
      ))
      .orderBy(desc(schema.fulfillmentHistory.fulfilledAt));
  }

  async getRevenueByClient(ctx: RLSContext): Promise<Array<{ clientId: string; clientName: string; revenue: string }>> {
    const tenantId = requireTenant(ctx);
    const invoices = await this.getAllInvoices(ctx);
    const clients = await this.getAllClients(ctx);
    
    const revenueMap = new Map<string, number>();
    
    invoices
      .filter(inv => inv.status === 'paid')
      .forEach(inv => {
        const current = revenueMap.get(inv.clientId) || 0;
        revenueMap.set(inv.clientId, current + parseFloat(inv.total));
      });
    
    return Array.from(revenueMap.entries())
      .map(([clientId, revenue]) => {
        const client = clients.find(c => c.id === clientId);
        return {
          clientId,
          clientName: client?.name || 'Unknown Client',
          revenue: revenue.toFixed(2)
        };
      })
      .sort((a, b) => parseFloat(b.revenue) - parseFloat(a.revenue));
  }

  async getExpensesByCategory(ctx: RLSContext): Promise<Array<{ category: string; totalAmount: string }>> {
    const tenantId = requireTenant(ctx);
    const expenses = await this.getAllExpenses(ctx);
    
    const categoryMap = new Map<string, number>();
    
    expenses.forEach(exp => {
      const current = categoryMap.get(exp.category) || 0;
      categoryMap.set(exp.category, current + parseFloat(exp.amount));
    });
    
    return Array.from(categoryMap.entries())
      .map(([category, totalAmount]) => ({
        category,
        totalAmount: totalAmount.toFixed(2)
      }))
      .sort((a, b) => parseFloat(b.totalAmount) - parseFloat(a.totalAmount));
  }

  async getAllIntegrations(ctx: RLSContext): Promise<Integration[]> {
    const tenantId = requireTenant(ctx);
    const integrations = await db.select()
      .from(schema.integrations)
      .where(eq(schema.integrations.tenantId, tenantId))
      .orderBy(schema.integrations.provider);
    return integrations.map(integration => ({
      ...integration,
      config: integration.config ? JSON.parse(integration.config) : null
    }));
  }

  async getIntegration(ctx: RLSContext, id: string): Promise<Integration | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.integrations)
      .where(and(
        eq(schema.integrations.id, id),
        eq(schema.integrations.tenantId, tenantId)
      ));
    if (!result[0]) return undefined;
    return {
      ...result[0],
      config: result[0].config ? JSON.parse(result[0].config) : null
    };
  }

  async getIntegrationByProvider(ctx: RLSContext, provider: string): Promise<Integration | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.integrations)
      .where(and(
        eq(schema.integrations.provider, provider as any),
        eq(schema.integrations.tenantId, tenantId)
      ));
    if (!result[0]) return undefined;
    return {
      ...result[0],
      config: result[0].config ? JSON.parse(result[0].config) : null
    };
  }

  async createIntegration(ctx: RLSContext, integration: InsertIntegration): Promise<Integration> {
    const tenantId = requireTenant(ctx);
    const data = {
      ...integration,
      tenantId,
      config: integration.config ? JSON.stringify(integration.config) : null
    };
    const result = await db.insert(schema.integrations).values(data).returning();
    return {
      ...result[0],
      config: result[0].config ? JSON.parse(result[0].config) : null
    };
  }

  async updateIntegration(ctx: RLSContext, id: string, integration: Partial<InsertIntegration>): Promise<Integration | undefined> {
    const tenantId = requireTenant(ctx);
    const data: any = {
      ...integration,
      updatedAt: new Date()
    };
    if (integration.config !== undefined) {
      data.config = integration.config ? JSON.stringify(integration.config) : null;
    }
    const result = await db
      .update(schema.integrations)
      .set(data)
      .where(and(
        eq(schema.integrations.id, id),
        eq(schema.integrations.tenantId, tenantId)
      ))
      .returning();
    if (!result[0]) return undefined;
    return {
      ...result[0],
      config: result[0].config ? JSON.parse(result[0].config) : null
    };
  }

  async deleteIntegration(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.integrations)
      .where(and(
        eq(schema.integrations.id, id),
        eq(schema.integrations.tenantId, tenantId)
      ))
      .returning();
    return result.length > 0;
  }

  async logIntegrationEvent(ctx: RLSContext, event: InsertIntegrationEvent): Promise<IntegrationEvent> {
    const tenantId = requireTenant(ctx);
    const data = {
      ...event,
      tenantId,
      payload: event.payload ? JSON.stringify(event.payload) : null
    };
    const result = await db.insert(schema.integrationEvents).values(data).returning();
    return result[0];
  }

  async getIntegrationEvents(ctx: RLSContext, integrationId: string): Promise<IntegrationEvent[]> {
    const tenantId = requireTenant(ctx);
    const events = await db
      .select()
      .from(schema.integrationEvents)
      .where(and(
        eq(schema.integrationEvents.integrationId, integrationId),
        eq(schema.integrationEvents.tenantId, tenantId)
      ))
      .orderBy(desc(schema.integrationEvents.createdAt))
      .limit(100);
    return events.map(event => ({
      ...event,
      payload: event.payload ? JSON.parse(event.payload) : null
    }));
  }

  // Advanced List Management - Paginated Queries Implementation
  async getInvoicesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Invoice>> {
    const tenantId = requireTenant(ctx);
    const { page, perPage, sortBy, sortDirection, search, status, clientId, dateFrom, dateTo, userId, userRole } = query;
    const offset = (page - 1) * perPage;

    // Build where conditions
    const conditions: any[] = [eq(schema.invoices.tenantId, tenantId)];
    
    // Apply role-based filtering
    // Admin and Manager see everything, Accountant/Sales/Viewer have module access but see all invoices
    // Other roles are filtered out at module access level
    if (userRole === "driver" || userRole === "client") {
      // These roles should not have access to invoices module
      return {
        data: [],
        pagination: {
          page,
          perPage,
          total: 0,
          totalPages: 0,
        },
      };
    }
    
    if (status) {
      conditions.push(eq(schema.invoices.status, status as any));
    }
    if (clientId) {
      conditions.push(eq(schema.invoices.clientId, clientId));
    }
    if (dateFrom) {
      conditions.push(gte(schema.invoices.invoiceDate, dateFrom));
    }
    if (dateTo) {
      const endOfDay = new Date(dateTo);
      endOfDay.setHours(23, 59, 59, 999);
      conditions.push(lte(schema.invoices.invoiceDate, endOfDay));
    }
    if (search) {
      conditions.push(
        sql`LOWER(${schema.invoices.invoiceNumber}) LIKE ${`%${search.toLowerCase()}%`}`
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get total count
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.invoices)
      .where(whereClause);

    // Get paginated data with client name join
    let query_builder = db
      .select({
        id: schema.invoices.id,
        invoiceNumber: schema.invoices.invoiceNumber,
        clientId: schema.invoices.clientId,
        clientName: schema.clients.name,
        invoiceDate: schema.invoices.invoiceDate,
        dueDate: schema.invoices.dueDate,
        status: schema.invoices.status,
        subtotal: schema.invoices.subtotal,
        discount: schema.invoices.discount,
        taxAmount: schema.invoices.taxAmount,
        shippingCost: schema.invoices.shippingCost,
        adjustment: schema.invoices.adjustment,
        total: schema.invoices.total,
        amountPaid: schema.invoices.amountPaid,
        amountDue: schema.invoices.amountDue,
        currency: schema.invoices.currency,
        reference: schema.invoices.reference,
        terms: schema.invoices.terms,
        notes: schema.invoices.notes,
        attachments: schema.invoices.attachments,
        createdAt: schema.invoices.createdAt,
        updatedAt: schema.invoices.updatedAt,
      })
      .from(schema.invoices)
      .leftJoin(schema.clients, eq(schema.invoices.clientId, schema.clients.id))
      .where(whereClause)
      .limit(perPage)
      .offset(offset);

    // Apply sorting
    if (sortBy && (schema.invoices as any)[sortBy]) {
      const column = (schema.invoices as any)[sortBy];
      query_builder = query_builder.orderBy(sortDirection === "asc" ? asc(column) : desc(column)) as any;
    } else {
      query_builder = query_builder.orderBy(desc(schema.invoices.createdAt)) as any;
    }

    const data = await query_builder;

    return {
      data: data as any,
      pagination: {
        page,
        perPage,
        total: Number(count),
        totalPages: Math.ceil(Number(count) / perPage),
      },
    };
  }

  async getEstimatesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Estimate>> {
    const tenantId = requireTenant(ctx);
    const { page, perPage, sortBy, sortDirection, search, status, clientId, dateFrom, dateTo, userId, userRole } = query;
    const offset = (page - 1) * perPage;

    const conditions: any[] = [eq(schema.estimates.tenantId, tenantId)];
    
    // Role-based filtering: Driver and Client roles don't have access to estimates
    if (userRole === "driver" || userRole === "client") {
      return {
        data: [],
        pagination: { page, perPage, total: 0, totalPages: 0 },
      };
    }
    
    if (status) conditions.push(eq(schema.estimates.status, status as any));
    if (clientId) conditions.push(eq(schema.estimates.clientId, clientId));
    if (dateFrom) conditions.push(gte(schema.estimates.estimateDate, dateFrom));
    if (dateTo) {
      const endOfDay = new Date(dateTo);
      endOfDay.setHours(23, 59, 59, 999);
      conditions.push(lte(schema.estimates.estimateDate, endOfDay));
    }
    if (search) {
      conditions.push(sql`LOWER(${schema.estimates.estimateNumber}) LIKE ${`%${search.toLowerCase()}%`}`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.estimates)
      .where(whereClause);

    let query_builder = db
      .select({
        id: schema.estimates.id,
        estimateNumber: schema.estimates.estimateNumber,
        clientId: schema.estimates.clientId,
        clientName: schema.clients.name,
        estimateDate: schema.estimates.estimateDate,
        validUntil: schema.estimates.validUntil,
        status: schema.estimates.status,
        subtotal: schema.estimates.subtotal,
        discount: schema.estimates.discount,
        taxAmount: schema.estimates.taxAmount,
        total: schema.estimates.total,
        currency: schema.estimates.currency,
        terms: schema.estimates.terms,
        notes: schema.estimates.notes,
        convertedToInvoiceId: schema.estimates.convertedToInvoiceId,
        createdAt: schema.estimates.createdAt,
        updatedAt: schema.estimates.updatedAt,
      })
      .from(schema.estimates)
      .leftJoin(schema.clients, eq(schema.estimates.clientId, schema.clients.id))
      .where(whereClause)
      .limit(perPage)
      .offset(offset);

    if (sortBy && (schema.estimates as any)[sortBy]) {
      const column = (schema.estimates as any)[sortBy];
      query_builder = query_builder.orderBy(sortDirection === "asc" ? asc(column) : desc(column)) as any;
    } else {
      query_builder = query_builder.orderBy(desc(schema.estimates.createdAt)) as any;
    }

    const data = await query_builder;

    return {
      data: data as any,
      pagination: {
        page,
        perPage,
        total: Number(count),
        totalPages: Math.ceil(Number(count) / perPage),
      },
    };
  }

  async getDeliveryNotesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<DeliveryNote>> {
    const tenantId = requireTenant(ctx);
    const { page, perPage, sortBy, sortDirection, search, status, clientId, dateFrom, dateTo, userId, userRole } = query;
    const offset = (page - 1) * perPage;

    const conditions: any[] = [eq(schema.deliveryNotes.tenantId, tenantId)];
    
    // Apply role-based filtering
    // Drivers only see deliveries assigned to them
    if (userRole === "driver") {
      conditions.push(eq(schema.deliveryNotes.assignedTo, userId));
    }
    // Clients shouldn't have access to delivery notes module
    if (userRole === "client") {
      return {
        data: [],
        pagination: {
          page,
          perPage,
          total: 0,
          totalPages: 0,
        },
      };
    }
    
    if (status) conditions.push(eq(schema.deliveryNotes.status, status as any));
    if (clientId) conditions.push(eq(schema.deliveryNotes.clientId, clientId));
    if (dateFrom) conditions.push(gte(schema.deliveryNotes.deliveryDate, dateFrom));
    if (dateTo) {
      const endOfDay = new Date(dateTo);
      endOfDay.setHours(23, 59, 59, 999);
      conditions.push(lte(schema.deliveryNotes.deliveryDate, endOfDay));
    }
    if (search) {
      conditions.push(sql`LOWER(${schema.deliveryNotes.deliveryNoteNumber}) LIKE ${`%${search.toLowerCase()}%`}`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.deliveryNotes)
      .where(whereClause);

    let query_builder = db
      .select({
        id: schema.deliveryNotes.id,
        deliveryNoteNumber: schema.deliveryNotes.deliveryNoteNumber,
        clientId: schema.deliveryNotes.clientId,
        clientName: schema.clients.name,
        invoiceId: schema.deliveryNotes.invoiceId,
        deliveryDate: schema.deliveryNotes.deliveryDate,
        status: schema.deliveryNotes.status,
        assignedTo: schema.deliveryNotes.assignedTo,
        contactPerson: schema.deliveryNotes.contactPerson,
        contactPhone: schema.deliveryNotes.contactPhone,
        deliveryAddress: schema.deliveryNotes.deliveryAddress,
        gpsLat: schema.deliveryNotes.gpsLat,
        gpsLng: schema.deliveryNotes.gpsLng,
        trackingNumber: schema.deliveryNotes.trackingNumber,
        receivedBy: schema.deliveryNotes.receivedBy,
        receivedDate: schema.deliveryNotes.receivedDate,
        createdAt: schema.deliveryNotes.createdAt,
        updatedAt: schema.deliveryNotes.updatedAt,
      })
      .from(schema.deliveryNotes)
      .leftJoin(schema.clients, eq(schema.deliveryNotes.clientId, schema.clients.id))
      .where(whereClause)
      .limit(perPage)
      .offset(offset);

    if (sortBy && (schema.deliveryNotes as any)[sortBy]) {
      const column = (schema.deliveryNotes as any)[sortBy];
      query_builder = query_builder.orderBy(sortDirection === "asc" ? asc(column) : desc(column)) as any;
    } else {
      query_builder = query_builder.orderBy(desc(schema.deliveryNotes.createdAt)) as any;
    }

    const data = await query_builder;

    return {
      data: data as any,
      pagination: {
        page,
        perPage,
        total: Number(count),
        totalPages: Math.ceil(Number(count) / perPage),
      },
    };
  }

  async getPaymentsPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Payment>> {
    const tenantId = requireTenant(ctx);
    const { page, perPage, sortBy, sortDirection, search, dateFrom, dateTo, userId, userRole } = query;
    const offset = (page - 1) * perPage;

    const conditions: any[] = [eq(schema.payments.tenantId, tenantId)];
    
    // Role-based filtering: Sales and Driver roles don't have access to payments
    if (userRole === "sales" || userRole === "driver" || userRole === "client") {
      return {
        data: [],
        pagination: { page, perPage, total: 0, totalPages: 0 },
      };
    }
    if (dateFrom) conditions.push(gte(schema.payments.paymentDate, dateFrom));
    if (dateTo) {
      const endOfDay = new Date(dateTo);
      endOfDay.setHours(23, 59, 59, 999);
      conditions.push(lte(schema.payments.paymentDate, endOfDay));
    }
    if (search) {
      conditions.push(sql`LOWER(${schema.payments.reference}) LIKE ${`%${search.toLowerCase()}%`}`);
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.payments)
      .where(whereClause);

    let query_builder = db
      .select({
        id: schema.payments.id,
        invoiceId: schema.payments.invoiceId,
        invoiceNumber: schema.invoices.invoiceNumber,
        clientName: schema.clients.name,
        paymentDate: schema.payments.paymentDate,
        amount: schema.payments.amount,
        paymentMethod: schema.payments.paymentMethod,
        reference: schema.payments.reference,
        notes: schema.payments.notes,
        createdAt: schema.payments.createdAt,
      })
      .from(schema.payments)
      .leftJoin(schema.invoices, eq(schema.payments.invoiceId, schema.invoices.id))
      .leftJoin(schema.clients, eq(schema.invoices.clientId, schema.clients.id))
      .where(whereClause)
      .limit(perPage)
      .offset(offset);

    if (sortBy && (schema.payments as any)[sortBy]) {
      const column = (schema.payments as any)[sortBy];
      query_builder = query_builder.orderBy(sortDirection === "asc" ? asc(column) : desc(column)) as any;
    } else {
      query_builder = query_builder.orderBy(desc(schema.payments.createdAt)) as any;
    }

    const data = await query_builder;

    return {
      data: data as any,
      pagination: {
        page,
        perPage,
        total: Number(count),
        totalPages: Math.ceil(Number(count) / perPage),
      },
    };
  }

  async getRecurringInvoicesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<RecurringInvoice>> {
    const tenantId = requireTenant(ctx);
    const { page, perPage, sortBy, sortDirection, search, clientId, userId, userRole } = query;
    const offset = (page - 1) * perPage;

    const conditions: any[] = [eq(schema.recurringInvoices.tenantId, tenantId)];
    
    // Role-based filtering: Driver and Client roles don't have access to recurring invoices
    if (userRole === "driver" || userRole === "client") {
      return {
        data: [],
        pagination: { page, perPage, total: 0, totalPages: 0 },
      };
    }
    if (clientId) conditions.push(eq(schema.recurringInvoices.clientId, clientId));

    const whereClause = and(...conditions);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.recurringInvoices)
      .where(whereClause);

    let query_builder = db
      .select({
        id: schema.recurringInvoices.id,
        clientId: schema.recurringInvoices.clientId,
        clientName: schema.clients.name,
        recurringNumber: schema.recurringInvoices.recurringNumber,
        frequency: schema.recurringInvoices.frequency,
        startDate: schema.recurringInvoices.startDate,
        endDate: schema.recurringInvoices.endDate,
        nextInvoiceDate: schema.recurringInvoices.nextInvoiceDate,
        isActive: schema.recurringInvoices.isActive,
        subtotal: schema.recurringInvoices.subtotal,
        discount: schema.recurringInvoices.discount,
        taxAmount: schema.recurringInvoices.taxAmount,
        shippingCost: schema.recurringInvoices.shippingCost,
        adjustment: schema.recurringInvoices.adjustment,
        total: schema.recurringInvoices.total,
        currency: schema.recurringInvoices.currency,
        notes: schema.recurringInvoices.notes,
        createdAt: schema.recurringInvoices.createdAt,
        updatedAt: schema.recurringInvoices.updatedAt,
      })
      .from(schema.recurringInvoices)
      .leftJoin(schema.clients, eq(schema.recurringInvoices.clientId, schema.clients.id))
      .where(whereClause)
      .limit(perPage)
      .offset(offset);

    if (sortBy && (schema.recurringInvoices as any)[sortBy]) {
      const column = (schema.recurringInvoices as any)[sortBy];
      query_builder = query_builder.orderBy(sortDirection === "asc" ? asc(column) : desc(column)) as any;
    } else {
      query_builder = query_builder.orderBy(desc(schema.recurringInvoices.createdAt)) as any;
    }

    const data = await query_builder;

    return {
      data: data as any,
      pagination: {
        page,
        perPage,
        total: Number(count),
        totalPages: Math.ceil(Number(count) / perPage),
      },
    };
  }

  async getItemsPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Item>> {
    const tenantId = requireTenant(ctx);
    const { page, perPage, sortBy, sortDirection, search, userId, userRole } = query;
    const offset = (page - 1) * perPage;

    const conditions: any[] = [eq(schema.items.tenantId, tenantId)];
    
    // Role-based filtering: Driver and Client roles don't have access to items
    if (userRole === "driver" || userRole === "client") {
      return {
        data: [],
        pagination: { page, perPage, total: 0, totalPages: 0 },
      };
    }
    if (search) {
      conditions.push(
        sql`LOWER(${schema.items.name}) LIKE ${`%${search.toLowerCase()}%`} OR LOWER(${schema.items.sku}) LIKE ${`%${search.toLowerCase()}%`}`
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.items)
      .where(whereClause);

    let query_builder = db
      .select()
      .from(schema.items)
      .where(whereClause)
      .limit(perPage)
      .offset(offset);

    if (sortBy && (schema.items as any)[sortBy]) {
      const column = (schema.items as any)[sortBy];
      query_builder = query_builder.orderBy(sortDirection === "asc" ? asc(column) : desc(column)) as any;
    } else {
      query_builder = query_builder.orderBy(desc(schema.items.createdAt)) as any;
    }

    const data = await query_builder;

    return {
      data,
      pagination: {
        page,
        perPage,
        total: Number(count),
        totalPages: Math.ceil(Number(count) / perPage),
      },
    };
  }

  async getExpensesPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Expense>> {
    const tenantId = requireTenant(ctx);
    const { page, perPage, sortBy, sortDirection, search, dateFrom, dateTo, userId, userRole } = query;
    const offset = (page - 1) * perPage;

    const conditions: any[] = [eq(schema.expenses.tenantId, tenantId)];
    
    // Role-based filtering: Sales, Driver, and Client roles don't have access to expenses
    if (userRole === "sales" || userRole === "driver" || userRole === "client") {
      return {
        data: [],
        pagination: { page, perPage, total: 0, totalPages: 0 },
      };
    }
    if (dateFrom) conditions.push(gte(schema.expenses.expenseDate, dateFrom));
    if (dateTo) {
      const endOfDay = new Date(dateTo);
      endOfDay.setHours(23, 59, 59, 999);
      conditions.push(lte(schema.expenses.expenseDate, endOfDay));
    }
    if (search) {
      conditions.push(
        sql`LOWER(${schema.expenses.category}) LIKE ${`%${search.toLowerCase()}%`} OR LOWER(${schema.expenses.vendor}) LIKE ${`%${search.toLowerCase()}%`}`
      );
    }

    const whereClause = and(...conditions);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.expenses)
      .where(whereClause);

    let query_builder = db
      .select()
      .from(schema.expenses)
      .where(whereClause)
      .limit(perPage)
      .offset(offset);

    if (sortBy && (schema.expenses as any)[sortBy]) {
      const column = (schema.expenses as any)[sortBy];
      query_builder = query_builder.orderBy(sortDirection === "asc" ? asc(column) : desc(column)) as any;
    } else {
      query_builder = query_builder.orderBy(desc(schema.expenses.createdAt)) as any;
    }

    const data = await query_builder;

    return {
      data,
      pagination: {
        page,
        perPage,
        total: Number(count),
        totalPages: Math.ceil(Number(count) / perPage),
      },
    };
  }

  async getClientsPaginated(ctx: RLSContext, query: PaginationQuery): Promise<PaginatedResponse<Client>> {
    const tenantId = requireTenant(ctx);
    const { page, perPage, sortBy, sortDirection, search, userId, userRole } = query;
    const offset = (page - 1) * perPage;

    const conditions: any[] = [eq(schema.clients.tenantId, tenantId)];
    
    // Role-based filtering: Driver and Client roles don't have access to clients
    if (userRole === "driver" || userRole === "client") {
      return {
        data: [],
        pagination: { page, perPage, total: 0, totalPages: 0 },
      };
    }
    
    if (search) {
      const searchLower = `%${search.toLowerCase()}%`;
      conditions.push(
        or(
          sql`LOWER(${schema.clients.name}) LIKE ${searchLower}`,
          sql`LOWER(${schema.clients.email}) LIKE ${searchLower}`,
          sql`LOWER(${schema.clients.company}) LIKE ${searchLower}`
        )!
      );
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(schema.clients)
      .where(whereClause);

    let query_builder = db
      .select()
      .from(schema.clients)
      .where(whereClause)
      .limit(perPage)
      .offset(offset);

    if (sortBy && (schema.clients as any)[sortBy]) {
      const column = (schema.clients as any)[sortBy];
      query_builder = query_builder.orderBy(sortDirection === "asc" ? asc(column) : desc(column)) as any;
    } else {
      query_builder = query_builder.orderBy(asc(schema.clients.name)) as any;
    }

    const data = await query_builder;

    return {
      data,
      pagination: {
        page,
        perPage,
        total: Number(count),
        totalPages: Math.ceil(Number(count) / perPage),
      },
    };
  }

  // User Preferences
  async getUserPreference(ctx: RLSContext, userId: string): Promise<UserPreference | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .select()
      .from(schema.userPreferences)
      .where(
        and(
          eq(schema.userPreferences.tenantId, tenantId),
          eq(schema.userPreferences.userId, userId)
        )
      );
    return result[0];
  }

  async createUserPreference(ctx: RLSContext, pref: InsertUserPreference): Promise<UserPreference> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.userPreferences).values({ ...pref, tenantId }).returning();
    return result[0];
  }

  async updateUserPreference(ctx: RLSContext, userId: string, pref: Partial<InsertUserPreference>): Promise<UserPreference | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.userPreferences)
      .set({ ...pref, updatedAt: new Date() })
      .where(
        and(
          eq(schema.userPreferences.tenantId, tenantId),
          eq(schema.userPreferences.userId, userId)
        )
      )
      .returning();
    return result[0];
  }

  // Saved Views
  async getSavedViews(ctx: RLSContext, userId: string, module: string): Promise<SavedView[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.savedViews)
      .where(
        and(
          eq(schema.savedViews.tenantId, tenantId),
          eq(schema.savedViews.userId, userId),
          eq(schema.savedViews.module, module as any)
        )
      )
      .orderBy(desc(schema.savedViews.createdAt));
  }

  async getSavedView(ctx: RLSContext, id: string): Promise<SavedView | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .select()
      .from(schema.savedViews)
      .where(
        and(
          eq(schema.savedViews.tenantId, tenantId),
          eq(schema.savedViews.id, id)
        )
      );
    return result[0];
  }

  async createSavedView(ctx: RLSContext, view: InsertSavedView): Promise<SavedView> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.savedViews).values({ ...view, tenantId }).returning();
    return result[0];
  }

  async updateSavedView(ctx: RLSContext, id: string, view: Partial<InsertSavedView>): Promise<SavedView | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.savedViews)
      .set({ ...view, updatedAt: new Date() })
      .where(
        and(
          eq(schema.savedViews.tenantId, tenantId),
          eq(schema.savedViews.id, id)
        )
      )
      .returning();
    return result[0];
  }

  async deleteSavedView(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .delete(schema.savedViews)
      .where(
        and(
          eq(schema.savedViews.tenantId, tenantId),
          eq(schema.savedViews.id, id)
        )
      )
      .returning();
    return result.length > 0;
  }

  // Smart Filters
  async getSmartFilters(module: string): Promise<SmartFilter[]> {
    return await db
      .select()
      .from(schema.smartFilters)
      .where(
        and(
          eq(schema.smartFilters.module, module as any),
          eq(schema.smartFilters.isActive, true)
        )
      )
      .orderBy(schema.smartFilters.name);
  }

  async createSmartFilter(filter: InsertSmartFilter): Promise<SmartFilter> {
    const result = await db.insert(schema.smartFilters).values(filter).returning();
    return result[0];
  }

  // Role Assignments
  async getUserRoles(userId: string): Promise<RoleAssignment[]> {
    return await db
      .select()
      .from(schema.roleAssignments)
      .where(eq(schema.roleAssignments.userId, userId));
  }

  async createRoleAssignment(assignment: InsertRoleAssignment): Promise<RoleAssignment> {
    const result = await db.insert(schema.roleAssignments).values(assignment).returning();
    return result[0];
  }

  async deleteRoleAssignment(id: string): Promise<boolean> {
    const result = await db.delete(schema.roleAssignments).where(eq(schema.roleAssignments.id, id)).returning();
    return result.length > 0;
  }

  // Team Invitations
  async getAllTeamInvitations(): Promise<schema.TeamInvitation[]> {
    return await db
      .select()
      .from(schema.teamInvitations)
      .orderBy(desc(schema.teamInvitations.createdAt));
  }

  async getTeamInvitation(id: string): Promise<schema.TeamInvitation | undefined> {
    const result = await db
      .select()
      .from(schema.teamInvitations)
      .where(eq(schema.teamInvitations.id, id));
    return result[0];
  }

  async getTeamInvitationByToken(token: string): Promise<schema.TeamInvitation | undefined> {
    const result = await db
      .select()
      .from(schema.teamInvitations)
      .where(eq(schema.teamInvitations.token, token));
    return result[0];
  }

  async getTeamInvitationByEmail(email: string): Promise<schema.TeamInvitation | undefined> {
    const result = await db
      .select()
      .from(schema.teamInvitations)
      .where(and(
        eq(schema.teamInvitations.email, email),
        eq(schema.teamInvitations.status, "pending")
      ));
    return result[0];
  }

  async createTeamInvitation(invitation: schema.InsertTeamInvitation): Promise<schema.TeamInvitation> {
    const result = await db.insert(schema.teamInvitations).values(invitation).returning();
    return result[0];
  }

  async updateTeamInvitation(id: string, invitation: Partial<schema.InsertTeamInvitation>): Promise<schema.TeamInvitation | undefined> {
    const result = await db
      .update(schema.teamInvitations)
      .set(invitation)
      .where(eq(schema.teamInvitations.id, id))
      .returning();
    return result[0];
  }

  async deleteTeamInvitation(id: string): Promise<boolean> {
    const result = await db
      .delete(schema.teamInvitations)
      .where(eq(schema.teamInvitations.id, id))
      .returning();
    return result.length > 0;
  }

  async acceptTeamInvitation(token: string, userId: string): Promise<schema.TeamInvitation | undefined> {
    const result = await db
      .update(schema.teamInvitations)
      .set({
        status: "accepted",
        acceptedAt: new Date(),
      })
      .where(and(
        eq(schema.teamInvitations.token, token),
        eq(schema.teamInvitations.status, "pending")
      ))
      .returning();
    return result[0];
  }

  // Audit Log
  async logAudit(log: InsertAuditLog): Promise<AuditLog> {
    const data = {
      ...log,
      details: log.details ? JSON.stringify(log.details) : null
    };
    const result = await db.insert(schema.auditLog).values(data).returning();
    return result[0];
  }

  async getAuditLogs(userId?: string, module?: string, limit = 100): Promise<AuditLog[]> {
    const conditions: any[] = [];
    if (userId) conditions.push(eq(schema.auditLog.userId, userId));
    if (module) conditions.push(eq(schema.auditLog.module, module as any));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const logs = await db
      .select()
      .from(schema.auditLog)
      .where(whereClause)
      .orderBy(desc(schema.auditLog.createdAt))
      .limit(limit);

    return logs.map(log => ({
      ...log,
      details: log.details ? JSON.parse(log.details) : null
    }));
  }

  // Bulk Operations
  async bulkDeleteInvoices(ctx: RLSContext, ids: string[]): Promise<number> {
    const tenantId = requireTenant(ctx);
    if (ids.length === 0) return 0;
    const result = await db.delete(schema.invoices)
      .where(and(inArray(schema.invoices.id, ids), eq(schema.invoices.tenantId, tenantId)))
      .returning();
    return result.length;
  }

  async bulkDeleteEstimates(ctx: RLSContext, ids: string[]): Promise<number> {
    const tenantId = requireTenant(ctx);
    if (ids.length === 0) return 0;
    const result = await db.delete(schema.estimates)
      .where(and(inArray(schema.estimates.id, ids), eq(schema.estimates.tenantId, tenantId)))
      .returning();
    return result.length;
  }

  async bulkDeletePayments(ctx: RLSContext, ids: string[]): Promise<number> {
    const tenantId = requireTenant(ctx);
    if (ids.length === 0) return 0;
    const result = await db.delete(schema.payments)
      .where(and(inArray(schema.payments.id, ids), eq(schema.payments.tenantId, tenantId)))
      .returning();
    return result.length;
  }

  async bulkDeleteRecurringInvoices(ctx: RLSContext, ids: string[]): Promise<number> {
    const tenantId = requireTenant(ctx);
    if (ids.length === 0) return 0;
    const result = await db.delete(schema.recurringInvoices)
      .where(and(inArray(schema.recurringInvoices.id, ids), eq(schema.recurringInvoices.tenantId, tenantId)))
      .returning();
    return result.length;
  }

  async bulkDeleteDeliveryNotes(ctx: RLSContext, ids: string[]): Promise<number> {
    const tenantId = requireTenant(ctx);
    if (ids.length === 0) return 0;
    const result = await db.delete(schema.deliveryNotes)
      .where(and(inArray(schema.deliveryNotes.id, ids), eq(schema.deliveryNotes.tenantId, tenantId)))
      .returning();
    return result.length;
  }

  async bulkDeleteExpenses(ctx: RLSContext, ids: string[]): Promise<number> {
    const tenantId = requireTenant(ctx);
    if (ids.length === 0) return 0;
    const result = await db.delete(schema.expenses)
      .where(and(inArray(schema.expenses.id, ids), eq(schema.expenses.tenantId, tenantId)))
      .returning();
    return result.length;
  }

  // Company Settings Methods
  async getCompanySettings(ctx: RLSContext): Promise<CompanySettings | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .select()
      .from(schema.companySettings)
      .where(eq(schema.companySettings.tenantId, tenantId))
      .limit(1);
    return result[0];
  }

  async updateCompanySettings(ctx: RLSContext, settings: UpdateCompanySettings): Promise<CompanySettings> {
    const tenantId = requireTenant(ctx);
    
    // Check if settings already exist for this tenant
    const existing = await this.getCompanySettings(ctx);
    
    if (existing) {
      // Update existing settings
      const result = await db.update(schema.companySettings)
        .set({ ...settings, updatedAt: new Date() })
        .where(
          and(
            eq(schema.companySettings.tenantId, tenantId),
            eq(schema.companySettings.id, existing.id)
          )
        )
        .returning();
      return result[0];
    } else {
      // Create new settings with defaults
      const result = await db.insert(schema.companySettings)
        .values({
          tenantId,
          name: settings.name || "My Company",
          email: settings.email,
          phone: settings.phone,
          website: settings.website,
          address: settings.address,
          city: settings.city,
          state: settings.state,
          zipCode: settings.zipCode,
          country: settings.country || "USA",
          taxId: settings.taxId,
          logoUrl: settings.logoUrl,
        })
        .returning();
      return result[0];
    }
  }

  // Document Templates Methods
  async getAllDocumentTemplates(ctx: RLSContext, type?: "invoice" | "estimate"): Promise<DocumentTemplate[]> {
    const tenantId = requireTenant(ctx);
    if (type) {
      return await db.select().from(schema.documentTemplates)
        .where(and(
          eq(schema.documentTemplates.tenantId, tenantId),
          eq(schema.documentTemplates.type, type)
        ))
        .orderBy(desc(schema.documentTemplates.isDefault), asc(schema.documentTemplates.name));
    }
    return await db.select().from(schema.documentTemplates)
      .where(eq(schema.documentTemplates.tenantId, tenantId))
      .orderBy(desc(schema.documentTemplates.isDefault), asc(schema.documentTemplates.type), asc(schema.documentTemplates.name));
  }

  async getDocumentTemplate(ctx: RLSContext, id: string): Promise<DocumentTemplate | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.documentTemplates)
      .where(and(
        eq(schema.documentTemplates.id, id),
        eq(schema.documentTemplates.tenantId, tenantId)
      ));
    return result[0];
  }

  async getDefaultDocumentTemplate(ctx: RLSContext, type: "invoice" | "estimate"): Promise<DocumentTemplate | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select().from(schema.documentTemplates)
      .where(and(
        eq(schema.documentTemplates.tenantId, tenantId),
        eq(schema.documentTemplates.type, type),
        eq(schema.documentTemplates.isDefault, true)
      ))
      .limit(1);
    return result[0];
  }

  async createDocumentTemplate(ctx: RLSContext, template: InsertDocumentTemplate): Promise<DocumentTemplate> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.documentTemplates).values({ ...template, tenantId }).returning();
    return result[0];
  }

  async updateDocumentTemplate(ctx: RLSContext, id: string, template: Partial<InsertDocumentTemplate>): Promise<DocumentTemplate | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.documentTemplates)
      .set({ ...template, updatedAt: new Date() })
      .where(and(
        eq(schema.documentTemplates.id, id),
        eq(schema.documentTemplates.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deleteDocumentTemplate(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.documentTemplates)
      .where(and(
        eq(schema.documentTemplates.id, id),
        eq(schema.documentTemplates.tenantId, tenantId)
      ));
    return result.rowCount !== null && result.rowCount > 0;
  }

  async setDefaultDocumentTemplate(ctx: RLSContext, id: string, type: "invoice" | "estimate"): Promise<void> {
    const tenantId = requireTenant(ctx);
    await db.transaction(async (tx) => {
      await tx.update(schema.documentTemplates)
        .set({ isDefault: false, updatedAt: new Date() })
        .where(and(
          eq(schema.documentTemplates.tenantId, tenantId),
          eq(schema.documentTemplates.type, type),
          eq(schema.documentTemplates.isDefault, true)
        ));
      
      await tx.update(schema.documentTemplates)
        .set({ isDefault: true, updatedAt: new Date() })
        .where(and(
          eq(schema.documentTemplates.id, id),
          eq(schema.documentTemplates.tenantId, tenantId)
        ));
    });
  }

  // Payment Reminder Rules Methods
  async getAllPaymentReminderRules(ctx: RLSContext): Promise<PaymentReminderRule[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.paymentReminderRules)
      .where(eq(schema.paymentReminderRules.tenantId, tenantId))
      .orderBy(asc(schema.paymentReminderRules.ruleName));
  }

  async getPaymentReminderRule(ctx: RLSContext, id: string): Promise<PaymentReminderRule | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.paymentReminderRules)
      .where(and(
        eq(schema.paymentReminderRules.id, id),
        eq(schema.paymentReminderRules.tenantId, tenantId)
      ));
    return result[0];
  }

  async createPaymentReminderRule(ctx: RLSContext, rule: InsertPaymentReminderRule): Promise<PaymentReminderRule> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.paymentReminderRules)
      .values({ ...rule, tenantId })
      .returning();
    return result[0];
  }

  async updatePaymentReminderRule(ctx: RLSContext, id: string, rule: Partial<InsertPaymentReminderRule>): Promise<PaymentReminderRule | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.paymentReminderRules)
      .set({ ...rule, updatedAt: new Date() })
      .where(and(
        eq(schema.paymentReminderRules.id, id),
        eq(schema.paymentReminderRules.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deletePaymentReminderRule(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.paymentReminderRules)
      .where(and(
        eq(schema.paymentReminderRules.id, id),
        eq(schema.paymentReminderRules.tenantId, tenantId)
      ));
    return result.rowCount !== null && result.rowCount > 0;
  }

  async createPaymentReminderLog(ctx: RLSContext, log: InsertPaymentReminderLog): Promise<PaymentReminderLog> {
    const tenantId = requireTenant(ctx);
    // Validate that the invoice belongs to the tenant
    const invoice = await this.getInvoice(ctx, log.invoiceId);
    if (!invoice) {
      throw new Error("Invoice not found or access denied");
    }
    // If ruleId is provided, validate it belongs to the tenant
    if (log.ruleId) {
      const rule = await this.getPaymentReminderRule(ctx, log.ruleId);
      if (!rule) {
        throw new Error("Payment reminder rule not found or access denied");
      }
    }
    const result = await db.insert(schema.paymentReminderLogs)
      .values({ ...log, tenantId })
      .returning();
    return result[0];
  }

  async getPaymentReminderLogsByInvoice(ctx: RLSContext, invoiceId: string): Promise<PaymentReminderLog[]> {
    const tenantId = requireTenant(ctx);
    // Validate that the invoice belongs to the tenant
    const invoice = await this.getInvoice(ctx, invoiceId);
    if (!invoice) {
      return [];
    }
    return await db.select()
      .from(schema.paymentReminderLogs)
      .where(and(
        eq(schema.paymentReminderLogs.invoiceId, invoiceId),
        eq(schema.paymentReminderLogs.tenantId, tenantId)
      ))
      .orderBy(desc(schema.paymentReminderLogs.sentAt));
  }

  // Webhook Management Methods
  async getAllWebhookSubscriptions(ctx: RLSContext): Promise<any[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.webhookSubscriptions)
      .where(eq(schema.webhookSubscriptions.tenantId, tenantId))
      .orderBy(desc(schema.webhookSubscriptions.createdAt));
  }

  async getWebhookSubscription(ctx: RLSContext, id: string): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.webhookSubscriptions)
      .where(and(
        eq(schema.webhookSubscriptions.id, id),
        eq(schema.webhookSubscriptions.tenantId, tenantId)
      ));
    return result[0];
  }

  async createWebhookSubscription(ctx: RLSContext, subscription: any): Promise<any> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.webhookSubscriptions)
      .values({ ...subscription, tenantId })
      .returning();
    return result[0];
  }

  async updateWebhookSubscription(ctx: RLSContext, id: string, subscription: any): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.webhookSubscriptions)
      .set({ ...subscription, updatedAt: new Date() })
      .where(and(
        eq(schema.webhookSubscriptions.id, id),
        eq(schema.webhookSubscriptions.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deleteWebhookSubscription(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.webhookSubscriptions)
      .where(and(
        eq(schema.webhookSubscriptions.id, id),
        eq(schema.webhookSubscriptions.tenantId, tenantId)
      ))
      .returning();
    return result.length > 0;
  }

  async createWebhookLog(ctx: RLSContext, log: any): Promise<any> {
    const tenantId = requireTenant(ctx);
    // Validate that the subscription belongs to the tenant
    const subscription = await this.getWebhookSubscription(ctx, log.subscriptionId);
    if (!subscription) {
      throw new Error("Webhook subscription not found or access denied");
    }
    const result = await db.insert(schema.webhookLogs)
      .values({ ...log, tenantId })
      .returning();
    return result[0];
  }

  async getWebhookLogs(ctx: RLSContext, subscriptionId: string): Promise<any[]> {
    const tenantId = requireTenant(ctx);
    // Validate that the subscription belongs to the tenant
    const subscription = await this.getWebhookSubscription(ctx, subscriptionId);
    if (!subscription) {
      return [];
    }
    return await db.select()
      .from(schema.webhookLogs)
      .where(and(
        eq(schema.webhookLogs.subscriptionId, subscriptionId),
        eq(schema.webhookLogs.tenantId, tenantId)
      ))
      .orderBy(desc(schema.webhookLogs.createdAt))
      .limit(100);
  }

  // Short Link Methods
  async createShortLink(ctx: RLSContext, link: any): Promise<any> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.shortLinks)
      .values({ ...link, tenantId })
      .returning();
    return result[0];
  }

  async getShortLinkByToken(ctx: RLSContext, token: string): Promise<any | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.shortLinks)
      .where(and(
        eq(schema.shortLinks.token, token),
        eq(schema.shortLinks.tenantId, tenantId)
      ));
    return result[0];
  }

  async incrementShortLinkAccess(ctx: RLSContext, id: string): Promise<void> {
    const tenantId = requireTenant(ctx);
    await db.update(schema.shortLinks)
      .set({ accessCount: sql`${schema.shortLinks.accessCount} + 1` })
      .where(and(
        eq(schema.shortLinks.id, id),
        eq(schema.shortLinks.tenantId, tenantId)
      ));
  }

  // Document Send Log Methods
  async logDocumentSend(log: any): Promise<any> {
    const result = await db.insert(schema.documentSendLogs).values(log).returning();
    return result[0];
  }

  async getDocumentSendLogs(documentId: string): Promise<any[]> {
    return await db.select()
      .from(schema.documentSendLogs)
      .where(eq(schema.documentSendLogs.documentId, documentId))
      .orderBy(desc(schema.documentSendLogs.createdAt));
  }

  // Advanced Analytics Methods
  async getRevenueHeatmap(ctx: RLSContext, period: 'daily' | 'weekly' | 'monthly', startDate?: string, endDate?: string): Promise<Array<{ date: string; revenue: string; count: number }>> {
    const tenantId = requireTenant(ctx);
    const start = startDate || new Date(new Date().setMonth(new Date().getMonth() - 3)).toISOString().split('T')[0];
    const end = endDate || new Date().toISOString().split('T')[0];
    
    let dateFormat: any;
    if (period === 'daily') {
      dateFormat = sql`DATE(${schema.invoices.invoiceDate})`;
    } else if (period === 'weekly') {
      dateFormat = sql`DATE_TRUNC('week', ${schema.invoices.invoiceDate})`;
    } else {
      dateFormat = sql`DATE_TRUNC('month', ${schema.invoices.invoiceDate})`;
    }

    const results = await db
      .select({
        date: dateFormat,
        revenue: sql<string>`COALESCE(SUM(${schema.invoices.total}::numeric), 0)::text`,
        count: sql<number>`COUNT(*)::int`
      })
      .from(schema.invoices)
      .where(and(
        eq(schema.invoices.tenantId, tenantId),
        eq(schema.invoices.status, 'paid'),
        sql`${schema.invoices.invoiceDate} >= ${start}::date`,
        sql`${schema.invoices.invoiceDate} <= ${end}::date`
      ))
      .groupBy(dateFormat)
      .orderBy(dateFormat);

    return results.map(r => ({
      date: r.date instanceof Date ? r.date.toISOString().split('T')[0] : String(r.date),
      revenue: r.revenue,
      count: r.count
    }));
  }

  async getSalesByProduct(ctx: RLSContext): Promise<Array<{ itemId: string; itemName: string; quantity: number; revenue: string }>> {
    const tenantId = requireTenant(ctx);
    const results = await db
      .select({
        itemId: schema.invoiceItems.itemId,
        itemName: schema.items.name,
        quantity: sql<number>`SUM(${schema.invoiceItems.quantity})::int`,
        revenue: sql<string>`COALESCE(SUM(${schema.invoiceItems.amount}::numeric), 0)::text`
      })
      .from(schema.invoiceItems)
      .innerJoin(schema.invoices, eq(schema.invoiceItems.invoiceId, schema.invoices.id))
      .leftJoin(schema.items, eq(schema.invoiceItems.itemId, schema.items.id))
      .where(and(
        eq(schema.invoices.tenantId, tenantId),
        eq(schema.invoices.status, 'paid')
      ))
      .groupBy(schema.invoiceItems.itemId, schema.items.name)
      .orderBy(desc(sql`SUM(${schema.invoiceItems.amount}::numeric)`));

    return results.map(r => ({
      itemId: r.itemId || '',
      itemName: r.itemName || 'Unknown Item',
      quantity: r.quantity,
      revenue: r.revenue
    }));
  }

  async getAgingReport(ctx: RLSContext): Promise<Array<{ invoiceId: string; clientName: string; invoiceNumber: string; dueDate: string; amountDue: string; daysOverdue: number }>> {
    const tenantId = requireTenant(ctx);
    
    const results = await db
      .select({
        invoiceId: schema.invoices.id,
        clientName: schema.clients.name,
        invoiceNumber: schema.invoices.invoiceNumber,
        dueDate: schema.invoices.dueDate,
        amountDue: schema.invoices.amountDue,
        daysOverdue: sql<number>`(CURRENT_DATE - ${schema.invoices.dueDate}::date)::int`
      })
      .from(schema.invoices)
      .innerJoin(schema.clients, eq(schema.invoices.clientId, schema.clients.id))
      .where(and(
        eq(schema.invoices.tenantId, tenantId),
        sql`${schema.invoices.status} IN ('sent', 'overdue', 'partially_paid')`,
        sql`${schema.invoices.dueDate}::date < CURRENT_DATE`
      ))
      .orderBy(desc(sql`(CURRENT_DATE - ${schema.invoices.dueDate}::date)`));

    return results.map(r => ({
      invoiceId: r.invoiceId,
      clientName: r.clientName,
      invoiceNumber: r.invoiceNumber,
      dueDate: r.dueDate instanceof Date ? r.dueDate.toISOString().split('T')[0] : r.dueDate,
      amountDue: r.amountDue,
      daysOverdue: r.daysOverdue
    }));
  }

  async getProfitMarginAnalytics(ctx: RLSContext): Promise<Array<{ invoiceId: string; invoiceNumber: string; clientName: string; revenue: string; costs: string; profit: string; margin: number }>> {
    const tenantId = requireTenant(ctx);
    // Get invoice items with their costs
    const results = await db
      .select({
        invoiceId: schema.invoices.id,
        invoiceNumber: schema.invoices.invoiceNumber,
        clientName: schema.clients.name,
        revenue: schema.invoices.total,
        costs: sql<string>`COALESCE(SUM(${schema.invoiceItems.quantity} * COALESCE(${schema.items.unitCost}::numeric, 0)), 0)::text`
      })
      .from(schema.invoices)
      .innerJoin(schema.clients, eq(schema.invoices.clientId, schema.clients.id))
      .leftJoin(schema.invoiceItems, eq(schema.invoices.id, schema.invoiceItems.invoiceId))
      .leftJoin(schema.items, eq(schema.invoiceItems.itemId, schema.items.id))
      .where(and(
        eq(schema.invoices.tenantId, tenantId),
        eq(schema.invoices.status, 'paid')
      ))
      .groupBy(schema.invoices.id, schema.invoices.invoiceNumber, schema.clients.name, schema.invoices.total)
      .orderBy(desc(schema.invoices.total));

    return results.map(r => {
      const revenue = parseFloat(r.revenue);
      const costs = parseFloat(r.costs);
      const profit = revenue - costs;
      const margin = revenue > 0 ? (profit / revenue) * 100 : 0;

      return {
        invoiceId: r.invoiceId,
        invoiceNumber: r.invoiceNumber,
        clientName: r.clientName,
        revenue: r.revenue,
        costs: r.costs,
        profit: profit.toFixed(2),
        margin: parseFloat(margin.toFixed(2))
      };
    });
  }

  // Customer Portal Methods
  async createPortalUser(ctx: RLSContext, user: schema.InsertClientPortalUser): Promise<schema.ClientPortalUser> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.clientPortalUsers).values({ ...user, tenantId }).returning();
    return result[0];
  }

  async getPortalUserByEmail(ctx: RLSContext, email: string): Promise<schema.ClientPortalUser | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .select()
      .from(schema.clientPortalUsers)
      .where(
        and(
          eq(schema.clientPortalUsers.tenantId, tenantId),
          eq(schema.clientPortalUsers.email, email)
        )
      );
    return result[0];
  }

  // Tenant-neutral method for magic link authentication (token already scoped to tenant via initial creation)
  async getPortalUserByToken(token: string): Promise<schema.ClientPortalUser | undefined> {
    const result = await db.select().from(schema.clientPortalUsers).where(eq(schema.clientPortalUsers.inviteToken, token));
    return result[0];
  }

  async getPortalUserByClientId(ctx: RLSContext, clientId: string): Promise<schema.ClientPortalUser | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .select()
      .from(schema.clientPortalUsers)
      .where(
        and(
          eq(schema.clientPortalUsers.tenantId, tenantId),
          eq(schema.clientPortalUsers.clientId, clientId)
        )
      );
    return result[0];
  }

  async updatePortalUser(ctx: RLSContext, id: string, user: Partial<schema.InsertClientPortalUser>): Promise<schema.ClientPortalUser | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.clientPortalUsers)
      .set({ ...user, updatedAt: new Date() })
      .where(
        and(
          eq(schema.clientPortalUsers.tenantId, tenantId),
          eq(schema.clientPortalUsers.id, id)
        )
      )
      .returning();
    return result[0];
  }

  async enableClientPortal(ctx: RLSContext, clientId: string, email: string): Promise<schema.ClientPortalUser> {
    const tenantId = requireTenant(ctx);
    
    // Check if client exists
    const client = await this.getClient(ctx, clientId);
    if (!client) {
      throw new Error("Client not found");
    }

    // Check if portal user already exists
    const existing = await this.getPortalUserByClientId(ctx, clientId);
    if (existing) {
      return existing;
    }

    // Generate magic link token
    const token = crypto.randomUUID();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

    // Create portal user
    const portalUser = await this.createPortalUser(ctx, {
      tenantId,
      clientId,
      email,
      name: client.name,
      inviteToken: token,
      inviteExpiresAt: expiresAt,
      status: "invited",
    });

    // Update client record
    await this.updateClient(ctx, clientId, {
      portalEnabled: true,
      portalLoginEmail: email,
    });

    return portalUser;
  }

  async disableClientPortal(ctx: RLSContext, clientId: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    
    // Update client record
    await this.updateClient(ctx, clientId, {
      portalEnabled: false,
    });

    // Delete portal user
    const portalUser = await this.getPortalUserByClientId(ctx, clientId);
    if (portalUser) {
      await db
        .delete(schema.clientPortalUsers)
        .where(
          and(
            eq(schema.clientPortalUsers.tenantId, tenantId),
            eq(schema.clientPortalUsers.id, portalUser.id)
          )
        );
      return true;
    }
    return false;
  }

  async createPortalSession(ctx: RLSContext, session: schema.InsertClientPortalSession): Promise<schema.ClientPortalSession> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.clientPortalSessions).values({ ...session, tenantId }).returning();
    return result[0];
  }

  async getPortalSession(ctx: RLSContext, id: string): Promise<schema.ClientPortalSession | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .select()
      .from(schema.clientPortalSessions)
      .where(
        and(
          eq(schema.clientPortalSessions.tenantId, tenantId),
          eq(schema.clientPortalSessions.id, id)
        )
      );
    return result[0];
  }

  async deletePortalSession(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .delete(schema.clientPortalSessions)
      .where(
        and(
          eq(schema.clientPortalSessions.tenantId, tenantId),
          eq(schema.clientPortalSessions.id, id)
        )
      );
    return result.rowCount !== null && result.rowCount > 0;
  }

  async deletePortalSessionsByUser(ctx: RLSContext, userId: string): Promise<number> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .delete(schema.clientPortalSessions)
      .where(
        and(
          eq(schema.clientPortalSessions.tenantId, tenantId),
          eq(schema.clientPortalSessions.portalUserId, userId)
        )
      );
    return result.rowCount || 0;
  }

  async getPortalInvoicesByClient(ctx: RLSContext, clientId: string): Promise<Invoice[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.invoices)
      .where(
        and(
          eq(schema.invoices.tenantId, tenantId),
          eq(schema.invoices.clientId, clientId)
        )
      )
      .orderBy(desc(schema.invoices.createdAt));
  }

  async getPortalEstimatesByClient(ctx: RLSContext, clientId: string): Promise<schema.Estimate[]> {
    const tenantId = requireTenant(ctx);
    return await db
      .select()
      .from(schema.estimates)
      .where(
        and(
          eq(schema.estimates.tenantId, tenantId),
          eq(schema.estimates.clientId, clientId)
        )
      )
      .orderBy(desc(schema.estimates.createdAt));
  }

  async getPortalPaymentsByClient(ctx: RLSContext, clientId: string): Promise<Payment[]> {
    const tenantId = requireTenant(ctx);
    const invoices = await this.getPortalInvoicesByClient(ctx, clientId);
    const invoiceIds = invoices.map(inv => inv.id);
    
    if (invoiceIds.length === 0) {
      return [];
    }

    return await db
      .select()
      .from(schema.payments)
      .where(
        and(
          eq(schema.payments.tenantId, tenantId),
          inArray(schema.payments.invoiceId, invoiceIds)
        )
      )
      .orderBy(desc(schema.payments.createdAt));
  }

  async approveEstimate(ctx: RLSContext, estimateId: string, clientId: string): Promise<schema.Estimate | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.estimates)
      .set({ 
        status: "accepted",
        updatedAt: new Date() 
      })
      .where(and(
        eq(schema.estimates.tenantId, tenantId),
        eq(schema.estimates.id, estimateId),
        eq(schema.estimates.clientId, clientId)
      ))
      .returning();
    return result[0];
  }

  async declineEstimate(ctx: RLSContext, estimateId: string, clientId: string): Promise<schema.Estimate | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db
      .update(schema.estimates)
      .set({ 
        status: "rejected",
        updatedAt: new Date() 
      })
      .where(and(
        eq(schema.estimates.tenantId, tenantId),
        eq(schema.estimates.id, estimateId),
        eq(schema.estimates.clientId, clientId)
      ))
      .returning();
    return result[0];
  }

  // ===== PROJECTS & TIME TRACKING IMPLEMENTATION =====

  async getAllProjects(ctx: RLSContext): Promise<schema.Project[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.projects)
      .where(eq(schema.projects.tenantId, tenantId))
      .orderBy(desc(schema.projects.createdAt));
  }

  async getProject(ctx: RLSContext, id: string): Promise<schema.Project | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.projects)
      .where(and(
        eq(schema.projects.id, id),
        eq(schema.projects.tenantId, tenantId)
      ));
    return result[0];
  }

  async getProjectWithClient(ctx: RLSContext, id: string): Promise<{ project: schema.Project; client: Client | null } | undefined> {
    const project = await this.getProject(ctx, id);
    if (!project) return undefined;

    const client = await this.getClient(ctx, project.clientId);
    return { project, client: client || null };
  }

  async createProject(ctx: RLSContext, project: schema.InsertProject): Promise<schema.Project> {
    const tenantId = requireTenant(ctx);
    // Validate that the client belongs to the tenant
    const client = await this.getClient(ctx, project.clientId);
    if (!client) {
      throw new Error("Client not found or access denied");
    }
    const result = await db.insert(schema.projects)
      .values({ ...project, tenantId })
      .returning();
    return result[0];
  }

  async updateProject(ctx: RLSContext, id: string, project: Partial<schema.InsertProject>): Promise<schema.Project | undefined> {
    const tenantId = requireTenant(ctx);
    // If updating clientId, validate new client belongs to tenant
    if (project.clientId) {
      const client = await this.getClient(ctx, project.clientId);
      if (!client) {
        throw new Error("Client not found or access denied");
      }
    }
    const result = await db
      .update(schema.projects)
      .set({ ...project, updatedAt: new Date() })
      .where(and(
        eq(schema.projects.id, id),
        eq(schema.projects.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deleteProject(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.projects)
      .where(and(
        eq(schema.projects.id, id),
        eq(schema.projects.tenantId, tenantId)
      ));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async getProjectsByClient(ctx: RLSContext, clientId: string): Promise<schema.Project[]> {
    const tenantId = requireTenant(ctx);
    // Validate that the client belongs to the tenant
    const client = await this.getClient(ctx, clientId);
    if (!client) {
      return [];
    }
    return await db.select()
      .from(schema.projects)
      .where(and(
        eq(schema.projects.clientId, clientId),
        eq(schema.projects.tenantId, tenantId)
      ))
      .orderBy(desc(schema.projects.createdAt));
  }

  async getProjectStats(ctx: RLSContext, projectId: string): Promise<{
    totalHours: string;
    billableHours: string;
    unbilledHours: string;
    totalCost: string;
  }> {
    const project = await this.getProject(ctx, projectId);
    if (!project) {
      return {
        totalHours: "0",
        billableHours: "0",
        unbilledHours: "0",
        totalCost: "0"
      };
    }

    const timeEntries = await this.getTimeEntriesByProject(ctx, projectId);
    
    const totalHours = timeEntries.reduce((sum, entry) => sum + parseFloat(entry.hours), 0);
    const billableHours = timeEntries
      .filter(entry => entry.billable)
      .reduce((sum, entry) => sum + parseFloat(entry.hours), 0);
    const unbilledHours = timeEntries
      .filter(entry => entry.billable && !entry.invoiceId)
      .reduce((sum, entry) => sum + parseFloat(entry.hours), 0);
    
    const hourlyRate = parseFloat(project.hourlyRate || "0");
    const totalCost = billableHours * hourlyRate;

    return {
      totalHours: totalHours.toFixed(2),
      billableHours: billableHours.toFixed(2),
      unbilledHours: unbilledHours.toFixed(2),
      totalCost: totalCost.toFixed(2)
    };
  }

  async getAllTimeEntries(ctx: RLSContext): Promise<schema.TimeEntry[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.timeEntries)
      .where(eq(schema.timeEntries.tenantId, tenantId))
      .orderBy(desc(schema.timeEntries.date));
  }

  async getTimeEntry(ctx: RLSContext, id: string): Promise<schema.TimeEntry | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.timeEntries)
      .where(and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.tenantId, tenantId)
      ));
    return result[0];
  }

  async getTimeEntriesByProject(ctx: RLSContext, projectId: string): Promise<schema.TimeEntry[]> {
    const tenantId = requireTenant(ctx);
    // Validate that the project belongs to the tenant
    const project = await this.getProject(ctx, projectId);
    if (!project) {
      return [];
    }
    return await db.select()
      .from(schema.timeEntries)
      .where(and(
        eq(schema.timeEntries.projectId, projectId),
        eq(schema.timeEntries.tenantId, tenantId)
      ))
      .orderBy(desc(schema.timeEntries.date));
  }

  async getTimeEntriesByUser(ctx: RLSContext, userId: string): Promise<schema.TimeEntry[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.timeEntries)
      .where(and(
        eq(schema.timeEntries.userId, userId),
        eq(schema.timeEntries.tenantId, tenantId)
      ))
      .orderBy(desc(schema.timeEntries.date));
  }

  async getUnbilledTimeEntries(ctx: RLSContext, projectId?: string): Promise<schema.TimeEntry[]> {
    const tenantId = requireTenant(ctx);
    const conditions = [
      eq(schema.timeEntries.billable, true),
      sql`${schema.timeEntries.invoiceId} IS NULL`,
      eq(schema.timeEntries.tenantId, tenantId)
    ];
    
    if (projectId) {
      // Validate that the project belongs to the tenant
      const project = await this.getProject(ctx, projectId);
      if (!project) {
        return [];
      }
      conditions.push(eq(schema.timeEntries.projectId, projectId));
    }

    return await db.select().from(schema.timeEntries)
      .where(and(...conditions))
      .orderBy(desc(schema.timeEntries.date));
  }

  async createTimeEntry(ctx: RLSContext, timeEntry: schema.InsertTimeEntry): Promise<schema.TimeEntry> {
    const tenantId = requireTenant(ctx);
    // Validate that the project belongs to the tenant
    const project = await this.getProject(ctx, timeEntry.projectId);
    if (!project) {
      throw new Error("Project not found or access denied");
    }
    // If invoiceId is provided, validate it belongs to tenant
    if (timeEntry.invoiceId) {
      const invoice = await this.getInvoice(ctx, timeEntry.invoiceId);
      if (!invoice) {
        throw new Error("Invoice not found or access denied");
      }
    }
    const result = await db.insert(schema.timeEntries)
      .values({ ...timeEntry, tenantId })
      .returning();
    return result[0];
  }

  async updateTimeEntry(ctx: RLSContext, id: string, timeEntry: Partial<schema.InsertTimeEntry>): Promise<schema.TimeEntry | undefined> {
    const tenantId = requireTenant(ctx);
    // If updating projectId, validate new project belongs to tenant
    if (timeEntry.projectId) {
      const project = await this.getProject(ctx, timeEntry.projectId);
      if (!project) {
        throw new Error("Project not found or access denied");
      }
    }
    // If updating invoiceId, validate it belongs to tenant
    if (timeEntry.invoiceId) {
      const invoice = await this.getInvoice(ctx, timeEntry.invoiceId);
      if (!invoice) {
        throw new Error("Invoice not found or access denied");
      }
    }
    const result = await db
      .update(schema.timeEntries)
      .set({ ...timeEntry, updatedAt: new Date() })
      .where(and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deleteTimeEntry(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.timeEntries)
      .where(and(
        eq(schema.timeEntries.id, id),
        eq(schema.timeEntries.tenantId, tenantId)
      ));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async markTimeEntriesAsBilled(ctx: RLSContext, timeEntryIds: string[], invoiceId: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    // Validate invoice belongs to tenant
    const invoice = await this.getInvoice(ctx, invoiceId);
    if (!invoice) {
      throw new Error("Invoice not found or access denied");
    }
    await db
      .update(schema.timeEntries)
      .set({ invoiceId, updatedAt: new Date() })
      .where(and(
        inArray(schema.timeEntries.id, timeEntryIds),
        eq(schema.timeEntries.tenantId, tenantId)
      ));
    return true;
  }

  // ========== SUPER ADMIN CONTROL PANEL METHODS ==========

  // Enquiries/Leads Management
  async getAllEnquiries(): Promise<schema.Enquiry[]> {
    return await db.select().from(schema.enquiries).orderBy(desc(schema.enquiries.createdAt));
  }

  async getEnquiry(id: string): Promise<schema.Enquiry | undefined> {
    const result = await db.select().from(schema.enquiries)
      .where(eq(schema.enquiries.id, id))
      .limit(1);
    return result[0];
  }

  async getEnquiryByConvertedTenantId(tenantId: string): Promise<schema.Enquiry | undefined> {
    const result = await db.select().from(schema.enquiries)
      .where(eq(schema.enquiries.convertedToTenantId, tenantId))
      .limit(1);
    return result[0];
  }

  async createEnquiry(enquiry: schema.InsertEnquiry): Promise<schema.Enquiry> {
    const result = await db.insert(schema.enquiries)
      .values(enquiry)
      .returning();
    return result[0];
  }

  async updateEnquiry(id: string, enquiry: Partial<schema.InsertEnquiry>): Promise<schema.Enquiry | undefined> {
    const result = await db.update(schema.enquiries)
      .set({ ...enquiry, updatedAt: new Date() })
      .where(eq(schema.enquiries.id, id))
      .returning();
    return result[0];
  }

  async deleteEnquiry(id: string): Promise<boolean> {
    const result = await db.delete(schema.enquiries)
      .where(eq(schema.enquiries.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async convertEnquiryToTenant(enquiryId: string, tenantData: schema.InsertTenant, adminUserData: schema.InsertUser): Promise<{ tenant: Tenant; user: User }> {
    // Get the enquiry
    const enquiry = await this.getEnquiry(enquiryId);
    if (!enquiry) {
      throw new Error("Enquiry not found");
    }

    // Create tenant
    const tenant = await this.createTenant(tenantData);

    // Create admin user with tenant association
    const user = await this.createUserForProvisioning({
      ...adminUserData,
      tenantId: tenant.id,
      role: "admin",
    });

    // Update enquiry to mark as converted
    await this.updateEnquiry(enquiryId, {
      status: "converted",
      convertedToTenantId: tenant.id,
      convertedAt: new Date(),
    });

    return { tenant, user };
  }

  // Platform Audit Logs
  async getAllPlatformAuditLogs(limit: number = 100): Promise<schema.PlatformAuditLog[]> {
    return await db.select().from(schema.platformAuditLogs)
      .orderBy(desc(schema.platformAuditLogs.createdAt))
      .limit(limit);
  }

  async createPlatformAuditLog(log: schema.InsertPlatformAuditLog): Promise<schema.PlatformAuditLog> {
    const result = await db.insert(schema.platformAuditLogs)
      .values(log)
      .returning();
    return result[0];
  }

  async getPlatformAuditLogsByTenant(tenantId: string, limit: number = 50): Promise<schema.PlatformAuditLog[]> {
    return await db.select().from(schema.platformAuditLogs)
      .where(eq(schema.platformAuditLogs.tenantId, tenantId))
      .orderBy(desc(schema.platformAuditLogs.createdAt))
      .limit(limit);
  }

  async getPlatformAuditLogsByAction(action: string, limit: number = 50): Promise<schema.PlatformAuditLog[]> {
    return await db.select().from(schema.platformAuditLogs)
      .where(eq(schema.platformAuditLogs.action, action as any))
      .orderBy(desc(schema.platformAuditLogs.createdAt))
      .limit(limit);
  }

  // Platform Invoices
  async getAllPlatformInvoices(): Promise<schema.PlatformInvoice[]> {
    return await db.select().from(schema.platformInvoices)
      .orderBy(desc(schema.platformInvoices.createdAt));
  }

  async getPlatformInvoice(id: string): Promise<schema.PlatformInvoice | undefined> {
    const result = await db.select().from(schema.platformInvoices)
      .where(eq(schema.platformInvoices.id, id))
      .limit(1);
    return result[0];
  }

  async getPlatformInvoicesByTenant(tenantId: string): Promise<schema.PlatformInvoice[]> {
    return await db.select().from(schema.platformInvoices)
      .where(eq(schema.platformInvoices.tenantId, tenantId))
      .orderBy(desc(schema.platformInvoices.createdAt));
  }

  async createPlatformInvoice(invoice: schema.InsertPlatformInvoice): Promise<schema.PlatformInvoice> {
    const result = await db.insert(schema.platformInvoices)
      .values(invoice)
      .returning();
    return result[0];
  }

  async updatePlatformInvoice(id: string, invoice: Partial<schema.InsertPlatformInvoice>): Promise<schema.PlatformInvoice | undefined> {
    const result = await db.update(schema.platformInvoices)
      .set({ ...invoice, updatedAt: new Date() })
      .where(eq(schema.platformInvoices.id, id))
      .returning();
    return result[0];
  }

  async deletePlatformInvoice(id: string): Promise<boolean> {
    const result = await db.delete(schema.platformInvoices)
      .where(eq(schema.platformInvoices.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async markPlatformInvoicePaid(id: string, paidAmount: string, paidAt: Date): Promise<schema.PlatformInvoice | undefined> {
    const result = await db.update(schema.platformInvoices)
      .set({
        status: "paid",
        paidAmount,
        paidAt,
        updatedAt: new Date(),
      })
      .where(eq(schema.platformInvoices.id, id))
      .returning();
    return result[0];
  }

  async getPlatformBillingStats(): Promise<{
    totalRevenue: string;
    pendingRevenue: string;
    paidInvoices: number;
    unpaidInvoices: number;
    overdueInvoices: number;
  }> {
    const invoices = await this.getAllPlatformInvoices();
    
    const paidInvoices = invoices.filter(inv => inv.status === 'paid');
    const unpaidInvoices = invoices.filter(inv => inv.status === 'pending');
    const overdueInvoices = invoices.filter(inv => {
      if (inv.status === 'paid' || inv.status === 'cancelled') return false;
      return new Date(inv.dueDate) < new Date();
    });
    
    // Use integer cents arithmetic to avoid floating-point precision issues
    const totalRevenueCents = paidInvoices.reduce((sum, inv) => {
      const amountStr = inv.paidAmount || inv.total || "0";
      const cents = Math.round(parseFloat(amountStr) * 100);
      return sum + (isNaN(cents) ? 0 : cents);
    }, 0);
    
    const pendingRevenueCents = unpaidInvoices.reduce((sum, inv) => {
      const amountStr = inv.amount || "0";
      const cents = Math.round(parseFloat(amountStr) * 100);
      return sum + (isNaN(cents) ? 0 : cents);
    }, 0);
    
    return {
      totalRevenue: (totalRevenueCents / 100).toFixed(2),
      pendingRevenue: (pendingRevenueCents / 100).toFixed(2),
      paidInvoices: paidInvoices.length,
      unpaidInvoices: unpaidInvoices.length,
      overdueInvoices: overdueInvoices.length,
    };
  }

  // Usage Monitoring
  async getPlatformUsageStats(): Promise<{
    totalStorage: number;
    totalStorageLimit: number;
    avgStoragePerTenant: number;
    totalApiCalls: number;
    tenantCount: number;
  }> {
    const tenants = await this.getAllTenants();
    const tenantUsage = await this.getAllTenantUsage();
    
    const totalStorage = tenantUsage.reduce((sum, t) => sum + t.storageUsed, 0);
    const totalStorageLimit = tenantUsage.reduce((sum, t) => sum + t.storageLimit, 0);
    const totalApiCalls = tenantUsage.reduce((sum, t) => sum + t.apiCallsThisMonth, 0);
    
    return {
      totalStorage,
      totalStorageLimit,
      avgStoragePerTenant: tenants.length > 0 ? totalStorage / tenants.length : 0,
      totalApiCalls,
      tenantCount: tenants.length,
    };
  }

  async getAllTenantUsage(): Promise<Array<{
    tenantId: string;
    tenantName: string;
    userCount: number;
    clientCount: number;
    invoiceCount: number;
    storageUsed: number;
    storageLimit: number;
    apiCallsThisMonth: number;
    apiCallLimit: number;
    status: string;
  }>> {
    const tenants = await this.getAllTenants();
    
    const usagePromises = tenants.map(async (tenant) => {
      const stats = await this.getTenantUsageStats(tenant.id);
      
      // Get subscription limits (using default values for now)
      // TODO: Replace with actual plan-based limits from subscription tiers
      // These are placeholder values for MVP demonstration
      const storageLimit = 1024; // 1GB in MB (placeholder)
      const apiCallLimit = 10000; // placeholder
      
      return {
        tenantId: tenant.id,
        tenantName: tenant.name,
        userCount: stats.userCount,
        clientCount: stats.clientCount,
        invoiceCount: stats.invoiceCount,
        storageUsed: stats.storageUsed,
        storageLimit,
        apiCallsThisMonth: stats.apiCallsThisMonth,
        apiCallLimit,
        status: tenant.status,
      };
    });
    
    return await Promise.all(usagePromises);
  }

  // Tenant Statistics
  async getTenantStatistics(): Promise<{
    total: number;
    active: number;
    trial: number;
    suspended: number;
    cancelled: number;
    totalRevenue: string;
    mrr: string;
    newThisMonth: number;
    churnThisMonth: number;
  }> {
    const tenants = await this.getAllTenants();
    const total = tenants.length;
    const active = tenants.filter(t => t.status === "active").length;
    const trial = tenants.filter(t => t.status === "trial").length;
    const suspended = tenants.filter(t => t.status === "suspended").length;
    const cancelled = tenants.filter(t => t.status === "cancelled").length;

    // Calculate revenue from platform invoices
    const invoices = await this.getAllPlatformInvoices();
    const paidInvoices = invoices.filter(inv => inv.status === "paid");
    const totalRevenue = paidInvoices.reduce((sum, inv) => sum + parseFloat(inv.total), 0).toFixed(2);

    // Calculate MRR (Monthly Recurring Revenue)
    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthlyInvoices = paidInvoices.filter(inv => 
      inv.paidAt && new Date(inv.paidAt) >= thisMonth
    );
    const mrr = monthlyInvoices.reduce((sum, inv) => sum + parseFloat(inv.total), 0).toFixed(2);

    // New tenants this month
    const newThisMonth = tenants.filter(t => 
      new Date(t.createdAt) >= thisMonth
    ).length;

    // Churned tenants this month (status changed to cancelled)
    const churnThisMonth = tenants.filter(t => 
      t.status === "cancelled" && 
      t.updatedAt && 
      new Date(t.updatedAt) >= thisMonth
    ).length;

    return {
      total,
      active,
      trial,
      suspended,
      cancelled,
      totalRevenue,
      mrr,
      newThisMonth,
      churnThisMonth,
    };
  }

  // Tenant Management Operations
  async suspendTenant(tenantId: string, reason?: string): Promise<Tenant | undefined> {
    const result = await db.update(schema.tenants)
      .set({
        status: "suspended",
        metadata: reason ? JSON.stringify({ suspensionReason: reason }) : undefined,
        updatedAt: new Date(),
      })
      .where(eq(schema.tenants.id, tenantId))
      .returning();
    return result[0];
  }

  async activateTenant(tenantId: string): Promise<Tenant | undefined> {
    const result = await db.update(schema.tenants)
      .set({
        status: "active",
        updatedAt: new Date(),
      })
      .where(eq(schema.tenants.id, tenantId))
      .returning();
    return result[0];
  }

  async upgradeTenantPlan(tenantId: string, planId: string, options?: {
    billingCycle?: 'monthly' | 'annual';
  }): Promise<Tenant | undefined> {
    const now = new Date();
    const billingCycle = options?.billingCycle || 'monthly';
    
    const plan = await this.getSubscriptionPlan(planId);
    const result = await db.update(schema.tenants)
      .set({
        subscriptionPlanId: planId,
        status: 'active',
        maxUsers: plan?.limits?.maxUsers || 5,
        maxClients: plan?.limits?.maxClients || 100,
        maxInvoicesPerMonth: plan?.limits?.maxInvoices || 50,
        storageLimit: plan?.limits?.maxStorage ? plan.limits.maxStorage * 1024 : 1000,
        metadata: JSON.stringify({ 
          billingCycle,
          planChangedAt: now.toISOString(),
        }),
        updatedAt: now,
      })
      .where(eq(schema.tenants.id, tenantId))
      .returning();
    return result[0];
  }

  async getTenantUsageStats(tenantId: string): Promise<{
    userCount: number;
    clientCount: number;
    invoiceCount: number;
    storageUsed: number;
    apiCallsThisMonth: number;
  }> {
    // Get user count
    const users = await db.select().from(schema.users)
      .where(eq(schema.users.tenantId, tenantId));
    const userCount = users.length;

    // Get client count
    const clients = await db.select().from(schema.clients)
      .where(eq(schema.clients.tenantId, tenantId));
    const clientCount = clients.length;

    // Get invoice count
    const invoices = await db.select().from(schema.invoices)
      .where(eq(schema.invoices.tenantId, tenantId));
    const invoiceCount = invoices.length;

    // Get storage usage (simplified - in a real app, you'd query file storage)
    const storageUsed = 0; // Placeholder

    // Get API calls this month (from rate limits or usage logs)
    const apiCallsThisMonth = 0; // Placeholder

    return {
      userCount,
      clientCount,
      invoiceCount,
      storageUsed,
      apiCallsThisMonth,
    };
  }

  // Subscription Plans Management
  async getAllSubscriptionPlans(): Promise<schema.SubscriptionPlan[]> {
    return await db.select().from(schema.subscriptionPlans)
      .where(eq(schema.subscriptionPlans.isActive, true))
      .orderBy(schema.subscriptionPlans.sortOrder);
  }

  async getSubscriptionPlan(id: string): Promise<schema.SubscriptionPlan | undefined> {
    const result = await db.select().from(schema.subscriptionPlans)
      .where(eq(schema.subscriptionPlans.id, id))
      .limit(1);
    return result[0];
  }

  async createSubscriptionPlan(plan: schema.InsertSubscriptionPlan): Promise<schema.SubscriptionPlan> {
    const result = await db.insert(schema.subscriptionPlans)
      .values(plan)
      .returning();
    return result[0];
  }

  async updateSubscriptionPlan(id: string, plan: Partial<schema.InsertSubscriptionPlan>): Promise<schema.SubscriptionPlan | undefined> {
    const result = await db.update(schema.subscriptionPlans)
      .set({ ...plan, updatedAt: new Date() })
      .where(eq(schema.subscriptionPlans.id, id))
      .returning();
    return result[0];
  }

  async deleteSubscriptionPlan(id: string): Promise<boolean> {
    // Soft delete by marking as inactive
    const result = await db.update(schema.subscriptionPlans)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(schema.subscriptionPlans.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // ===== IN-APP NOTIFICATIONS =====

  async getUserNotifications(ctx: RLSContext, userId: string, limit: number = 50): Promise<schema.Notification[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.notifications)
      .where(and(
        eq(schema.notifications.tenantId, tenantId),
        eq(schema.notifications.userId, userId)
      ))
      .orderBy(desc(schema.notifications.createdAt))
      .limit(limit);
  }

  async getUnreadNotificationCount(ctx: RLSContext, userId: string): Promise<number> {
    const tenantId = requireTenant(ctx);
    const result = await db.select({ count: sql<number>`count(*)::int` })
      .from(schema.notifications)
      .where(and(
        eq(schema.notifications.tenantId, tenantId),
        eq(schema.notifications.userId, userId),
        eq(schema.notifications.isRead, false)
      ));
    return result[0]?.count || 0;
  }

  async createNotification(ctx: RLSContext, notification: schema.InsertNotification): Promise<schema.Notification> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.notifications)
      .values({ ...notification, tenantId })
      .returning();
    return result[0];
  }

  async markNotificationAsRead(ctx: RLSContext, id: string, userId: string): Promise<schema.Notification | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(
        eq(schema.notifications.id, id),
        eq(schema.notifications.tenantId, tenantId),
        eq(schema.notifications.userId, userId)
      ))
      .returning();
    return result[0];
  }

  async markAllNotificationsAsRead(ctx: RLSContext, userId: string): Promise<number> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(
        eq(schema.notifications.tenantId, tenantId),
        eq(schema.notifications.userId, userId),
        eq(schema.notifications.isRead, false)
      ));
    return result.rowCount || 0;
  }

  async deleteNotification(ctx: RLSContext, id: string, userId: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.notifications)
      .where(and(
        eq(schema.notifications.id, id),
        eq(schema.notifications.tenantId, tenantId),
        eq(schema.notifications.userId, userId)
      ));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async createDueDateNotifications(ctx: RLSContext): Promise<number> {
    const tenantId = requireTenant(ctx);
    const today = new Date();
    const threeDaysFromNow = new Date(today);
    threeDaysFromNow.setDate(today.getDate() + 3);

    // Get invoices due within 3 days that haven't been paid
    const dueSoonInvoices = await db.select()
      .from(schema.invoices)
      .leftJoin(schema.clients, eq(schema.invoices.clientId, schema.clients.id))
      .where(and(
        eq(schema.invoices.tenantId, tenantId),
        lte(schema.invoices.dueDate, threeDaysFromNow),
        gte(schema.invoices.dueDate, today),
        or(
          eq(schema.invoices.status, "sent"),
          eq(schema.invoices.status, "viewed"),
          eq(schema.invoices.status, "partially_paid")
        )
      ));

    // Get overdue invoices
    const overdueInvoices = await db.select()
      .from(schema.invoices)
      .leftJoin(schema.clients, eq(schema.invoices.clientId, schema.clients.id))
      .where(and(
        eq(schema.invoices.tenantId, tenantId),
        lte(schema.invoices.dueDate, today),
        or(
          eq(schema.invoices.status, "sent"),
          eq(schema.invoices.status, "viewed"),
          eq(schema.invoices.status, "partially_paid"),
          eq(schema.invoices.status, "overdue")
        )
      ));

    // Get all users for this tenant to notify
    const users = await db.select()
      .from(schema.users)
      .where(eq(schema.users.tenantId, tenantId));

    let notificationsCreated = 0;

    // Create notifications for due soon invoices
    for (const row of dueSoonInvoices) {
      const invoice = row.invoices;
      const client = row.clients;
      for (const user of users) {
        // Check if notification already exists for this invoice/user combo
        const existing = await db.select()
          .from(schema.notifications)
          .where(and(
            eq(schema.notifications.tenantId, tenantId),
            eq(schema.notifications.userId, user.id),
            eq(schema.notifications.type, "invoice_due_soon"),
            eq(schema.notifications.relatedEntityId, invoice.id)
          ))
          .limit(1);

        if (existing.length === 0) {
          await db.insert(schema.notifications).values({
            tenantId,
            userId: user.id,
            type: "invoice_due_soon",
            title: "Invoice Due Soon",
            message: `Invoice ${invoice.invoiceNumber} for ${client?.name || 'Unknown Client'} is due on ${new Date(invoice.dueDate).toLocaleDateString()}`,
            link: `/invoices/${invoice.id}`,
            relatedEntityType: "invoice",
            relatedEntityId: invoice.id,
            isRead: false,
          });
          notificationsCreated++;
        }
      }
    }

    // Create notifications for overdue invoices
    for (const row of overdueInvoices) {
      const invoice = row.invoices;
      const client = row.clients;
      for (const user of users) {
        const existing = await db.select()
          .from(schema.notifications)
          .where(and(
            eq(schema.notifications.tenantId, tenantId),
            eq(schema.notifications.userId, user.id),
            eq(schema.notifications.type, "invoice_overdue"),
            eq(schema.notifications.relatedEntityId, invoice.id)
          ))
          .limit(1);

        if (existing.length === 0) {
          await db.insert(schema.notifications).values({
            tenantId,
            userId: user.id,
            type: "invoice_overdue",
            title: "Invoice Overdue",
            message: `Invoice ${invoice.invoiceNumber} for ${client?.name || 'Unknown Client'} is overdue (was due ${new Date(invoice.dueDate).toLocaleDateString()})`,
            link: `/invoices/${invoice.id}`,
            relatedEntityType: "invoice",
            relatedEntityId: invoice.id,
            isRead: false,
          });
          notificationsCreated++;
        }
      }
    }

    return notificationsCreated;
  }

  // ========== SCHEDULED EMAILS (BATCH EMAIL DELIVERY) ==========

  async createScheduledEmail(ctx: RLSContext, email: schema.InsertScheduledEmail): Promise<schema.ScheduledEmail> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.scheduledEmails).values({
      ...email,
      tenantId,
    }).returning();
    return result[0];
  }

  async getScheduledEmails(ctx: RLSContext): Promise<schema.ScheduledEmail[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.scheduledEmails)
      .where(eq(schema.scheduledEmails.tenantId, tenantId))
      .orderBy(desc(schema.scheduledEmails.createdAt));
  }

  async getScheduledEmail(ctx: RLSContext, id: string): Promise<schema.ScheduledEmail | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.scheduledEmails)
      .where(and(
        eq(schema.scheduledEmails.id, id),
        eq(schema.scheduledEmails.tenantId, tenantId)
      ));
    return result[0];
  }

  async updateScheduledEmail(ctx: RLSContext, id: string, data: Partial<schema.InsertScheduledEmail>): Promise<schema.ScheduledEmail | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.scheduledEmails)
      .set(data)
      .where(and(
        eq(schema.scheduledEmails.id, id),
        eq(schema.scheduledEmails.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deleteScheduledEmail(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.scheduledEmails)
      .where(and(
        eq(schema.scheduledEmails.id, id),
        eq(schema.scheduledEmails.tenantId, tenantId)
      ))
      .returning();
    return result.length > 0;
  }

  async getPendingScheduledEmails(): Promise<schema.ScheduledEmail[]> {
    const now = new Date();
    return await db.select()
      .from(schema.scheduledEmails)
      .where(and(
        eq(schema.scheduledEmails.status, "pending"),
        lte(schema.scheduledEmails.scheduledAt, now)
      ))
      .orderBy(asc(schema.scheduledEmails.scheduledAt));
  }

  async cancelScheduledEmail(ctx: RLSContext, id: string): Promise<schema.ScheduledEmail | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.scheduledEmails)
      .set({ status: "cancelled" })
      .where(and(
        eq(schema.scheduledEmails.id, id),
        eq(schema.scheduledEmails.tenantId, tenantId),
        eq(schema.scheduledEmails.status, "pending")
      ))
      .returning();
    return result[0];
  }

  // ========== REGIONAL TAX COMPLIANCE ==========

  async getAllTaxConfigurations(ctx: RLSContext): Promise<schema.TaxConfiguration[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.taxConfigurations)
      .where(eq(schema.taxConfigurations.tenantId, tenantId))
      .orderBy(desc(schema.taxConfigurations.createdAt));
  }

  async getTaxConfiguration(ctx: RLSContext, id: string): Promise<schema.TaxConfiguration | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.taxConfigurations)
      .where(and(
        eq(schema.taxConfigurations.id, id),
        eq(schema.taxConfigurations.tenantId, tenantId)
      ));
    return result[0];
  }

  async getTaxConfigurationsByRegion(ctx: RLSContext, region: string): Promise<schema.TaxConfiguration[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.taxConfigurations)
      .where(and(
        eq(schema.taxConfigurations.tenantId, tenantId),
        eq(schema.taxConfigurations.region, region as any)
      ))
      .orderBy(desc(schema.taxConfigurations.createdAt));
  }

  async getDefaultTaxConfiguration(ctx: RLSContext): Promise<schema.TaxConfiguration | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.taxConfigurations)
      .where(and(
        eq(schema.taxConfigurations.tenantId, tenantId),
        eq(schema.taxConfigurations.isDefault, true)
      ));
    return result[0];
  }

  async createTaxConfiguration(ctx: RLSContext, config: schema.InsertTaxConfiguration): Promise<schema.TaxConfiguration> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.taxConfigurations)
      .values({ ...config, tenantId })
      .returning();
    return result[0];
  }

  async updateTaxConfiguration(ctx: RLSContext, id: string, config: Partial<schema.InsertTaxConfiguration>): Promise<schema.TaxConfiguration | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.taxConfigurations)
      .set({ ...config, updatedAt: new Date() })
      .where(and(
        eq(schema.taxConfigurations.id, id),
        eq(schema.taxConfigurations.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deleteTaxConfiguration(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.taxConfigurations)
      .where(and(
        eq(schema.taxConfigurations.id, id),
        eq(schema.taxConfigurations.tenantId, tenantId)
      ))
      .returning();
    return result.length > 0;
  }

  async setDefaultTaxConfiguration(ctx: RLSContext, id: string): Promise<schema.TaxConfiguration | undefined> {
    const tenantId = requireTenant(ctx);
    // First, unset all defaults
    await db.update(schema.taxConfigurations)
      .set({ isDefault: false })
      .where(eq(schema.taxConfigurations.tenantId, tenantId));
    // Then set the new default
    const result = await db.update(schema.taxConfigurations)
      .set({ isDefault: true, updatedAt: new Date() })
      .where(and(
        eq(schema.taxConfigurations.id, id),
        eq(schema.taxConfigurations.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  // ========== TAX FILING REMINDERS ==========

  async getAllTaxFilingReminders(ctx: RLSContext): Promise<schema.TaxFilingReminder[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.taxFilingReminders)
      .where(eq(schema.taxFilingReminders.tenantId, tenantId))
      .orderBy(asc(schema.taxFilingReminders.dueDate));
  }

  async getTaxFilingReminder(ctx: RLSContext, id: string): Promise<schema.TaxFilingReminder | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.select()
      .from(schema.taxFilingReminders)
      .where(and(
        eq(schema.taxFilingReminders.id, id),
        eq(schema.taxFilingReminders.tenantId, tenantId)
      ));
    return result[0];
  }

  async getTaxFilingRemindersByStatus(ctx: RLSContext, status: string): Promise<schema.TaxFilingReminder[]> {
    const tenantId = requireTenant(ctx);
    return await db.select()
      .from(schema.taxFilingReminders)
      .where(and(
        eq(schema.taxFilingReminders.tenantId, tenantId),
        eq(schema.taxFilingReminders.status, status as any)
      ))
      .orderBy(asc(schema.taxFilingReminders.dueDate));
  }

  async getUpcomingTaxFilingReminders(ctx: RLSContext, days: number = 30): Promise<schema.TaxFilingReminder[]> {
    const tenantId = requireTenant(ctx);
    const now = new Date();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + days);
    return await db.select()
      .from(schema.taxFilingReminders)
      .where(and(
        eq(schema.taxFilingReminders.tenantId, tenantId),
        gte(schema.taxFilingReminders.dueDate, now),
        lte(schema.taxFilingReminders.dueDate, futureDate),
        eq(schema.taxFilingReminders.status, "pending")
      ))
      .orderBy(asc(schema.taxFilingReminders.dueDate));
  }

  async createTaxFilingReminder(ctx: RLSContext, reminder: schema.InsertTaxFilingReminder): Promise<schema.TaxFilingReminder> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.taxFilingReminders)
      .values({ ...reminder, tenantId })
      .returning();
    return result[0];
  }

  async updateTaxFilingReminder(ctx: RLSContext, id: string, reminder: Partial<schema.InsertTaxFilingReminder>): Promise<schema.TaxFilingReminder | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.taxFilingReminders)
      .set({ ...reminder, updatedAt: new Date() })
      .where(and(
        eq(schema.taxFilingReminders.id, id),
        eq(schema.taxFilingReminders.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async deleteTaxFilingReminder(ctx: RLSContext, id: string): Promise<boolean> {
    const tenantId = requireTenant(ctx);
    const result = await db.delete(schema.taxFilingReminders)
      .where(and(
        eq(schema.taxFilingReminders.id, id),
        eq(schema.taxFilingReminders.tenantId, tenantId)
      ))
      .returning();
    return result.length > 0;
  }

  async markTaxFilingReminderCompleted(ctx: RLSContext, id: string): Promise<schema.TaxFilingReminder | undefined> {
    const tenantId = requireTenant(ctx);
    
    // First get the current reminder to find its frequency and current due date
    const existing = await db.select().from(schema.taxFilingReminders)
      .where(and(
        eq(schema.taxFilingReminders.id, id),
        eq(schema.taxFilingReminders.tenantId, tenantId)
      ));
    
    if (!existing[0]) return undefined;
    
    const reminder = existing[0];
    const currentDueDate = new Date(reminder.nextDueDate);
    let nextDueDate = new Date(currentDueDate);
    
    // Calculate next due date based on frequency
    switch (reminder.filingFrequency) {
      case "monthly":
        nextDueDate.setMonth(nextDueDate.getMonth() + 1);
        break;
      case "quarterly":
        nextDueDate.setMonth(nextDueDate.getMonth() + 3);
        break;
      case "annually":
        nextDueDate.setFullYear(nextDueDate.getFullYear() + 1);
        break;
    }
    
    // Update with new due date and reset status to pending
    const result = await db.update(schema.taxFilingReminders)
      .set({ 
        nextDueDate: nextDueDate,
        lastFiledDate: new Date(),
        status: "pending",
        updatedAt: new Date() 
      })
      .where(and(
        eq(schema.taxFilingReminders.id, id),
        eq(schema.taxFilingReminders.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  // ========== TENANT AUDIT LOGS ==========
  async getTenantAuditLogs(ctx: RLSContext, limit: number = 100): Promise<schema.TenantAuditLog[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.tenantAuditLogs)
      .where(eq(schema.tenantAuditLogs.tenantId, tenantId))
      .orderBy(desc(schema.tenantAuditLogs.createdAt))
      .limit(limit);
  }

  async createTenantAuditLog(ctx: RLSContext, log: Omit<schema.InsertTenantAuditLog, 'tenantId'>): Promise<schema.TenantAuditLog> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.tenantAuditLogs)
      .values({ ...log, tenantId })
      .returning();
    return result[0];
  }

  async getTenantAuditLogsByAction(ctx: RLSContext, action: string, limit: number = 50): Promise<schema.TenantAuditLog[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.tenantAuditLogs)
      .where(and(
        eq(schema.tenantAuditLogs.tenantId, tenantId),
        eq(schema.tenantAuditLogs.action, action as any)
      ))
      .orderBy(desc(schema.tenantAuditLogs.createdAt))
      .limit(limit);
  }

  async getTenantAuditLogsByUser(ctx: RLSContext, userId: string, limit: number = 50): Promise<schema.TenantAuditLog[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.tenantAuditLogs)
      .where(and(
        eq(schema.tenantAuditLogs.tenantId, tenantId),
        eq(schema.tenantAuditLogs.userId, userId)
      ))
      .orderBy(desc(schema.tenantAuditLogs.createdAt))
      .limit(limit);
  }

  // ========== ANOMALY ALERTS ==========
  async getAnomalyAlerts(ctx: RLSContext, limit: number = 100): Promise<schema.AnomalyAlert[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.anomalyAlerts)
      .where(eq(schema.anomalyAlerts.tenantId, tenantId))
      .orderBy(desc(schema.anomalyAlerts.createdAt))
      .limit(limit);
  }

  async getUnresolvedAnomalyAlerts(ctx: RLSContext): Promise<schema.AnomalyAlert[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.anomalyAlerts)
      .where(and(
        eq(schema.anomalyAlerts.tenantId, tenantId),
        eq(schema.anomalyAlerts.isResolved, false)
      ))
      .orderBy(desc(schema.anomalyAlerts.createdAt));
  }

  async createAnomalyAlert(ctx: RLSContext, alert: Omit<schema.InsertAnomalyAlert, 'tenantId'>): Promise<schema.AnomalyAlert> {
    const tenantId = requireTenant(ctx);
    const result = await db.insert(schema.anomalyAlerts)
      .values({ ...alert, tenantId })
      .returning();
    return result[0];
  }

  async resolveAnomalyAlert(ctx: RLSContext, id: string, resolvedBy: string, notes?: string): Promise<schema.AnomalyAlert | undefined> {
    const tenantId = requireTenant(ctx);
    const result = await db.update(schema.anomalyAlerts)
      .set({
        isResolved: true,
        resolvedBy,
        resolvedAt: new Date(),
        resolutionNotes: notes,
      })
      .where(and(
        eq(schema.anomalyAlerts.id, id),
        eq(schema.anomalyAlerts.tenantId, tenantId)
      ))
      .returning();
    return result[0];
  }

  async getAnomalyAlertsBySeverity(ctx: RLSContext, severity: string): Promise<schema.AnomalyAlert[]> {
    const tenantId = requireTenant(ctx);
    return await db.select().from(schema.anomalyAlerts)
      .where(and(
        eq(schema.anomalyAlerts.tenantId, tenantId),
        eq(schema.anomalyAlerts.severity, severity as any)
      ))
      .orderBy(desc(schema.anomalyAlerts.createdAt));
  }

  // Anomaly Detection - Check for unusual patterns
  async detectAnomalies(ctx: RLSContext): Promise<schema.AnomalyAlert[]> {
    const tenantId = requireTenant(ctx);
    const detectedAnomalies: schema.AnomalyAlert[] = [];
    
    // 1. Check for unusually large transactions (invoices > 3x average)
    const invoices = await db.select().from(schema.invoices)
      .where(eq(schema.invoices.tenantId, tenantId));
    
    if (invoices.length > 5) {
      const avgTotal = invoices.reduce((sum, inv) => sum + parseFloat(inv.total || "0"), 0) / invoices.length;
      const threshold = avgTotal * 3;
      
      const recentLargeInvoices = invoices.filter(inv => {
        const total = parseFloat(inv.total || "0");
        const createdAt = new Date(inv.createdAt);
        const dayAgo = new Date();
        dayAgo.setDate(dayAgo.getDate() - 1);
        return total > threshold && createdAt > dayAgo;
      });
      
      for (const invoice of recentLargeInvoices) {
        const alert = await this.createAnomalyAlert(ctx, {
          userId: null,
          anomalyType: "unusual_amount",
          severity: "high",
          title: `Unusually Large Invoice: ${invoice.invoiceNumber}`,
          description: `Invoice ${invoice.invoiceNumber} amount ($${invoice.total}) is more than 3x the average invoice amount ($${avgTotal.toFixed(2)})`,
          relatedResourceType: "invoice",
          relatedResourceId: invoice.id,
          detectionDetails: JSON.stringify({ 
            invoiceTotal: invoice.total, 
            averageTotal: avgTotal.toFixed(2),
            threshold: threshold.toFixed(2)
          }),
        });
        detectedAnomalies.push(alert);
      }
    }

    // 2. Check for rapid changes (many updates in short time)
    const recentAuditLogs = await db.select().from(schema.tenantAuditLogs)
      .where(and(
        eq(schema.tenantAuditLogs.tenantId, tenantId),
        eq(schema.tenantAuditLogs.action, "update")
      ))
      .orderBy(desc(schema.tenantAuditLogs.createdAt))
      .limit(100);
    
    // Group by user and check for >20 updates in last hour
    const hourAgo = new Date();
    hourAgo.setHours(hourAgo.getHours() - 1);
    const recentUpdates = recentAuditLogs.filter(log => new Date(log.createdAt) > hourAgo);
    
    const updatesByUser: Record<string, number> = {};
    for (const log of recentUpdates) {
      if (log.userId) {
        updatesByUser[log.userId] = (updatesByUser[log.userId] || 0) + 1;
      }
    }
    
    for (const [userId, count] of Object.entries(updatesByUser)) {
      if (count > 20) {
        const alert = await this.createAnomalyAlert(ctx, {
          userId,
          anomalyType: "rapid_changes",
          severity: "medium",
          title: `Rapid Activity Detected`,
          description: `User made ${count} updates in the last hour, which is unusually high.`,
          relatedResourceType: null,
          relatedResourceId: null,
          detectionDetails: JSON.stringify({ updateCount: count, timeWindow: "1 hour" }),
        });
        detectedAnomalies.push(alert);
      }
    }

    // 3. Check for bulk deletions
    const recentDeleteLogs = await db.select().from(schema.tenantAuditLogs)
      .where(and(
        eq(schema.tenantAuditLogs.tenantId, tenantId),
        eq(schema.tenantAuditLogs.action, "delete")
      ))
      .orderBy(desc(schema.tenantAuditLogs.createdAt))
      .limit(50);
    
    const recentDeletes = recentDeleteLogs.filter(log => new Date(log.createdAt) > hourAgo);
    
    if (recentDeletes.length > 10) {
      const alert = await this.createAnomalyAlert(ctx, {
        userId: recentDeletes[0]?.userId || null,
        anomalyType: "bulk_deletion",
        severity: "critical",
        title: `Bulk Deletion Detected`,
        description: `${recentDeletes.length} items were deleted in the last hour. This may indicate accidental or malicious data removal.`,
        relatedResourceType: null,
        relatedResourceId: null,
        detectionDetails: JSON.stringify({ deleteCount: recentDeletes.length, timeWindow: "1 hour" }),
      });
      detectedAnomalies.push(alert);
    }
    
    return detectedAnomalies;
  }

  // =====================================================
  // SCHEDULED REPORTS METHODS
  // =====================================================
  
  async getScheduledReports(ctx: TenantContext) {
    const tenantId = ctx.tenantId;
    return await db.select().from(schema.scheduledReports)
      .where(eq(schema.scheduledReports.tenantId, tenantId))
      .orderBy(desc(schema.scheduledReports.createdAt));
  }

  async getScheduledReport(ctx: TenantContext, id: string) {
    const tenantId = ctx.tenantId;
    const [report] = await db.select().from(schema.scheduledReports)
      .where(and(
        eq(schema.scheduledReports.id, id),
        eq(schema.scheduledReports.tenantId, tenantId)
      ));
    return report;
  }

  async createScheduledReport(ctx: TenantContext, data: any) {
    const tenantId = ctx.tenantId;
    const [report] = await db.insert(schema.scheduledReports).values({
      ...data,
      tenantId,
      id: crypto.randomUUID(),
    }).returning();
    return report;
  }

  async updateScheduledReport(ctx: TenantContext, id: string, data: any) {
    const tenantId = ctx.tenantId;
    const [report] = await db.update(schema.scheduledReports)
      .set({ ...data, updatedAt: new Date() })
      .where(and(
        eq(schema.scheduledReports.id, id),
        eq(schema.scheduledReports.tenantId, tenantId)
      ))
      .returning();
    return report;
  }

  async deleteScheduledReport(ctx: TenantContext, id: string) {
    const tenantId = ctx.tenantId;
    await db.delete(schema.scheduledReports)
      .where(and(
        eq(schema.scheduledReports.id, id),
        eq(schema.scheduledReports.tenantId, tenantId)
      ));
  }

  // =====================================================
  // CUSTOM REPORTS METHODS
  // =====================================================
  
  async getCustomReports(ctx: TenantContext) {
    const tenantId = ctx.tenantId;
    return await db.select().from(schema.customReports)
      .where(eq(schema.customReports.tenantId, tenantId))
      .orderBy(desc(schema.customReports.createdAt));
  }

  async createCustomReport(ctx: TenantContext, data: any) {
    const tenantId = ctx.tenantId;
    const [report] = await db.insert(schema.customReports).values({
      ...data,
      tenantId,
      id: crypto.randomUUID(),
    }).returning();
    return report;
  }

  async deleteCustomReport(ctx: TenantContext, id: string) {
    const tenantId = ctx.tenantId;
    await db.delete(schema.customReports)
      .where(and(
        eq(schema.customReports.id, id),
        eq(schema.customReports.tenantId, tenantId)
      ));
  }

  // =====================================================
  // PORTAL BRANDING METHODS
  // =====================================================
  
  async getPortalBranding(ctx: TenantContext) {
    const tenantId = ctx.tenantId;
    const [branding] = await db.select().from(schema.portalBranding)
      .where(eq(schema.portalBranding.tenantId, tenantId));
    return branding;
  }

  async savePortalBranding(ctx: TenantContext, data: any) {
    const tenantId = ctx.tenantId;
    const existing = await this.getPortalBranding(ctx);
    
    if (existing) {
      const [branding] = await db.update(schema.portalBranding)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(schema.portalBranding.tenantId, tenantId))
        .returning();
      return branding;
    } else {
      const [branding] = await db.insert(schema.portalBranding).values({
        ...data,
        tenantId,
        id: crypto.randomUUID(),
      }).returning();
      return branding;
    }
  }

  // =====================================================
  // AUTOPAY ENROLLMENT METHODS
  // =====================================================
  
  async getAutopayEnrollment(clientId: string) {
    const [enrollment] = await db.select().from(schema.autopayEnrollments)
      .where(eq(schema.autopayEnrollments.clientId, clientId));
    return enrollment;
  }

  async updateAutopayEnrollment(clientId: string, data: any) {
    const [enrollment] = await db.update(schema.autopayEnrollments)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(schema.autopayEnrollments.clientId, clientId))
      .returning();
    return enrollment;
  }

  async cancelAutopayEnrollment(clientId: string) {
    await db.update(schema.autopayEnrollments)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(schema.autopayEnrollments.clientId, clientId));
  }

  // =====================================================
  // PORTAL SUPPORT TICKETS METHODS
  // =====================================================
  
  async getPortalSupportTickets(clientId: string) {
    return await db.select().from(schema.supportTickets)
      .where(eq(schema.supportTickets.clientId, clientId))
      .orderBy(desc(schema.supportTickets.createdAt));
  }

  async createPortalSupportTicket(clientId: string, data: any) {
    const ticketNumber = `TKT-${Date.now().toString(36).toUpperCase()}`;
    const [ticket] = await db.insert(schema.supportTickets).values({
      ...data,
      clientId,
      ticketNumber,
      status: "open",
      priority: data.priority || "medium",
      id: crypto.randomUUID(),
    }).returning();
    return ticket;
  }

  async getTicketMessages(ticketId: string) {
    return await db.select().from(schema.supportTicketMessages)
      .where(eq(schema.supportTicketMessages.ticketId, ticketId))
      .orderBy(schema.supportTicketMessages.createdAt);
  }

  async createTicketMessage(ticketId: string, data: any) {
    const [message] = await db.insert(schema.supportTicketMessages).values({
      ...data,
      ticketId,
      id: crypto.randomUUID(),
    }).returning();
    return message;
  }

  // =====================================================
  // SUPER ADMIN MODULE - TENANT METRICS
  // =====================================================

  async getTenantMetricsDaily(tenantId: string, startDate: Date, endDate: Date): Promise<schema.TenantMetricsDaily[]> {
    return await db.select().from(schema.tenantMetricsDaily)
      .where(and(
        eq(schema.tenantMetricsDaily.tenantId, tenantId),
        gte(schema.tenantMetricsDaily.date, startDate),
        lte(schema.tenantMetricsDaily.date, endDate)
      ))
      .orderBy(schema.tenantMetricsDaily.date);
  }

  async upsertTenantMetricsDaily(metric: schema.InsertTenantMetricsDaily): Promise<schema.TenantMetricsDaily> {
    const existing = await db.select().from(schema.tenantMetricsDaily)
      .where(and(
        eq(schema.tenantMetricsDaily.tenantId, metric.tenantId),
        eq(schema.tenantMetricsDaily.date, metric.date)
      ));
    
    if (existing.length > 0) {
      const [updated] = await db.update(schema.tenantMetricsDaily)
        .set(metric)
        .where(eq(schema.tenantMetricsDaily.id, existing[0].id))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(schema.tenantMetricsDaily)
        .values({ ...metric, id: crypto.randomUUID() })
        .returning();
      return created;
    }
  }

  async getPlatformMetrics(startDate: Date, endDate: Date): Promise<{
    totalRevenue: string;
    totalInvoiced: string;
    totalCollected: string;
    revenueGrowth: number;
    tenantGrowth: number;
    churnRate: number;
    activeTenantsCount: number;
    newTenantsThisPeriod: number;
    cancelledTenantsThisPeriod: number;
  }> {
    const tenants = await db.select().from(schema.tenants);
    const activeTenantsCount = tenants.filter(t => t.status === 'active').length;
    const newTenantsThisPeriod = tenants.filter(t => 
      t.createdAt >= startDate && t.createdAt <= endDate
    ).length;
    const cancelledTenantsThisPeriod = tenants.filter(t => 
      t.status === 'cancelled' && t.updatedAt >= startDate && t.updatedAt <= endDate
    ).length;
    
    const allInvoices = await db.select().from(schema.invoices)
      .where(and(
        gte(schema.invoices.createdAt, startDate),
        lte(schema.invoices.createdAt, endDate)
      ));
    
    const allPayments = await db.select().from(schema.payments)
      .where(and(
        gte(schema.payments.createdAt, startDate),
        lte(schema.payments.createdAt, endDate)
      ));
    
    const totalInvoiced = allInvoices.reduce((sum, inv) => sum + parseFloat(inv.total || '0'), 0);
    const totalCollected = allPayments.reduce((sum, pay) => sum + parseFloat(pay.amount || '0'), 0);
    
    const churnRate = tenants.length > 0 ? (cancelledTenantsThisPeriod / tenants.length) * 100 : 0;
    const tenantGrowth = tenants.length > 0 ? (newTenantsThisPeriod / tenants.length) * 100 : 0;
    
    return {
      totalRevenue: totalCollected.toFixed(2),
      totalInvoiced: totalInvoiced.toFixed(2),
      totalCollected: totalCollected.toFixed(2),
      revenueGrowth: 0,
      tenantGrowth,
      churnRate,
      activeTenantsCount,
      newTenantsThisPeriod,
      cancelledTenantsThisPeriod,
    };
  }

  async getTenantRevenueRanking(limit: number = 10): Promise<Array<{
    tenantId: string;
    tenantName: string;
    totalRevenue: string;
    invoiceCount: number;
    clientCount: number;
  }>> {
    const tenants = await db.select().from(schema.tenants);
    const results: Array<{
      tenantId: string;
      tenantName: string;
      totalRevenue: string;
      invoiceCount: number;
      clientCount: number;
    }> = [];
    
    for (const tenant of tenants) {
      const invoices = await db.select().from(schema.invoices)
        .where(eq(schema.invoices.tenantId, tenant.id));
      const clients = await db.select().from(schema.clients)
        .where(eq(schema.clients.tenantId, tenant.id));
      
      const totalRevenue = invoices.reduce((sum, inv) => sum + parseFloat(inv.amountPaid || '0'), 0);
      
      results.push({
        tenantId: tenant.id,
        tenantName: tenant.name,
        totalRevenue: totalRevenue.toFixed(2),
        invoiceCount: invoices.length,
        clientCount: clients.length,
      });
    }
    
    return results
      .sort((a, b) => parseFloat(b.totalRevenue) - parseFloat(a.totalRevenue))
      .slice(0, limit);
  }

  // =====================================================
  // SUPER ADMIN MODULE - ANNOUNCEMENTS
  // =====================================================

  async getAllAnnouncements(): Promise<schema.TenantAnnouncement[]> {
    return await db.select().from(schema.tenantAnnouncements)
      .orderBy(desc(schema.tenantAnnouncements.createdAt));
  }

  async getAnnouncement(id: string): Promise<schema.TenantAnnouncement | undefined> {
    const [announcement] = await db.select().from(schema.tenantAnnouncements)
      .where(eq(schema.tenantAnnouncements.id, id));
    return announcement;
  }

  async createAnnouncement(announcement: schema.InsertTenantAnnouncement): Promise<schema.TenantAnnouncement> {
    const [created] = await db.insert(schema.tenantAnnouncements)
      .values({ ...announcement, id: crypto.randomUUID() })
      .returning();
    return created;
  }

  async updateAnnouncement(id: string, announcement: Partial<schema.InsertTenantAnnouncement>): Promise<schema.TenantAnnouncement | undefined> {
    const [updated] = await db.update(schema.tenantAnnouncements)
      .set({ ...announcement, updatedAt: new Date() })
      .where(eq(schema.tenantAnnouncements.id, id))
      .returning();
    return updated;
  }

  async deleteAnnouncement(id: string): Promise<boolean> {
    const result = await db.delete(schema.tenantAnnouncements)
      .where(eq(schema.tenantAnnouncements.id, id))
      .returning();
    return result.length > 0;
  }

  async sendAnnouncement(id: string): Promise<schema.TenantAnnouncement | undefined> {
    const announcement = await this.getAnnouncement(id);
    if (!announcement) return undefined;
    
    const recipients = await this.getAnnouncementRecipients(id);
    
    const [updated] = await db.update(schema.tenantAnnouncements)
      .set({ 
        isDraft: false, 
        sentAt: new Date(),
        recipientCount: recipients.length,
        updatedAt: new Date()
      })
      .where(eq(schema.tenantAnnouncements.id, id))
      .returning();
    
    return updated;
  }

  async getAnnouncementRecipients(id: string): Promise<Tenant[]> {
    const announcement = await this.getAnnouncement(id);
    if (!announcement) return [];
    
    let query = db.select().from(schema.tenants);
    
    switch (announcement.audience) {
      case 'active':
        return await db.select().from(schema.tenants)
          .where(eq(schema.tenants.status, 'active'));
      case 'trial':
        return await db.select().from(schema.tenants)
          .where(eq(schema.tenants.status, 'trial'));
      case 'suspended':
        return await db.select().from(schema.tenants)
          .where(eq(schema.tenants.status, 'suspended'));
      case 'selected':
        if (announcement.selectedTenantIds) {
          const ids = JSON.parse(announcement.selectedTenantIds);
          return await db.select().from(schema.tenants)
            .where(inArray(schema.tenants.id, ids));
        }
        return [];
      default:
        return await db.select().from(schema.tenants);
    }
  }

  async markAnnouncementRead(announcementId: string, tenantId: string, userId?: string): Promise<schema.TenantAnnouncementRead> {
    const existing = await db.select().from(schema.tenantAnnouncementReads)
      .where(and(
        eq(schema.tenantAnnouncementReads.announcementId, announcementId),
        eq(schema.tenantAnnouncementReads.tenantId, tenantId)
      ));
    
    if (existing.length > 0) {
      return existing[0];
    }
    
    const [read] = await db.insert(schema.tenantAnnouncementReads)
      .values({
        id: crypto.randomUUID(),
        announcementId,
        tenantId,
        userId,
      })
      .returning();
    
    await db.update(schema.tenantAnnouncements)
      .set({ readCount: sql`read_count + 1` })
      .where(eq(schema.tenantAnnouncements.id, announcementId));
    
    return read;
  }

  async getUnreadAnnouncements(tenantId: string): Promise<schema.TenantAnnouncement[]> {
    const readIds = await db.select({ id: schema.tenantAnnouncementReads.announcementId })
      .from(schema.tenantAnnouncementReads)
      .where(eq(schema.tenantAnnouncementReads.tenantId, tenantId));
    
    const readIdList = readIds.map(r => r.id);
    
    if (readIdList.length === 0) {
      return await db.select().from(schema.tenantAnnouncements)
        .where(and(
          eq(schema.tenantAnnouncements.isDraft, false),
          isNotNull(schema.tenantAnnouncements.sentAt)
        ))
        .orderBy(desc(schema.tenantAnnouncements.sentAt));
    }
    
    return await db.select().from(schema.tenantAnnouncements)
      .where(and(
        eq(schema.tenantAnnouncements.isDraft, false),
        isNotNull(schema.tenantAnnouncements.sentAt),
        notInArray(schema.tenantAnnouncements.id, readIdList)
      ))
      .orderBy(desc(schema.tenantAnnouncements.sentAt));
  }

  // =====================================================
  // SUPER ADMIN MODULE - FEATURE FLAGS
  // =====================================================

  async getAllFeatureDefinitions(): Promise<schema.FeatureDefinition[]> {
    return await db.select().from(schema.featureDefinitions)
      .orderBy(schema.featureDefinitions.sortOrder);
  }

  async getFeatureDefinition(id: string): Promise<schema.FeatureDefinition | undefined> {
    const [feature] = await db.select().from(schema.featureDefinitions)
      .where(eq(schema.featureDefinitions.id, id));
    return feature;
  }

  async createFeatureDefinition(feature: schema.InsertFeatureDefinition): Promise<schema.FeatureDefinition> {
    const [created] = await db.insert(schema.featureDefinitions)
      .values({ ...feature, id: crypto.randomUUID() })
      .returning();
    return created;
  }

  async updateFeatureDefinition(id: string, feature: Partial<schema.InsertFeatureDefinition>): Promise<schema.FeatureDefinition | undefined> {
    const [updated] = await db.update(schema.featureDefinitions)
      .set({ ...feature, updatedAt: new Date() })
      .where(eq(schema.featureDefinitions.id, id))
      .returning();
    return updated;
  }

  async deleteFeatureDefinition(id: string): Promise<boolean> {
    const result = await db.delete(schema.featureDefinitions)
      .where(eq(schema.featureDefinitions.id, id))
      .returning();
    return result.length > 0;
  }

  async getTenantFeatureFlags(tenantId: string): Promise<schema.TenantFeatureFlag[]> {
    return await db.select().from(schema.tenantFeatureFlags)
      .where(eq(schema.tenantFeatureFlags.tenantId, tenantId));
  }

  async setTenantFeatureFlag(tenantId: string, flag: schema.InsertTenantFeatureFlag): Promise<schema.TenantFeatureFlag> {
    const existing = await db.select().from(schema.tenantFeatureFlags)
      .where(and(
        eq(schema.tenantFeatureFlags.tenantId, tenantId),
        eq(schema.tenantFeatureFlags.featureKey, flag.featureKey)
      ));
    
    if (existing.length > 0) {
      const [updated] = await db.update(schema.tenantFeatureFlags)
        .set({ 
          ...flag, 
          updatedAt: new Date(),
          enabledAt: flag.status === 'enabled' ? new Date() : existing[0].enabledAt,
          disabledAt: flag.status === 'disabled' ? new Date() : existing[0].disabledAt,
        })
        .where(eq(schema.tenantFeatureFlags.id, existing[0].id))
        .returning();
      return updated;
    }
    
    const [created] = await db.insert(schema.tenantFeatureFlags)
      .values({
        ...flag,
        tenantId,
        id: crypto.randomUUID(),
        enabledAt: flag.status === 'enabled' ? new Date() : undefined,
      })
      .returning();
    return created;
  }

  async removeTenantFeatureFlag(tenantId: string, featureKey: string): Promise<boolean> {
    const result = await db.delete(schema.tenantFeatureFlags)
      .where(and(
        eq(schema.tenantFeatureFlags.tenantId, tenantId),
        eq(schema.tenantFeatureFlags.featureKey, featureKey)
      ))
      .returning();
    return result.length > 0;
  }

  async bulkSetFeatureFlags(tenantIds: string[], featureKey: string, status: string): Promise<number> {
    let count = 0;
    for (const tenantId of tenantIds) {
      await this.setTenantFeatureFlag(tenantId, {
        tenantId,
        featureKey,
        featureName: featureKey,
        status: status as any,
      });
      count++;
    }
    return count;
  }

  // =====================================================
  // SUPER ADMIN MODULE - IMPERSONATION
  // =====================================================

  async createImpersonationSession(session: schema.InsertImpersonationSession): Promise<schema.ImpersonationSession> {
    const [created] = await db.insert(schema.impersonationSessions)
      .values({ ...session, id: crypto.randomUUID() })
      .returning();
    return created;
  }

  async getImpersonationSession(id: string): Promise<schema.ImpersonationSession | undefined> {
    const [session] = await db.select().from(schema.impersonationSessions)
      .where(eq(schema.impersonationSessions.id, id));
    return session;
  }

  async getImpersonationSessionByToken(token: string): Promise<schema.ImpersonationSession | undefined> {
    const [session] = await db.select().from(schema.impersonationSessions)
      .where(and(
        eq(schema.impersonationSessions.token, token),
        eq(schema.impersonationSessions.isActive, true),
        gte(schema.impersonationSessions.expiresAt, new Date())
      ));
    return session;
  }

  async endImpersonationSession(id: string): Promise<schema.ImpersonationSession | undefined> {
    const [updated] = await db.update(schema.impersonationSessions)
      .set({ isActive: false, endedAt: new Date() })
      .where(eq(schema.impersonationSessions.id, id))
      .returning();
    return updated;
  }

  async getActiveImpersonationSessions(): Promise<schema.ImpersonationSession[]> {
    return await db.select().from(schema.impersonationSessions)
      .where(and(
        eq(schema.impersonationSessions.isActive, true),
        gte(schema.impersonationSessions.expiresAt, new Date())
      ))
      .orderBy(desc(schema.impersonationSessions.startedAt));
  }

  async getImpersonationHistory(superAdminId?: string): Promise<schema.ImpersonationSession[]> {
    if (superAdminId) {
      return await db.select().from(schema.impersonationSessions)
        .where(eq(schema.impersonationSessions.superAdminId, superAdminId))
        .orderBy(desc(schema.impersonationSessions.startedAt));
    }
    return await db.select().from(schema.impersonationSessions)
      .orderBy(desc(schema.impersonationSessions.startedAt));
  }

  async incrementImpersonationActions(id: string): Promise<void> {
    await db.update(schema.impersonationSessions)
      .set({ actionsPerformed: sql`actions_performed + 1` })
      .where(eq(schema.impersonationSessions.id, id));
  }

  // =====================================================
  // SUBSCRIPTION LIFECYCLE
  // =====================================================

  async getSubscriptionPayments(tenantId: string): Promise<schema.SubscriptionPayment[]> {
    return await db.select().from(schema.subscriptionPayments)
      .where(eq(schema.subscriptionPayments.tenantId, tenantId))
      .orderBy(desc(schema.subscriptionPayments.createdAt));
  }

  async createSubscriptionPayment(payment: schema.InsertSubscriptionPayment): Promise<schema.SubscriptionPayment> {
    const [created] = await db.insert(schema.subscriptionPayments)
      .values({ ...payment, id: crypto.randomUUID() })
      .returning();
    return created;
  }

  async updateSubscriptionPaymentStatus(id: string, status: string, failureReason?: string): Promise<schema.SubscriptionPayment | undefined> {
    const [updated] = await db.update(schema.subscriptionPayments)
      .set({ status: status as any, failureReason })
      .where(eq(schema.subscriptionPayments.id, id))
      .returning();
    return updated;
  }

  async getSubscriptionEvents(tenantId: string, limit: number = 100): Promise<schema.SubscriptionEvent[]> {
    return await db.select().from(schema.subscriptionEvents)
      .where(eq(schema.subscriptionEvents.tenantId, tenantId))
      .orderBy(desc(schema.subscriptionEvents.createdAt))
      .limit(limit);
  }

  async createSubscriptionEvent(event: schema.InsertSubscriptionEvent): Promise<schema.SubscriptionEvent> {
    const [created] = await db.insert(schema.subscriptionEvents)
      .values({ ...event, id: crypto.randomUUID() })
      .returning();
    return created;
  }

  async getSubscriptionEventsByType(eventType: string, limit: number = 100): Promise<schema.SubscriptionEvent[]> {
    return await db.select().from(schema.subscriptionEvents)
      .where(eq(schema.subscriptionEvents.eventType, eventType as any))
      .orderBy(desc(schema.subscriptionEvents.createdAt))
      .limit(limit);
  }

  async getTenantNotifications(tenantId: string, userId?: string): Promise<schema.TenantNotification[]> {
    const conditions = [eq(schema.tenantNotifications.tenantId, tenantId)];
    if (userId) {
      conditions.push(
        or(
          eq(schema.tenantNotifications.userId, userId),
          sql`${schema.tenantNotifications.userId} IS NULL`
        ) as any
      );
    }
    return await db.select().from(schema.tenantNotifications)
      .where(and(...conditions))
      .orderBy(desc(schema.tenantNotifications.createdAt));
  }

  async getUnreadNotificationCount(tenantId: string, userId?: string): Promise<number> {
    const conditions = [
      eq(schema.tenantNotifications.tenantId, tenantId),
      eq(schema.tenantNotifications.isRead, false)
    ];
    if (userId) {
      conditions.push(
        or(
          eq(schema.tenantNotifications.userId, userId),
          sql`${schema.tenantNotifications.userId} IS NULL`
        ) as any
      );
    }
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schema.tenantNotifications)
      .where(and(...conditions));
    return Number(result[0]?.count || 0);
  }

  async createTenantNotification(notification: schema.InsertTenantNotification): Promise<schema.TenantNotification> {
    const [created] = await db.insert(schema.tenantNotifications)
      .values({ ...notification, id: crypto.randomUUID() })
      .returning();
    return created;
  }

  async markNotificationRead(id: string): Promise<schema.TenantNotification | undefined> {
    const [updated] = await db.update(schema.tenantNotifications)
      .set({ isRead: true })
      .where(eq(schema.tenantNotifications.id, id))
      .returning();
    return updated;
  }

  async markAllNotificationsRead(tenantId: string, userId?: string): Promise<number> {
    const conditions = [eq(schema.tenantNotifications.tenantId, tenantId)];
    if (userId) {
      conditions.push(
        or(
          eq(schema.tenantNotifications.userId, userId),
          sql`${schema.tenantNotifications.userId} IS NULL`
        ) as any
      );
    }
    const result = await db.update(schema.tenantNotifications)
      .set({ isRead: true })
      .where(and(...conditions))
      .returning();
    return result.length;
  }

  async deleteTenantNotification(id: string): Promise<boolean> {
    const result = await db.delete(schema.tenantNotifications)
      .where(eq(schema.tenantNotifications.id, id))
      .returning();
    return result.length > 0;
  }

  // ========== TENANT SUBSCRIPTIONS ==========
  // Each tenant has exactly ONE subscription record (enforced by unique constraint on tenant_id)
  
  async getTenantSubscription(tenantId: string): Promise<TenantSubscription | undefined> {
    const [subscription] = await db.select()
      .from(schema.tenantSubscriptions)
      .where(eq(schema.tenantSubscriptions.tenantId, tenantId));
    return subscription;
  }

  async createTenantSubscription(subscription: InsertTenantSubscription): Promise<TenantSubscription> {
    const [created] = await db.insert(schema.tenantSubscriptions)
      .values({ ...subscription, id: crypto.randomUUID() })
      .returning();
    return created;
  }

  async updateTenantSubscription(tenantId: string, subscription: Partial<InsertTenantSubscription>): Promise<TenantSubscription | undefined> {
    const [updated] = await db.update(schema.tenantSubscriptions)
      .set({ ...subscription, updatedAt: new Date() })
      .where(eq(schema.tenantSubscriptions.tenantId, tenantId))
      .returning();
    return updated;
  }

  async updateTenantSubscriptionStatus(tenantId: string, status: string): Promise<TenantSubscription | undefined> {
    const [updated] = await db.update(schema.tenantSubscriptions)
      .set({ status: status as any, updatedAt: new Date() })
      .where(eq(schema.tenantSubscriptions.tenantId, tenantId))
      .returning();
    return updated;
  }

  async createPlanChangeHistory(history: schema.InsertPlanChangeHistory): Promise<schema.PlanChangeHistory> {
    const [created] = await db.insert(schema.planChangeHistory)
      .values({ ...history, id: crypto.randomUUID() })
      .returning();
    return created;
  }

  // ========== PLATFORM PAYMENT METHODS ==========
  
  async getPlatformPaymentMethods(): Promise<schema.PlatformPaymentMethod[]> {
    return await db.select()
      .from(schema.platformPaymentMethods)
      .orderBy(asc(schema.platformPaymentMethods.sortOrder));
  }

  async getEnabledPlatformPaymentMethods(): Promise<schema.PlatformPaymentMethod[]> {
    return await db.select()
      .from(schema.platformPaymentMethods)
      .where(eq(schema.platformPaymentMethods.isEnabled, true))
      .orderBy(asc(schema.platformPaymentMethods.sortOrder));
  }

  async getPlatformPaymentMethod(id: string): Promise<schema.PlatformPaymentMethod | undefined> {
    const [method] = await db.select()
      .from(schema.platformPaymentMethods)
      .where(eq(schema.platformPaymentMethods.id, id));
    return method;
  }

  async getPlatformPaymentMethodByKey(methodKey: string): Promise<schema.PlatformPaymentMethod | undefined> {
    const [method] = await db.select()
      .from(schema.platformPaymentMethods)
      .where(eq(schema.platformPaymentMethods.methodKey, methodKey));
    return method;
  }

  async createPlatformPaymentMethod(method: schema.InsertPlatformPaymentMethod): Promise<schema.PlatformPaymentMethod> {
    const [created] = await db.insert(schema.platformPaymentMethods)
      .values({ ...method, id: crypto.randomUUID() })
      .returning();
    return created;
  }

  async updatePlatformPaymentMethod(id: string, method: Partial<schema.InsertPlatformPaymentMethod>): Promise<schema.PlatformPaymentMethod | undefined> {
    const [updated] = await db.update(schema.platformPaymentMethods)
      .set({ ...method, updatedAt: new Date() })
      .where(eq(schema.platformPaymentMethods.id, id))
      .returning();
    return updated;
  }

  async deletePlatformPaymentMethod(id: string): Promise<boolean> {
    const result = await db.delete(schema.platformPaymentMethods)
      .where(eq(schema.platformPaymentMethods.id, id))
      .returning();
    return result.length > 0;
  }

  // ========== PLAN LIMIT USAGE TRACKING ==========
  
  async getTenantUserCount(tenantId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schema.users)
      .where(and(
        eq(schema.users.tenantId, tenantId),
        eq(schema.users.status, "active")
      ));
    return Number(result[0]?.count || 0);
  }

  async getTenantClientCount(tenantId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schema.clients)
      .where(eq(schema.clients.tenantId, tenantId));
    return Number(result[0]?.count || 0);
  }

  async getTenantInvoiceCountSince(tenantId: string, since: Date): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schema.invoices)
      .where(and(
        eq(schema.invoices.tenantId, tenantId),
        sql`${schema.invoices.createdAt} >= ${since}`
      ));
    return Number(result[0]?.count || 0);
  }

  async getTenantEstimateCountSince(tenantId: string, since: Date): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schema.estimates)
      .where(and(
        eq(schema.estimates.tenantId, tenantId),
        sql`${schema.estimates.createdAt} >= ${since}`
      ));
    return Number(result[0]?.count || 0);
  }

  async getTenantItemCount(tenantId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schema.items)
      .where(eq(schema.items.tenantId, tenantId));
    return Number(result[0]?.count || 0);
  }

  async getTenantProjectCount(tenantId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schema.projects)
      .where(eq(schema.projects.tenantId, tenantId));
    return Number(result[0]?.count || 0);
  }

  async getTenantActiveRecurringInvoiceCount(tenantId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schema.recurringInvoices)
      .where(and(
        eq(schema.recurringInvoices.tenantId, tenantId),
        eq(schema.recurringInvoices.isActive, true),
        eq(schema.recurringInvoices.isPaused, false)
      ));
    return Number(result[0]?.count || 0);
  }

  async getTenantActiveIntegrationCount(tenantId: string): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schema.integrations)
      .where(and(
        eq(schema.integrations.tenantId, tenantId),
        eq(schema.integrations.isEnabled, true)
      ));
    return Number(result[0]?.count || 0);
  }
}

export const storage = new DatabaseStorage();
