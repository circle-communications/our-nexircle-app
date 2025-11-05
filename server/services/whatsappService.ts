import type { Integration } from "@shared/schema";

export interface WhatsAppOptions {
  to: string; // Phone number in E.164 format (+1234567890)
  message: string;
  mediaUrl?: string; // Optional media URL (for PDF or image)
  templateName?: string; // Optional WhatsApp template name
  templateParams?: string[]; // Optional template parameters
}

export interface WhatsAppResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

/**
 * WhatsApp Service using Meta WhatsApp Cloud API
 * Official API: https://developers.facebook.com/docs/whatsapp/cloud-api
 * 
 * Setup Instructions:
 * 1. Create a Meta Business App at https://developers.facebook.com
 * 2. Add WhatsApp product to your app
 * 3. Get your Phone Number ID from the WhatsApp Business Account
 * 4. Generate a permanent access token
 * 5. Set environment variables:
 *    - WHATSAPP_PHONE_NUMBER_ID: Your WhatsApp Phone Number ID
 *    - WHATSAPP_ACCESS_TOKEN: Your permanent access token
 */
export class WhatsAppService {
  private phoneNumberId: string;
  private accessToken: string;
  private apiVersion: string = "v18.0";

  constructor(integration: Integration) {
    const config = integration.config as { 
      phoneNumberId?: string; 
      accessToken?: string;
    };
    this.phoneNumberId = config?.phoneNumberId || process.env.WHATSAPP_PHONE_NUMBER_ID || "";
    this.accessToken = config?.accessToken || process.env.WHATSAPP_ACCESS_TOKEN || "";
  }

  async send(options: WhatsAppOptions): Promise<WhatsAppResult> {
    try {
      return await this.sendWithMetaAPI(options);
    } catch (error) {
      console.error("WhatsApp send error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  private async sendWithMetaAPI(options: WhatsAppOptions): Promise<WhatsAppResult> {
    if (!this.phoneNumberId || !this.accessToken) {
      throw new Error(
        "WhatsApp not configured. Set WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN environment variables."
      );
    }

    const url = `https://graph.facebook.com/${this.apiVersion}/${this.phoneNumberId}/messages`;

    const body: any = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: this.normalizePhoneNumber(options.to),
    };

    // If media URL is provided, send as document
    if (options.mediaUrl) {
      body.type = "document";
      body.document = {
        link: options.mediaUrl,
        caption: options.message, // Use message as caption for the document
      };
    }
    // If template is specified, use template message
    else if (options.templateName) {
      body.type = "template";
      body.template = {
        name: options.templateName,
        language: {
          code: "en",
        },
        components: options.templateParams
          ? [
              {
                type: "body",
                parameters: options.templateParams.map((param) => ({
                  type: "text",
                  text: param,
                })),
              },
            ]
          : [],
      };
    } else {
      // Send as plain text message
      body.type = "text";
      body.text = {
        preview_url: true, // Enable URL previews
        body: options.message,
      };
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error?.message || `WhatsApp API error: ${response.statusText}`
      );
    }

    return {
      success: true,
      messageId: data.messages?.[0]?.id,
    };
  }

  /**
   * Normalize phone number to E.164 format
   * Removes spaces, dashes, and ensures + prefix
   */
  private normalizePhoneNumber(phone: string): string {
    // Remove all non-digit characters except +
    let normalized = phone.replace(/[^\d+]/g, "");

    // Add + prefix if not present
    if (!normalized.startsWith("+")) {
      normalized = "+" + normalized;
    }

    return normalized;
  }
}

// Helper function to get active WhatsApp integration
export async function getActiveWhatsAppIntegration(storage: any): Promise<Integration | null> {
  const integrations = await storage.getAllIntegrations();
  return integrations.find((int: Integration) => 
    int.provider === "whatsapp" && 
    int.isEnabled
  ) || null;
}

/**
 * Generate WhatsApp message for invoice reminders
 */
export function generateInvoiceReminderWhatsApp(
  invoice: { invoiceNumber: string; dueDate: Date | string; total: number; currency: string },
  client: { name: string; phone?: string },
  companyName: string = "SmartInvoice"
): string {
  const dueDate = new Date(invoice.dueDate).toLocaleDateString();
  const currencySymbols: Record<string, string> = {
    USD: "$",
    EUR: "€",
    GBP: "£",
    INR: "₹",
    CAD: "C$",
    AUD: "A$",
    JPY: "¥",
    CNY: "¥",
  };
  const symbol = currencySymbols[invoice.currency] || invoice.currency;

  return `Hello ${client.name},

This is a friendly reminder from ${companyName}.

📄 Invoice: ${invoice.invoiceNumber}
💰 Amount: ${symbol}${invoice.total.toFixed(2)}
📅 Due Date: ${dueDate}

Please make your payment at your earliest convenience.

Thank you for your business!`;
}
