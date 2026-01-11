import { useQuery } from "@tanstack/react-query";

export interface SubscriptionRestrictions {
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

export interface PlanLimits {
  maxUsers: number;
  maxClients: number;
  maxInvoicesPerMonth: number;
  maxEstimatesPerMonth: number;
  maxItemsTotal: number;
  maxProjectsTotal: number;
  maxRecurringInvoices: number;
  maxIntegrations: number;
  storageGb: number;
  apiCallsPerDay: number;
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

export interface PlanUsage {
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

export interface PlanEnforcement {
  planName: string;
  planId: string | null;
  limits: PlanLimits;
  features: PlanFeatures;
  usage: PlanUsage;
  canCreate: {
    user: boolean;
    client: boolean;
    invoice: boolean;
    estimate: boolean;
    item: boolean;
    project: boolean;
    recurringInvoice: boolean;
    integration: boolean;
  };
}

export type SubscriptionStatus = 
  | "trial" 
  | "active" 
  | "grace_period" 
  | "past_due" 
  | "suspended" 
  | "cancelled" 
  | "expired" 
  | "blocked";

interface SubscriptionStatusResponse {
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  subscriptionEndsAt: string | null;
  restrictions: SubscriptionRestrictions;
  planEnforcement?: PlanEnforcement;
}

export function useSubscriptionStatus() {
  const { data, isLoading, error, refetch } = useQuery<SubscriptionStatusResponse>({
    queryKey: ["/api/subscription/status"],
    staleTime: 30000,
    refetchOnWindowFocus: true,
  });

  const status = data?.status || "active";
  const restrictions = data?.restrictions || getDefaultRestrictions();
  const planEnforcement = data?.planEnforcement || getDefaultPlanEnforcement();
  const trialEndsAt = data?.trialEndsAt ? new Date(data.trialEndsAt) : null;
  const subscriptionEndsAt = data?.subscriptionEndsAt ? new Date(data.subscriptionEndsAt) : null;

  const isRestricted = !restrictions.canAccessApp;
  const isReadOnly = restrictions.canAccessDashboardReadOnly;
  const shouldRedirectToBilling = restrictions.redirectToBilling;

  const daysUntilTrialEnds = trialEndsAt 
    ? Math.ceil((trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const getUsagePercentage = (resourceType: keyof PlanUsage): number => {
    const usage = planEnforcement.usage[resourceType];
    const limitMap: Record<keyof PlanUsage, keyof PlanLimits | null> = {
      currentUsers: "maxUsers",
      currentClients: "maxClients",
      invoicesThisMonth: "maxInvoicesPerMonth",
      estimatesThisMonth: "maxEstimatesPerMonth",
      totalItems: "maxItemsTotal",
      totalProjects: "maxProjectsTotal",
      activeRecurringInvoices: "maxRecurringInvoices",
      storageUsedMb: null,
      apiCallsToday: "apiCallsPerDay",
      activeIntegrations: "maxIntegrations",
    };
    const limitKey = limitMap[resourceType];
    if (!limitKey) return 0;
    const limit = planEnforcement.limits[limitKey];
    if (limit === -1 || limit === 0) return 0;
    return Math.min(100, Math.round((usage / limit) * 100));
  };

  const isNearLimit = (resourceType: keyof PlanUsage): boolean => {
    return getUsagePercentage(resourceType) >= 80;
  };

  const isAtLimit = (resourceType: keyof PlanUsage): boolean => {
    return getUsagePercentage(resourceType) >= 100;
  };

  return {
    status,
    restrictions,
    planEnforcement,
    trialEndsAt,
    subscriptionEndsAt,
    daysUntilTrialEnds,
    isLoading,
    error,
    refetch,
    isRestricted,
    isReadOnly,
    shouldRedirectToBilling,
    canCreate: restrictions.canCreateInvoices,
    canUpdate: restrictions.canUpdateRecords,
    showBanner: restrictions.showWarningBanner,
    showAlert: restrictions.showPersistentAlert,
    bannerMessage: restrictions.bannerMessage,
    alertMessage: restrictions.alertMessage,
    showReactivateCTA: restrictions.showReactivateCTA,
    showAdminBlockMessage: restrictions.showAdminBlockMessage,
    canCreateUser: planEnforcement.canCreate.user,
    canCreateClient: planEnforcement.canCreate.client,
    canCreateInvoice: planEnforcement.canCreate.invoice,
    canCreateEstimate: planEnforcement.canCreate.estimate,
    canCreateItem: planEnforcement.canCreate.item,
    canCreateProject: planEnforcement.canCreate.project && planEnforcement.features.projectManagement,
    canCreateRecurringInvoice: planEnforcement.canCreate.recurringInvoice && planEnforcement.features.recurringInvoices,
    canCreateIntegration: planEnforcement.canCreate.integration,
    hasFeature: (feature: keyof PlanFeatures) => planEnforcement.features[feature],
    getUsagePercentage,
    isNearLimit,
    isAtLimit,
  };
}

function getDefaultRestrictions(): SubscriptionRestrictions {
  return {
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
    redirectToBilling: false,
  };
}

function getDefaultPlanEnforcement(): PlanEnforcement {
  return {
    planName: "Free",
    planId: null,
    limits: {
      maxUsers: 1,
      maxClients: 10,
      maxInvoicesPerMonth: 10,
      maxEstimatesPerMonth: 5,
      maxItemsTotal: 50,
      maxProjectsTotal: 3,
      maxRecurringInvoices: 0,
      maxIntegrations: 0,
      storageGb: 0.5,
      apiCallsPerDay: 0,
    },
    features: {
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
    },
    usage: {
      currentUsers: 0,
      currentClients: 0,
      invoicesThisMonth: 0,
      estimatesThisMonth: 0,
      totalItems: 0,
      totalProjects: 0,
      activeRecurringInvoices: 0,
      storageUsedMb: 0,
      apiCallsToday: 0,
      activeIntegrations: 0,
    },
    canCreate: {
      user: true,
      client: true,
      invoice: true,
      estimate: true,
      item: true,
      project: false,
      recurringInvoice: false,
      integration: true,
    },
  };
}
