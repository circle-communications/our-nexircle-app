import { storage } from "../storage";
import type { RLSContext } from "../rls-context";
import type { ScheduledEmail } from "@shared/schema";
import { createEmailProvider } from "./email";
import { pdfGenerator } from "./pdfGenerator";
import { log } from "../vite";

const PROCESSING_INTERVAL_MS = 60000; // Check every minute

function createTenantContext(tenantId: string): RLSContext {
  return {
    tenantId,
    userId: "system",
    isSuperAdmin: false,
  };
}

async function getEnabledEmailIntegrationsForTenant(ctx: RLSContext) {
  const providers = ["sendgrid", "resend"];
  const integrations = [];
  for (const provider of providers) {
    const integration = await storage.getIntegrationByProvider(ctx, provider);
    if (integration && integration.isEnabled && integration.config) {
      integrations.push(integration);
    }
  }
  return integrations;
}

async function processScheduledEmail(email: ScheduledEmail): Promise<{ sent: number; failed: number; errors: string[] }> {
  const ctx = createTenantContext(email.tenantId);
  const results = { sent: 0, failed: 0, errors: [] as string[] };

  try {
    const integrations = await getEnabledEmailIntegrationsForTenant(ctx);
    if (integrations.length === 0) {
      results.errors.push("No email provider configured for this tenant");
      return results;
    }

    const companySettings = await storage.getCompanySettings(ctx);
    if (!companySettings) {
      results.errors.push("Company settings not configured");
      return results;
    }

    const integration = integrations[0];
    const emailProvider = createEmailProvider(
      integration.provider as 'sendgrid' | 'resend',
      JSON.parse(integration.config || '{}')
    );

    for (const documentId of email.documentIds || []) {
      try {
        if (email.emailType === "invoice") {
          await sendInvoiceEmail(ctx, documentId, emailProvider, companySettings, email);
          results.sent++;
        } else if (email.emailType === "estimate") {
          await sendEstimateEmail(ctx, documentId, emailProvider, companySettings, email);
          results.sent++;
        } else if (email.emailType === "payment_receipt") {
          await sendPaymentReceiptEmail(ctx, documentId, emailProvider, companySettings, email);
          results.sent++;
        } else if (email.emailType === "reminder") {
          await sendReminderEmail(ctx, documentId, emailProvider, companySettings, email);
          results.sent++;
        }
      } catch (err) {
        results.failed++;
        results.errors.push(`Document ${documentId}: ${err instanceof Error ? err.message : "Unknown error"}`);
      }
    }
  } catch (err) {
    results.errors.push(`Processing error: ${err instanceof Error ? err.message : "Unknown error"}`);
  }

  return results;
}

async function sendInvoiceEmail(
  ctx: RLSContext,
  invoiceId: string,
  emailProvider: any,
  companySettings: any,
  scheduledEmail: ScheduledEmail
) {
  const invoiceData = await storage.getInvoiceWithItems(ctx, invoiceId);
  if (!invoiceData || !invoiceData.client) {
    throw new Error("Invoice or client not found");
  }

  const { invoice, items, client } = invoiceData;
  if (!client.email) {
    throw new Error("Client has no email address");
  }

  const pdfData = {
    invoice: {
      ...invoice,
      invoiceDate: new Date(invoice.invoiceDate),
      dueDate: new Date(invoice.dueDate),
    },
    items: items.map(item => ({
      itemName: item.itemName,
      description: item.description || undefined,
      quantity: item.quantity,
      rate: item.rate,
      discount: item.discount || "0",
      taxRate: item.taxRate || "0",
      amount: item.amount,
    })),
    client: {
      name: client.name,
      email: client.email || undefined,
      phone: client.phone || undefined,
      company: client.company || undefined,
      billingAddress: client.billingAddress || undefined,
      gstNumber: client.gstNumber || undefined,
    },
    company: companySettings,
  };

  const pdfBuffer = await pdfGenerator.generateInvoicePdf(pdfData as any, companySettings);

  const companyName = companySettings.companyName || 'Our Company';
  const emailHtml = `
    <h2>Invoice ${invoice.invoiceNumber}</h2>
    <p>Dear ${client.name},</p>
    <p>Please find attached your invoice ${invoice.invoiceNumber} for ${invoice.currency || '$'}${parseFloat(invoice.total).toFixed(2)}.</p>
    <p>Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}</p>
    <p>Thank you for your business!</p>
    <p>Best regards,<br>${companyName}</p>
  `;

  const recipientEmail = scheduledEmail.recipientEmails?.[0] || client.email;
  const subject = scheduledEmail.subject || `Invoice ${invoice.invoiceNumber} from ${companySettings.companyName || 'Our Company'}`;

  await emailProvider.sendEmail({
    to: recipientEmail,
    subject,
    html: scheduledEmail.customMessage ? `${scheduledEmail.customMessage}<br><br>${emailHtml}` : emailHtml,
    attachments: [{
      filename: `Invoice-${invoice.invoiceNumber}.pdf`,
      content: pdfBuffer,
    }],
  });

  await storage.updateInvoice(ctx, invoiceId, { status: "sent" });
}

