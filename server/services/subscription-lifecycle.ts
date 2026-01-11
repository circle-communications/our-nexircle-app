import { storage } from "../storage";
import { InsertSubscriptionEvent, InsertTenantNotification, Tenant } from "@shared/schema";
import { EmailService, getActiveEmailIntegration } from "./emailService";

export type SubscriptionStatus = 
  | "trial" 
  | "active" 
  | "grace_period" 
  | "past_due" 
  | "suspended" 
  | "cancelled" 
  | "expired" 
  | "blocked";

const STATUS_TRANSITIONS: Record<SubscriptionStatus, SubscriptionStatus[]> = {
  trial: ["active", "expired", "suspended", "blocked"],
  active: ["past_due", "grace_period", "cancelled", "suspended", "blocked"],
  grace_period: ["active", "past_due", "suspended", "cancelled", "blocked"],
  past_due: ["active", "suspended", "blocked"],
  suspended: ["active", "blocked"],
  cancelled: ["active", "blocked"],
  expired: ["active", "blocked"],
  blocked: []
};

export interface StatusRestrictions {
  canLogin: boolean;
  canAccessApp: boolean;
  canAccessDashboard: boolean;
  canAccessDashboardReadOnly: boolean;
  canAccessBilling: boolean;
  canCreateInvoices: boolean;
  canCreateEstimates: boolean;
  canCreateClients: boolean;
  canCreateCRMLeads: boolean;
  canUpdateRecords: boolean;
  canManageTeam: boolean;
  canUseAPI: boolean;
  canUseIntegrations: boolean;
  canUseAutomations: boolean;
  canUseWebhooks: boolean;
  canRunBackgroundJobs: boolean;
  canExportData: boolean;
  showWarningBanner: boolean;
  showPersistentAlert: boolean;
  showAdminBlockMessage: boolean;
  showReactivateCTA: boolean;
  redirectToBilling: boolean;
  bannerMessage?: string;
  alertMessage?: string;
}

