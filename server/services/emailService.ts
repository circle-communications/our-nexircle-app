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

// Helper function to create invitation email HTML
export function createInvitationEmailTemplate(options: {
  inviteeName: string;
  inviterName: string;
  role: string;
  invitationLink: string;
  companyName: string;
  expiresIn: string;
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
          line-height: 1.6;
          color: #333;
          max-width: 600px;
          margin: 0 auto;
          padding: 20px;
        }
        .header {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          padding: 30px;
          border-radius: 8px 8px 0 0;
          text-align: center;
        }
        .content {
          background: #f9fafb;
          padding: 30px;
          border: 1px solid #e5e7eb;
          border-top: none;
        }
        .button {
          display: inline-block;
          background: #667eea;
          color: white;
          padding: 12px 30px;
          text-decoration: none;
          border-radius: 6px;
          margin: 20px 0;
        }
        .footer {
          background: #f9fafb;
          padding: 20px 30px;
          border: 1px solid #e5e7eb;
          border-top: none;
          border-radius: 0 0 8px 8px;
          font-size: 14px;
          color: #6b7280;
          text-align: center;
        }
        .role-badge {
          display: inline-block;
          background: #e0e7ff;
          color: #4338ca;
          padding: 4px 12px;
          border-radius: 12px;
          font-weight: 600;
          font-size: 14px;
          margin: 10px 0;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <h1 style="margin: 0;">You're Invited!</h1>
        <p style="margin: 10px 0 0;">Join ${options.companyName} on SmartInvoice</p>
      </div>
      <div class="content">
        <p>Hi ${options.inviteeName},</p>
        <p>${options.inviterName} has invited you to join <strong>${options.companyName}</strong> on SmartInvoice.</p>
        <p>You've been assigned the role: <span class="role-badge">${options.role.charAt(0).toUpperCase() + options.role.slice(1)}</span></p>
        <p>Click the button below to accept your invitation and create your account:</p>
        <div style="text-align: center;">
          <a href="${options.invitationLink}" class="button">Accept Invitation</a>
        </div>
        <p style="margin-top: 20px; font-size: 14px; color: #6b7280;">
          This invitation will expire in ${options.expiresIn}. If you didn't expect this invitation, you can safely ignore this email.
        </p>
      </div>
      <div class="footer">
        <p>Powered by SmartInvoice</p>
        <p style="margin: 5px 0 0; font-size: 12px;">
          If the button doesn't work, copy and paste this link into your browser:<br>
          <a href="${options.invitationLink}" style="color: #667eea;">${options.invitationLink}</a>
        </p>
      </div>
    </body>
    </html>
  `;
}

// Helper function to send invitation email
/**
 * Create welcome email template for new tenant signups
 */
export function createWelcomeEmailTemplate(data: {
  adminName: string;
  companyName: string;
  subdomain: string;
  trialDays: number;
  loginUrl: string;
}): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #ffffff; padding: 40px 30px; border: 1px solid #e0e0e0; border-top: none; }
        .button { display: inline-block; background: #667eea; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
        .info-box { background: #f8f9fa; border-left: 4px solid #667eea; padding: 15px; margin: 20px 0; border-radius: 4px; }
        .feature-list { list-style: none; padding: 0; }
        .feature-list li { padding: 10px 0; padding-left: 30px; position: relative; }
        .feature-list li:before { content: "✓"; position: absolute; left: 0; color: #667eea; font-weight: bold; font-size: 18px; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1 style="margin: 0;">Welcome to SmartInvoice! 🎉</h1>
        </div>
        <div class="content">
          <p>Hi ${data.adminName},</p>
          
          <p>Congratulations! Your ${data.companyName} account has been successfully created.</p>
          
          <div class="info-box">
            <strong>Your ${data.trialDays}-Day Free Trial Has Started</strong><br>
            Full access to all features • No credit card required
          </div>
          
          <p><strong>Your Account Details:</strong></p>
          <ul>
            <li><strong>Company:</strong> ${data.companyName}</li>
            <li><strong>Subdomain:</strong> ${data.subdomain}.smartinvoice.app</li>
            <li><strong>Trial Period:</strong> ${data.trialDays} days</li>
          </ul>
          
          <div style="text-align: center; margin: 30px 0;">
            <a href="${data.loginUrl}" class="button">Access Your Dashboard →</a>
          </div>
          
          <h3>What You Can Do Now:</h3>
          <ul class="feature-list">
            <li>Create and send professional invoices</li>
            <li>Manage clients and track payments</li>
            <li>Generate estimates and proposals</li>
            <li>Track expenses and profitability</li>
            <li>Set up recurring billing</li>
            <li>Access detailed financial reports</li>
          </ul>
          
          <div class="info-box">
            <strong>💡 Quick Tip:</strong> Start by adding your first client and creating an invoice. Our dashboard will guide you through the process!
          </div>
          
          <p>If you have any questions or need assistance, our support team is here to help.</p>
          
          <p>Best regards,<br>
          <strong>The SmartInvoice Team</strong></p>
        </div>
        <div class="footer">
          <p>This email was sent to ${data.adminName} for ${data.companyName}</p>
          <p>© ${new Date().getFullYear()} SmartInvoice. All rights reserved.</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Send welcome email to new tenant admin
 */
export async function sendWelcomeEmail(
  storage: any,
  data: {
    adminEmail: string;
    adminName: string;
    companyName: string;
    subdomain: string;
    trialDays?: number;
  }
): Promise<EmailResult> {
  try {
    const emailIntegration = await getActiveEmailIntegration(storage);
    
    if (!emailIntegration) {
      console.log("⚠️  No email integration configured. Welcome email skipped.");
      console.log(`📧 Welcome email would have been sent to: ${data.adminEmail}`);
      return {
        success: false,
        error: "No email provider configured",
      };
    }

    const emailService = new EmailService(emailIntegration);
    const baseUrl = process.env.VITE_BASE_URL || "http://localhost:5000";
    const loginUrl = `${baseUrl}/login`;
    
    const html = createWelcomeEmailTemplate({
      adminName: data.adminName,
      companyName: data.companyName,
      subdomain: data.subdomain,
      trialDays: data.trialDays || 15,
      loginUrl,
    });

    const result = await emailService.send({
      to: data.adminEmail,
      subject: `Welcome to SmartInvoice - Your ${data.trialDays || 15}-Day Trial Starts Now!`,
      html,
    });

    if (result.success) {
      console.log(`✅ Welcome email sent to ${data.adminEmail}`);
    }

    return result;
  } catch (error) {
    console.error("Error sending welcome email:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function sendInvitationEmail(
  storage: any,
  invitation: {
    email: string;
    name: string;
    role: string;
    token: string;
  },
  options: {
    inviterName: string;
    companyName: string;
    baseUrl: string;
  }
): Promise<EmailResult> {
  try {
    const emailIntegration = await getActiveEmailIntegration(storage);
    
    if (!emailIntegration) {
      console.log("No email integration configured. Invitation link:");
      console.log(`${options.baseUrl}/accept-invitation/${invitation.token}`);
      return {
        success: false,
        error: "No email provider configured",
      };
    }

    const emailService = new EmailService(emailIntegration);
    const invitationLink = `${options.baseUrl}/accept-invitation/${invitation.token}`;
    
    const html = createInvitationEmailTemplate({
      inviteeName: invitation.name,
      inviterName: options.inviterName,
      role: invitation.role,
      invitationLink,
      companyName: options.companyName,
      expiresIn: "7 days",
    });

    return await emailService.send({
      to: invitation.email,
      subject: `You're invited to join ${options.companyName} on SmartInvoice`,
      html,
    });
  } catch (error) {
    console.error("Error sending invitation email:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
