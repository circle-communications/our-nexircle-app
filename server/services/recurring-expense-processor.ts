import { storage } from "../storage";
import { createRLSContext } from "../rls-context";
import { db } from "../db";
import * as schema from "@shared/schema";
import { eq, lte, and } from "drizzle-orm";

const CHECK_INTERVAL = 60 * 60 * 1000; // Check every hour

async function processRecurringExpenses(): Promise<void> {
  const timestamp = new Date().toISOString();
  console.log(`📊 [${timestamp}] Processing recurring expenses...`);
  
  try {
    // Get all active recurring expenses that are due
    const now = new Date();
    const dueRecurringExpenses = await db.select().from(schema.recurringExpenses)
      .where(and(
        eq(schema.recurringExpenses.isActive, true),
        lte(schema.recurringExpenses.nextExpenseDate, now)
      ));
    
    let processedCount = 0;
    let errorCount = 0;
    
    for (const recurringExpense of dueRecurringExpenses) {
      try {
        // Create RLS context for this tenant
        const ctx = createRLSContext({ tenantId: recurringExpense.tenantId } as any);
        
        // Process the recurring expense
        await storage.processRecurringExpense(ctx, recurringExpense.id);
        processedCount++;
        
        console.log(`  ✓ Created expense from recurring ${recurringExpense.recurringNumber} for tenant ${recurringExpense.tenantId}`);
      } catch (error) {
        errorCount++;
        console.error(`  ✗ Failed to process recurring expense ${recurringExpense.id}:`, error);
      }
    }
    
    console.log(`✅ Recurring expense processing complete: ${processedCount} created, ${errorCount} errors`);
  } catch (error) {
    console.error("❌ Error in recurring expense processor:", error);
  }
}

export function startRecurringExpenseProcessor(): void {
  console.log("🔄 Starting recurring expense processor (checking every hour)");
  
  // Run immediately on startup
  processRecurringExpenses();
  
  // Schedule periodic checks
  setInterval(processRecurringExpenses, CHECK_INTERVAL);
}

export { processRecurringExpenses };