const STATUS_RESTRICTIONS: Record<SubscriptionStatus, StatusRestrictions> = {
  trial: {
    canLogin: true,
    canAccessApp: true,
    canAccessDashboard: true,
    canAccessDashboardReadOnly: false,
    canAccessBilling: true,
    canCreateInvoices: true,
    canCreateEstimates: true,
    canCreateClients: true,
    canCreateCRMLeads: true,
    canUpdateRecords: true,
    canManageTeam: true,
    canUseAPI: false,
    canUseIntegrations: false,
    canUseAutomations: true,
    canUseWebhooks: false,
    canRunBackgroundJobs: true,
    canExportData: true,
    showWarningBanner: false,
    showPersistentAlert: false,
    showAdminBlockMessage: false,
    showReactivateCTA: false,
    redirectToBilling: false
  },
  active: {
    canLogin: true,
    canAccessApp: true,
    canAccessDashboard: true,
    canAccessDashboardReadOnly: false,
    canAccessBilling: true,
    canCreateInvoices: true,
    canCreateEstimates: true,
    canCreateClients: true,
    canCreateCRMLeads: true,
    canUpdateRecords: true,
    canManageTeam: true,
    canUseAPI: true,
    canUseIntegrations: true,
    canUseAutomations: true,
    canUseWebhooks: true,
    canRunBackgroundJobs: true,
    canExportData: true,
    showWarningBanner: false,
    showPersistentAlert: false,
    showAdminBlockMessage: false,
    showReactivateCTA: false,
    redirectToBilling: false
  },
  grace_period: {
    canLogin: true,
    canAccessApp: true,
    canAccessDashboard: true,
    canAccessDashboardReadOnly: true,
    canAccessBilling: true,
    canCreateInvoices: false,
    canCreateEstimates: false,
    canCreateClients: false,
    canCreateCRMLeads: false,
    canUpdateRecords: false,
    canManageTeam: false,
    canUseAPI: false,
    canUseIntegrations: false,
    canUseAutomations: false,
    canUseWebhooks: false,
    canRunBackgroundJobs: false,
    canExportData: true,
    showWarningBanner: true,
    showPersistentAlert: false,
    showAdminBlockMessage: false,
    showReactivateCTA: false,
    redirectToBilling: false,
    bannerMessage: "Payment failed. Please update your payment method within 3 days to avoid service interruption."
  },
  past_due: {
    canLogin: true,
    canAccessApp: true,
    canAccessDashboard: true,
    canAccessDashboardReadOnly: true,
    canAccessBilling: true,
    canCreateInvoices: false,
    canCreateEstimates: false,
    canCreateClients: false,
    canCreateCRMLeads: false,
    canUpdateRecords: false,
    canManageTeam: false,
    canUseAPI: false,
    canUseIntegrations: false,
    canUseAutomations: false,
    canUseWebhooks: false,
    canRunBackgroundJobs: false,
    canExportData: true,
    showWarningBanner: false,
    showPersistentAlert: true,
    showAdminBlockMessage: false,
    showReactivateCTA: false,
    redirectToBilling: false,
    alertMessage: "Your account is past due. Update payment immediately to restore full access."
  },
  suspended: {
    canLogin: true,
    canAccessApp: false,
    canAccessDashboard: false,
    canAccessDashboardReadOnly: false,
    canAccessBilling: true,
    canCreateInvoices: false,
    canCreateEstimates: false,
    canCreateClients: false,
    canCreateCRMLeads: false,
    canUpdateRecords: false,
    canManageTeam: false,
    canUseAPI: false,
    canUseIntegrations: false,
    canUseAutomations: false,
    canUseWebhooks: false,
    canRunBackgroundJobs: false,
    canExportData: false,
    showWarningBanner: false,
    showPersistentAlert: true,
    showAdminBlockMessage: false,
    showReactivateCTA: false,
    redirectToBilling: true,
    alertMessage: "Your account has been suspended due to non-payment. Please update your payment to restore access."
  },
  cancelled: {
    canLogin: true,
    canAccessApp: true,
    canAccessDashboard: true,
    canAccessDashboardReadOnly: true,
    canAccessBilling: true,
    canCreateInvoices: false,
    canCreateEstimates: false,
    canCreateClients: false,
    canCreateCRMLeads: false,
    canUpdateRecords: false,
    canManageTeam: false,
    canUseAPI: false,
    canUseIntegrations: false,
    canUseAutomations: false,
    canUseWebhooks: false,
    canRunBackgroundJobs: false,
    canExportData: true,
    showWarningBanner: true,
    showPersistentAlert: false,
    showAdminBlockMessage: false,
    showReactivateCTA: true,
    redirectToBilling: false,
    bannerMessage: "Your subscription has been cancelled. Your data is retained. Click Reactivate to restore full access."
  },
  expired: {
    canLogin: true,
    canAccessApp: false,
    canAccessDashboard: false,
    canAccessDashboardReadOnly: false,
    canAccessBilling: true,
    canCreateInvoices: false,
    canCreateEstimates: false,
    canCreateClients: false,
    canCreateCRMLeads: false,
    canUpdateRecords: false,
    canManageTeam: false,
    canUseAPI: false,
    canUseIntegrations: false,
    canUseAutomations: false,
    canUseWebhooks: false,
    canRunBackgroundJobs: false,
    canExportData: false,
    showWarningBanner: false,
    showPersistentAlert: true,
    showAdminBlockMessage: false,
    showReactivateCTA: true,
    redirectToBilling: true,
    alertMessage: "Your account has expired. Please subscribe to regain access."
  },
  blocked: {
    canLogin: true,
    canAccessApp: false,
    canAccessDashboard: false,
    canAccessDashboardReadOnly: false,
    canAccessBilling: false,
    canCreateInvoices: false,
    canCreateEstimates: false,
    canCreateClients: false,
    canCreateCRMLeads: false,
    canUpdateRecords: false,
    canManageTeam: false,
    canUseAPI: false,
    canUseIntegrations: false,
    canUseAutomations: false,
    canUseWebhooks: false,
    canRunBackgroundJobs: false,
    canExportData: false,
    showWarningBanner: false,
    showPersistentAlert: false,
    showAdminBlockMessage: true,
    showReactivateCTA: false,
    redirectToBilling: false,
    alertMessage: "Your account has been blocked by an administrator. Please contact support."
  }
};

export class SubscriptionLifecycleService {
  
  getStatusRestrictions(status: SubscriptionStatus) {
    return STATUS_RESTRICTIONS[status] || STATUS_RESTRICTIONS.active;
  }
  
  canTransition(fromStatus: SubscriptionStatus, toStatus: SubscriptionStatus): boolean {
    const allowedTransitions = STATUS_TRANSITIONS[fromStatus] || [];
    return allowedTransitions.includes(toStatus);
  }
  
