import type { Integration } from "@shared/schema";

export interface WhatsAppOptions {
  to: string; // Phone number in E.164 format (+1234567890)
  message: string;
  mediaUrl?: string; // Optional media URL (for PDF or image)
}

export interface WhatsAppResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export class WhatsAppService {
  private accountSid: string;
  private authToken: string;
  private fromNumber: string;

  constructor(integration: Integration) {
    const config = integration.config as { 
      apiKey?: string; 
      apiSecret?: string; 
      fromNumber?: string;
    };
    this.accountSid = config?.apiKey || "";
    this.authToken = config?.apiSecret || "";
    this.fromNumber = config?.fromNumber || "";
  }

  async send(options: WhatsAppOptions): Promise<WhatsAppResult> {
    try {
      return await this.sendWithTwilio(options);
    } catch (error) {
      console.error("WhatsApp send error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  private async sendWithTwilio(options: WhatsAppOptions): Promise<WhatsAppResult> {
    // Twilio WhatsApp API uses whatsapp: prefix for phone numbers
    const from = `whatsapp:${this.fromNumber}`;
    const to = `whatsapp:${options.to}`;

    // Prepare form data for Twilio API
    const formData = new URLSearchParams();
    formData.append("From", from);
    formData.append("To", to);
    formData.append("Body", options.message);
    
    if (options.mediaUrl) {
      formData.append("MediaUrl", options.mediaUrl);
    }

    const auth = Buffer.from(`${this.accountSid}:${this.authToken}`).toString("base64");
    
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${this.accountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to send WhatsApp message");
    }

    return {
      success: true,
      messageId: data.sid,
    };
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
