import { nanoid } from "nanoid";
import type { InsertShortLink, ShortLink } from "@shared/schema";

export class ShortLinkService {
  private storage: any;
  private baseUrl: string;

  constructor(storage: any, baseUrl: string = process.env.REPLIT_DEV_DOMAIN || "localhost:5000") {
    this.storage = storage;
    this.baseUrl = baseUrl.startsWith("http") ? baseUrl : `https://${baseUrl}`;
  }

  async createShortLink(params: {
    documentType: string;
    documentId: string;
    purpose: string;
    expiresInDays?: number;
  }): Promise<ShortLink> {
    const token = nanoid(10); // Generate 10-character token
    const expiresAt = params.expiresInDays 
      ? new Date(Date.now() + params.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const shortLinkData: InsertShortLink = {
      token,
      documentType: params.documentType as any,
      documentId: params.documentId,
      purpose: params.purpose,
      expiresAt,
    };

    const shortLink = await this.storage.createShortLink(shortLinkData);
    return shortLink;
  }

  async getShortLink(token: string): Promise<ShortLink | null> {
    const link = await this.storage.getShortLinkByToken(token);
    
    if (!link) {
      return null;
    }

    // Check if expired
    if (link.expiresAt && new Date(link.expiresAt) < new Date()) {
      return null;
    }

    // Increment access count
    await this.storage.incrementShortLinkAccess(link.id);

    return link;
  }

  getFullUrl(token: string): string {
    return `${this.baseUrl}/v/${token}`;
  }

  async createDeliveryConfirmationLink(deliveryNoteId: string): Promise<string> {
    const shortLink = await this.createShortLink({
      documentType: "delivery_note",
      documentId: deliveryNoteId,
      purpose: "delivery_confirmation",
      expiresInDays: 90, // 3 months validity
    });

    return this.getFullUrl(shortLink.token);
  }

  async createPaymentReceiptLink(paymentId: string): Promise<string> {
    const shortLink = await this.createShortLink({
      documentType: "payment_receipt",
      documentId: paymentId,
      purpose: "payment_receipt",
      expiresInDays: 365, // 1 year validity
    });

    return this.getFullUrl(shortLink.token);
  }
}
