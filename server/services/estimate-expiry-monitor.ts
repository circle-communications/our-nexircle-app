import { storage } from "../storage";
import { EmailService, getActiveEmailIntegration } from "./emailService";

export class EstimateExpiryMonitorService {
  private intervalId: NodeJS.Timeout | null = null;
  private checkIntervalMs: number;

  constructor(checkIntervalHours: number = 24) {
    this.checkIntervalMs = checkIntervalHours * 60 * 60 * 1000;
  }

  start() {
    if (this.intervalId) {
      console.log("⚠️  Estimate expiry monitor already running");
      return;
    }

    console.log(`🔄 Starting estimate expiry monitor (checking every ${this.checkIntervalMs / 1000 / 60 / 60} hours)`);
    
    this.checkExpiringEstimates();
    
    this.intervalId = setInterval(() => {
      this.checkExpiringEstimates();
    }, this.checkIntervalMs);
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      console.log("⏹️  Estimate expiry monitor stopped");
    }
  }

  private async checkExpiringEstimates() {
    try {
      console.log(`\n📊 [${new Date().toISOString()}] Checking estimate expiry status...`);
      
      const allTenants = await storage.getAllTenants();
      let totalNotifications = 0;
      
      for (const tenant of allTenants) {
        if (tenant.status === "suspended") continue;
        
        try {
          const ctx = { tenantId: tenant.id };
          const settings = await storage.getEstimateExpirySettings(ctx);
          
          if (!settings || !settings.enabled) continue;
          
          const daysBeforeExpiry = settings.daysBeforeExpiry || 3;
          const expiringEstimates = await storage.getExpiringEstimates(ctx, daysBeforeExpiry);
          
          for (const estimate of expiringEstimates) {
            await this.sendExpiryNotification(ctx, estimate, settings, tenant);
            totalNotifications++;
          }
        } catch (error) {
          console.error(`Error processing tenant ${tenant.subdomain}:`, error);
        }
      }

      console.log(`✅ Estimate expiry check complete: ${totalNotifications} notifications sent`);
      
    } catch (error) {
      console.error("❌ Error checking estimate expiry:", error);
    }
  }

  private async sendExpiryNotification(ctx: any, estimate: any, settings: any, tenant: any) {
    try {
      const client = await storage.getClient(ctx, estimate.clientId);
      if (!client) return;
      
      const companySettings = await storage.getCompanySettings(ctx);
      const emailIntegration = await getActiveEmailIntegration(ctx);
      
      if (!emailIntegration) {
        console.log(`⚠️ No active email integration for tenant ${tenant.subdomain}`);
        return;
      }
      
      const validUntil = new Date(estimate.validUntil);
      const daysRemaining = Math.ceil((validUntil.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      
      const emailService = new EmailService({
        provider: emailIntegration.provider,
        apiKey: emailIntegration.credentials?.apiKey,
        fromEmail: emailIntegration.settings?.senderEmail || companySettings?.email || "noreply@example.com",
        fromName: emailIntegration.settings?.senderName || companySettings?.name || "Nexircle",
      });
      
      if (settings.sendToClient && client.email) {
        const clientSubject = settings.emailSubject || "Your estimate is expiring soon";
        const clientBody = this.generateClientEmailBody(estimate, client, daysRemaining, companySettings);
        
        try {
          await emailService.send({
            to: client.email,
            subject: clientSubject,
            html: clientBody,
          });
          
          await storage.createEstimateExpiryNotification(ctx, {
            tenantId: ctx.tenantId,
            estimateId: estimate.id,
            notificationType: "expiry_warning",
            recipientEmail: client.email,
            recipientType: "client",
            status: "sent",
          });
          
          console.log(`✓ Sent expiry notification for estimate ${estimate.estimateNumber} to client ${client.email}`);
        } catch (err) {
          console.error(`Failed to send client notification:`, err);
        }
      }
      
      if (settings.sendToOwner && companySettings?.email) {
        const ownerSubject = `Estimate ${estimate.estimateNumber} expires in ${daysRemaining} day(s)`;
        const ownerBody = this.generateOwnerEmailBody(estimate, client, daysRemaining);
        
        try {
          await emailService.send({
            to: companySettings.email,
            subject: ownerSubject,
            html: ownerBody,
          });
          
          await storage.createEstimateExpiryNotification(ctx, {
            tenantId: ctx.tenantId,
            estimateId: estimate.id,
            notificationType: "expiry_warning",
            recipientEmail: companySettings.email,
            recipientType: "owner",
            status: "sent",
          });
          
          console.log(`✓ Sent expiry notification for estimate ${estimate.estimateNumber} to owner`);
        } catch (err) {
          console.error(`Failed to send owner notification:`, err);
        }
      }
      
      await storage.markEstimateExpiryNotificationSent(ctx, estimate.id);
      
    } catch (error) {
      console.error(`Error sending expiry notification for estimate ${estimate.id}:`, error);
    }
  }

  private generateClientEmailBody(estimate: any, client: any, daysRemaining: number, companySettings: any): string {
    const validUntil = new Date(estimate.validUntil).toLocaleDateString();
    const companyName = companySettings?.name || "Our Company";
    
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
    .highlight { background: #fff3cd; padding: 15px; border-radius: 8px; border-left: 4px solid #ffc107; margin: 20px 0; }
    .btn { display: inline-block; padding: 12px 24px; background: #007bff; color: white; text-decoration: none; border-radius: 6px; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2>Estimate Expiring Soon</h2>
    </div>
    
    <p>Dear ${client.name},</p>
    
    <div class="highlight">
      <strong>Your estimate #${estimate.estimateNumber} is expiring in ${daysRemaining} day(s).</strong>
      <br>Valid until: ${validUntil}
    </div>
    
    <p>Estimate Details:</p>
    <ul>
      <li>Estimate Number: ${estimate.estimateNumber}</li>
      <li>Total Amount: ${estimate.currency} ${parseFloat(estimate.total).toFixed(2)}</li>
      <li>Expiry Date: ${validUntil}</li>
    </ul>
    
    <p>If you would like to proceed with this estimate, please accept it before the expiry date to lock in the current pricing.</p>
    
    <p>If you have any questions or need more time to decide, please contact us.</p>
    
    <p>Best regards,<br>${companyName}</p>
    
    <div class="footer">
      This is an automated notification regarding your pending estimate.
    </div>
  </div>
</body>
</html>`;
  }

  private generateOwnerEmailBody(estimate: any, client: any, daysRemaining: number): string {
    const validUntil = new Date(estimate.validUntil).toLocaleDateString();
    
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #f8f9fa; padding: 20px; border-radius: 8px; margin-bottom: 20px; }
    .warning { background: #fff3cd; padding: 15px; border-radius: 8px; border-left: 4px solid #ffc107; margin: 20px 0; }
    .details { background: #f8f9fa; padding: 15px; border-radius: 8px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2>Estimate Expiry Reminder</h2>
    </div>
    
    <div class="warning">
      <strong>Estimate #${estimate.estimateNumber} expires in ${daysRemaining} day(s)</strong>
    </div>
    
    <div class="details">
      <p><strong>Client:</strong> ${client?.name || "Unknown"}</p>
      <p><strong>Email:</strong> ${client?.email || "N/A"}</p>
      <p><strong>Amount:</strong> ${estimate.currency} ${parseFloat(estimate.total).toFixed(2)}</p>
      <p><strong>Expiry Date:</strong> ${validUntil}</p>
      <p><strong>Status:</strong> ${estimate.status}</p>
    </div>
    
    <p>Consider following up with the client to close this estimate before it expires.</p>
  </div>
</body>
</html>`;
  }
}

export const estimateExpiryMonitor = new EstimateExpiryMonitorService();
