import type { Integration, Invoice } from "@shared/schema";

export interface PaymentLinkOptions {
  invoice: Invoice;
  amount: number;
  currency?: string;
  description?: string;
}

export interface PaymentLinkResult {
  success: boolean;
  paymentUrl?: string;
  qrCodeUrl?: string;
  error?: string;
}

export class PaymentLinkService {
  private provider: string;
  private apiKey: string;
  private apiSecret?: string;

  constructor(integration: Integration) {
    this.provider = integration.provider;
    const config = integration.config as { apiKey?: string; apiSecret?: string };
    this.apiKey = config?.apiKey || "";
    this.apiSecret = config?.apiSecret;
  }

  async generatePaymentLink(options: PaymentLinkOptions): Promise<PaymentLinkResult> {
    try {
      switch (this.provider) {
        case "stripe":
          return await this.generateStripeLink(options);
        case "paypal":
          return await this.generatePayPalLink(options);
        case "razorpay":
          return await this.generateRazorpayLink(options);
        case "phonepe":
          return await this.generatePhonePeLink(options);
        default:
          throw new Error(`Unsupported payment provider: ${this.provider}`);
      }
    } catch (error) {
      console.error("Payment link generation error:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      };
    }
  }

  private async generateStripeLink(options: PaymentLinkOptions): Promise<PaymentLinkResult> {
    // Create Stripe Payment Link
    const response = await fetch("https://api.stripe.com/v1/payment_links", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        "line_items[0][price_data][currency]": options.currency || "usd",
        "line_items[0][price_data][product_data][name]": options.description || `Invoice ${options.invoice.invoiceNumber}`,
        "line_items[0][price_data][unit_amount]": Math.round(options.amount * 100).toString(), // Stripe uses cents
        "line_items[0][quantity]": "1",
        "metadata[invoice_id]": options.invoice.id,
        "metadata[invoice_number]": options.invoice.invoiceNumber,
      }).toString(),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || "Failed to create Stripe payment link");
    }

    return {
      success: true,
      paymentUrl: data.url,
      qrCodeUrl: data.url, // Can generate QR code from this URL
    };
  }

  private async generatePayPalLink(options: PaymentLinkOptions): Promise<PaymentLinkResult> {
    // PayPal Payment Links API
    const auth = Buffer.from(`${this.apiKey}:${this.apiSecret}`).toString("base64");
    
    const response = await fetch("https://api.paypal.com/v2/invoicing/invoices", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        detail: {
          invoice_number: options.invoice.invoiceNumber,
          reference: options.invoice.id,
          currency_code: options.currency || "USD",
        },
        items: [{
          name: options.description || `Invoice ${options.invoice.invoiceNumber}`,
          unit_amount: {
            currency_code: options.currency || "USD",
            value: options.amount.toFixed(2),
          },
          quantity: "1",
        }],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Failed to create PayPal invoice");
    }

    // PayPal requires sending the invoice to get payment link
    const sendResponse = await fetch(
      `https://api.paypal.com/v2/invoicing/invoices/${data.id}/send`,
      {
        method: "POST",
        headers: {
          "Authorization": `Basic ${auth}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!sendResponse.ok) {
      throw new Error("Failed to send PayPal invoice");
    }

    return {
      success: true,
      paymentUrl: data.href,
      qrCodeUrl: data.href,
    };
  }

  private async generateRazorpayLink(options: PaymentLinkOptions): Promise<PaymentLinkResult> {
    // Razorpay Payment Links API
    const auth = Buffer.from(`${this.apiKey}:${this.apiSecret}`).toString("base64");
    
    const response = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: {
        "Authorization": `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(options.amount * 100), // Razorpay uses paise
        currency: options.currency || "INR",
        description: options.description || `Invoice ${options.invoice.invoiceNumber}`,
        reference_id: options.invoice.id,
        notes: {
          invoice_number: options.invoice.invoiceNumber,
        },
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.description || "Failed to create Razorpay payment link");
    }

    return {
      success: true,
      paymentUrl: data.short_url,
      qrCodeUrl: data.short_url,
    };
  }

  private async generatePhonePeLink(options: PaymentLinkOptions): Promise<PaymentLinkResult> {
    // PhonePe Payment Gateway API
    // Uses PhonePe's Standard Checkout integration
    const crypto = await import("crypto");
    
    const merchantId = this.apiKey;
    const saltKey = this.apiSecret || "";
    const saltIndex = "1"; // Default salt index
    
    const transactionId = `INV_${options.invoice.id}_${Date.now()}`;
    const amountInPaise = Math.round(options.amount * 100);
    
    const payload = {
      merchantId: merchantId,
      merchantTransactionId: transactionId,
      merchantUserId: options.invoice.clientId || "GUEST",
      amount: amountInPaise,
      redirectUrl: `${process.env.APP_URL || 'https://app.nexircle.com'}/payment/success?txnId=${transactionId}`,
      redirectMode: "REDIRECT",
      callbackUrl: `${process.env.APP_URL || 'https://app.nexircle.com'}/api/webhooks/phonepe`,
      paymentInstrument: {
        type: "PAY_PAGE"
      }
    };
    
    const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString("base64");
    const checksum = crypto.createHash("sha256")
      .update(payloadBase64 + "/pg/v1/pay" + saltKey)
      .digest("hex") + "###" + saltIndex;
    
    const response = await fetch("https://api.phonepe.com/apis/hermes/pg/v1/pay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-VERIFY": checksum,
      },
      body: JSON.stringify({
        request: payloadBase64
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Failed to create PhonePe payment link");
    }

    const paymentUrl = data.data?.instrumentResponse?.redirectInfo?.url;
    
    return {
      success: true,
      paymentUrl: paymentUrl,
      qrCodeUrl: paymentUrl,
    };
  }
}

// Helper function to get active payment integration
export async function getActivePaymentIntegration(storage: any, provider?: string): Promise<Integration | null> {
  const integrations = await storage.getAllIntegrations();
  
  if (provider) {
    // Get specific provider
    return integrations.find((int: Integration) => 
      int.provider === provider && int.isEnabled
    ) || null;
  }
  
  // Get any active payment provider
  return integrations.find((int: Integration) => 
    (int.provider === "stripe" || int.provider === "paypal" || int.provider === "razorpay" || int.provider === "phonepe") && 
    int.isEnabled
  ) || null;
}
