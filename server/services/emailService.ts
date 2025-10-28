import type { Integration } from "@shared/schema";

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }>;
}

export interface EmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export class EmailService {
  private provider: string;
  private apiKey: string;
  private apiSecret?: string;

  constructor(integration: Integration) {
    this.provider = integration.provider;
    const config = integration.config as { apiKey?: string; apiSecret?: string };
    this.apiKey = config?.apiKey || "";
    this.apiSecret = config?.apiSecret;
  }

  async send(options: EmailOptions): Promise<EmailResult> {
    try {
      switch (this.provider) {
        case "resend":
          return await this.sendWithResend(options);
        case "sendgrid":
          return await this.sendWithSendGrid(options);
        default:
          throw new Error(`Unsupported email provider: ${this.provider}`);
      }
    } catch (error) {
      console.error("Email send error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  private async sendWithResend(options: EmailOptions): Promise<EmailResult> {
    // Resend API implementation
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "invoices@yourdomain.com", // TODO: Get from company settings
        to: options.to,
        subject: options.subject,
        html: options.html,
        attachments: options.attachments?.map((att) => ({
          filename: att.filename,
          content: att.content.toString("base64"),
        })),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to send email");
    }

    return {
      success: true,
      messageId: data.id,
    };
  }

  private async sendWithSendGrid(options: EmailOptions): Promise<EmailResult> {
    // SendGrid API implementation
    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        personalizations: [{
          to: [{ email: options.to }],
        }],
        from: { email: "invoices@yourdomain.com" }, // TODO: Get from company settings
        subject: options.subject,
        content: [{
          type: "text/html",
          value: options.html,
        }],
        attachments: options.attachments?.map((att) => ({
          filename: att.filename,
          content: att.content.toString("base64"),
          type: att.contentType || "application/pdf",
        })),
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`SendGrid error: ${error}`);
    }

    // SendGrid returns empty response on success, but includes message ID in headers
    const messageId = response.headers.get("X-Message-Id") || undefined;

    return {
      success: true,
      messageId,
    };
  }
}

// Helper function to get active email integration
export async function getActiveEmailIntegration(storage: any): Promise<Integration | null> {
  const integrations = await storage.getAllIntegrations();
  return integrations.find((int: Integration) => 
    (int.provider === "resend" || int.provider === "sendgrid") && 
    int.isEnabled
  ) || null;
}