async function sendEstimateEmail(
  ctx: RLSContext,
  estimateId: string,
  emailProvider: any,
  companySettings: any,
  scheduledEmail: ScheduledEmail
) {
  const estimateData = await storage.getEstimateWithItems(ctx, estimateId);
  if (!estimateData || !estimateData.client) {
    throw new Error("Estimate or client not found");
  }

  const { estimate, items, client } = estimateData;
  if (!client.email) {
    throw new Error("Client has no email address");
  }

  const pdfData = {
    estimate: {
      ...estimate,
      estimateDate: new Date(estimate.estimateDate),
      validUntil: new Date(estimate.validUntil),
    },
    items: items.map(item => ({
      itemName: item.itemName,
      description: item.description || undefined,
      quantity: item.quantity,
      rate: item.rate,
      discount: item.discount || "0",
      taxRate: item.taxRate || "0",
      amount: item.amount,
    })),
    client: {
      name: client.name,
      email: client.email || undefined,
      phone: client.phone || undefined,
      company: client.company || undefined,
      billingAddress: client.billingAddress || undefined,
    },
    company: companySettings,
  };

  const pdfBuffer = await pdfGenerator.generateEstimatePdf(pdfData as any, companySettings);

  const companyName = companySettings.companyName || 'Our Company';
  const emailHtml = `
    <h2>Estimate ${estimate.estimateNumber}</h2>
    <p>Dear ${client.name},</p>
    <p>Please find attached your estimate ${estimate.estimateNumber} for ${estimate.currency || '$'}${parseFloat(estimate.total).toFixed(2)}.</p>
    <p>Valid Until: ${new Date(estimate.validUntil).toLocaleDateString()}</p>
    <p>Thank you for considering our services!</p>
    <p>Best regards,<br>${companyName}</p>
  `;

  const recipientEmail = scheduledEmail.recipientEmails?.[0] || client.email;
  const subject = scheduledEmail.subject || `Estimate ${estimate.estimateNumber} from ${companySettings.companyName || 'Our Company'}`;

  await emailProvider.sendEmail({
    to: recipientEmail,
    subject,
    html: scheduledEmail.customMessage ? `${scheduledEmail.customMessage}<br><br>${emailHtml}` : emailHtml,
    attachments: [{
      filename: `Estimate-${estimate.estimateNumber}.pdf`,
      content: pdfBuffer,
    }],
  });

  await storage.updateEstimate(ctx, estimateId, { status: "sent" });
}

async function sendPaymentReceiptEmail(
  ctx: RLSContext,
  paymentId: string,
  emailProvider: any,
  companySettings: any,
  scheduledEmail: ScheduledEmail
) {
  const payment = await storage.getPayment(ctx, paymentId);
  if (!payment) {
    throw new Error("Payment not found");
  }

  const invoice = await storage.getInvoice(ctx, payment.invoiceId);
  if (!invoice) {
    throw new Error("Associated invoice not found");
  }

  const client = await storage.getClient(ctx, invoice.clientId);
  if (!client || !client.email) {
    throw new Error("Client or client email not found");
  }

  const receiptData = {
    payment: {
      ...payment,
      paymentDate: new Date(payment.paymentDate),
    },
    invoice: {
      ...invoice,
      invoiceDate: new Date(invoice.invoiceDate),
      dueDate: new Date(invoice.dueDate),
    },
    client: {
      name: client.name,
      email: client.email || undefined,
      company: client.company || undefined,
    },
    company: companySettings,
  };

  const pdfBuffer = await pdfGenerator.generatePaymentReceiptPdf(receiptData as any, companySettings);

  const recipientEmail = scheduledEmail.recipientEmails?.[0] || client.email;
  const subject = scheduledEmail.subject || `Payment Receipt for Invoice ${invoice.invoiceNumber} from ${companySettings.companyName || 'Our Company'}`;

  const emailHtml = `
    <h2>Payment Receipt</h2>
    <p>Dear ${client.name},</p>
    ${scheduledEmail.customMessage ? `<p>${scheduledEmail.customMessage}</p>` : ''}
    <p>Thank you for your payment of ${invoice.currency || '$'}${parseFloat(payment.amount).toFixed(2)} for Invoice ${invoice.invoiceNumber}.</p>
    <p>Please find the payment receipt attached.</p>
    <p>Thank you for your business!</p>
    <p>Best regards,<br>${companySettings.companyName || 'Our Company'}</p>
  `;

  await emailProvider.sendEmail({
    to: recipientEmail,
    subject,
    html: emailHtml,
    attachments: [{
      filename: `Receipt-${invoice.invoiceNumber}-${paymentId.slice(0, 8)}.pdf`,
      content: pdfBuffer,
    }],
  });
}

