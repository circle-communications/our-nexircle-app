import { storage } from "../storage";
import { EmailService, getActiveEmailIntegration } from "./emailService";

/**
 * Background job service for monitoring trial periods and sending notifications
 */
export class TrialMonitorService {
  private intervalId: NodeJS.Timeout | null = null;
  private checkIntervalMs: number;

  constructor(checkIntervalHours: number = 24) {
    // Default: check every 24 hours
    this.checkIntervalMs = checkIntervalHours * 60 * 60 * 1000;
  }

  /**
   * Start the background monitoring job
   */
  start() {
    if (this.intervalId) {
      console.log("⚠️  Trial monitor already running");
      return;
    }

    console.log(`🔄 Starting trial monitor (checking every ${this.checkIntervalMs / 1000 / 60 / 60} hours)`);
    
    // Run immediately on start
    this.checkTrials();
    
    // Then run on interval
    this.intervalId = setInterval(() => {
      this.checkTrials();
    }, this.checkIntervalMs);
  }

  /**
   * Stop the background monitoring job
   */
  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log("⏹️  Trial monitor stopped");
    }
  }

  /**
   * Main monitoring logic - check all trials and send notifications
   */
  private async checkTrials() {
    try {
      console.log(`\n📊 [${new Date().toISOString()}] Checking trial status...`);
      
      const allTenants = await storage.getAllTenants();
      const now = new Date();
      
      let expiringCount = 0;
      let expiredCount = 0;
      
      for (const tenant of allTenants) {
        if (tenant.status !== "trial" || !tenant.trialEndsAt) {
          continue;
        }

        const trialEnd = new Date(tenant.trialEndsAt);
        const daysRemaining = Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        
        // Trial has expired
        if (daysRemaining <= 0) {
          await this.handleExpiredTrial(tenant);
          expiredCount++;
        }
        // Trial expiring in 3 days
        else if (daysRemaining === 3) {
          await this.sendTrialExpiringEmail(tenant, daysRemaining);
          expiringCount++;
        }
        // Trial expiring in 7 days
        else if (daysRemaining === 7) {
          await this.sendTrialExpiringEmail(tenant, daysRemaining);
          expiringCount++;
        }
      }

      console.log(`✅ Trial check complete: ${expiringCount} expiring soon, ${expiredCount} expired`);
      
    } catch (error) {
      console.error("❌ Error checking trials:", error);
    }
  }

  /**
   * Handle expired trial - suspend tenant
   */
  private async handleExpiredTrial(tenant: any) {
    try {
      console.log(`⏰ Trial expired for tenant: ${tenant.name} (${tenant.subdomain})`);
      
      // Suspend tenant
      await storage.suspendTenant(tenant.id, "Trial period expired");
      
      // Send expiration email
      await this.sendTrialExpiredEmail(tenant);
      
      console.log(`✓ Suspended tenant ${tenant.subdomain} - trial expired`);
    } catch (error) {
      console.error(`Failed to handle expired trial for ${tenant.subdomain}:`, error);
    }
  }

  /**
   * Send trial expiring reminder email AND in-app notification
   */
  private async sendTrialExpiringEmail(tenant: any, daysRemaining: number) {
    try {
      // Create in-app notification
      await storage.createTenantNotification({
        tenantId: tenant.id,
        title: "Trial Ending Soon",
        message: `Your trial expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}. Upgrade now to keep using all features.`,
        type: "warning",
        actionUrl: "/settings/billing",
        actionLabel: "Upgrade Now",
        isRead: false
      });
      console.log(`✓ Created trial expiring in-app notification for ${tenant.name}`);

      // Send email
      const emailIntegration = await getActiveEmailIntegration(storage);
      
      if (!emailIntegration) {
        console.log(`⚠️  No email integration configured. Trial expiring email skipped for: ${tenant.email}`);
        return;
      }

      const emailService = new EmailService(emailIntegration);
      const html = this.createTrialExpiringEmailTemplate({
        companyName: tenant.name,
        daysRemaining,
        upgradeUrl: `${process.env.VITE_BASE_URL || "http://localhost:5000"}/settings/billing`,
      });

      console.log(`📧 Sending ${daysRemaining}-day reminder to ${tenant.email}`);
      
      const result = await emailService.send({
        to: tenant.email,
        subject: `Your ${tenant.name} trial expires in ${daysRemaining} days`,
        html,
      });

      if (result.success) {
        console.log(`✅ Trial expiring email sent to ${tenant.email}`);
      } else {
        console.error(`❌ Failed to send trial expiring email: ${result.error}`);
      }
      
    } catch (error) {
      console.error(`Failed to send trial expiring notification to ${tenant.email}:`, error);
    }
  }

  /**
   * Send trial expired notification email AND in-app notification
   */
  private async sendTrialExpiredEmail(tenant: any) {
    try {
      // Create in-app notification
      await storage.createTenantNotification({
        tenantId: tenant.id,
        title: "Trial Expired",
        message: "Your trial period has ended. Subscribe now to continue using Nexircle.",
        type: "critical",
        actionUrl: "/settings/billing",
        actionLabel: "Subscribe Now",
        isRead: false
      });
      console.log(`✓ Created trial expired in-app notification for ${tenant.name}`);

      // Send email
      const emailIntegration = await getActiveEmailIntegration(storage);
      
      if (!emailIntegration) {
        console.log(`⚠️  No email integration configured. Trial expired email skipped for: ${tenant.email}`);
        return;
      }

      const emailService = new EmailService(emailIntegration);
      const html = this.createTrialExpiredEmailTemplate({
        companyName: tenant.name,
        upgradeUrl: `${process.env.VITE_BASE_URL || "http://localhost:5000"}/settings/billing`,
      });

      console.log(`📧 Sending expiration notice to ${tenant.email}`);
      
      const result = await emailService.send({
        to: tenant.email,
        subject: `Your ${tenant.name} trial has ended - Reactivate your account`,
        html,
      });

      if (result.success) {
        console.log(`✅ Trial expired email sent to ${tenant.email}`);
      } else {
        console.error(`❌ Failed to send trial expired email: ${result.error}`);
      }
      
    } catch (error) {
      console.error(`Failed to send trial expired notification to ${tenant.email}:`, error);
    }
  }

  /**
   * Create HTML template for trial expiring email
   */
  private createTrialExpiringEmailTemplate(data: {
    companyName: string;
    daysRemaining: number;
    upgradeUrl: string;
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
            <h1 style="margin: 0;">⏰ Your Trial is Ending Soon</h1>
          </div>
          <div class="content">
            <p>Hi there,</p>
            
            <div class="warning-box">
              <strong>Your ${data.companyName} trial expires in ${data.daysRemaining} days</strong>
            </div>
            
            <p>We hope you've been enjoying Nexircle! Your ${data.daysRemaining}-day trial is coming to an end.</p>
            
            <p>To continue using all the features you love, please upgrade to a paid plan.</p>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${data.upgradeUrl}" class="button">Upgrade Now →</a>
            </div>
            
            <p>If you have any questions about our plans or need help choosing the right one for your business, we're here to assist!</p>
            
            <p>Best regards,<br>
            <strong>The Nexircle Team</strong></p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Nexircle. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Create HTML template for trial expired email
   */
  private createTrialExpiredEmailTemplate(data: {
    companyName: string;
    upgradeUrl: string;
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
            <h1 style="margin: 0;">Your Trial Has Ended</h1>
          </div>
          <div class="content">
            <p>Hi there,</p>
            
            <div class="alert-box">
              <strong>Your ${data.companyName} trial period has ended</strong><br>
              Your account has been temporarily suspended
            </div>
            
            <p>We hope you enjoyed exploring Nexircle! Your trial has now concluded and your account has been suspended.</p>
            
            <p><strong>To reactivate your account and continue where you left off:</strong></p>
            <ul>
              <li>All your data is safely preserved</li>
              <li>Simply upgrade to a paid plan</li>
              <li>Instant reactivation - no setup required</li>
            </ul>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${data.upgradeUrl}" class="button">Reactivate Account →</a>
            </div>
            
            <p>Need help or have questions? Our support team is ready to assist you!</p>
            
            <p>Best regards,<br>
            <strong>The Nexircle Team</strong></p>
          </div>
          <div class="footer">
            <p>© ${new Date().getFullYear()} Nexircle. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}

// Export singleton instance
export const trialMonitor = new TrialMonitorService(24); // Check every 24 hours
