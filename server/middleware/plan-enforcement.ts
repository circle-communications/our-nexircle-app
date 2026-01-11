import { Request, Response, NextFunction } from "express";
import { planLimitsService, type PlanFeatures } from "../services/plan-limits";

interface AuthenticatedUser {
  userId: string;
  email: string;
  role: string;
  tenantId?: string | null;
  isSuperAdmin?: boolean;
}

export type ResourceType = 
  | "user" 
  | "client" 
  | "invoice" 
  | "estimate" 
  | "item" 
  | "project" 
  | "recurring_invoice" 
  | "integration";

export interface LimitViolation {
  resourceType: ResourceType;
  current: number;
  limit: number;
  message: string;
}

export interface FeatureViolation {
  feature: keyof PlanFeatures;
  message: string;
}

function getTenantIdFromRequest(req: Request): string | null {
  const user = req.user as AuthenticatedUser | undefined;
  if (user?.isSuperAdmin) {
    return null;
  }
  return user?.tenantId ?? null;
}

export function requirePlanLimit(resourceType: ResourceType) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = getTenantIdFromRequest(req);
      
      if (!tenantId) {
        return next();
      }

      let check: { allowed: boolean; message?: string };

      switch (resourceType) {
        case "user":
          check = await planLimitsService.canCreateUser(tenantId);
          break;
        case "client":
          check = await planLimitsService.canCreateClient(tenantId);
          break;
        case "invoice":
          check = await planLimitsService.canCreateInvoice(tenantId);
          break;
        case "estimate":
          check = await planLimitsService.canCreateEstimate(tenantId);
          break;
        case "item":
          check = await planLimitsService.canCreateItem(tenantId);
          break;
        case "project":
          check = await planLimitsService.canCreateProject(tenantId);
          break;
        case "recurring_invoice":
          check = await planLimitsService.canCreateRecurringInvoice(tenantId);
          break;
        case "integration":
          check = await planLimitsService.canEnableIntegration(tenantId);
          break;
        default:
          check = { allowed: true };
      }

      if (!check.allowed) {
        return res.status(402).json({
          error: "Plan limit reached",
          code: "PLAN_LIMIT_EXCEEDED",
          resourceType,
          message: check.message || `You have reached the ${resourceType} limit for your plan.`,
          upgradeRequired: true,
        });
      }

      next();
    } catch (error) {
      console.error("Plan limit check error:", error);
      return res.status(503).json({
        error: "Service temporarily unavailable",
        code: "PLAN_CHECK_FAILED",
        message: "Unable to verify plan limits. Please try again.",
      });
    }
  };
}

export function requireFeature(featureKey: keyof PlanFeatures) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tenantId = getTenantIdFromRequest(req);
      
      if (!tenantId) {
        return next();
      }

      const check = await planLimitsService.checkFeatureAccess(tenantId, featureKey);

      if (!check.allowed) {
        return res.status(402).json({
          error: "Feature not available",
          code: "FEATURE_NOT_AVAILABLE",
          feature: featureKey,
          message: check.message || `This feature is not available on your current plan.`,
          upgradeRequired: true,
        });
      }

      next();
    } catch (error) {
      console.error("Feature access check error:", error);
      return res.status(503).json({
        error: "Service temporarily unavailable",
        code: "FEATURE_CHECK_FAILED",
        message: "Unable to verify feature access. Please try again.",
      });
    }
  };
}

export async function checkPlanLimitsForTenant(
  tenantId: string
): Promise<{ valid: boolean; violations: LimitViolation[] }> {
  const violations: LimitViolation[] = [];

  const checks = await Promise.all([
    planLimitsService.checkUserLimit(tenantId),
    planLimitsService.checkClientLimit(tenantId),
    planLimitsService.checkInvoiceLimit(tenantId),
    planLimitsService.checkEstimateLimit(tenantId),
    planLimitsService.checkItemLimit(tenantId),
    planLimitsService.checkProjectLimit(tenantId),
    planLimitsService.checkRecurringInvoiceLimit(tenantId),
    planLimitsService.checkIntegrationLimit(tenantId),
  ]);

  const resourceTypes: ResourceType[] = [
    "user",
    "client",
    "invoice",
    "estimate",
    "item",
    "project",
    "recurring_invoice",
    "integration",
  ];

  checks.forEach((check, index) => {
    if (!check.allowed) {
      violations.push({
        resourceType: resourceTypes[index],
        current: check.current,
        limit: check.limit,
        message: check.message || `Limit exceeded for ${resourceTypes[index]}`,
      });
    }
  });

  return {
    valid: violations.length === 0,
    violations,
  };
}

export async function getPlanEnforcementContext(req: Request) {
  const tenantId = getTenantIdFromRequest(req);
  
  if (!tenantId) {
    return null;
  }

  return await planLimitsService.getPlanEnforcement(tenantId);
}

export async function validateCreateOperation(
  tenantId: string,
  resourceType: ResourceType
): Promise<{ allowed: boolean; message?: string }> {
  switch (resourceType) {
    case "user":
      return planLimitsService.canCreateUser(tenantId);
    case "client":
      return planLimitsService.canCreateClient(tenantId);
    case "invoice":
      return planLimitsService.canCreateInvoice(tenantId);
    case "estimate":
      return planLimitsService.canCreateEstimate(tenantId);
    case "item":
      return planLimitsService.canCreateItem(tenantId);
    case "project":
      return planLimitsService.canCreateProject(tenantId);
    case "recurring_invoice":
      return planLimitsService.canCreateRecurringInvoice(tenantId);
    case "integration":
      return planLimitsService.canEnableIntegration(tenantId);
    default:
      return { allowed: true };
  }
}

export async function validateFeatureAccess(
  tenantId: string,
  featureKey: keyof PlanFeatures
): Promise<{ allowed: boolean; message?: string }> {
  return planLimitsService.checkFeatureAccess(tenantId, featureKey);
}