async function sendReminderEmail(
  ctx: RLSContext,
  invoiceId: string,
  emailProvider: any,
  companySettings: any,
  scheduledEmail: ScheduledEmail
) {
  const invoice = await storage.getInvoice(ctx, invoiceId);
  if (!invoice) {
    throw new Error("Invoice not found");
  }

  const client = await storage.getClient(ctx, invoice.clientId);
  if (!client || !client.email) {
    throw new Error("Client or client email not found");
  }

  const recipientEmail = scheduledEmail.recipientEmails?.[0] || client.email;
  const subject = scheduledEmail.subject || `Payment Reminder: Invoice ${invoice.invoiceNumber} from ${companySettings.companyName || 'Our Company'}`;

  const emailHtml = `
    <h2>Payment Reminder</h2>
    <p>Dear ${client.name},</p>
    ${scheduledEmail.customMessage ? `<p>${scheduledEmail.customMessage}</p>` : ''}
    <p>This is a friendly reminder that Invoice ${invoice.invoiceNumber} for ${invoice.currency || '$'}${parseFloat(invoice.amountDue || invoice.total).toFixed(2)} is due on ${new Date(invoice.dueDate).toLocaleDateString()}.</p>
    <p>If you have already made the payment, please disregard this reminder.</p>
    <p>Thank you for your business!</p>
    <p>Best regards,<br>${companySettings.companyName || 'Our Company'}</p>
  `;

  await emailProvider.sendEmail({
    to: recipientEmail,
    subject,
    html: emailHtml,
  });
}

async function processPendingEmails(): Promise<void> {
  try {
    const pendingEmails = await storage.getPendingScheduledEmails();
    
    if (pendingEmails.length === 0) {
      return;
    }

    log(`📧 Processing ${pendingEmails.length} scheduled email(s)...`);

    for (const email of pendingEmails) {
      const ctx = createTenantContext(email.tenantId);
      
      try {
        const results = await processScheduledEmail(email);
        
        const newStatus = results.failed === 0 && results.sent > 0 ? "completed" : 
                         results.sent === 0 ? "failed" : "completed";
        
        await storage.updateScheduledEmail(ctx, email.id, {
          status: newStatus,
          sentCount: results.sent,
          failedCount: results.failed,
          errorDetails: results.errors.length > 0 ? JSON.stringify(results.errors) : undefined,
          processedAt: new Date(),
        } as any);

        log(`📧 Scheduled email ${email.id}: ${results.sent} sent, ${results.failed} failed`);
      } catch (err) {
        await storage.updateScheduledEmail(ctx, email.id, {
          status: "failed",
          errorDetails: JSON.stringify([err instanceof Error ? err.message : "Unknown error"]),
          processedAt: new Date(),
        } as any);
        
        log(`❌ Scheduled email ${email.id} failed: ${err instanceof Error ? err.message : "Unknown error"}`);
      }
    }
  } catch (err) {
    console.error("Error in scheduled email processor:", err);
  }
}

let processorInterval: NodeJS.Timeout | null = null;

export const scheduledEmailProcessor = {
  start(): void {
    if (processorInterval) {
      return;
    }
    
    processorInterval = setInterval(processPendingEmails, PROCESSING_INTERVAL_MS);
    processPendingEmails();
    
    log("📧 Scheduled email processor started");
  },
  
  stop(): void {
    if (processorInterval) {
      clearInterval(processorInterval);
      processorInterval = null;
      log("📧 Scheduled email processor stopped");
    }
  },
};
