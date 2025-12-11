import { storage } from "../storage";
import bcrypt from "bcryptjs";
import type { InsertTenant, InsertUser, InsertTenantSettings, InsertEnquiry } from "@shared/schema";
import { sendWelcomeEmail } from "./emailService";

export interface TenantProvisioningData {
  // Tenant info
  companyName: string;
  subdomain: string;
  
  // Admin user info
  adminName: string;
  adminEmail: string;
  adminUsername: string;
  adminPassword: string;
  
  // Optional
  phone?: string;
  address?: string;
  website?: string;
  timezone?: string;
  language?: string;
}

export interface ProvisionedTenant {
  tenant: any;
  adminUser: any;
  settings: any;
}

/**
 * Comprehensive tenant provisioning service
 * Creates a fully configured tenant with admin user and default settings
 */
export class TenantProvisioningService {
  
  /**
   * Validate subdomain format and availability
   */
  async validateSubdomain(subdomain: string): Promise<{ valid: boolean; error?: string }> {
    // Check format
    const subdomainRegex = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
    if (!subdomainRegex.test(subdomain)) {
      return {
        valid: false,
        error: "Subdomain must contain only lowercase letters, numbers, and hyphens, and cannot start or end with a hyphen"
      };
    }

    // Check length
    if (subdomain.length < 3 || subdomain.length > 63) {
      return {
        valid: false,
        error: "Subdomain must be between 3 and 63 characters"
      };
    }

    // Check reserved words
    const reservedSubdomains = [
      "www", "api", "admin", "app", "mail", "ftp", "smtp", "pop", "imap",
      "support", "help", "billing", "status", "blog", "forum", "portal",
      "dashboard", "console", "system", "root", "super", "superadmin"
    ];
    
    if (reservedSubdomains.includes(subdomain.toLowerCase())) {
      return {
        valid: false,
        error: "This subdomain is reserved and cannot be used"
      };
    }

    // Check if subdomain already exists
    const existing = await storage.getTenantBySubdomain(subdomain);
    if (existing) {
      return {
        valid: false,
        error: "This subdomain is already taken"
      };
    }

    return { valid: true };
  }

  /**
   * Validate email is not already in use
   */
  async validateEmail(email: string): Promise<{ valid: boolean; error?: string }> {
    const existing = await storage.getUserForLogin(email);
    if (existing) {
      return {
        valid: false,
        error: "This email is already registered"
      };
    }
    return { valid: true };
  }

  /**
   * Validate username is not already in use
   */
  async validateUsername(username: string): Promise<{ valid: boolean; error?: string }> {
    const existing = await storage.getUserByUsernameGlobal(username);
    if (existing) {
      return {
        valid: false,
        error: "This username is already taken"
      };
    }
    return { valid: true };
  }

