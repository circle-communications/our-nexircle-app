import { storage } from "../storage";
import type { SubscriptionPlan, Tenant, TenantSubscription } from "@shared/schema";

export interface PlanLimits {
  maxUsers: number;
  maxClients: number;
  maxInvoicesPerMonth: number;
  maxEstimatesPerMonth: number;
  maxItemsTotal: number;
  maxProjectsTotal: number;
  maxRecurringInvoices: number;
  storageGb: number;
  apiCallsPerDay: number;
  maxIntegrations: number;
}

export interface PlanFeatures {
  recurringInvoices: boolean;
  multiCurrency: boolean;
  apiAccess: boolean;
  webhooks: boolean;
  customBranding: boolean;
  advancedReports: boolean;
  teamManagement: boolean;
  clientPortal: boolean;
  deliveryTracking: boolean;
  timeTracking: boolean;
  projectManagement: boolean;
  estimateVersioning: boolean;
  creditNotes: boolean;
  paymentReminders: boolean;
  bulkOperations: boolean;
  customFields: boolean;
  documentTemplates: boolean;
  exportData: boolean;
  integrations: boolean;
  automations: boolean;
  expenseTracking: boolean;
  crmFeatures: boolean;
  advancedDelivery: boolean;
  routeOptimization: boolean;
  barcodeScanning: boolean;
  signatureCapture: boolean;
  multiWarehouse: boolean;
  advancedInventory: boolean;
}

export interface TenantUsage {
  currentUsers: number;
  currentClients: number;
  invoicesThisMonth: number;
  estimatesThisMonth: number;
  totalItems: number;
  totalProjects: number;
  activeRecurringInvoices: number;
  storageUsedMb: number;
  apiCallsToday: number;
  activeIntegrations: number;
}

export interface LimitCheckResult {
  allowed: boolean;
  current: number;
  limit: number;
  remaining: number;
  message?: string;
}

export interface CanCreateFlags {
  user: boolean;
  client: boolean;
  invoice: boolean;
  estimate: boolean;
  item: boolean;
  project: boolean;
  recurringInvoice: boolean;
  integration: boolean;
}

export interface PlanEnforcement {
  planName: string;
  planId: string | null;
  limits: PlanLimits;
  features: PlanFeatures;
  usage: TenantUsage;
  plan: SubscriptionPlan | null;
  subscription: TenantSubscription | null;
  tier: string;
  canCreate: CanCreateFlags;
}

const DEFAULT_LIMITS: PlanLimits = {
  maxUsers: 1,
  maxClients: 10,
  maxInvoicesPerMonth: 10,
  maxEstimatesPerMonth: 5,
  maxItemsTotal: 50,
  maxProjectsTotal: 3,
  maxRecurringInvoices: 0,
  storageGb: 0.5,
  apiCallsPerDay: 0,
  maxIntegrations: 0,
};

const DEFAULT_FEATURES: PlanFeatures = {
  recurringInvoices: false,
  multiCurrency: false,
  apiAccess: false,
  webhooks: false,
  customBranding: false,
  advancedReports: false,
  teamManagement: false,
  clientPortal: false,
  deliveryTracking: false,
  timeTracking: false,
  projectManagement: false,
  estimateVersioning: false,
  creditNotes: false,
  paymentReminders: false,
  bulkOperations: false,
  customFields: false,
  documentTemplates: false,
  exportData: true,
  integrations: false,
  automations: false,
  expenseTracking: false,
  crmFeatures: false,
  advancedDelivery: false,
  routeOptimization: false,
  barcodeScanning: false,
  signatureCapture: false,
  multiWarehouse: false,
  advancedInventory: false,
};

const TRIAL_LIMITS: PlanLimits = {
  maxUsers: 5,
  maxClients: 100,
  maxInvoicesPerMonth: 50,
  maxEstimatesPerMonth: 25,
  maxItemsTotal: 200,
  maxProjectsTotal: 10,
  maxRecurringInvoices: 5,
  storageGb: 1,
  apiCallsPerDay: 100,
  maxIntegrations: 2,
};

const TRIAL_FEATURES: PlanFeatures = {
  recurringInvoices: true,
  multiCurrency: true,
  apiAccess: false,
  webhooks: false,
  customBranding: false,
  advancedReports: true,
  teamManagement: true,
  clientPortal: true,
  deliveryTracking: true,
  timeTracking: true,
  projectManagement: true,
  estimateVersioning: true,
  creditNotes: true,
  paymentReminders: true,
  bulkOperations: true,
  customFields: false,
  documentTemplates: true,
  exportData: true,
  integrations: false,
  automations: true,
  expenseTracking: true,
  crmFeatures: true,
  advancedDelivery: true,
  routeOptimization: false,
  barcodeScanning: true,
  signatureCapture: true,
  multiWarehouse: false,
  advancedInventory: false,
};