  async transitionStatus(
    tenantId: string,
    newStatus: SubscriptionStatus,
    triggeredBy: "system" | "admin" | "user" = "system",
    userId?: string,
    reason?: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const tenant = await storage.getTenant(tenantId);
      if (!tenant) {
        return { success: false, error: "Tenant not found" };
      }
      
      const currentStatus = tenant.status as SubscriptionStatus;
      
      if (!this.canTransition(currentStatus, newStatus)) {
        return { 
          success: false, 
          error: `Cannot transition from ${currentStatus} to ${newStatus}` 
        };
      }
      
      await storage.updateTenant(tenantId, { status: newStatus as any });
      
      // Ensure subscription record exists and update its status
      const subscription = await storage.getTenantSubscription(tenantId);
      if (subscription) {
        await storage.updateTenantSubscriptionStatus(tenantId, newStatus);
      } else {
        // Create subscription record if it doesn't exist
        await storage.createTenantSubscription({
          tenantId,
          status: newStatus as any,
          billingInterval: "month"
        });
      }
      
      const eventType = this.getEventTypeForTransition(currentStatus, newStatus);
      await this.logSubscriptionEvent({
        tenantId,
        eventType,
        oldStatus: currentStatus,
        newStatus: newStatus,
        triggeredBy,
        userId,
        metadata: reason ? JSON.stringify({ reason }) : undefined
      });
      
      await this.createNotificationForTransition(tenantId, currentStatus, newStatus, reason);
      
      await this.sendEmailForTransition(tenant, currentStatus, newStatus, reason);
      
      console.log(`✓ Tenant ${tenantId} transitioned from ${currentStatus} to ${newStatus} (by ${triggeredBy})`);
      
      return { success: true };
    } catch (error: any) {
      console.error(`Failed to transition tenant ${tenantId} status:`, error);
      return { success: false, error: error.message || "Failed to transition status" };
    }
  }
  
  private getEventTypeForTransition(from: SubscriptionStatus, to: SubscriptionStatus): any {
    const transitionMap: Record<string, string> = {
      "trial_expired": "trial_expired",
      "trial_active": "payment_success",
      "active_grace_period": "grace_period_started",
      "active_past_due": "past_due_started",
      "active_suspended": "suspended",
      "grace_period_active": "reactivated",
      "past_due_active": "reactivated",
      "past_due_suspended": "suspended",
      "suspended_active": "reactivated",
      "cancelled_active": "reactivated",
      "expired_active": "reactivated",
      "active_cancelled": "cancelled",
      "active_blocked": "blocked",
      "any_blocked": "blocked"
    };
    
    return transitionMap[`${from}_${to}`] || transitionMap[`any_${to}`] || "suspended";
  }
  
  async logSubscriptionEvent(event: InsertSubscriptionEvent): Promise<void> {
    try {
      await storage.createSubscriptionEvent(event);
    } catch (error) {
      console.error("Failed to log subscription event:", error);
    }
  }
  
  async createNotificationForTransition(
    tenantId: string,
    fromStatus: SubscriptionStatus,
    toStatus: SubscriptionStatus,
    reason?: string
  ): Promise<void> {
    const notifications: Record<string, { title: string; message: string; type: any; actionUrl?: string; actionLabel?: string }> = {
      grace_period: {
        title: "Payment Required",
        message: "Your payment is overdue. You have a 7-day grace period to update your payment method.",
        type: "warning",
        actionUrl: "/settings/billing",
        actionLabel: "Update Payment"
      },
      past_due: {
        title: "Account Past Due",
        message: "Your account is past due. Some features have been restricted. Please update your payment immediately.",
        type: "critical",
        actionUrl: "/settings/billing",
        actionLabel: "Pay Now"
      },
      suspended: {
        title: "Account Suspended",
        message: reason || "Your account has been suspended. Please contact support or update your payment to restore access.",
        type: "critical",
        actionUrl: "/settings/billing",
        actionLabel: "Resolve Issue"
      },
      cancelled: {
        title: "Subscription Cancelled",
        message: "Your subscription has been cancelled. You can resubscribe at any time.",
        type: "warning",
        actionUrl: "/settings/billing",
        actionLabel: "Resubscribe"
      },
      active: {
        title: "Account Restored",
        message: "Your account has been restored to active status. All features are now available.",
        type: "success"
      },
      blocked: {
        title: "Account Blocked",
        message: "Your account has been blocked. Please contact support for assistance.",
        type: "critical"
      },
      expired: {
        title: "Trial Expired",
        message: "Your trial period has expired. Subscribe now to continue using the platform.",
        type: "critical",
        actionUrl: "/settings/billing",
        actionLabel: "Subscribe Now"
      }
    };
    
    const notificationConfig = notifications[toStatus];
    if (!notificationConfig) return;
    
    try {
      await storage.createTenantNotification({
        tenantId,
        title: notificationConfig.title,
        message: notificationConfig.message,
        type: notificationConfig.type,
        actionUrl: notificationConfig.actionUrl,
        actionLabel: notificationConfig.actionLabel,
        isRead: false
      });
    } catch (error) {
      console.error("Failed to create transition notification:", error);
    }
  }
  
  async sendEmailForTransition(
    tenant: Tenant,
    fromStatus: SubscriptionStatus,
    toStatus: SubscriptionStatus,
    reason?: string
  ): Promise<void> {
    try {
      const emailIntegration = await getActiveEmailIntegration(storage);
      if (!emailIntegration) {
        console.log("No email integration configured for status transition email");
        return;
      }
      
      const emailService = new EmailService(emailIntegration);
      
      const subjects: Record<SubscriptionStatus, string> = {
        trial: "Welcome to Your Trial",
        active: "Your Subscription is Active",
        grace_period: "Action Required: Payment Overdue",
        past_due: "Urgent: Account Past Due",
        suspended: "Account Suspended",
        cancelled: "Subscription Cancelled",
        expired: "Trial Expired",
        blocked: "Account Blocked"
      };
      
      const subject = subjects[toStatus] || "Subscription Status Update";
      const html = this.createStatusChangeEmailTemplate(tenant, fromStatus, toStatus, reason);
      
      await emailService.send({
        to: tenant.email,
        subject: `[${tenant.name}] ${subject}`,
        html
      });
      
      console.log(`✓ Sent status change email to ${tenant.email} for transition ${fromStatus} -> ${toStatus}`);
    } catch (error) {
      console.error("Failed to send status change email:", error);
    }
  }
  
  private createStatusChangeEmailTemplate(
    tenant: Tenant,
    fromStatus: SubscriptionStatus,
    toStatus: SubscriptionStatus,
    reason?: string
  ): string {
    const baseUrl = process.env.VITE_BASE_URL || "http://localhost:5000";
    
    const statusMessages: Record<SubscriptionStatus, string> = {
      trial: "Welcome to your free trial! Explore all features during your trial period.",
      active: "Your subscription is now active. Enjoy full access to all features.",
      grace_period: "Your payment is overdue. You have 7 days to update your payment method before additional restrictions apply.",
      past_due: "Your account is past due. Some features have been restricted. Please update your payment immediately to restore full access.",
      suspended: "Your account has been suspended. Please contact support or update your payment to restore access.",
      cancelled: "Your subscription has been cancelled. Your data is safe and you can resubscribe at any time.",
      expired: "Your trial period has expired. Subscribe now to continue enjoying our platform.",
      blocked: "Your account has been blocked. Please contact support for assistance."
    };
    
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; }
          .header { background: #1a1a2e; color: white; padding: 20px; text-align: center; }
          .content { padding: 30px; background: #f8f9fa; }
          .status-badge { display: inline-block; padding: 5px 15px; border-radius: 20px; font-weight: bold; margin: 10px 0; }
          .status-active, .status-trial { background: #d4edda; color: #155724; }
          .status-grace_period, .status-cancelled { background: #fff3cd; color: #856404; }
          .status-past_due, .status-suspended, .status-expired, .status-blocked { background: #f8d7da; color: #721c24; }
          .action-btn { display: inline-block; padding: 12px 24px; background: #0066cc; color: white; text-decoration: none; border-radius: 5px; margin-top: 20px; }
          .footer { padding: 20px; text-align: center; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${tenant.name}</h1>
        </div>
        <div class="content">
          <h2>Subscription Status Update</h2>
          <p>Hello,</p>
          <p>Your subscription status has been updated:</p>
          <p>
            <span class="status-badge status-${fromStatus}">${fromStatus}</span>
            →
            <span class="status-badge status-${toStatus}">${toStatus}</span>
          </p>
          <p>${statusMessages[toStatus]}</p>
          ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ""}
          ${["grace_period", "past_due", "suspended", "expired", "cancelled"].includes(toStatus) 
            ? `<a href="${baseUrl}/settings/billing" class="action-btn">Manage Subscription</a>` 
            : ""}
        </div>
        <div class="footer">
          <p>This is an automated message from ${tenant.name}.</p>
        </div>
      </body>
      </html>
    `;
  }
  
  async handlePaymentSuccess(tenantId: string, transactionId: string, amount: string): Promise<void> {
    const tenant = await storage.getTenant(tenantId);
    if (!tenant) return;
    
    await storage.createSubscriptionPayment({
      tenantId,
      amount,
      currency: "USD",
      status: "success",
      gateway: "stripe",
      transactionId
    });
    
    const currentStatus = tenant.status as SubscriptionStatus;
    if (["trial", "grace_period", "past_due", "suspended", "cancelled", "expired"].includes(currentStatus)) {
      await this.transitionStatus(tenantId, "active", "system", undefined, "Payment received");
    }
    
    await storage.createSubscriptionEvent({
      tenantId,
      eventType: "payment_success",
      triggeredBy: "system",
      metadata: JSON.stringify({ transactionId, amount })
    });
    
    await storage.createTenantNotification({
      tenantId,
      title: "Payment Received",
      message: `Your payment of $${amount} has been processed successfully.`,
      type: "success",
      isRead: false
    });
  }
  
  async handlePaymentFailed(tenantId: string, reason: string): Promise<void> {
    const tenant = await storage.getTenant(tenantId);
    if (!tenant) return;
    
    await storage.createSubscriptionPayment({
      tenantId,
      amount: "0",
      currency: "USD",
      status: "failed",
      gateway: "stripe",
      failureReason: reason
    });
    
    const currentStatus = tenant.status as SubscriptionStatus;
    if (currentStatus === "active") {
      await this.transitionStatus(tenantId, "grace_period", "system", undefined, `Payment failed: ${reason}`);
    } else if (currentStatus === "grace_period") {
      await this.transitionStatus(tenantId, "past_due", "system", undefined, `Multiple payment failures: ${reason}`);
    }
    
    await storage.createSubscriptionEvent({
      tenantId,
      eventType: "payment_failed",
      triggeredBy: "system",
      metadata: JSON.stringify({ reason })
    });
    
    await storage.createTenantNotification({
      tenantId,
      title: "Payment Failed",
      message: `Your payment could not be processed. Reason: ${reason}. Please update your payment method.`,
      type: "critical",
      actionUrl: "/settings/billing",
      actionLabel: "Update Payment",
      isRead: false
    });
  }
  
  async extendTrial(tenantId: string, days: number, adminId?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const tenant = await storage.getTenant(tenantId);
      if (!tenant) {
        return { success: false, error: "Tenant not found" };
      }
      
      if (tenant.status !== "trial" && tenant.status !== "expired") {
        return { success: false, error: "Can only extend trial for trial or expired tenants" };
      }
      
      const currentEndDate = tenant.trialEndsAt ? new Date(tenant.trialEndsAt) : new Date();
      const newEndDate = new Date(Math.max(currentEndDate.getTime(), Date.now()) + days * 24 * 60 * 60 * 1000);
      
      await storage.updateTenant(tenantId, { 
        trialEndsAt: newEndDate,
        status: "trial" as any
      });
      
      await storage.createSubscriptionEvent({
        tenantId,
        eventType: "trial_started",
        triggeredBy: adminId ? "admin" : "system",
        userId: adminId,
        oldStatus: tenant.status,
        newStatus: "trial",
        metadata: JSON.stringify({ extendedDays: days, newEndDate: newEndDate.toISOString() })
      });
      
      await storage.createTenantNotification({
        tenantId,
        title: "Trial Extended",
        message: `Your trial has been extended by ${days} days. New trial end date: ${newEndDate.toLocaleDateString()}.`,
        type: "success",
        isRead: false
      });
      
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message || "Failed to extend trial" };
    }
  }
  
  async forceSuspend(tenantId: string, reason: string, adminId?: string): Promise<{ success: boolean; error?: string }> {
    return await this.transitionStatus(tenantId, "suspended", "admin", adminId, reason);
  }
  
  async forceBlock(tenantId: string, reason: string, adminId?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const tenant = await storage.getTenant(tenantId);
      if (!tenant) {
        return { success: false, error: "Tenant not found" };
      }
      
      await storage.updateTenant(tenantId, { status: "blocked" as any });
      
      await storage.createSubscriptionEvent({
        tenantId,
        eventType: "blocked",
        triggeredBy: "admin",
        userId: adminId,
        oldStatus: tenant.status,
        newStatus: "blocked",
        metadata: JSON.stringify({ reason })
      });
      
      return { success: true };
    } catch (error: any) {
      return { success: false, error: error.message || "Failed to block tenant" };
    }
  }
  
  async reactivate(tenantId: string, adminId?: string, reason?: string): Promise<{ success: boolean; error?: string }> {
    return await this.transitionStatus(tenantId, "active", "admin", adminId, reason || "Reactivated by admin");
  }
}

export const subscriptionLifecycleService = new SubscriptionLifecycleService();
