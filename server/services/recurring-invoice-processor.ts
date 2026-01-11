import { storage } from "../storage";
import type { RLSContext } from "../rls-context";
import { db } from "../db";
import * as schema from "@shared/schema";
import { eq, and, sql } from "drizzle-orm";

const CHECK_INTERVAL = 60 * 60 * 1000; // 1 hour

function createSystemContext(tenantId: string): RLSContext {
  return { tenantId, isSuperAdmin: false };
}

async function calculateNextInvoiceDate(
  currentDate: Date,
  frequency: string,
  customIntervalValue?: number | null,
  customIntervalUnit?: string | null
): Promise<Date> {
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

async function processRecurringInvoices(): Promise<void> {
  console.log("📊 [" + new Date().toISOString() + "] Processing recurring invoices...");

  try {
    const now = new Date();

    const dueInvoices = await db
      .select()
      .from(schema.recurringInvoices)
      .where(
        and(
          eq(schema.recurringInvoices.isActive, true),
          eq(schema.recurringInvoices.isPaused, false),
          sql`${schema.recurringInvoices.nextInvoiceDate} <= ${now}`
        )
      );

    let generated = 0;
    let errors = 0;

    for (const ri of dueInvoices) {
      try {
        if (ri.endDate && new Date(ri.endDate) < now) {
          await db
            .update(schema.recurringInvoices)
            .set({ isActive: false, updatedAt: new Date() })
            .where(eq(schema.recurringInvoices.id, ri.id));
          continue;
        }

        const ctx = createSystemContext(ri.tenantId);
        const result = await storage.getRecurringInvoiceWithItems(ctx, ri.id);
        if (!result) continue;

        const { recurringInvoice, items } = result;

        const invoiceData = {
          clientId: recurringInvoice.clientId,
          invoiceNumber: await generateInvoiceNumber(ri.tenantId),
          invoiceDate: new Date(),
          dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          status: "pending" as const,
          subtotal: recurringInvoice.subtotal,
          discount: recurringInvoice.discount,
          taxAmount: recurringInvoice.taxAmount,
          shippingCost: recurringInvoice.shippingCost,
          adjustment: recurringInvoice.adjustment,
          total: recurringInvoice.total,
          currency: recurringInvoice.currency,
          reference: recurringInvoice.reference,
          terms: recurringInvoice.terms,
          notes: recurringInvoice.notes 
            ? `${recurringInvoice.notes} (Auto-generated from recurring invoice ${recurringInvoice.recurringNumber})`
            : `Auto-generated from recurring invoice ${recurringInvoice.recurringNumber}`,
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

        await storage.createInvoice(ctx, invoiceData as any, invoiceItems as any);

        const nextDate = await calculateNextInvoiceDate(
          ri.nextInvoiceDate,
          ri.frequency,
          ri.customIntervalValue,
          ri.customIntervalUnit
        );

        await db
          .update(schema.recurringInvoices)
          .set({
            nextInvoiceDate: nextDate,
            invoicesGenerated: sql`${schema.recurringInvoices.invoicesGenerated} + 1`,
            totalAmountBilled: sql`${schema.recurringInvoices.totalAmountBilled} + ${ri.total}`,
            lastInvoiceGeneratedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(schema.recurringInvoices.id, ri.id));

        generated++;
      } catch (error) {
        console.error(`Failed to process recurring invoice ${ri.id}:`, error);
        errors++;
      }
    }

    console.log(`✅ Recurring invoice processing complete: ${generated} invoices generated, ${errors} errors`);
  } catch (error) {
    console.error("Error in recurring invoice processor:", error);
  }
}

async function generateInvoiceNumber(tenantId: string): Promise<string> {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  const datePrefix = `${year}${month}${day}`;

  const todayInvoices = await db
    .select({ invoiceNumber: schema.invoices.invoiceNumber })
    .from(schema.invoices)
    .where(
      and(
        eq(schema.invoices.tenantId, tenantId),
        sql`${schema.invoices.invoiceNumber} LIKE ${`${datePrefix}-%`}`
      )
    )
    .orderBy(sql`${schema.invoices.invoiceNumber} DESC`);

  let nextSerial = 1;
  if (todayInvoices.length > 0) {
    const lastInvoiceNumber = todayInvoices[0].invoiceNumber;
    const serialPart = lastInvoiceNumber.split('-')[1];
    if (serialPart) {
      nextSerial = parseInt(serialPart, 10) + 1;
    }
  }

  return `${datePrefix}-${String(nextSerial).padStart(3, '0')}`;
}

let intervalId: NodeJS.Timeout | null = null;

export function startRecurringInvoiceProcessor(): void {
  console.log(`🔄 Starting recurring invoice processor (checking every ${CHECK_INTERVAL / 60000} minutes)`);
  
  processRecurringInvoices();
  
  intervalId = setInterval(processRecurringInvoices, CHECK_INTERVAL);
}

export function stopRecurringInvoiceProcessor(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log("⏹️ Recurring invoice processor stopped");
  }
}