  /**
   * Provision a complete new tenant with admin user and default settings
   */
  async provisionTenant(data: TenantProvisioningData): Promise<ProvisionedTenant> {
    // Validate subdomain
    const subdomainValidation = await this.validateSubdomain(data.subdomain);
    if (!subdomainValidation.valid) {
      throw new Error(subdomainValidation.error);
    }

    // Validate email
    const emailValidation = await this.validateEmail(data.adminEmail);
    if (!emailValidation.valid) {
      throw new Error(emailValidation.error);
    }

    // Validate username
    const usernameValidation = await this.validateUsername(data.adminUsername);
    if (!usernameValidation.valid) {
      throw new Error(usernameValidation.error);
    }

    try {
      // Step 1: Create tenant
      const tenantData: InsertTenant = {
        name: data.companyName,
        slug: data.subdomain.toLowerCase(), // slug is required and unique
        subdomain: data.subdomain.toLowerCase(),
        email: data.adminEmail,
        phone: data.phone,
        address: data.address,
        
        // Trial period (15 days)
        status: "trial", // Tenant status enum: trial, active, suspended, cancelled, expired
        trialEndsAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
        
        // Defaults for trial tier
        maxUsers: 5, // Trial limit
        maxClients: 100,
        maxInvoicesPerMonth: 50,
        storageLimit: 1000, // 1GB
      };

      const tenant = await storage.createTenant(tenantData);
      console.log(`✓ Created tenant: ${tenant.id} (${tenant.subdomain})`);

      // Step 2: Hash password and create admin user
      const hashedPassword = await bcrypt.hash(data.adminPassword, 10);
      
      const adminUserData: InsertUser = {
        tenantId: tenant.id,
        username: data.adminUsername,
        email: data.adminEmail,
        name: data.adminName,
        password: hashedPassword,
        
        // Admin role and permissions
        role: "admin",
        status: "active",
        isSuperAdmin: false,
        
        // Optional settings
        timezone: data.timezone || "UTC",
        language: data.language || "en",
      };

      const adminUser = await storage.createUserForProvisioning(adminUserData);
      console.log(`✓ Created admin user: ${adminUser.id} (${adminUser.email})`);

      // Step 3: Create default tenant settings (TODO: Implement createTenantSettings in storage)
      // For now, tenant settings can be created later via the UI
      let settings = null;
      console.log(`ℹ️  Tenant settings will be initialized on first login`);

      // Step 4: Create default templates (TODO: Add when storage methods exist)
      // You can add default invoice templates, email templates, etc. here
      
      // Step 5: Initialize tenant feature flags (TODO: Implement createTenantFeatureFlag in storage)
      // For now, feature flags default to trial tier limitations
      console.log(`ℹ️  Feature flags will use trial tier defaults`);

      // Step 6: Create enquiry record for super admin tracking
      try {
        const enquiryData: InsertEnquiry = {
          companyName: data.companyName,
          contactName: data.adminName,
          email: data.adminEmail,
          phone: data.phone || null,
          status: "converted", // Already converted since tenant was created
          source: "website_signup",
          notes: `Self-service signup. Tenant created: ${tenant.subdomain}. Trial started.`,
          convertedToTenantId: tenant.id,
          convertedAt: new Date(),
        };
        await storage.createEnquiry(enquiryData);
        console.log(`✓ Created enquiry record for super admin tracking`);
      } catch (enquiryError) {
        // Don't fail provisioning if enquiry creation fails
        console.log(`⚠️  Failed to create enquiry record:`, enquiryError);
      }

      // Step 7: Send welcome email to admin
      console.log(`📧 Sending welcome email to ${data.adminEmail}...`);
      await sendWelcomeEmail(storage, {
        adminEmail: data.adminEmail,
        adminName: data.adminName,
        companyName: data.companyName,
        subdomain: data.subdomain,
        trialDays: 15,
      });

      // Step 8: Log tenant creation (TODO: Implement createTenantAuditLog in storage)
      // Audit logging will be added once the storage method is implemented
      console.log(`ℹ️  Audit logging will be enabled in future update`);

      console.log(`\n✅ Tenant provisioning complete for ${tenant.subdomain}!`);

      return {
        tenant,
        adminUser: {
          ...adminUser,
          password: undefined, // Don't return password
        },
        settings,
      };

    } catch (error) {
      console.error("❌ Tenant provisioning failed:", error);
      throw new Error(`Failed to provision tenant: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Deactivate a tenant and all associated users
   */
  /**
   * Deactivate a tenant and all associated users (TODO: Implement updateTenant in storage)
   */
  async deactivateTenant(tenantId: string, reason?: string): Promise<void> {
    // TODO: await storage.updateTenant(tenantId, { status: "inactive", isActive: false });
    console.log(`TODO: Deactivate tenant ${tenantId}. Reason: ${reason}`);
  }

  /**
   * Reactivate a tenant (TODO: Implement updateTenant in storage)
   */
  async reactivateTenant(tenantId: string): Promise<void> {
    // TODO: await storage.updateTenant(tenantId, { status: "active", isActive: true });
    console.log(`TODO: Reactivate tenant ${tenantId}`);
  }
}

// Export singleton instance
export const tenantProvisioning = new TenantProvisioningService();
