import type { Invoice, Estimate, Client } from "@shared/schema";

export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export interface EmailTemplate {
  subject: string;
  html: string;
  text?: string;
}

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: EmailAttachment[];
}

export interface EmailProvider {
  send(to: string, subject: string, html: string, text?: string, attachments?: EmailAttachment[]): Promise<{ success: boolean; messageId?: string; error?: string }>;
  sendTemplate(to: string, template: EmailTemplate, attachments?: EmailAttachment[]): Promise<{ success: boolean; messageId?: string; error?: string }>;
}

export class SendGridEmailProvider implements EmailProvider {
  private apiKey: string;
  private fromEmail: string;

  constructor(config: { apiKey: string; fromEmail: string }) {
    this.apiKey = config.apiKey;
    this.fromEmail = config.fromEmail;
  }

  async send(to: string, subject: string, html: string, text?: string, attachments?: EmailAttachment[]) {
    try {
      const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: to }] }],
          from: { email: this.fromEmail },
          subject,
          content: [
            { type: "text/html", value: html },
            ...(text ? [{ type: "text/plain", value: text }] : []),
          ],
          attachments: attachments?.map(att => ({
            filename: att.filename,
            content: Buffer.isBuffer(att.content) ? att.content.toString("base64") : att.content,
            type: att.contentType || "application/pdf",
            disposition: "attachment",
          })),
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error };
      }

      return { success: true, messageId: response.headers.get("x-message-id") || undefined };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
    }
  }

  async sendTemplate(to: string, template: EmailTemplate, attachments?: EmailAttachment[]) {
    return this.send(to, template.subject, template.html, template.text, attachments);
  }
}

export class ResendEmailProvider implements EmailProvider {
  private apiKey: string;
  private fromEmail: string;

  constructor(config: { apiKey: string; fromEmail: string }) {
    this.apiKey = config.apiKey;
    this.fromEmail = config.fromEmail;
  }

  async send(to: string, subject: string, html: string, text?: string, attachments?: EmailAttachment[]) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: this.fromEmail,
          to: [to],
          subject,
          html,
          ...(text ? { text } : {}),
          attachments: attachments?.map(att => ({
            filename: att.filename,
            content: Buffer.isBuffer(att.content) ? att.content.toString("base64") : att.content,
          })),
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error };
      }

      const result = await response.json();
      return { success: true, messageId: result.id };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : "Unknown error" };
    }
  }

  async sendTemplate(to: string, template: EmailTemplate, attachments?: EmailAttachment[]) {
    return this.send(to, template.subject, template.html, template.text, attachments);
  }
}

export class MockEmailProvider implements EmailProvider {
  async send(to: string, subject: string, html: string, text?: string, attachments?: EmailAttachment[]) {
    console.log("📧 [Mock Email]");
    console.log(`To: ${to}`);
    console.log(`Subject: ${subject}`);
    console.log(`HTML Length: ${html.length} chars`);
    if (text) console.log(`Text Length: ${text.length} chars`);
    if (attachments) console.log(`Attachments: ${attachments.length} file(s)`);
    return { success: true, messageId: `mock-${Date.now()}` };
  }

  async sendTemplate(to: string, template: EmailTemplate, attachments?: EmailAttachment[]) {
    return this.send(to, template.subject, template.html, template.text, attachments);
  }
}

export function createEmailProvider(provider: string, config: any): EmailProvider {
  switch (provider) {
    case "sendgrid":
      if (!config?.apiKey || !config?.fromEmail) {
        throw new Error("SendGrid requires apiKey and fromEmail in config");
      }
      return new SendGridEmailProvider(config);
    case "resend":
      if (!config?.apiKey || !config?.fromEmail) {
        throw new Error("Resend requires apiKey and fromEmail in config");
      }
      return new ResendEmailProvider(config);
    case "mock":
      return new MockEmailProvider();
    default:
      throw new Error(`Unsupported email provider: ${provider}. Supported providers: sendgrid, resend`);
  }
}

