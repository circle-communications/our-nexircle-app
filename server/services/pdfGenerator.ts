import puppeteer, { type Browser } from "puppeteer";
import { format } from "date-fns";
import qrcode from "qrcode";
import { storage } from "../storage";
import type { CompanySettings, DocumentTemplate } from "@shared/schema";

// Types for document data
export interface InvoiceData {
  invoiceNumber: string;
  invoiceDate: Date;
  dueDate: Date;
  client: {
    name: string;
    email?: string;
    phone?: string;
    company?: string;
    billingAddress?: string;
    gstNumber?: string;
  };
  items: Array<{
    itemName: string;
    description?: string;
    quantity: string;
    rate: string;
    discount: string;
    taxRate: string;
    amount: string;
  }>;
  subtotal: string;
  discount: string;
  taxAmount: string;
  shippingCost: string;
  adjustment: string;
  total: string;
  amountPaid: string;
  amountDue: string;
  currency: string;
  reference?: string;
  terms?: string;
  notes?: string;
}

export interface EstimateData {
  estimateNumber: string;
  estimateDate: Date;
  expiryDate: Date;
  client: {
    name: string;
    email?: string;
    phone?: string;
    company?: string;
    billingAddress?: string;
  };
  items: Array<{
    itemName: string;
    description?: string;
    quantity: string;
    rate: string;
    discount: string;
    taxRate: string;
    amount: string;
  }>;
  subtotal: string;
  discount: string;
  taxAmount: string;
  shippingCost: string;
  adjustment: string;
  total: string;
  currency: string;
  reference?: string;
  terms?: string;
  notes?: string;
}

export interface PaymentReceiptData {
  receiptNumber: string;
  paymentDate: Date;
  invoiceNumber: string;
  client: {
    name: string;
    email?: string;
    company?: string;
  };
  paymentAmount: string;
  paymentMethod: string;
  currency: string;
  notes?: string;
}

export interface ExpenseData {
  expenseId: string;
  expenseDate: Date;
  vendor: string;
  category: string;
  amount: string;
  taxAmount: string;
  total: string;
  paymentMethod: string;
  currency: string;
  reference?: string;
  description?: string;
  notes?: string;
}

export interface DeliveryNoteData {
  deliveryNoteNumber: string;
  deliveryDate: Date;
  client: {
    name: string;
    phone?: string;
    company?: string;
    deliveryAddress?: string;
  };
  items: Array<{
    itemName: string;
    description?: string;
    quantity: string;
  }>;
  status: string;
  driverName?: string;
  vehicleNumber?: string;
  specialInstructions?: string;
  notes?: string;
}

export interface CreditNoteData {
  creditNoteNumber: string;
  creditNoteDate: Date;
  status: string;
  client: {
    name: string;
    email?: string;
    phone?: string;
    company?: string;
    billingAddress?: string;
    gstNumber?: string;
  };
  items: Array<{
    itemName: string;
    description?: string;
    quantity: string;
    rate: string;
    discount: string;
    taxRate: string;
    amount: string;
  }>;
  subtotal: string;
  discount: string;
  taxAmount: string;
  total: string;
  currency: string;
  reason?: string;
  reference?: string;
  notes?: string;
}

/**
 * PDF Generator Service
 * Generates professional PDF documents from HTML templates using Puppeteer
 */
export class PdfGeneratorService {
  private browser: Browser | null = null;