export class PlanLimitsService {
  
  private parsePlanLimits(plan: SubscriptionPlan): PlanLimits {
    try {
      const limitsJson = plan.limits ? JSON.parse(plan.limits) : {};
      return {
        maxUsers: limitsJson.max_users ?? limitsJson.maxUsers ?? DEFAULT_LIMITS.maxUsers,
        maxClients: limitsJson.max_clients ?? limitsJson.maxClients ?? DEFAULT_LIMITS.maxClients,
        maxInvoicesPerMonth: limitsJson.max_invoices ?? limitsJson.maxInvoicesPerMonth ?? DEFAULT_LIMITS.maxInvoicesPerMonth,
        maxEstimatesPerMonth: limitsJson.max_estimates ?? limitsJson.maxEstimatesPerMonth ?? DEFAULT_LIMITS.maxEstimatesPerMonth,
        maxItemsTotal: limitsJson.max_items ?? limitsJson.maxItemsTotal ?? DEFAULT_LIMITS.maxItemsTotal,
        maxProjectsTotal: limitsJson.max_projects ?? limitsJson.maxProjectsTotal ?? DEFAULT_LIMITS.maxProjectsTotal,
        maxRecurringInvoices: limitsJson.max_recurring_invoices ?? limitsJson.maxRecurringInvoices ?? DEFAULT_LIMITS.maxRecurringInvoices,
        storageGb: limitsJson.storage_gb ?? limitsJson.storageGb ?? DEFAULT_LIMITS.storageGb,
        apiCallsPerDay: limitsJson.api_calls_per_day ?? limitsJson.apiCallsPerDay ?? DEFAULT_LIMITS.apiCallsPerDay,
        maxIntegrations: limitsJson.max_integrations ?? limitsJson.maxIntegrations ?? DEFAULT_LIMITS.maxIntegrations,
      };
    } catch {
      return DEFAULT_LIMITS;
    }
  }

  private parsePlanFeatures(plan: SubscriptionPlan): PlanFeatures {
    try {
      const featuresJson = plan.features ? JSON.parse(plan.features) : {};
      return {
        recurringInvoices: featuresJson.recurring_invoices ?? featuresJson.recurringInvoices ?? DEFAULT_FEATURES.recurringInvoices,
        multiCurrency: featuresJson.multi_currency ?? featuresJson.multiCurrency ?? DEFAULT_FEATURES.multiCurrency,
        apiAccess: featuresJson.api_access ?? featuresJson.apiAccess ?? DEFAULT_FEATURES.apiAccess,
        webhooks: featuresJson.webhooks ?? DEFAULT_FEATURES.webhooks,
        customBranding: featuresJson.custom_branding ?? featuresJson.customBranding ?? DEFAULT_FEATURES.customBranding,
        advancedReports: featuresJson.advanced_reports ?? featuresJson.advancedReports ?? DEFAULT_FEATURES.advancedReports,
        teamManagement: featuresJson.team_management ?? featuresJson.teamManagement ?? DEFAULT_FEATURES.teamManagement,
        clientPortal: featuresJson.client_portal ?? featuresJson.clientPortal ?? DEFAULT_FEATURES.clientPortal,
        deliveryTracking: featuresJson.delivery_tracking ?? featuresJson.deliveryTracking ?? DEFAULT_FEATURES.deliveryTracking,
        timeTracking: featuresJson.time_tracking ?? featuresJson.timeTracking ?? DEFAULT_FEATURES.timeTracking,
        projectManagement: featuresJson.project_management ?? featuresJson.projectManagement ?? DEFAULT_FEATURES.projectManagement,
        estimateVersioning: featuresJson.estimate_versioning ?? featuresJson.estimateVersioning ?? DEFAULT_FEATURES.estimateVersioning,
        creditNotes: featuresJson.credit_notes ?? featuresJson.creditNotes ?? DEFAULT_FEATURES.creditNotes,
        paymentReminders: featuresJson.payment_reminders ?? featuresJson.paymentReminders ?? DEFAULT_FEATURES.paymentReminders,
        bulkOperations: featuresJson.bulk_operations ?? featuresJson.bulkOperations ?? DEFAULT_FEATURES.bulkOperations,
        customFields: featuresJson.custom_fields ?? featuresJson.customFields ?? DEFAULT_FEATURES.customFields,
        documentTemplates: featuresJson.document_templates ?? featuresJson.documentTemplates ?? DEFAULT_FEATURES.documentTemplates,
        exportData: featuresJson.export_data ?? featuresJson.exportData ?? DEFAULT_FEATURES.exportData,
        integrations: featuresJson.integrations ?? DEFAULT_FEATURES.integrations,
        automations: featuresJson.automations ?? DEFAULT_FEATURES.automations,
        expenseTracking: featuresJson.expense_tracking ?? featuresJson.expenseTracking ?? DEFAULT_FEATURES.expenseTracking,
        crmFeatures: featuresJson.crm_features ?? featuresJson.crmFeatures ?? DEFAULT_FEATURES.crmFeatures,
        advancedDelivery: featuresJson.advanced_delivery ?? featuresJson.advancedDelivery ?? DEFAULT_FEATURES.advancedDelivery,
        routeOptimization: featuresJson.route_optimization ?? featuresJson.routeOptimization ?? DEFAULT_FEATURES.routeOptimization,
        barcodeScanning: featuresJson.barcode_scanning ?? featuresJson.barcodeScanning ?? DEFAULT_FEATURES.barcodeScanning,
        signatureCapture: featuresJson.signature_capture ?? featuresJson.signatureCapture ?? DEFAULT_FEATURES.signatureCapture,
        multiWarehouse: featuresJson.multi_warehouse ?? featuresJson.multiWarehouse ?? DEFAULT_FEATURES.multiWarehouse,
        advancedInventory: featuresJson.advanced_inventory ?? featuresJson.advancedInventory ?? DEFAULT_FEATURES.advancedInventory,
      };
    } catch {
      return DEFAULT_FEATURES;
    }
  }

