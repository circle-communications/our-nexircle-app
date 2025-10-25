import { eq, desc, and, gte, lte, sql } from "drizzle-orm";
import { db } from "./db";
import * as schema from "@shared/schema";
import type {
  User, InsertUser,
  Client, InsertClient,
  Item, InsertItem,
  Invoice, InsertInvoice,
  InvoiceItem, InsertInvoiceItem,
  Estimate, InsertEstimate,
  EstimateItem, InsertEstimateItem,
  Payment, InsertPayment,
  Expense, InsertExpense,
  RecurringInvoice, InsertRecurringInvoice,
  Integration, InsertIntegration,
  IntegrationEvent, InsertIntegrationEvent,
  DeliveryNote, InsertDeliveryNote,
  DeliveryNoteItem, InsertDeliveryNoteItem,
  DeliveryProof, InsertDeliveryProof,
  DeliveryEvent, InsertDeliveryEvent,
  DeliveryQrCode, InsertDeliveryQrCode
} from "@shared/schema";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  getAllClients(): Promise<Client[]>;
  getClient(id: string): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: string, client: Partial<InsertClient>): Promise<Client | undefined>;
  deleteClient(id: string): Promise<boolean>;

  getAllItems(): Promise<Item[]>;
  getItem(id: string): Promise<Item | undefined>;
  createItem(item: InsertItem): Promise<Item>;
  updateItem(id: string, item: Partial<InsertItem>): Promise<Item | undefined>;
  deleteItem(id: string): Promise<boolean>;

  getAllInvoices(): Promise<Invoice[]>;
  getInvoice(id: string): Promise<Invoice | undefined>;
  getInvoiceWithItems(id: string): Promise<{ invoice: Invoice; items: InvoiceItem[] } | undefined>;
  createInvoice(invoice: InsertInvoice, items: InsertInvoiceItem[]): Promise<Invoice>;
  updateInvoice(id: string, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined>;
  updateInvoiceStatus(id: string, status: string, amountPaid: string, amountDue: string): Promise<void>;
  deleteInvoice(id: string): Promise<boolean>;
  getInvoicesByClient(clientId: string): Promise<Invoice[]>;
  getInvoiceStats(): Promise<{
    total: number;
    paid: number;
    overdue: number;
    draft: number;
    totalRevenue: string;
  }>;

  getAllEstimates(): Promise<Estimate[]>;
  getEstimate(id: string): Promise<Estimate | undefined>;
  getEstimateWithItems(id: string): Promise<{ estimate: Estimate; items: EstimateItem[] } | undefined>;
  createEstimate(estimate: InsertEstimate, items: InsertEstimateItem[]): Promise<Estimate>;
  updateEstimate(id: string, estimate: Partial<InsertEstimate>): Promise<Estimate | undefined>;
  deleteEstimate(id: string): Promise<boolean>;
  convertEstimateToInvoice(estimateId: string, invoiceData: InsertInvoice, invoiceItems: InsertInvoiceItem[]): Promise<Invoice>;

  getAllPayments(): Promise<Payment[]>;
  getPaymentsByInvoice(invoiceId: string): Promise<Payment[]>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  deletePayment(id: string): Promise<boolean>;

  getAllExpenses(): Promise<Expense[]>;
  getExpense(id: string): Promise<Expense | undefined>;
  createExpense(expense: InsertExpense): Promise<Expense>;
  updateExpense(id: string, expense: Partial<InsertExpense>): Promise<Expense | undefined>;
  deleteExpense(id: string): Promise<boolean>;
  getExpenseStats(): Promise<{ total: number; totalAmount: string }>;

  getAllRecurringInvoices(): Promise<RecurringInvoice[]>;
  getRecurringInvoice(id: string): Promise<RecurringInvoice | undefined>;
  createRecurringInvoice(recurringInvoice: InsertRecurringInvoice): Promise<RecurringInvoice>;
  updateRecurringInvoice(id: string, recurringInvoice: Partial<InsertRecurringInvoice>): Promise<RecurringInvoice | undefined>;
  deleteRecurringInvoice(id: string): Promise<boolean>;

  getAllDeliveryNotes(): Promise<DeliveryNote[]>;
  getDeliveryNote(id: string): Promise<DeliveryNote | undefined>;
  getDeliveryNoteWithItems(id: string): Promise<{ deliveryNote: DeliveryNote; items: DeliveryNoteItem[] } | undefined>;
  createDeliveryNote(deliveryNote: InsertDeliveryNote, items: InsertDeliveryNoteItem[]): Promise<DeliveryNote>;
  updateDeliveryNote(id: string, deliveryNote: Partial<InsertDeliveryNote>): Promise<DeliveryNote | undefined>;
  deleteDeliveryNote(id: string): Promise<boolean>;
  getDeliveryNotesByClient(clientId: string): Promise<DeliveryNote[]>;

  createDeliveryProof(proof: InsertDeliveryProof): Promise<DeliveryProof>;
  getDeliveryProofs(deliveryNoteId: string): Promise<DeliveryProof[]>;
  deleteDeliveryProof(id: string): Promise<boolean>;

  createDeliveryEvent(event: InsertDeliveryEvent): Promise<DeliveryEvent>;
  getDeliveryEvents(deliveryNoteId: string): Promise<DeliveryEvent[]>;
  getDeliveryEventTimeline(deliveryNoteId: string): Promise<DeliveryEvent[]>;

  createDeliveryQrCode(qrCode: InsertDeliveryQrCode): Promise<DeliveryQrCode>;
  getDeliveryQrCode(deliveryNoteId: string): Promise<DeliveryQrCode | undefined>;
  getDeliveryQrCodeByToken(qrData: string): Promise<DeliveryQrCode | undefined>;
  validateDeliveryQrCode(qrData: string): Promise<{ valid: boolean; deliveryNoteId?: string }>;

  getRevenueByClient(): Promise<Array<{ clientId: string; clientName: string; revenue: string }>>;
  getExpensesByCategory(): Promise<Array<{ category: string; totalAmount: string }>>;

  getAllIntegrations(): Promise<Integration[]>;
  getIntegration(id: string): Promise<Integration | undefined>;
  getIntegrationByProvider(provider: string): Promise<Integration | undefined>;
  createIntegration(integration: InsertIntegration): Promise<Integration>;
  updateIntegration(id: string, integration: Partial<InsertIntegration>): Promise<Integration | undefined>;
  deleteIntegration(id: string): Promise<boolean>;
  
  logIntegrationEvent(event: InsertIntegrationEvent): Promise<IntegrationEvent>;
  getIntegrationEvents(integrationId: string): Promise<IntegrationEvent[]>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(schema.users).where(eq(schema.users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(schema.users).where(eq(schema.users.username, username));
    return result[0];
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(schema.users);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(schema.users).values(insertUser).returning();
    return result[0];
  }

  async getAllClients(): Promise<Client[]> {
    return await db.select().from(schema.clients).orderBy(desc(schema.clients.createdAt));
  }

  async getClient(id: string): Promise<Client | undefined> {
    const result = await db.select().from(schema.clients).where(eq(schema.clients.id, id));
    return result[0];
  }

  async createClient(client: InsertClient): Promise<Client> {
    const result = await db.insert(schema.clients).values(client).returning();
    return result[0];
  }

  async updateClient(id: string, client: Partial<InsertClient>): Promise<Client | undefined> {
    const result = await db
      .update(schema.clients)
      .set({ ...client, updatedAt: new Date() })
      .where(eq(schema.clients.id, id))
      .returning();
    return result[0];
  }

  async deleteClient(id: string): Promise<boolean> {
    const result = await db.delete(schema.clients).where(eq(schema.clients.id, id)).returning();
    return result.length > 0;
  }

  async getAllItems(): Promise<Item[]> {
    return await db.select().from(schema.items).orderBy(desc(schema.items.createdAt));
  }

  async getItem(id: string): Promise<Item | undefined> {
    const result = await db.select().from(schema.items).where(eq(schema.items.id, id));
    return result[0];
  }

  async createItem(item: InsertItem): Promise<Item> {
    const result = await db.insert(schema.items).values(item).returning();
    return result[0];
  }

  async updateItem(id: string, item: Partial<InsertItem>): Promise<Item | undefined> {
    const result = await db
      .update(schema.items)
      .set({ ...item, updatedAt: new Date() })
      .where(eq(schema.items.id, id))
      .returning();
    return result[0];
  }

  async deleteItem(id: string): Promise<boolean> {
    const result = await db.delete(schema.items).where(eq(schema.items.id, id)).returning();
    return result.length > 0;
  }

  async getAllInvoices(): Promise<Invoice[]> {
    return await db.select().from(schema.invoices).orderBy(desc(schema.invoices.invoiceDate));
  }

  async getInvoice(id: string): Promise<Invoice | undefined> {
    const result = await db.select().from(schema.invoices).where(eq(schema.invoices.id, id));
    return result[0];
  }

  async getInvoiceWithItems(id: string): Promise<{ invoice: Invoice; items: InvoiceItem[] } | undefined> {
    const invoice = await this.getInvoice(id);
    if (!invoice) return undefined;

    const items = await db
      .select()
      .from(schema.invoiceItems)
      .where(eq(schema.invoiceItems.invoiceId, id));

    return { invoice, items };
  }

  async createInvoice(invoice: InsertInvoice, items: InsertInvoiceItem[]): Promise<Invoice> {
    const result = await db.insert(schema.invoices).values(invoice).returning();
    const createdInvoice = result[0];

    const itemsWithInvoiceId = items.map(item => ({
      ...item,
      invoiceId: createdInvoice.id
    }));

    await db.insert(schema.invoiceItems).values(itemsWithInvoiceId);

    return createdInvoice;
  }

  async updateInvoice(id: string, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined> {
    const result = await db
      .update(schema.invoices)
      .set({ ...invoice, updatedAt: new Date() })
      .where(eq(schema.invoices.id, id))
      .returning();
    return result[0];
  }

  async updateInvoiceStatus(id: string, status: string, amountPaid: string, amountDue: string): Promise<void> {
    await db
      .update(schema.invoices)
      .set({ 
        status: status as any,
        amountPaid,
        amountDue,
        updatedAt: new Date()
      })
      .where(eq(schema.invoices.id, id));
  }

  async deleteInvoice(id: string): Promise<boolean> {
    const result = await db.delete(schema.invoices).where(eq(schema.invoices.id, id)).returning();
    return result.length > 0;
  }

  async getInvoicesByClient(clientId: string): Promise<Invoice[]> {
    return await db
      .select()
      .from(schema.invoices)
      .where(eq(schema.invoices.clientId, clientId))
      .orderBy(desc(schema.invoices.invoiceDate));
  }

  async getInvoiceStats(): Promise<{
    total: number;
    paid: number;
    overdue: number;
    draft: number;
    totalRevenue: string;
  }> {
    const allInvoices = await this.getAllInvoices();
    const now = new Date();

    return {
      total: allInvoices.length,
      paid: allInvoices.filter(inv => inv.status === 'paid').length,
      overdue: allInvoices.filter(inv => 
        inv.status !== 'paid' && 
        inv.status !== 'cancelled' && 
        new Date(inv.dueDate) < now
      ).length,
      draft: allInvoices.filter(inv => inv.status === 'draft').length,
      totalRevenue: allInvoices
        .filter(inv => inv.status === 'paid')
        .reduce((sum, inv) => sum + parseFloat(inv.total), 0)
        .toFixed(2)
    };
  }

  async getAllEstimates(): Promise<Estimate[]> {
    return await db.select().from(schema.estimates).orderBy(desc(schema.estimates.estimateDate));
  }

  async getEstimate(id: string): Promise<Estimate | undefined> {
    const result = await db.select().from(schema.estimates).where(eq(schema.estimates.id, id));
    return result[0];
  }

  async getEstimateWithItems(id: string): Promise<{ estimate: Estimate; items: EstimateItem[] } | undefined> {
    const estimate = await this.getEstimate(id);
    if (!estimate) return undefined;

    const items = await db
      .select()
      .from(schema.estimateItems)
      .where(eq(schema.estimateItems.estimateId, id));

    return { estimate, items };
  }

  async createEstimate(estimate: InsertEstimate, items: InsertEstimateItem[]): Promise<Estimate> {
    const result = await db.insert(schema.estimates).values(estimate).returning();
    const createdEstimate = result[0];

    const itemsWithEstimateId = items.map(item => ({
      ...item,
      estimateId: createdEstimate.id
    }));

    await db.insert(schema.estimateItems).values(itemsWithEstimateId);

    return createdEstimate;
  }

  async updateEstimate(id: string, estimate: Partial<InsertEstimate>): Promise<Estimate | undefined> {
    const result = await db
      .update(schema.estimates)
      .set({ ...estimate, updatedAt: new Date() })
      .where(eq(schema.estimates.id, id))
      .returning();
    return result[0];
  }

  async deleteEstimate(id: string): Promise<boolean> {
    const result = await db.delete(schema.estimates).where(eq(schema.estimates.id, id)).returning();
    return result.length > 0;
  }

  async convertEstimateToInvoice(
    estimateId: string,
    invoiceData: InsertInvoice,
    invoiceItems: InsertInvoiceItem[]
  ): Promise<Invoice> {
    const invoice = await this.createInvoice(invoiceData, invoiceItems);

    await db
      .update(schema.estimates)
      .set({
        status: 'converted',
        convertedToInvoiceId: invoice.id,
        updatedAt: new Date()
      })
      .where(eq(schema.estimates.id, estimateId));

    return invoice;
  }

  async getAllPayments(): Promise<Payment[]> {
    return await db.select().from(schema.payments).orderBy(desc(schema.payments.paymentDate));
  }

  async getPaymentsByInvoice(invoiceId: string): Promise<Payment[]> {
    return await db
      .select()
      .from(schema.payments)
      .where(eq(schema.payments.invoiceId, invoiceId))
      .orderBy(desc(schema.payments.paymentDate));
  }

  async createPayment(payment: InsertPayment): Promise<Payment> {
    const result = await db.insert(schema.payments).values(payment).returning();
    const createdPayment = result[0];

    const invoice = await this.getInvoice(payment.invoiceId);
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

      await this.updateInvoiceStatus(payment.invoiceId, newStatus, newAmountPaid, newAmountDue);
    }

    return createdPayment;
  }

  async deletePayment(id: string): Promise<boolean> {
    const result = await db.delete(schema.payments).where(eq(schema.payments.id, id)).returning();
    return result.length > 0;
  }

  async getAllExpenses(): Promise<Expense[]> {
    return await db.select().from(schema.expenses).orderBy(desc(schema.expenses.expenseDate));
  }

  async getExpense(id: string): Promise<Expense | undefined> {
    const result = await db.select().from(schema.expenses).where(eq(schema.expenses.id, id));
    return result[0];
  }

  async createExpense(expense: InsertExpense): Promise<Expense> {
    const result = await db.insert(schema.expenses).values(expense).returning();
    return result[0];
  }

  async updateExpense(id: string, expense: Partial<InsertExpense>): Promise<Expense | undefined> {
    const result = await db
      .update(schema.expenses)
      .set({ ...expense, updatedAt: new Date() })
      .where(eq(schema.expenses.id, id))
      .returning();
    return result[0];
  }

  async deleteExpense(id: string): Promise<boolean> {
    const result = await db.delete(schema.expenses).where(eq(schema.expenses.id, id)).returning();
    return result.length > 0;
  }

  async getExpenseStats(): Promise<{ total: number; totalAmount: string }> {
    const allExpenses = await this.getAllExpenses();
    return {
      total: allExpenses.length,
      totalAmount: allExpenses
        .reduce((sum, exp) => sum + parseFloat(exp.amount), 0)
        .toFixed(2)
    };
  }

  async getAllRecurringInvoices(): Promise<RecurringInvoice[]> {
    return await db.select().from(schema.recurringInvoices).orderBy(desc(schema.recurringInvoices.createdAt));
  }

  async getRecurringInvoice(id: string): Promise<RecurringInvoice | undefined> {
    const result = await db.select().from(schema.recurringInvoices).where(eq(schema.recurringInvoices.id, id));
    return result[0];
  }

  async createRecurringInvoice(recurringInvoice: InsertRecurringInvoice): Promise<RecurringInvoice> {
    const result = await db.insert(schema.recurringInvoices).values(recurringInvoice).returning();
    return result[0];
  }

  async updateRecurringInvoice(id: string, recurringInvoice: Partial<InsertRecurringInvoice>): Promise<RecurringInvoice | undefined> {
    const result = await db
      .update(schema.recurringInvoices)
      .set({ ...recurringInvoice, updatedAt: new Date() })
      .where(eq(schema.recurringInvoices.id, id))
      .returning();
    return result[0];
  }

  async deleteRecurringInvoice(id: string): Promise<boolean> {
    const result = await db.delete(schema.recurringInvoices).where(eq(schema.recurringInvoices.id, id)).returning();
    return result.length > 0;
  }

  async getAllDeliveryNotes(): Promise<DeliveryNote[]> {
    return await db.select().from(schema.deliveryNotes).orderBy(desc(schema.deliveryNotes.deliveryDate));
  }

  async getDeliveryNote(id: string): Promise<DeliveryNote | undefined> {
    const result = await db.select().from(schema.deliveryNotes).where(eq(schema.deliveryNotes.id, id));
    return result[0];
  }

  async getDeliveryNoteWithItems(id: string): Promise<{ deliveryNote: DeliveryNote; items: DeliveryNoteItem[] } | undefined> {
    const deliveryNote = await this.getDeliveryNote(id);
    if (!deliveryNote) return undefined;

    const items = await db
      .select()
      .from(schema.deliveryNoteItems)
      .where(eq(schema.deliveryNoteItems.deliveryNoteId, id));

    return { deliveryNote, items };
  }

  async createDeliveryNote(deliveryNote: InsertDeliveryNote, items: InsertDeliveryNoteItem[]): Promise<DeliveryNote> {
    const result = await db.insert(schema.deliveryNotes).values(deliveryNote).returning();
    const createdDeliveryNote = result[0];

    const itemsWithDeliveryNoteId = items.map(item => ({
      ...item,
      deliveryNoteId: createdDeliveryNote.id
    }));

    await db.insert(schema.deliveryNoteItems).values(itemsWithDeliveryNoteId);

    return createdDeliveryNote;
  }

  async updateDeliveryNote(id: string, deliveryNote: Partial<InsertDeliveryNote>): Promise<DeliveryNote | undefined> {
    const result = await db
      .update(schema.deliveryNotes)
      .set({ ...deliveryNote, updatedAt: new Date() })
      .where(eq(schema.deliveryNotes.id, id))
      .returning();
    return result[0];
  }

  async deleteDeliveryNote(id: string): Promise<boolean> {
    const result = await db.delete(schema.deliveryNotes).where(eq(schema.deliveryNotes.id, id)).returning();
    return result.length > 0;
  }

  async getDeliveryNotesByClient(clientId: string): Promise<DeliveryNote[]> {
    return await db
      .select()
      .from(schema.deliveryNotes)
      .where(eq(schema.deliveryNotes.clientId, clientId))
      .orderBy(desc(schema.deliveryNotes.deliveryDate));
  }

  async createDeliveryProof(proof: InsertDeliveryProof): Promise<DeliveryProof> {
    const result = await db.insert(schema.deliveryProofs).values(proof).returning();
    return result[0];
  }

  async getDeliveryProofs(deliveryNoteId: string): Promise<DeliveryProof[]> {
    return await db
      .select()
      .from(schema.deliveryProofs)
      .where(eq(schema.deliveryProofs.deliveryNoteId, deliveryNoteId))
      .orderBy(desc(schema.deliveryProofs.createdAt));
  }

  async deleteDeliveryProof(id: string): Promise<boolean> {
    const result = await db.delete(schema.deliveryProofs).where(eq(schema.deliveryProofs.id, id)).returning();
    return result.length > 0;
  }

  async createDeliveryEvent(event: InsertDeliveryEvent): Promise<DeliveryEvent> {
    const result = await db.insert(schema.deliveryEvents).values(event).returning();
    return result[0];
  }

  async getDeliveryEvents(deliveryNoteId: string): Promise<DeliveryEvent[]> {
    return await db
      .select()
      .from(schema.deliveryEvents)
      .where(eq(schema.deliveryEvents.deliveryNoteId, deliveryNoteId))
      .orderBy(desc(schema.deliveryEvents.timestamp));
  }

  async getDeliveryEventTimeline(deliveryNoteId: string): Promise<DeliveryEvent[]> {
    return await db
      .select()
      .from(schema.deliveryEvents)
      .where(eq(schema.deliveryEvents.deliveryNoteId, deliveryNoteId))
      .orderBy(schema.deliveryEvents.timestamp);
  }

  async createDeliveryQrCode(qrCode: InsertDeliveryQrCode): Promise<DeliveryQrCode> {
    const result = await db.insert(schema.deliveryQrCodes).values(qrCode).returning();
    return result[0];
  }

  async getDeliveryQrCode(deliveryNoteId: string): Promise<DeliveryQrCode | undefined> {
    const result = await db
      .select()
      .from(schema.deliveryQrCodes)
      .where(eq(schema.deliveryQrCodes.deliveryNoteId, deliveryNoteId))
      .orderBy(desc(schema.deliveryQrCodes.createdAt))
      .limit(1);
    return result[0];
  }

  async getDeliveryQrCodeByToken(qrData: string): Promise<DeliveryQrCode | undefined> {
    const result = await db
      .select()
      .from(schema.deliveryQrCodes)
      .where(eq(schema.deliveryQrCodes.qrData, qrData));
    return result[0];
  }

  async getDeliveryNoteByQrToken(qrToken: string): Promise<DeliveryNote | undefined> {
    // First find the QR code by token (qrData field contains the token)
    const qrCode = await this.getDeliveryQrCodeByToken(qrToken);
    
    if (!qrCode) {
      return undefined;
    }
    
    // Check if QR code is expired
    if (qrCode.expiresAt && new Date(qrCode.expiresAt) < new Date()) {
      return undefined;
    }
    
    // Get the delivery note
    return await this.getDeliveryNote(qrCode.deliveryNoteId);
  }

  async validateDeliveryQrCode(qrData: string): Promise<{ valid: boolean; deliveryNoteId?: string }> {
    const qrCode = await this.getDeliveryQrCodeByToken(qrData);
    
    if (!qrCode) {
      return { valid: false };
    }

    if (qrCode.expiresAt && new Date(qrCode.expiresAt) < new Date()) {
      return { valid: false };
    }

    return { valid: true, deliveryNoteId: qrCode.deliveryNoteId };
  }

  async getRevenueByClient(): Promise<Array<{ clientId: string; clientName: string; revenue: string }>> {
    const invoices = await this.getAllInvoices();
    const clients = await this.getAllClients();
    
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

  async getExpensesByCategory(): Promise<Array<{ category: string; totalAmount: string }>> {
    const expenses = await this.getAllExpenses();
    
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

  async getAllIntegrations(): Promise<Integration[]> {
    const integrations = await db.select().from(schema.integrations).orderBy(schema.integrations.provider);
    return integrations.map(integration => ({
      ...integration,
      config: integration.config ? JSON.parse(integration.config) : null
    }));
  }

  async getIntegration(id: string): Promise<Integration | undefined> {
    const result = await db.select().from(schema.integrations).where(eq(schema.integrations.id, id));
    if (!result[0]) return undefined;
    return {
      ...result[0],
      config: result[0].config ? JSON.parse(result[0].config) : null
    };
  }

  async getIntegrationByProvider(provider: string): Promise<Integration | undefined> {
    const result = await db.select().from(schema.integrations).where(eq(schema.integrations.provider, provider));
    if (!result[0]) return undefined;
    return {
      ...result[0],
      config: result[0].config ? JSON.parse(result[0].config) : null
    };
  }

  async createIntegration(integration: InsertIntegration): Promise<Integration> {
    const data = {
      ...integration,
      config: integration.config ? JSON.stringify(integration.config) : null
    };
    const result = await db.insert(schema.integrations).values(data).returning();
    return {
      ...result[0],
      config: result[0].config ? JSON.parse(result[0].config) : null
    };
  }

  async updateIntegration(id: string, integration: Partial<InsertIntegration>): Promise<Integration | undefined> {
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
      .where(eq(schema.integrations.id, id))
      .returning();
    if (!result[0]) return undefined;
    return {
      ...result[0],
      config: result[0].config ? JSON.parse(result[0].config) : null
    };
  }

  async deleteIntegration(id: string): Promise<boolean> {
    const result = await db.delete(schema.integrations).where(eq(schema.integrations.id, id)).returning();
    return result.length > 0;
  }

  async logIntegrationEvent(event: InsertIntegrationEvent): Promise<IntegrationEvent> {
    const data = {
      ...event,
      payload: event.payload ? JSON.stringify(event.payload) : null
    };
    const result = await db.insert(schema.integrationEvents).values(data).returning();
    return result[0];
  }

  async getIntegrationEvents(integrationId: string): Promise<IntegrationEvent[]> {
    const events = await db
      .select()
      .from(schema.integrationEvents)
      .where(eq(schema.integrationEvents.integrationId, integrationId))
      .orderBy(desc(schema.integrationEvents.createdAt))
      .limit(100);
    return events.map(event => ({
      ...event,
      payload: event.payload ? JSON.parse(event.payload) : null
    }));
  }
}

export const storage = new DatabaseStorage();