export function generateInvoiceEmailTemplate(
  invoice: Invoice & { clientName: string },
  client: Client,
  type: "created" | "reminder" | "overdue"
): EmailTemplate {
  const baseUrl = process.env.REPLIT_DOMAINS 
    ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}`
    : "http://localhost:5000";
  
  const invoiceUrl = `${baseUrl}/invoices/${invoice.id}`;
  
  let subject = "";
  let headerText = "";
  let bodyText = "";

  if (type === "created") {
    subject = `Invoice ${invoice.invoiceNumber} from SmartInvoice`;
    headerText = "New Invoice";
    bodyText = `We've sent you a new invoice. Please review the details below.`;
  } else if (type === "reminder") {
    subject = `Reminder: Invoice ${invoice.invoiceNumber} Due Soon`;
    headerText = "Payment Reminder";
    bodyText = `This is a friendly reminder that your invoice is due on ${new Date(invoice.dueDate).toLocaleDateString()}.`;
  } else {
    subject = `Overdue: Invoice ${invoice.invoiceNumber}`;
    headerText = "Payment Overdue";
    bodyText = `Your invoice is now overdue. Please make payment as soon as possible.`;
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
        .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; padding: 40px 30px; text-align: center; }
        .header h1 { margin: 0; font-size: 28px; font-weight: 600; }
        .content { padding: 40px 30px; }
        .invoice-details { background-color: #f8f9fa; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e9ecef; }
        .detail-row:last-child { border-bottom: none; }
        .detail-label { font-weight: 600; color: #6c757d; }
        .detail-value { color: #212529; }
        .amount { font-size: 32px; font-weight: 700; color: #667eea; text-align: center; margin: 30px 0; }
        .btn { display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
        .footer { background-color: #f8f9fa; padding: 30px; text-align: center; color: #6c757d; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>${headerText}</h1>
        </div>
        <div class="content">
          <p>Dear ${client.name},</p>
          <p>${bodyText}</p>
          
          <div class="invoice-details">
            <div class="detail-row">
              <span class="detail-label">Invoice Number:</span>
              <span class="detail-value">${invoice.invoiceNumber}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Issue Date:</span>
              <span class="detail-value">${new Date(invoice.invoiceDate).toLocaleDateString()}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Due Date:</span>
              <span class="detail-value">${new Date(invoice.dueDate).toLocaleDateString()}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Status:</span>
              <span class="detail-value">${invoice.status.toUpperCase()}</span>
            </div>
          </div>

          <div class="amount">
            ${invoice.currency} $${parseFloat(invoice.total).toLocaleString()}
          </div>

          <div style="text-align: center;">
            <a href="${invoiceUrl}" class="btn">View Invoice</a>
          </div>

          ${invoice.notes ? `<p style="margin-top: 30px; padding: 15px; background-color: #fff3cd; border-left: 4px solid #ffc107; border-radius: 4px;"><strong>Note:</strong> ${invoice.notes}</p>` : ''}
        </div>
        <div class="footer">
          <p>SmartInvoice - Professional Invoicing System</p>
          <p>If you have any questions, please contact us.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `
${headerText}

Dear ${client.name},

${bodyText}

Invoice Details:
- Invoice Number: ${invoice.invoiceNumber}
- Issue Date: ${new Date(invoice.invoiceDate).toLocaleDateString()}
- Due Date: ${new Date(invoice.dueDate).toLocaleDateString()}
- Amount: ${invoice.currency} $${parseFloat(invoice.total).toLocaleString()}

View your invoice: ${invoiceUrl}

${invoice.notes ? `Note: ${invoice.notes}` : ''}

SmartInvoice - Professional Invoicing System
  `;

  return { subject, html, text };
}

export function generateEstimateEmailTemplate(
  estimate: Estimate & { clientName: string },
  client: Client
): EmailTemplate {
  const baseUrl = process.env.REPLIT_DOMAINS 
    ? `https://${process.env.REPLIT_DOMAINS.split(',')[0]}`
    : "http://localhost:5000";
  
  const estimateUrl = `${baseUrl}/estimates/${estimate.id}`;
  const subject = `Estimate ${estimate.estimateNumber} from SmartInvoice`;

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f4f4f4; }
        .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; }
        .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #ffffff; padding: 40px 30px; text-align: center; }
        .header h1 { margin: 0; font-size: 28px; font-weight: 600; }
        .content { padding: 40px 30px; }
        .estimate-details { background-color: #f8f9fa; border-radius: 8px; padding: 20px; margin: 20px 0; }
        .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #e9ecef; }
        .detail-row:last-child { border-bottom: none; }
        .detail-label { font-weight: 600; color: #6c757d; }
        .detail-value { color: #212529; }
        .amount { font-size: 32px; font-weight: 700; color: #10b981; text-align: center; margin: 30px 0; }
        .btn { display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
        .footer { background-color: #f8f9fa; padding: 30px; text-align: center; color: #6c757d; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>New Estimate</h1>
        </div>
        <div class="content">
          <p>Dear ${client.name},</p>
          <p>We're pleased to provide you with an estimate for your project. Please review the details below.</p>
          
          <div class="estimate-details">
            <div class="detail-row">
              <span class="detail-label">Estimate Number:</span>
              <span class="detail-value">${estimate.estimateNumber}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Date:</span>
              <span class="detail-value">${new Date(estimate.estimateDate).toLocaleDateString()}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Valid Until:</span>
              <span class="detail-value">${new Date(estimate.validUntil).toLocaleDateString()}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">Status:</span>
              <span class="detail-value">${estimate.status.toUpperCase()}</span>
            </div>
          </div>

          <div class="amount">
            ${estimate.currency} $${parseFloat(estimate.total).toLocaleString()}
          </div>

          <div style="text-align: center;">
            <a href="${estimateUrl}" class="btn">View Estimate</a>
          </div>

          ${estimate.notes ? `<p style="margin-top: 30px; padding: 15px; background-color: #d1fae5; border-left: 4px solid #10b981; border-radius: 4px;"><strong>Note:</strong> ${estimate.notes}</p>` : ''}
        </div>
        <div class="footer">
          <p>SmartInvoice - Professional Invoicing System</p>
          <p>If you have any questions, please contact us.</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const text = `
New Estimate

Dear ${client.name},

We're pleased to provide you with an estimate for your project. Please review the details below.

Estimate Details:
- Estimate Number: ${estimate.estimateNumber}
- Date: ${new Date(estimate.estimateDate).toLocaleDateString()}
- Valid Until: ${new Date(estimate.validUntil).toLocaleDateString()}
- Amount: ${estimate.currency} $${parseFloat(estimate.total).toLocaleString()}

View your estimate: ${estimateUrl}

${estimate.notes ? `Note: ${estimate.notes}` : ''}

SmartInvoice - Professional Invoicing System
  `;

  return { subject, html, text };
}
