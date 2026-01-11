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
}

export function useSubscriptionStatus() {
  const { data, isLoading, error, refetch } = useQuery<SubscriptionStatusResponse>({
    queryKey: ["/api/subscription/status"],
    staleTime: 30000,
    refetchOnWindowFocus: true,
  });

  const status = data?.status || "active";
  const restrictions = data?.restrictions || getDefaultRestrictions();
  const trialEndsAt = data?.trialEndsAt ? new Date(data.trialEndsAt) : null;
  const subscriptionEndsAt = data?.subscriptionEndsAt ? new Date(data.subscriptionEndsAt) : null;

  const isRestricted = !restrictions.canAccessApp;
  const isReadOnly = restrictions.canAccessDashboardReadOnly;
  const shouldRedirectToBilling = restrictions.redirectToBilling;

  const daysUntilTrialEnds = trialEndsAt 
    ? Math.ceil((trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  return {
    status,
    restrictions,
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