  async getTenantUsage(tenantId: string): Promise<TenantUsage> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [
      users,
      clients,
      invoicesThisMonth,
      estimatesThisMonth,
      items,
      projects,
      recurringInvoices,
      integrations,
    ] = await Promise.all([
      storage.getTenantUserCount(tenantId),
      storage.getTenantClientCount(tenantId),
      storage.getTenantInvoiceCountSince(tenantId, startOfMonth),
      storage.getTenantEstimateCountSince(tenantId, startOfMonth),
      storage.getTenantItemCount(tenantId),
      storage.getTenantProjectCount(tenantId),
      storage.getTenantActiveRecurringInvoiceCount(tenantId),
      storage.getTenantActiveIntegrationCount(tenantId),
    ]);

    const subscription = await storage.getTenantSubscription(tenantId);
    
    return {
      currentUsers: users,
      currentClients: clients,
      invoicesThisMonth: invoicesThisMonth,
      estimatesThisMonth: estimatesThisMonth,
      totalItems: items,
      totalProjects: projects,
      activeRecurringInvoices: recurringInvoices,
      storageUsedMb: subscription?.currentStorageUsed ?? 0,
      apiCallsToday: subscription?.currentApiCalls ?? 0,
      activeIntegrations: integrations,
    };
  }

  async getPlanEnforcement(tenantId: string): Promise<PlanEnforcement> {
    const tenant = await storage.getTenant(tenantId);
    if (!tenant) {
      throw new Error("Tenant not found");
    }

    const subscription = await storage.getTenantSubscription(tenantId) ?? null;
    let plan: SubscriptionPlan | null = null;
    let limits: PlanLimits;
    let features: PlanFeatures;
    let tier: string = "free";

    if (subscription?.planId) {
      plan = await storage.getSubscriptionPlan(subscription.planId) ?? null;
    } else if (tenant.subscriptionPlanId) {
      plan = await storage.getSubscriptionPlan(tenant.subscriptionPlanId) ?? null;
    }

    if (tenant.status === "trial") {
      limits = plan ? this.parsePlanLimits(plan) : TRIAL_LIMITS;
      features = plan ? this.parsePlanFeatures(plan) : TRIAL_FEATURES;
      tier = "trial";
    } else if (plan) {
      limits = this.parsePlanLimits(plan);
      features = this.parsePlanFeatures(plan);
      tier = plan.tier || "standard";
    } else {
      limits = DEFAULT_LIMITS;
      features = DEFAULT_FEATURES;
      tier = "free";
    }

    const usage = await this.getTenantUsage(tenantId);

    const canCreate: CanCreateFlags = {
      user: usage.currentUsers < limits.maxUsers,
      client: usage.currentClients < limits.maxClients,
      invoice: usage.invoicesThisMonth < limits.maxInvoicesPerMonth,
      estimate: usage.estimatesThisMonth < limits.maxEstimatesPerMonth,
      item: usage.totalItems < limits.maxItemsTotal,
      project: features.projectManagement && usage.totalProjects < limits.maxProjectsTotal,
      recurringInvoice: features.recurringInvoices && usage.activeRecurringInvoices < limits.maxRecurringInvoices,
      integration: features.integrations && usage.activeIntegrations < limits.maxIntegrations,
    };

    return {
      planName: plan?.name || (tier === "trial" ? "Trial" : "Free"),
      planId: plan?.id || null,
      limits,
      features,
      usage,
      plan,
      subscription,
      tier,
      canCreate,
    };
  }

  async checkUserLimit(tenantId: string): Promise<LimitCheckResult> {
    const { limits, usage } = await this.getPlanEnforcement(tenantId);
    const remaining = limits.maxUsers - usage.currentUsers;
    
    return {
      allowed: usage.currentUsers < limits.maxUsers,
      current: usage.currentUsers,
      limit: limits.maxUsers,
      remaining: Math.max(0, remaining),
      message: remaining <= 0 
        ? `User limit reached (${limits.maxUsers}). Upgrade your plan to add more team members.`
        : undefined,
    };
  }

  async checkClientLimit(tenantId: string): Promise<LimitCheckResult> {
    const { limits, usage } = await this.getPlanEnforcement(tenantId);
    const remaining = limits.maxClients - usage.currentClients;
    
    return {
      allowed: usage.currentClients < limits.maxClients,
      current: usage.currentClients,
      limit: limits.maxClients,
      remaining: Math.max(0, remaining),
      message: remaining <= 0 
        ? `Client limit reached (${limits.maxClients}). Upgrade your plan to add more clients.`
        : undefined,
    };
  }

  async checkInvoiceLimit(tenantId: string): Promise<LimitCheckResult> {
    const { limits, usage } = await this.getPlanEnforcement(tenantId);
    const remaining = limits.maxInvoicesPerMonth - usage.invoicesThisMonth;
    
    return {
      allowed: usage.invoicesThisMonth < limits.maxInvoicesPerMonth,
      current: usage.invoicesThisMonth,
      limit: limits.maxInvoicesPerMonth,
      remaining: Math.max(0, remaining),
      message: remaining <= 0 
        ? `Monthly invoice limit reached (${limits.maxInvoicesPerMonth}). Upgrade your plan or wait until next month.`
        : undefined,
    };
  }

  async checkEstimateLimit(tenantId: string): Promise<LimitCheckResult> {
    const { limits, usage } = await this.getPlanEnforcement(tenantId);
    const remaining = limits.maxEstimatesPerMonth - usage.estimatesThisMonth;
    
    return {
      allowed: usage.estimatesThisMonth < limits.maxEstimatesPerMonth,
      current: usage.estimatesThisMonth,
      limit: limits.maxEstimatesPerMonth,
      remaining: Math.max(0, remaining),
      message: remaining <= 0 
        ? `Monthly estimate limit reached (${limits.maxEstimatesPerMonth}). Upgrade your plan or wait until next month.`
        : undefined,
    };
  }

  async checkItemLimit(tenantId: string): Promise<LimitCheckResult> {
    const { limits, usage } = await this.getPlanEnforcement(tenantId);
    const remaining = limits.maxItemsTotal - usage.totalItems;
    
    return {
      allowed: usage.totalItems < limits.maxItemsTotal,
      current: usage.totalItems,
      limit: limits.maxItemsTotal,
      remaining: Math.max(0, remaining),
      message: remaining <= 0 
        ? `Item limit reached (${limits.maxItemsTotal}). Upgrade your plan to add more items.`
        : undefined,
    };
  }

  async checkProjectLimit(tenantId: string): Promise<LimitCheckResult> {
    const { limits, usage } = await this.getPlanEnforcement(tenantId);
    const remaining = limits.maxProjectsTotal - usage.totalProjects;
    
    return {
      allowed: usage.totalProjects < limits.maxProjectsTotal,
      current: usage.totalProjects,
      limit: limits.maxProjectsTotal,
      remaining: Math.max(0, remaining),
      message: remaining <= 0 
        ? `Project limit reached (${limits.maxProjectsTotal}). Upgrade your plan to add more projects.`
        : undefined,
    };
  }

  async checkRecurringInvoiceLimit(tenantId: string): Promise<LimitCheckResult> {
    const { limits, usage, features } = await this.getPlanEnforcement(tenantId);
    
    if (!features.recurringInvoices) {
      return {
        allowed: false,
        current: usage.activeRecurringInvoices,
        limit: 0,
        remaining: 0,
        message: "Recurring invoices are not available on your plan. Upgrade to enable this feature.",
      };
    }
    
    const remaining = limits.maxRecurringInvoices - usage.activeRecurringInvoices;
    
    return {
      allowed: usage.activeRecurringInvoices < limits.maxRecurringInvoices,
      current: usage.activeRecurringInvoices,
      limit: limits.maxRecurringInvoices,
      remaining: Math.max(0, remaining),
      message: remaining <= 0 
        ? `Recurring invoice limit reached (${limits.maxRecurringInvoices}). Upgrade your plan to create more.`
        : undefined,
    };
  }

  async checkIntegrationLimit(tenantId: string): Promise<LimitCheckResult> {
    const { limits, usage, features } = await this.getPlanEnforcement(tenantId);
    
    if (!features.integrations) {
      return {
        allowed: false,
        current: usage.activeIntegrations,
        limit: 0,
        remaining: 0,
        message: "Integrations are not available on your plan. Upgrade to enable this feature.",
      };
    }
    
    const remaining = limits.maxIntegrations - usage.activeIntegrations;
    
    return {
      allowed: usage.activeIntegrations < limits.maxIntegrations,
      current: usage.activeIntegrations,
      limit: limits.maxIntegrations,
      remaining: Math.max(0, remaining),
      message: remaining <= 0 
        ? `Integration limit reached (${limits.maxIntegrations}). Upgrade your plan to add more integrations.`
        : undefined,
    };
  }

  async checkFeatureAccess(tenantId: string, featureKey: keyof PlanFeatures): Promise<{ allowed: boolean; message?: string }> {
    const { features, tier } = await this.getPlanEnforcement(tenantId);
    const allowed = features[featureKey];
    
    return {
      allowed,
      message: allowed ? undefined : `This feature is not available on your ${tier} plan. Upgrade to access.`,
    };
  }

  async canCreateUser(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
    const check = await this.checkUserLimit(tenantId);
    return { allowed: check.allowed, message: check.message };
  }

  async canCreateClient(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
    const check = await this.checkClientLimit(tenantId);
    return { allowed: check.allowed, message: check.message };
  }

  async canCreateInvoice(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
    const check = await this.checkInvoiceLimit(tenantId);
    return { allowed: check.allowed, message: check.message };
  }

  async canCreateEstimate(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
    const check = await this.checkEstimateLimit(tenantId);
    return { allowed: check.allowed, message: check.message };
  }

  async canCreateItem(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
    const check = await this.checkItemLimit(tenantId);
    return { allowed: check.allowed, message: check.message };
  }

  async canCreateProject(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
    const check = await this.checkProjectLimit(tenantId);
    return { allowed: check.allowed, message: check.message };
  }

  async canCreateRecurringInvoice(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
    const check = await this.checkRecurringInvoiceLimit(tenantId);
    return { allowed: check.allowed, message: check.message };
  }

  async canEnableIntegration(tenantId: string): Promise<{ allowed: boolean; message?: string }> {
    const check = await this.checkIntegrationLimit(tenantId);
    return { allowed: check.allowed, message: check.message };
  }

  async getLimitsForPlan(planId: string): Promise<PlanLimits> {
    const plan = await storage.getSubscriptionPlan(planId);
    if (!plan) {
      return DEFAULT_LIMITS;
    }
    return this.parsePlanLimits(plan);
  }

  async getFeaturesForPlan(planId: string): Promise<PlanFeatures> {
    const plan = await storage.getSubscriptionPlan(planId);
    if (!plan) {
      return DEFAULT_FEATURES;
    }
    return this.parsePlanFeatures(plan);
  }

  getTrialLimits(): PlanLimits {
    return { ...TRIAL_LIMITS };
  }

  getTrialFeatures(): PlanFeatures {
    return { ...TRIAL_FEATURES };
  }

  getDefaultLimits(): PlanLimits {
    return { ...DEFAULT_LIMITS };
  }

  getDefaultFeatures(): PlanFeatures {
    return { ...DEFAULT_FEATURES };
  }
}

export const planLimitsService = new PlanLimitsService();
