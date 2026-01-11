import { storage } from "../storage";
import { EmailService, getActiveEmailIntegration } from "./emailService";

export class SubscriptionMonitorService {
  private intervalId: NodeJS.Timeout | null = null;
  private checkIntervalMs: number;

  constructor(checkIntervalHours: number = 24) {
    this.checkIntervalMs = checkIntervalHours * 60 * 60 * 1000;
  }

  start() {
    if (this.intervalId) {
      console.log("⚠️  Subscription monitor already running");
      return;
    }

    console.log(`🔄 Starting subscription monitor (checking every ${this.checkIntervalMs / 1000 / 60 / 60} hours)`);
    
    this.checkSubscriptions();
    
    this.intervalId = setInterval(() => {
      this.checkSubscriptions();
    }, this.checkIntervalMs);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log("⏹️  Subscription monitor stopped");
    }
  }

  private async checkSubscriptions() {
    try {
      console.log(`\n📊 [${new Date().toISOString()}] Checking subscription status...`);
      
      const allTenants = await storage.getAllTenants();
      const now = new Date();
      
      let expiringCount = 0;
      let expiredCount = 0;
      
      for (const tenant of allTenants) {
        if (tenant.status !== "active" || !tenant.subscriptionEndsAt) {
          continue;
        }

        const subscriptionEnd = new Date(tenant.subscriptionEndsAt);
        const daysRemaining = Math.ceil((subscriptionEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysRemaining <= 0) {
          await this.handleExpiredSubscription(tenant);
          expiredCount++;
        }
        else if (daysRemaining === 1) {
          await this.sendSubscriptionExpiringEmail(tenant, daysRemaining);
          expiringCount++;
        }
        else if (daysRemaining === 3) {
          await this.sendSubscriptionExpiringEmail(tenant, daysRemaining);
          expiringCount++;
        }
        else if (daysRemaining === 7) {
          await this.sendSubscriptionExpiringEmail(tenant, daysRemaining);
          expiringCount++;
        }
      }

      console.log(`✅ Subscription check complete: ${expiringCount} expiring soon, ${expiredCount} expired`);
      
    } catch (error) {
      console.error("❌ Error checking subscriptions:", error);
    }
  }

  private async handleExpiredSubscription(tenant: any) {
    try {
      console.log(`⏰ Subscription expired for tenant: ${tenant.name} (${tenant.subdomain})`);
      
      await storage.suspendTenant(tenant.id, "Subscription expired");
      await this.sendSubscriptionExpiredEmail(tenant);
      
      console.log(`✓ Suspended tenant ${tenant.subdomain} - subscription expired`);
    } catch (error) {
      console.error(`Failed to handle expired subscription for ${tenant.subdomain}:`, error);
    }
  }

  private async sendSubscriptionExpiringEmail(tenant: any, daysRemaining: number) {
    try {
      // Create in-app notification
      await storage.createTenantNotification({
        tenantId: tenant.id,
        title: "Subscription Expiring Soon",
        message: `Your subscription expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}. Renew now to avoid service interruption.`,
        type: "warning",
        actionUrl: "/settings/billing",
        actionLabel: "Renew Now",
        isRead: false
      });
      console.log(`✓ Created subscription expiring in-app notification for ${tenant.name}`);

      // Send email
      const emailIntegration = await getActiveEmailIntegration(storage);
      
      if (!emailIntegration) {
        console.log(`⚠️  No email integration configured. Subscription expiring email skipped for: ${tenant.email}`);
        return;
      }

      const emailService = new EmailService(emailIntegration);
      const html = this.createSubscriptionExpiringEmailTemplate({
        companyName: tenant.name,
        daysRemaining,
        renewUrl: `${process.env.VITE_BASE_URL || "http://localhost:5000"}/settings/billing`,
      });

      console.log(`📧 Sending ${daysRemaining}-day subscription reminder to ${tenant.email}`);
      
      const result = await emailService.send({
        to: tenant.billingEmail || tenant.email,
        subject: `Your ${tenant.name} subscription expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}`,
        html,
      });

      if (result.success) {
        console.log(`✅ Subscription expiring email sent to ${tenant.email}`);
      } else {
        console.error(`❌ Failed to send subscription expiring email: ${result.error}`);
      }
      
    } catch (error) {
      console.error(`Failed to send subscription expiring notification to ${tenant.email}:`, error);
    }
  }

  private async sendSubscriptionExpiredEmail(tenant: any) {
    try {
      // Create in-app notification
      await storage.createTenantNotification({
        tenantId: tenant.id,
        title: "Subscription Expired",
        message: "Your subscription has expired. Renew now to restore access to your account.",
        type: "critical",
        actionUrl: "/settings/billing",
        actionLabel: "Renew Subscription",
        isRead: false
      });
      console.log(`✓ Created subscription expired in-app notification for ${tenant.name}`);

      // Send email
      const emailIntegration = await getActiveEmailIntegration(storage);
      
      if (!emailIntegration) {
        console.log(`⚠️  No email integration configured. Subscription expired email skipped for: ${tenant.email}`);
        return;
      }

      const emailService = new EmailService(emailIntegration);
      const html = this.createSubscriptionExpiredEmailTemplate({
        companyName: tenant.name,
        renewUrl: `${process.env.VITE_BASE_URL || "http://localhost:5000"}/settings/billing`,
      });

      console.log(`📧 Sending subscription expiration notice to ${tenant.email}`);
      
      const result = await emailService.send({
        to: tenant.billingEmail || tenant.email,
        subject: `Your ${tenant.name} subscription has expired - Renew to continue`,
        html,
      });

      if (result.success) {
        console.log(`✅ Subscription expired email sent to ${tenant.email}`);
      } else {
        console.error(`❌ Failed to send subscription expired email: ${result.error}`);
      }
      
    } catch (error) {
      console.error(`Failed to send subscription expired notification to ${tenant.email}:`, error);
    }
  }

  private createSubscriptionExpiringEmailTemplate(data: {
    companyName: string;
    daysRemaining: number;
    renewUrl: string;
  }): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #f59e0b 0%, #dc2626 100%); color: white; padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #ffffff; padding: 40px 30px; border: 1px solid #e0e0e0; border-top: none; }
          .button { display: inline-block; background: #667eea; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
          .warning-box { background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0;">Subscription Renewal Reminder</h1>
          </div>
          <div class="content">
            <p>Hi there,</p>
            
            <div class="warning-box">
              <strong>Your ${data.companyName} subscription expires in ${data.daysRemaining} day${data.daysRemaining > 1 ? 's' : ''}</strong>
            </div>
            
            <p>We want to make sure you don't experience any service interruption. Your subscription is coming up for renewal soon.</p>
            
            <p><strong>What happens if you don't renew?</strong></p>
            <ul>
              <li>Your account will be temporarily suspended</li>
              <li>You won't be able to create new invoices or access your data</li>
              <li>Your data will remain safe and can be restored upon renewal</li>
            </ul>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${data.renewUrl}" class="button">Renew Subscription</a>
            </div>
            
            <p>If your payment method is up to date, your subscription will renew automatically. If you have any questions, please reach out to our support team.</p>
            
            <p>Best regards,<br>
            <strong>The Nexircle Team</strong></p>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Nexircle. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  private createSubscriptionExpiredEmailTemplate(data: {
    companyName: string;
    renewUrl: string;
  }): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #dc2626 0%, #991b1b 100%); color: white; padding: 40px 20px; text-align: center; border-radius: 8px 8px 0 0; }
          .content { background: #ffffff; padding: 40px 30px; border: 1px solid #e0e0e0; border-top: none; }
          .button { display: inline-block; background: #667eea; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 20px 0; }
          .alert-box { background: #fee2e2; border-left: 4px solid #dc2626; padding: 15px; margin: 20px 0; border-radius: 4px; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0;">Subscription Expired</h1>
          </div>
          <div class="content">
            <p>Hi there,</p>
            
            <div class="alert-box">
              <strong>Your ${data.companyName} subscription has expired</strong><br>
              Your account has been temporarily suspended
            </div>
            
            <p>We noticed that your subscription has expired and your account has been suspended.</p>
            
            <p><strong>Don't worry - your data is safe!</strong></p>
            <ul>
              <li>All your invoices, clients, and records are preserved</li>
              <li>Renew anytime to instantly restore access</li>
              <li>No setup required - pick up right where you left off</li>
            </ul>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${data.renewUrl}" class="button">Renew & Reactivate</a>
            </div>
            
            <p>If you need assistance or have questions about your account, our support team is here to help.</p>
            
            <p>Best regards,<br>
            <strong>The Nexircle Team</strong></p>
          </div>
          <div class="footer">
            <p>&copy; ${new Date().getFullYear()} Nexircle. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}

export const subscriptionMonitor = new SubscriptionMonitorService(24);