  /**
   * Initialize Puppeteer browser instance
   * Reuses the same browser for better performance
   */
  private async getBrowser(): Promise<Browser> {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: true,
        executablePath: '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium-browser',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-software-rasterizer',
          '--disable-extensions',
        ],
      });
    }
    return this.browser;
  }

  /**
   * Close browser instance when done
   */
  async cleanup(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Generate PDF from HTML content
   */
  private async generatePdfFromHtml(html: string): Promise<Buffer> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();
    
    try {
      await page.setContent(html, { waitUntil: 'networkidle0' });
      
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20px',
          right: '20px',
          bottom: '20px',
          left: '20px',
        },
      });
      
      return Buffer.from(pdfBuffer);
    } finally {
      await page.close();
    }
  }

  /**
   * Generate QR code for document verification
   */
  private async generateQrCode(data: string): Promise<string> {
    try {
      return await qrcode.toDataURL(data, {
        errorCorrectionLevel: 'M',
        type: 'image/png',
        width: 150,
      });
    } catch (error) {
      console.error('Error generating QR code:', error);
      return '';
    }
  }

  /**
   * Format currency value
   */
  private formatCurrency(amount: string, currency: string): string {
    const num = parseFloat(amount);
    if (isNaN(num)) return `${currency} 0.00`;
    
    const formatter = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    
    return formatter.format(num);
  }

  /**
   * Format date
   */
  private formatDate(date: Date): string {
    return format(date, 'MMM dd, yyyy');
  }

  /**
   * Get default company settings for PDF branding
   */
  private getDefaultCompanySettings(): CompanySettings {
    return {
      id: '',
      tenantId: '',
      name: 'My Company',
      email: '[email protected]',
      phone: '+1 (555) 123-4567',
      website: null,
      address: '',
      city: '',
      state: '',
      zipCode: '',
      country: 'USA',
      taxId: '',
      logoUrl: null,
      currency: 'USD',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  /**
   * Generate Invoice PDF
   */
  async generateInvoicePdf(data: InvoiceData, companySettings?: CompanySettings | null, verificationUrl?: string, documentTemplate?: DocumentTemplate | null): Promise<Buffer> {
    // Use provided company settings or default
    const company = companySettings || this.getDefaultCompanySettings();
    
    // Use template settings or defaults
    const primaryColor = documentTemplate?.primaryColor || '#7c3aed';
    const secondaryColor = documentTemplate?.secondaryColor || '#333333';
    const accentColor = documentTemplate?.accentColor || '#666666';
    const fontFamily = documentTemplate?.fontFamily || 'Segoe UI, sans-serif';
    const fontSize = documentTemplate?.fontSize || 12;
    const showLogo = documentTemplate?.showLogo ?? true;
    const showQrCode = documentTemplate?.showQrCode ?? true;
    const headerText = documentTemplate?.headerText || '';
    const footerText = documentTemplate?.footerText || '';
    const templateTerms = documentTemplate?.termsAndConditions || '';
    const marginTop = documentTemplate?.pageMarginTop || 20;
    const marginBottom = documentTemplate?.pageMarginBottom || 20;
    const marginLeft = documentTemplate?.pageMarginLeft || 20;
    const marginRight = documentTemplate?.pageMarginRight || 20;
    
    // Generate QR code if verification URL provided and template allows
    const qrCode = (verificationUrl && showQrCode) ? await this.generateQrCode(verificationUrl) : '';

    // Build company address line
    const companyAddressLines = [];
    if (company.address) companyAddressLines.push(company.address);
    const cityStateLine = [company.city, company.state].filter(Boolean).join(', ');
    if (cityStateLine) companyAddressLines.push(cityStateLine);
    if (company.zipCode) companyAddressLines.push(company.zipCode);
    if (company.country) companyAddressLines.push(company.country);
    const companyAddress = companyAddressLines.join('<br>');

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Invoice ${data.invoiceNumber}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: ${fontFamily};
      font-size: ${fontSize}px;
      color: ${secondaryColor};
      line-height: 1.6;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
      padding: ${marginTop}px ${marginRight}px ${marginBottom}px ${marginLeft}px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 40px;
      padding-bottom: 20px;
      border-bottom: 3px solid ${primaryColor};
    }
    .company-info {
      flex: 1;
    }
    .company-name {
      font-size: 28px;
      font-weight: bold;
      color: ${primaryColor};
      margin-bottom: 8px;
    }
    .document-type {
      font-size: 20px;
      font-weight: bold;
      text-align: right;
    }
    .document-info {
      text-align: right;
      font-size: 11px;
      color: #666;
    }
    .parties {
      display: flex;
      justify-content: space-between;
      margin-bottom: 30px;
    }
    .party-section {
      flex: 1;
      max-width: 45%;
    }
    .party-label {
      font-size: 11px;
      font-weight: bold;
      color: #666;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    .party-name {
      font-size: 14px;
      font-weight: bold;
      margin-bottom: 4px;
    }
    .party-details {
      font-size: 11px;
      color: #666;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    .items-table th {
      background-color: #f3f4f6;
      padding: 10px 8px;
      text-align: left;
      font-size: 11px;
      font-weight: 600;
      color: #374151;
      text-transform: uppercase;
      border-bottom: 2px solid #e5e7eb;
    }
    .items-table td {
      padding: 10px 8px;
      border-bottom: 1px solid #e5e7eb;
      font-size: 11px;
    }
    .items-table th.number,
    .items-table td.number {
      text-align: right;
      width: 80px;
    }
    .items-table th.quantity {
      width: 80px;
      text-align: right;
    }
    .item-name {
      font-weight: 600;
      color: #111827;
    }
    .item-description {
      font-size: 10px;
      color: #6b7280;
      margin-top: 2px;
    }
    .totals-section {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 30px;
    }
    .totals {
      width: 300px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 12px;
      font-size: 11px;
    }
    .total-row.subtotal {
      border-top: 1px solid #e5e7eb;
    }
    .total-row.grand-total {
      background-color: #2563eb;
      color: white;
      font-size: 14px;
      font-weight: bold;
      margin-top: 4px;
    }
    .total-row.amount-due {
      background-color: #dc2626;
      color: white;
      font-size: 13px;
      font-weight: bold;
    }
    .notes-section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 12px;
      font-weight: bold;
      color: #374151;
      margin-bottom: 8px;
    }
    .notes-content {
      font-size: 11px;
      color: #6b7280;
      line-height: 1.6;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      margin-top: 30px;
    }
    .qr-code {
      text-align: right;
    }
    .qr-code img {
      width: 100px;
      height: 100px;
    }
    .qr-label {
      font-size: 9px;
      color: #9ca3af;
      margin-top: 4px;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
    }
    .status-paid {
      background-color: #d1fae5;
      color: #065f46;
    }
    .status-partially-paid {
      background-color: #fef3c7;
      color: #92400e;
    }
    .status-overdue {
      background-color: #fee2e2;
      color: #991b1b;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="company-info">
        <div class="company-name">${company.name}</div>
        <div class="party-details">
          ${companyAddress ? `${companyAddress}<br>` : ''}
          ${company.email ? `Email: ${company.email}<br>` : ''}
          ${company.phone ? `Phone: ${company.phone}<br>` : ''}
          ${company.website ? `Web: ${company.website}<br>` : ''}
          ${company.taxId ? `Tax ID: ${company.taxId}` : ''}
        </div>
      </div>
      <div>
        <div class="document-type">INVOICE</div>
        <div class="document-info">
          <strong>#${data.invoiceNumber}</strong><br>
          Date: ${this.formatDate(data.invoiceDate)}<br>
          Due: ${this.formatDate(data.dueDate)}
          ${data.reference ? `<br>Ref: ${data.reference}` : ''}
        </div>
      </div>
    </div>

    <!-- Bill To / From -->
    <div class="parties">
      <div class="party-section">
        <div class="party-label">Bill To</div>
        <div class="party-name">${data.client.name}</div>
        <div class="party-details">
          ${data.client.company ? `${data.client.company}<br>` : ''}
          ${data.client.email ? `${data.client.email}<br>` : ''}
          ${data.client.phone ? `${data.client.phone}<br>` : ''}
          ${data.client.billingAddress ? `${data.client.billingAddress}<br>` : ''}
          ${data.client.gstNumber ? `GST: ${data.client.gstNumber}` : ''}
        </div>
      </div>
    </div>

    <!-- Line Items -->
    <table class="items-table">
      <thead>
        <tr>
          <th>Item</th>
          <th class="quantity">Qty</th>
          <th class="number">Rate</th>
          <th class="number">Discount</th>
          <th class="number">Tax</th>
          <th class="number">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${data.items.map(item => `
          <tr>
            <td>
              <div class="item-name">${item.itemName}</div>
              ${item.description ? `<div class="item-description">${item.description}</div>` : ''}
            </td>
            <td class="number">${item.quantity}</td>
            <td class="number">${this.formatCurrency(item.rate, data.currency)}</td>
            <td class="number">${this.formatCurrency(item.discount, data.currency)}</td>
            <td class="number">${item.taxRate}%</td>
            <td class="number">${this.formatCurrency(item.amount, data.currency)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <!-- Totals -->
    <div class="totals-section">
      <div class="totals">
        <div class="total-row subtotal">
          <span>Subtotal:</span>
          <span>${this.formatCurrency(data.subtotal, data.currency)}</span>
        </div>
        ${parseFloat(data.discount) > 0 ? `
          <div class="total-row">
            <span>Discount:</span>
            <span>-${this.formatCurrency(data.discount, data.currency)}</span>
          </div>
        ` : ''}
        ${parseFloat(data.taxAmount) > 0 ? `
          <div class="total-row">
            <span>Tax:</span>
            <span>${this.formatCurrency(data.taxAmount, data.currency)}</span>
          </div>
        ` : ''}
        ${parseFloat(data.shippingCost) > 0 ? `
          <div class="total-row">
            <span>Shipping:</span>
            <span>${this.formatCurrency(data.shippingCost, data.currency)}</span>
          </div>
        ` : ''}
        ${parseFloat(data.adjustment) !== 0 ? `
          <div class="total-row">
            <span>Adjustment:</span>
            <span>${this.formatCurrency(data.adjustment, data.currency)}</span>
          </div>
        ` : ''}
        <div class="total-row grand-total">
          <span>Total:</span>
          <span>${this.formatCurrency(data.total, data.currency)}</span>
        </div>
        ${parseFloat(data.amountPaid) > 0 ? `
          <div class="total-row">
            <span>Amount Paid:</span>
            <span>-${this.formatCurrency(data.amountPaid, data.currency)}</span>
          </div>
        ` : ''}
        ${parseFloat(data.amountDue) > 0 ? `
          <div class="total-row amount-due">
            <span>Amount Due:</span>
            <span>${this.formatCurrency(data.amountDue, data.currency)}</span>
          </div>
        ` : ''}
      </div>
    </div>

    <!-- Terms and Notes -->
    ${data.terms ? `
      <div class="notes-section">
        <div class="section-title">Payment Terms</div>
        <div class="notes-content">${data.terms}</div>
      </div>
    ` : ''}
    
    ${data.notes ? `
      <div class="notes-section">
        <div class="section-title">Notes</div>
        <div class="notes-content">${data.notes}</div>
      </div>
    ` : ''}

    <!-- Footer with QR Code -->
    <div class="footer">
      <div>
        <div style="font-size: 10px; color: #9ca3af;">
          Thank you for your business!<br>
          Generated on ${this.formatDate(new Date())}
        </div>
      </div>
      ${qrCode ? `
        <div class="qr-code">
          <img src="${qrCode}" alt="QR Code">
          <div class="qr-label">Scan to verify</div>
        </div>
      ` : ''}
    </div>
  </div>
</body>
</html>
    `;

    return this.generatePdfFromHtml(html);
  }

  /**
   * Generate Estimate PDF
   */
  async generateEstimatePdf(data: EstimateData, companySettings?: CompanySettings | null, verificationUrl?: string): Promise<Buffer> {
    // Use provided company settings or default
    const company = companySettings || this.getDefaultCompanySettings();
    
    const qrCode = verificationUrl ? await this.generateQrCode(verificationUrl) : '';

    // Build company address line
    const companyAddressLines = [];
    if (company.address) companyAddressLines.push(company.address);
    const cityStateLine = [company.city, company.state].filter(Boolean).join(', ');
    if (cityStateLine) companyAddressLines.push(cityStateLine);
    if (company.zipCode) companyAddressLines.push(company.zipCode);
    if (company.country) companyAddressLines.push(company.country);
    const companyAddress = companyAddressLines.join('<br>');

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Estimate ${data.estimateNumber}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 12px;
      color: #333;
      line-height: 1.6;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
      padding: 30px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 40px;
      padding-bottom: 20px;
      border-bottom: 3px solid: #7c3aed;
    }
    .company-info {
      flex: 1;
    }
    .company-name {
      font-size: 28px;
      font-weight: bold;
      color: #7c3aed;
      margin-bottom: 8px;
    }
    .document-type {
      font-size: 20px;
      font-weight: bold;
      text-align: right;
      color: #7c3aed;
    }
    .document-info {
      text-align: right;
      font-size: 11px;
      color: #666;
    }
    .parties {
      display: flex;
      justify-content: space-between;
      margin-bottom: 30px;
    }
    .party-section {
      flex: 1;
      max-width: 45%;
    }
    .party-label {
      font-size: 11px;
      font-weight: bold;
      color: #666;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    .party-name {
      font-size: 14px;
      font-weight: bold;
      margin-bottom: 4px;
    }
    .party-details {
      font-size: 11px;
      color: #666;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    .items-table th {
      background-color: #f3f4f6;
      padding: 10px 8px;
      text-align: left;
      font-size: 11px;
      font-weight: 600;
      color: #374151;
      text-transform: uppercase;
      border-bottom: 2px solid #e5e7eb;
    }
    .items-table td {
      padding: 10px 8px;
      border-bottom: 1px solid #e5e7eb;
      font-size: 11px;
    }
    .items-table th.number,
    .items-table td.number {
      text-align: right;
      width: 80px;
    }
    .items-table th.quantity {
      width: 80px;
      text-align: right;
    }
    .item-name {
      font-weight: 600;
      color: #111827;
    }
    .item-description {
      font-size: 10px;
      color: #6b7280;
      margin-top: 2px;
    }
    .totals-section {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 30px;
    }
    .totals {
      width: 300px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 12px;
      font-size: 11px;
    }
    .total-row.subtotal {
      border-top: 1px solid #e5e7eb;
    }
    .total-row.grand-total {
      background-color: #7c3aed;
      color: white;
      font-size: 14px;
      font-weight: bold;
      margin-top: 4px;
    }
    .notes-section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 12px;
      font-weight: bold;
      color: #374151;
      margin-bottom: 8px;
    }
    .notes-content {
      font-size: 11px;
      color: #6b7280;
      line-height: 1.6;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      margin-top: 30px;
    }
    .qr-code {
      text-align: right;
    }
    .qr-code img {
      width: 100px;
      height: 100px;
    }
    .qr-label {
      font-size: 9px;
      color: #9ca3af;
      margin-top: 4px;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="company-info">
        <div class="company-name">${company.name}</div>
        <div class="party-details">
          ${companyAddress ? `${companyAddress}<br>` : ''}
          ${company.email ? `Email: ${company.email}<br>` : ''}
          ${company.phone ? `Phone: ${company.phone}<br>` : ''}
          ${company.website ? `Web: ${company.website}<br>` : ''}
          ${company.taxId ? `Tax ID: ${company.taxId}` : ''}
        </div>
      </div>
      <div>
        <div class="document-type">ESTIMATE</div>
        <div class="document-info">
          <strong>#${data.estimateNumber}</strong><br>
          Date: ${this.formatDate(data.estimateDate)}<br>
          Valid Until: ${this.formatDate(data.expiryDate)}
          ${data.reference ? `<br>Ref: ${data.reference}` : ''}
        </div>
      </div>
    </div>

    <!-- Customer Info -->
    <div class="parties">
      <div class="party-section">
        <div class="party-label">Prepared For</div>
        <div class="party-name">${data.client.name}</div>
        <div class="party-details">
          ${data.client.company ? `${data.client.company}<br>` : ''}
          ${data.client.email ? `${data.client.email}<br>` : ''}
          ${data.client.phone ? `${data.client.phone}<br>` : ''}
          ${data.client.billingAddress ? data.client.billingAddress : ''}
        </div>
      </div>
    </div>

    <!-- Line Items -->
    <table class="items-table">
      <thead>
        <tr>
          <th>Item</th>
          <th class="quantity">Qty</th>
          <th class="number">Rate</th>
          <th class="number">Discount</th>
          <th class="number">Tax</th>
          <th class="number">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${data.items.map(item => `
          <tr>
            <td>
              <div class="item-name">${item.itemName}</div>
              ${item.description ? `<div class="item-description">${item.description}</div>` : ''}
            </td>
            <td class="number">${item.quantity}</td>
            <td class="number">${this.formatCurrency(item.rate, data.currency)}</td>
            <td class="number">${this.formatCurrency(item.discount, data.currency)}</td>
            <td class="number">${item.taxRate}%</td>
            <td class="number">${this.formatCurrency(item.amount, data.currency)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <!-- Totals -->
    <div class="totals-section">
      <div class="totals">
        <div class="total-row subtotal">
          <span>Subtotal:</span>
          <span>${this.formatCurrency(data.subtotal, data.currency)}</span>
        </div>
        ${parseFloat(data.discount) > 0 ? `
          <div class="total-row">
            <span>Discount:</span>
            <span>-${this.formatCurrency(data.discount, data.currency)}</span>
          </div>
        ` : ''}
        ${parseFloat(data.taxAmount) > 0 ? `
          <div class="total-row">
            <span>Tax:</span>
            <span>${this.formatCurrency(data.taxAmount, data.currency)}</span>
          </div>
        ` : ''}
        ${parseFloat(data.shippingCost) > 0 ? `
          <div class="total-row">
            <span>Shipping:</span>
            <span>${this.formatCurrency(data.shippingCost, data.currency)}</span>
          </div>
        ` : ''}
        ${parseFloat(data.adjustment) !== 0 ? `
          <div class="total-row">
            <span>Adjustment:</span>
            <span>${this.formatCurrency(data.adjustment, data.currency)}</span>
          </div>
        ` : ''}
        <div class="total-row grand-total">
          <span>Total:</span>
          <span>${this.formatCurrency(data.total, data.currency)}</span>
        </div>
      </div>
    </div>

    <!-- Terms and Notes -->
    ${data.terms ? `
      <div class="notes-section">
        <div class="section-title">Terms & Conditions</div>
        <div class="notes-content">${data.terms}</div>
      </div>
    ` : ''}
    
    ${data.notes ? `
      <div class="notes-section">
        <div class="section-title">Notes</div>
        <div class="notes-content">${data.notes}</div>
      </div>
    ` : ''}

    <!-- Footer with QR Code -->
    <div class="footer">
      <div>
        <div style="font-size: 10px; color: #9ca3af;">
          This estimate is valid until ${this.formatDate(data.expiryDate)}<br>
          Generated on ${this.formatDate(new Date())}
        </div>
      </div>
      ${qrCode ? `
        <div class="qr-code">
          <img src="${qrCode}" alt="QR Code">
          <div class="qr-label">Scan to verify</div>
        </div>
      ` : ''}
    </div>
  </div>
</body>
</html>
    `;

    return this.generatePdfFromHtml(html);
  }

  /**
   * Generate Payment Receipt PDF
   */
  async generatePaymentReceiptPdf(data: PaymentReceiptData, companySettings?: CompanySettings | null): Promise<Buffer> {
    // Use provided company settings or default
    const company = companySettings || this.getDefaultCompanySettings();
    
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Payment Receipt ${data.receiptNumber}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 12px;
      color: #333;
      line-height: 1.6;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      padding: 40px;
    }
    .header {
      text-align: center;
      margin-bottom: 40px;
      padding-bottom: 20px;
      border-bottom: 3px solid #10b981;
    }
    .company-name {
      font-size: 28px;
      font-weight: bold;
      color: #10b981;
      margin-bottom: 8px;
    }
    .document-type {
      font-size: 20px;
      font-weight: bold;
      color: #10b981;
      margin-bottom: 4px;
    }
    .receipt-number {
      font-size: 14px;
      color: #666;
    }
    .payment-info {
      background-color: #f0fdf4;
      border: 2px solid #10b981;
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 30px;
    }
    .info-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid #d1fae5;
    }
    .info-row:last-child {
      border-bottom: none;
    }
    .info-label {
      font-weight: 600;
      color: #374151;
    }
    .info-value {
      color: #111827;
    }
    .amount-section {
      background-color: #10b981;
      color: white;
      padding: 20px;
      border-radius: 8px;
      margin-bottom: 30px;
      text-align: center;
    }
    .amount-label {
      font-size: 14px;
      margin-bottom: 8px;
    }
    .amount-value {
      font-size: 32px;
      font-weight: bold;
    }
    .notes-section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 12px;
      font-weight: bold;
      color: #374151;
      margin-bottom: 8px;
    }
    .notes-content {
      font-size: 11px;
      color: #6b7280;
      line-height: 1.6;
    }
    .footer {
      text-align: center;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      font-size: 10px;
      color: #9ca3af;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="company-name">${company.name}</div>
      <div class="document-type">PAYMENT RECEIPT</div>
      <div class="receipt-number">#${data.receiptNumber}</div>
    </div>

    <!-- Payment Info -->
    <div class="payment-info">
      <div class="info-row">
        <span class="info-label">Received From:</span>
        <span class="info-value">${data.client.name}</span>
      </div>
      ${data.client.company ? `
        <div class="info-row">
          <span class="info-label">Company:</span>
          <span class="info-value">${data.client.company}</span>
        </div>
      ` : ''}
      ${data.client.email ? `
        <div class="info-row">
          <span class="info-label">Email:</span>
          <span class="info-value">${data.client.email}</span>
        </div>
      ` : ''}
      <div class="info-row">
        <span class="info-label">Payment Date:</span>
        <span class="info-value">${this.formatDate(data.paymentDate)}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Invoice Number:</span>
        <span class="info-value">${data.invoiceNumber}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Payment Method:</span>
        <span class="info-value">${data.paymentMethod}</span>
      </div>
    </div>

    <!-- Amount -->
    <div class="amount-section">
      <div class="amount-label">Amount Received</div>
      <div class="amount-value">${this.formatCurrency(data.paymentAmount, data.currency)}</div>
    </div>

    <!-- Notes -->
    ${data.notes ? `
      <div class="notes-section">
        <div class="section-title">Notes</div>
        <div class="notes-content">${data.notes}</div>
      </div>
    ` : ''}

    <!-- Footer -->
    <div class="footer">
      Thank you for your payment!<br>
      This is an official receipt for your records.<br>
      Generated on ${this.formatDate(new Date())}
    </div>
  </div>
</body>
</html>
    `;

    return this.generatePdfFromHtml(html);
  }

  /**
   * Generate Expense PDF
   */
  async generateExpensePdf(data: ExpenseData, companySettings?: CompanySettings | null): Promise<Buffer> {
    // Use provided company settings or default
    const company = companySettings || this.getDefaultCompanySettings();
    
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Expense Report ${data.expenseId}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 12px;
      color: #333;
      line-height: 1.6;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      padding: 40px;
    }
    .header {
      text-align: center;
      margin-bottom: 40px;
      padding-bottom: 20px;
      border-bottom: 3px solid #f97316;
    }
    .company-name {
      font-size: 28px;
      font-weight: bold;
      color: #f97316;
      margin-bottom: 8px;
    }
    .document-type {
      font-size: 20px;
      font-weight: bold;
      color: #f97316;
      margin-bottom: 4px;
    }
    .expense-id {
      font-size: 14px;
      color: #666;
    }
    .expense-info {
      background-color: #fff7ed;
      border: 2px solid #f97316;
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 30px;
    }
    .info-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
      border-bottom: 1px solid #fed7aa;
    }
    .info-row:last-child {
      border-bottom: none;
    }
    .info-label {
      font-weight: 600;
      color: #374151;
    }
    .info-value {
      color: #111827;
    }
    .amount-section {
      background-color: #f97316;
      color: white;
      padding: 20px;
      border-radius: 8px;
      margin-bottom: 30px;
    }
    .amount-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 0;
    }
    .amount-label {
      font-size: 14px;
    }
    .amount-value {
      font-size: 18px;
      font-weight: bold;
    }
    .total-row {
      border-top: 2px solid rgba(255, 255, 255, 0.3);
      margin-top: 10px;
      padding-top: 10px;
    }
    .total-label {
      font-size: 16px;
      font-weight: bold;
    }
    .total-value {
      font-size: 24px;
      font-weight: bold;
    }
    .notes-section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 12px;
      font-weight: bold;
      color: #374151;
      margin-bottom: 8px;
    }
    .notes-content {
      font-size: 11px;
      color: #6b7280;
      line-height: 1.6;
    }
    .footer {
      text-align: center;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      font-size: 10px;
      color: #9ca3af;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="company-name">${company.name}</div>
      <div class="document-type">EXPENSE REPORT</div>
      <div class="expense-id">${data.expenseId}</div>
    </div>

    <!-- Expense Info -->
    <div class="expense-info">
      <div class="info-row">
        <span class="info-label">Vendor:</span>
        <span class="info-value">${data.vendor}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Category:</span>
        <span class="info-value">${data.category}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Date:</span>
        <span class="info-value">${this.formatDate(data.expenseDate)}</span>
      </div>
      <div class="info-row">
        <span class="info-label">Payment Method:</span>
        <span class="info-value">${data.paymentMethod}</span>
      </div>
      ${data.reference ? `
        <div class="info-row">
          <span class="info-label">Reference:</span>
          <span class="info-value">${data.reference}</span>
        </div>
      ` : ''}
    </div>

    <!-- Description -->
    ${data.description ? `
      <div class="notes-section">
        <div class="section-title">Description</div>
        <div class="notes-content">${data.description}</div>
      </div>
    ` : ''}

    <!-- Amount Breakdown -->
    <div class="amount-section">
      <div class="amount-row">
        <span class="amount-label">Amount:</span>
        <span class="amount-value">${this.formatCurrency(data.amount, data.currency)}</span>
      </div>
      <div class="amount-row">
        <span class="amount-label">Tax Amount:</span>
        <span class="amount-value">${this.formatCurrency(data.taxAmount, data.currency)}</span>
      </div>
      <div class="amount-row total-row">
        <span class="total-label">Total:</span>
        <span class="total-value">${this.formatCurrency(data.total, data.currency)}</span>
      </div>
    </div>

    <!-- Notes -->
    ${data.notes ? `
      <div class="notes-section">
        <div class="section-title">Additional Notes</div>
        <div class="notes-content">${data.notes}</div>
      </div>
    ` : ''}

    <!-- Footer -->
    <div class="footer">
      Official expense record for accounting purposes.<br>
      Generated on ${this.formatDate(new Date())}
    </div>
  </div>
</body>
</html>
    `;

    return this.generatePdfFromHtml(html);
  }

  /**
   * Generate Delivery Note PDF
   */
  async generateDeliveryNotePdf(data: DeliveryNoteData, companySettings?: CompanySettings | null): Promise<Buffer> {
    // Use provided company settings or default
    const company = companySettings || this.getDefaultCompanySettings();
    
    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Delivery Note ${data.deliveryNoteNumber}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 12px;
      color: #333;
      line-height: 1.6;
    }
    .container {
      max-width: 700px;
      margin: 0 auto;
      padding: 40px;
    }
    .header {
      text-align: center;
      margin-bottom: 40px;
      padding-bottom: 20px;
      border-bottom: 3px solid #8b5cf6;
    }
    .company-name {
      font-size: 28px;
      font-weight: bold;
      color: #8b5cf6;
      margin-bottom: 8px;
    }
    .document-type {
      font-size: 20px;
      font-weight: bold;
      color: #8b5cf6;
      margin-bottom: 4px;
    }
    .delivery-number {
      font-size: 14px;
      color: #666;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 30px;
    }
    .info-section {
      background-color: #faf5ff;
      border: 1px solid #e9d5ff;
      border-radius: 8px;
      padding: 15px;
    }
    .section-title {
      font-size: 14px;
      font-weight: bold;
      color: #8b5cf6;
      margin-bottom: 10px;
    }
    .info-row {
      padding: 4px 0;
    }
    .info-label {
      font-weight: 600;
      color: #6b7280;
      font-size: 11px;
    }
    .info-value {
      color: #111827;
      font-size: 12px;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
      background-color: #8b5cf6;
      color: white;
    }
    .items-section {
      margin-bottom: 30px;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
    }
    .items-table th {
      background-color: #8b5cf6;
      color: white;
      padding: 12px;
      text-align: left;
      font-size: 11px;
      font-weight: 600;
    }
    .items-table td {
      padding: 10px 12px;
      border-bottom: 1px solid #e9d5ff;
    }
    .items-table tr:last-child td {
      border-bottom: none;
    }
    .item-name {
      font-weight: 600;
      color: #111827;
    }
    .item-description {
      font-size: 10px;
      color: #6b7280;
      margin-top: 2px;
    }
    .instructions-section {
      background-color: #fef3c7;
      border-left: 4px solid #f59e0b;
      padding: 15px;
      margin-bottom: 20px;
    }
    .instructions-title {
      font-weight: bold;
      color: #92400e;
      margin-bottom: 5px;
    }
    .instructions-content {
      color: #78350f;
      font-size: 11px;
    }
    .footer {
      text-align: center;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      font-size: 10px;
      color: #9ca3af;
    }
    .signature-section {
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px dashed #d1d5db;
    }
    .signature-box {
      display: inline-block;
      width: 200px;
      margin-right: 40px;
    }
    .signature-line {
      border-top: 1px solid #000;
      margin-top: 50px;
      margin-bottom: 5px;
    }
    .signature-label {
      font-size: 10px;
      color: #6b7280;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="company-name">${company.name}</div>
      <div class="document-type">DELIVERY NOTE</div>
      <div class="delivery-number">#${data.deliveryNoteNumber}</div>
    </div>

    <!-- Info Grid -->
    <div class="info-grid">
      <div class="info-section">
        <div class="section-title">Delivery Information</div>
        <div class="info-row">
          <div class="info-label">Date:</div>
          <div class="info-value">${this.formatDate(data.deliveryDate)}</div>
        </div>
        <div class="info-row">
          <div class="info-label">Status:</div>
          <div><span class="status-badge">${data.status}</span></div>
        </div>
        ${data.driverName ? `
          <div class="info-row">
            <div class="info-label">Driver:</div>
            <div class="info-value">${data.driverName}</div>
          </div>
        ` : ''}
        ${data.vehicleNumber ? `
          <div class="info-row">
            <div class="info-label">Vehicle:</div>
            <div class="info-value">${data.vehicleNumber}</div>
          </div>
        ` : ''}
      </div>

      <div class="info-section">
        <div class="section-title">Delivery Address</div>
        <div class="info-row">
          <div class="info-label">Customer:</div>
          <div class="info-value">${data.client.name}</div>
        </div>
        ${data.client.company ? `
          <div class="info-row">
            <div class="info-label">Company:</div>
            <div class="info-value">${data.client.company}</div>
          </div>
        ` : ''}
        ${data.client.phone ? `
          <div class="info-row">
            <div class="info-label">Phone:</div>
            <div class="info-value">${data.client.phone}</div>
          </div>
        ` : ''}
        ${data.client.deliveryAddress ? `
          <div class="info-row">
            <div class="info-label">Address:</div>
            <div class="info-value">${data.client.deliveryAddress}</div>
          </div>
        ` : ''}
      </div>
    </div>

    <!-- Special Instructions -->
    ${data.specialInstructions ? `
      <div class="instructions-section">
        <div class="instructions-title">⚠ Special Instructions</div>
        <div class="instructions-content">${data.specialInstructions}</div>
      </div>
    ` : ''}

    <!-- Items Table -->
    <div class="items-section">
      <div class="section-title">Items for Delivery</div>
      <table class="items-table">
        <thead>
          <tr>
            <th style="width: 50%">Item</th>
            <th style="width: 50%; text-align: center">Quantity</th>
          </tr>
        </thead>
        <tbody>
          ${data.items.map(item => `
            <tr>
              <td>
                <div class="item-name">${item.itemName}</div>
                ${item.description ? `<div class="item-description">${item.description}</div>` : ''}
              </td>
              <td style="text-align: center; font-weight: 600">${item.quantity}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>

    <!-- Notes -->
    ${data.notes ? `
      <div style="margin-bottom: 30px;">
        <div class="section-title">Additional Notes</div>
        <div style="font-size: 11px; color: #6b7280; line-height: 1.6;">${data.notes}</div>
      </div>
    ` : ''}

    <!-- Signature Section -->
    <div class="signature-section">
      <div class="signature-box">
        <div class="signature-line"></div>
        <div class="signature-label">Driver Signature</div>
      </div>
      <div class="signature-box">
        <div class="signature-line"></div>
        <div class="signature-label">Receiver Signature</div>
      </div>
    </div>

    <!-- Footer -->
    <div class="footer">
      This delivery note confirms the items listed above.<br>
      Please sign upon receipt and report any discrepancies immediately.<br>
      Generated on ${this.formatDate(new Date())}
    </div>
  </div>
</body>
</html>
    `;

    return this.generatePdfFromHtml(html);
  }

  /**
   * Generate Credit Note PDF
   */
  async generateCreditNotePDF(data: CreditNoteData, companySettings?: CompanySettings | null): Promise<Buffer> {
    const company = companySettings || this.getDefaultCompanySettings();
    
    const companyAddressLines = [];
    if (company.address) companyAddressLines.push(company.address);
    const cityStateLine = [company.city, company.state].filter(Boolean).join(', ');
    if (cityStateLine) companyAddressLines.push(cityStateLine);
    if (company.zipCode) companyAddressLines.push(company.zipCode);
    if (company.country) companyAddressLines.push(company.country);
    const companyAddress = companyAddressLines.join('<br>');

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Credit Note ${data.creditNoteNumber}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 12px;
      color: #333;
      line-height: 1.6;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
      padding: 30px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 40px;
      padding-bottom: 20px;
      border-bottom: 3px solid #dc2626;
    }
    .company-info {
      flex: 1;
    }
    .company-name {
      font-size: 28px;
      font-weight: bold;
      color: #dc2626;
      margin-bottom: 8px;
    }
    .document-type {
      font-size: 20px;
      font-weight: bold;
      text-align: right;
      color: #dc2626;
    }
    .document-info {
      text-align: right;
      font-size: 11px;
      color: #666;
    }
    .parties {
      display: flex;
      justify-content: space-between;
      margin-bottom: 30px;
    }
    .party-section {
      flex: 1;
      max-width: 45%;
    }
    .party-label {
      font-size: 11px;
      font-weight: bold;
      color: #666;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    .party-name {
      font-size: 14px;
      font-weight: bold;
      margin-bottom: 4px;
    }
    .party-details {
      font-size: 11px;
      color: #666;
    }
    .reason-section {
      background-color: #fef2f2;
      border-left: 4px solid #dc2626;
      padding: 15px;
      margin-bottom: 30px;
    }
    .reason-label {
      font-size: 11px;
      font-weight: bold;
      color: #991b1b;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .reason-content {
      font-size: 11px;
      color: #7f1d1d;
    }
    .items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    .items-table th {
      background-color: #f3f4f6;
      padding: 10px 8px;
      text-align: left;
      font-size: 11px;
      font-weight: 600;
      color: #374151;
      text-transform: uppercase;
      border-bottom: 2px solid #e5e7eb;
    }
    .items-table td {
      padding: 10px 8px;
      border-bottom: 1px solid #e5e7eb;
      font-size: 11px;
    }
    .items-table th.number,
    .items-table td.number {
      text-align: right;
      width: 80px;
    }
    .items-table th.quantity {
      width: 80px;
      text-align: right;
    }
    .item-name {
      font-weight: 600;
      color: #111827;
    }
    .item-description {
      font-size: 10px;
      color: #6b7280;
      margin-top: 2px;
    }
    .totals-section {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 30px;
    }
    .totals {
      width: 300px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      padding: 8px 12px;
      font-size: 11px;
    }
    .total-row.subtotal {
      border-top: 1px solid #e5e7eb;
    }
    .total-row.grand-total {
      background-color: #dc2626;
      color: white;
      font-size: 14px;
      font-weight: bold;
      margin-top: 4px;
    }
    .notes-section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 12px;
      font-weight: bold;
      color: #374151;
      margin-bottom: 8px;
    }
    .notes-content {
      font-size: 11px;
      color: #6b7280;
      line-height: 1.6;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 20px;
      border-top: 1px solid #e5e7eb;
      margin-top: 30px;
    }
    .status-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
    }
    .status-draft {
      background-color: #dbeafe;
      color: #1e40af;
    }
    .status-issued {
      background-color: #fef3c7;
      color: #92400e;
    }
    .status-applied {
      background-color: #d1fae5;
      color: #065f46;
    }
    .status-cancelled {
      background-color: #fee2e2;
      color: #991b1b;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="company-info">
        <div class="company-name">${company.name}</div>
        <div class="party-details">
          ${companyAddress ? `${companyAddress}<br>` : ''}
          ${company.email ? `Email: ${company.email}<br>` : ''}
          ${company.phone ? `Phone: ${company.phone}<br>` : ''}
          ${company.website ? `Web: ${company.website}<br>` : ''}
          ${company.taxId ? `Tax ID: ${company.taxId}` : ''}
        </div>
      </div>
      <div>
        <div class="document-type">CREDIT NOTE</div>
        <div class="document-info">
          <strong>#${data.creditNoteNumber}</strong><br>
          Date: ${this.formatDate(data.creditNoteDate)}
          ${data.reference ? `<br>Ref: ${data.reference}` : ''}
          <br><span class="status-badge status-${data.status}">${data.status.replace('_', ' ')}</span>
        </div>
      </div>
    </div>

    <!-- Bill To -->
    <div class="parties">
      <div class="party-section">
        <div class="party-label">Credited To</div>
        <div class="party-name">${data.client.name}</div>
        <div class="party-details">
          ${data.client.company ? `${data.client.company}<br>` : ''}
          ${data.client.email ? `${data.client.email}<br>` : ''}
          ${data.client.phone ? `${data.client.phone}<br>` : ''}
          ${data.client.billingAddress ? `${data.client.billingAddress}<br>` : ''}
          ${data.client.gstNumber ? `GST: ${data.client.gstNumber}` : ''}
        </div>
      </div>
    </div>

    <!-- Reason -->
    ${data.reason ? `
      <div class="reason-section">
        <div class="reason-label">Reason for Credit</div>
        <div class="reason-content">${data.reason}</div>
      </div>
    ` : ''}

    <!-- Line Items -->
    <table class="items-table">
      <thead>
        <tr>
          <th>Item</th>
          <th class="quantity">Qty</th>
          <th class="number">Rate</th>
          <th class="number">Discount</th>
          <th class="number">Tax</th>
          <th class="number">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${data.items.map(item => `
          <tr>
            <td>
              <div class="item-name">${item.itemName}</div>
              ${item.description ? `<div class="item-description">${item.description}</div>` : ''}
            </td>
            <td class="number">${item.quantity}</td>
            <td class="number">${this.formatCurrency(item.rate, data.currency)}</td>
            <td class="number">${this.formatCurrency(item.discount, data.currency)}</td>
            <td class="number">${item.taxRate}%</td>
            <td class="number">${this.formatCurrency(item.amount, data.currency)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <!-- Totals -->
    <div class="totals-section">
      <div class="totals">
        <div class="total-row subtotal">
          <span>Subtotal:</span>
          <span>${this.formatCurrency(data.subtotal, data.currency)}</span>
        </div>
        ${parseFloat(data.discount) > 0 ? `
          <div class="total-row">
            <span>Discount:</span>
            <span>-${this.formatCurrency(data.discount, data.currency)}</span>
          </div>
        ` : ''}
        ${parseFloat(data.taxAmount) > 0 ? `
          <div class="total-row">
            <span>Tax:</span>
            <span>${this.formatCurrency(data.taxAmount, data.currency)}</span>
          </div>
        ` : ''}
        <div class="total-row grand-total">
          <span>Credit Amount:</span>
          <span>${this.formatCurrency(data.total, data.currency)}</span>
        </div>
      </div>
    </div>

    <!-- Notes -->
    ${data.notes ? `
      <div class="notes-section">
        <div class="section-title">Notes</div>
        <div class="notes-content">${data.notes}</div>
      </div>
    ` : ''}

    <!-- Footer -->
    <div class="footer">
      <div>
        <div style="font-size: 10px; color: #9ca3af;">
          This credit note has been issued to your account.<br>
          Generated on ${this.formatDate(new Date())}
        </div>
      </div>
    </div>
  </div>
</body>
</html>
    `;

    return this.generatePdfFromHtml(html);
  }
}

// Singleton instance
export const pdfGenerator = new PdfGeneratorService();
