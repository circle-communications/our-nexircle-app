import crypto from "crypto";
import type { WebhookSubscription, InsertWebhookLog } from "@shared/schema";

export interface WebhookEvent {
  event: string;
  timestamp: string;
  data: any;
}

export class WebhookService {
  private storage: any;

  constructor(storage: any) {
    this.storage = storage;
  }

  /**
   * Emit a webhook event to all subscribed endpoints
   */
  async emitEvent(eventType: string, data: any): Promise<void> {
    const subscriptions = await this.storage.getAllWebhookSubscriptions();
    const activeSubscriptions = subscriptions.filter(
      (sub: WebhookSubscription) => sub.isEnabled && this.isSubscribedToEvent(sub, eventType)
    );

    // Send webhooks in parallel (fire and forget)
    const promises = activeSubscriptions.map((sub: WebhookSubscription) =>
      this.sendWebhook(sub, eventType, data).catch((error) => {
        console.error(`Failed to send webhook to ${sub.url}:`, error);
      })
    );

    await Promise.allSettled(promises);
  }

  /**
   * Check if subscription is subscribed to the event
   */
  private isSubscribedToEvent(subscription: WebhookSubscription, eventType: string): boolean {
    try {
      const events = JSON.parse(subscription.events);
      return events.includes(eventType) || events.includes("*"); // * = all events
    } catch {
      return false;
    }
  }

  /**
   * Send webhook to a single endpoint with retry logic
   */
  private async sendWebhook(
    subscription: WebhookSubscription,
    eventType: string,
    data: any,
    attemptNumber: number = 1
  ): Promise<void> {
    const payload: WebhookEvent = {
      event: eventType,
      timestamp: new Date().toISOString(),
      data,
    };

    const payloadString = JSON.stringify(payload);
    const signature = this.generateSignature(payloadString, subscription.secret);

    try {
      const response = await fetch(subscription.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Webhook-Signature": signature,
          "X-Webhook-Event": eventType,
          "User-Agent": "SmartInvoice-Webhooks/1.0",
        },
        body: payloadString,
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });

      const responseBody = await response.text().catch(() => "");

      // Log the webhook delivery
      const logData: InsertWebhookLog = {
        subscriptionId: subscription.id,
        event: eventType,
        payload: payloadString,
        httpStatus: response.status,
        responseBody: responseBody.substring(0, 1000), // Limit response size
        attemptNumber,
        errorMessage: response.ok ? null : `HTTP ${response.status}`,
      };

      await this.storage.createWebhookLog(logData);

      // Retry on failure (max 3 attempts)
      if (!response.ok && attemptNumber < 3) {
        const retryDelay = Math.pow(2, attemptNumber) * 1000; // Exponential backoff
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        return this.sendWebhook(subscription, eventType, data, attemptNumber + 1);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      // Log the failed attempt
      const logData: InsertWebhookLog = {
        subscriptionId: subscription.id,
        event: eventType,
        payload: payloadString,
        httpStatus: null,
        responseBody: null,
        attemptNumber,
        errorMessage,
        nextRetryAt: attemptNumber < 3 
          ? new Date(Date.now() + Math.pow(2, attemptNumber) * 1000)
          : null,
      };

      await this.storage.createWebhookLog(logData);

      // Retry on network error (max 3 attempts)
      if (attemptNumber < 3) {
        const retryDelay = Math.pow(2, attemptNumber) * 1000;
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        return this.sendWebhook(subscription, eventType, data, attemptNumber + 1);
      }

      throw error;
    }
  }

  /**
   * Generate HMAC signature for webhook verification
   */
  private generateSignature(payload: string, secret: string): string {
    return crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");
  }

  /**
   * Verify webhook signature (for receiving webhooks from external services)
   */
  verifySignature(payload: string, signature: string, secret: string): boolean {
    const expectedSignature = this.generateSignature(payload, secret);
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  }
}

/**
 * Helper functions to emit common webhook events
 */
export async function emitDocumentCreated(storage: any, documentType: string, document: any) {
  const webhookService = new WebhookService(storage);
  await webhookService.emitEvent("document.created", {
    documentType,
    document,
  });
}

export async function emitDocumentSent(storage: any, documentType: string, document: any, recipient: string) {
  const webhookService = new WebhookService(storage);
  await webhookService.emitEvent("document.sent", {
    documentType,
    document,
    recipient,
  });
}

export async function emitInvoicePaid(storage: any, invoice: any, payment: any) {
  const webhookService = new WebhookService(storage);
  await webhookService.emitEvent("invoice.paid", {
    invoice,
    payment,
  });
}

export async function emitPaymentReceived(storage: any, payment: any) {
  const webhookService = new WebhookService(storage);
  await webhookService.emitEvent("payment.received", {
    payment,
  });
}
