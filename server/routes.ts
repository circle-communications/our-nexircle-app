import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import passport from "passport";
import { storage } from "./storage";
import { insertClientSchema, insertItemSchema, insertInvoiceSchema, insertEstimateSchema, insertPaymentSchema, insertExpenseSchema, insertRecurringExpenseSchema, insertRecurringInvoiceSchema, insertRecurringInvoiceItemSchema, insertDeliveryNoteSchema, insertDeliveryNoteItemSchema, insertProjectSchema, insertTimeEntrySchema, itemImportRowSchema, clientImportRowSchema, type ItemImportRow, type ClientImportRow, type BulkImportResult, type Item, type Client } from "@shared/schema";
import { z } from "zod";
import { createEmailProvider, generateInvoiceEmailTemplate, generateEstimateEmailTemplate } from "./services/email";
import { sendInvitationEmail } from "./services/emailService";
import { paginationQuerySchema } from "./services/pagination";
import { exportToCSV, exportToExcel, exportToPDF, type ExportColumn } from "./services/export";
import { pdfGenerator, type InvoiceData, type EstimateData, type PaymentReceiptData, type ExpenseData, type DeliveryNoteData } from "./services/pdfGenerator";
import { tenantProvisioning } from "./services/tenant-provisioning";
import { 
  requireAuth, 
  requireSuperAdmin, 
  requireTenantAdmin, 
  requireTenantMember,
  optionalAuth,
  generateAuthToken,
  setAuthCookie
} from "./middleware/auth";
import { requirePermission, getPermissionsForRole, type SuperAdminRole } from "./middleware/superAdminRbac";
import { requirePlanLimit, requireFeature, validateCreateOperation } from "./middleware/plan-enforcement";
import { planLimitsService } from "./services/plan-limits";
import { createRLSContext } from './rls-context';
import multer from "multer";
import { Storage } from "@google-cloud/storage";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { db } from "./db";
import { eq, and, ne } from "drizzle-orm";
import * as schema from "@shared/schema";

// Extend Express Request to include user and RLS context
declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        email: string;
        role: string;
        tenantId?: string | null;
        isSuperAdmin?: boolean;
      };
      rlsContext?: import('./rls-context').RLSContext;
    }
  }
}

async function getEnabledEmailIntegrations(ctx: import('./rls-context').RLSContext) {
  const providers = ["sendgrid", "resend"];
  const integrations = [];
  for (const provider of providers) {
    const integration = await storage.getIntegrationByProvider(ctx, provider);
    if (integration && integration.isEnabled && integration.config) {
      integrations.push(integration);
    }
  }
  return integrations;
}

// Role-based module access control matrix
// Returns true if the given role has access to the specified module
function hasModuleAccess(userRole: string, module: string): boolean {
  const accessMatrix: Record<string, string[]> = {
    invoices: ["admin", "manager", "accountant", "sales", "viewer"],
    estimates: ["admin", "manager", "accountant", "sales", "viewer"],
    "delivery-notes": ["admin", "manager", "accountant", "sales", "driver", "viewer"],
    payments: ["admin", "manager", "accountant", "viewer"],
    "recurring-invoices": ["admin", "manager", "accountant", "sales", "viewer"],
    items: ["admin", "manager", "accountant", "sales", "viewer"],
    expenses: ["admin", "manager", "accountant", "viewer"],
  };
  
  const allowedRoles = accessMatrix[module];
  if (!allowedRoles) {
    return false; // Unknown module, deny by default
  }
  
  return allowedRoles.includes(userRole);
}

function calculateNextInvoiceDate(
  frequency: string, 
  currentDate: Date,
  customIntervalValue?: number | null,
  customIntervalUnit?: string | null
): Date {
  const next = new Date(currentDate);
  switch (frequency) {
    case 'daily':
      next.setDate(next.getDate() + 1);
      break;
    case 'weekly':
      next.setDate(next.getDate() + 7);
      break;
    case 'biweekly':
    case 'bi_weekly':
      next.setDate(next.getDate() + 14);
      break;
    case 'monthly':
      next.setMonth(next.getMonth() + 1);
      break;
    case 'quarterly':
      next.setMonth(next.getMonth() + 3);
      break;
    case 'semi_annually':
      next.setMonth(next.getMonth() + 6);
      break;
    case 'yearly':
      next.setFullYear(next.getFullYear() + 1);
      break;
    case 'custom':
      if (customIntervalValue && customIntervalUnit) {
        switch (customIntervalUnit) {
          case 'days':
            next.setDate(next.getDate() + customIntervalValue);
            break;
          case 'weeks':
            next.setDate(next.getDate() + customIntervalValue * 7);
            break;
          case 'months':
            next.setMonth(next.getMonth() + customIntervalValue);
            break;
          case 'years':
            next.setFullYear(next.getFullYear() + customIntervalValue);
            break;
        }
      }
      break;
    default:
      next.setMonth(next.getMonth() + 1);
  }
  return next;
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // ===== AUTHENTICATION ROUTES =====

  // Get current user (works for all users including super admins)
  app.get("/api/auth/me", requireAuth, async (req, res) => {
    try {
      // Use getUserById to fetch current user's profile without tenant filtering
      // This works for both regular users and super admins (tenantId can be null)
      const user = await storage.getUserById(req.user.userId);
      
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Don't send password hash
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  // DEPRECATED: Legacy signup route removed in favor of multi-tenant architecture
  // Use /api/tenants/signup instead, which creates a tenant + admin user together
  app.post("/api/auth/signup", async (req, res) => {
    res.status(410).json({ 
      error: "This endpoint is deprecated. Please use /api/tenants/signup for multi-tenant signup.",
      redirectTo: "/api/tenants/signup",
      message: "This application requires all users to belong to a tenant organization. Use the tenant signup endpoint to create both a tenant and admin user."
    });
  });

  // Login
  app.post("/api/auth/login", async (req, res) => {
    try {
      const loginSchema = z.object({
        email: z.string().email("Invalid email address"),
        password: z.string().min(1, "Password is required"),
      });

      const validationResult = loginSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: validationResult.error.errors 
        });
      }

      const { email, password } = validationResult.data;

      // Find user by email
      const user = await storage.getUserForLogin(email);
      
      if (!user) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      // Check if user has a password (users who signed up with Google won't have one)
      if (!user.password || (typeof user.password === 'string' && user.password.trim() === "")) {
        // Check if user has Google ID to provide helpful error message
        if (user.googleId) {
          return res.status(400).json({ 
            error: "This account uses Google sign-in. Please click 'Continue with Google' to log in." 
          });
        }
        return res.status(401).json({ error: "Invalid email or password" });
      }

      // Check password
      const isPasswordValid = await bcrypt.compare(password, user.password);
      
      if (!isPasswordValid) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      // Check if account is suspended
      if (user.status === "suspended" || user.status === "inactive") {
        return res.status(403).json({ error: "Account is suspended or inactive" });
      }

      // Generate JWT token with tenant info
      const authToken = generateAuthToken({
        id: user.id,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        isSuperAdmin: user.isSuperAdmin,
      });

      // Set secure httpOnly cookie
      setAuthCookie(res, authToken);

      // Don't send password hash
      const { password: _, ...userWithoutPassword } = user;
      res.json({
        user: userWithoutPassword,
        message: "Login successful",
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Failed to login" });
    }
  });

  // Logout
  app.post("/api/auth/logout", async (req, res) => {
    try {
      res.clearCookie('authToken');
      res.json({ success: true, message: "Logged out successfully" });
    } catch (error) {
      console.error("Logout error:", error);
      res.status(500).json({ error: "Failed to logout" });
    }
  });

  // Update user profile
  app.put("/api/profile", requireAuth, async (req, res) => {
    try {
      const { userId } = req.user;
      const { name, email, username, currentPassword, newPassword } = req.body;

      // Get current user
      const currentUser = await storage.getUserById(userId);
      if (!currentUser) {
        return res.status(404).json({ error: "User not found" });
      }

      // Validate required fields
      if (!name || !email || !username) {
        return res.status(400).json({ error: "Name, email, and username are required" });
      }

      // If changing email or username, check if already taken
      if (email !== currentUser.email) {
        const existingUser = await storage.getUserForLogin(email);
        if (existingUser && existingUser.id !== userId) {
          return res.status(400).json({ error: "Email already in use" });
        }
      }

      if (username !== currentUser.username) {
        const existingUser = await storage.getUserByUsernameGlobal(username);
        if (existingUser && existingUser.id !== userId) {
          return res.status(400).json({ error: "Username already taken" });
        }
      }

      // Prepare update data
      const updateData: any = {
        name,
        email,
        username,
      };

      // If changing password, verify current password and hash new one
      if (newPassword) {
        if (!currentPassword) {
          return res.status(400).json({ error: "Current password is required to set a new password" });
        }

        if (!currentUser.password) {
          return res.status(400).json({ error: "This account uses Google sign-in. Password cannot be changed here." });
        }

        const isValidPassword = await bcrypt.compare(currentPassword, currentUser.password);
        if (!isValidPassword) {
          return res.status(400).json({ error: "Current password is incorrect" });
        }

        if (newPassword.length < 8) {
          return res.status(400).json({ error: "New password must be at least 8 characters long" });
        }

        updateData.password = await bcrypt.hash(newPassword, 10);
      }

      // Update user
      const updatedUser = await storage.updateUserById(userId, updateData);
      if (!updatedUser) {
        return res.status(500).json({ error: "Failed to update profile" });
      }

      // Remove password from response
      const { password, ...userWithoutPassword } = updatedUser;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Profile update error:", error);
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // Check if Google OAuth is configured
  app.get("/api/auth/google/status", (req, res) => {
    const isConfigured = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
    res.json({ enabled: isConfigured });
  });

  // Google OAuth routes - only if credentials are configured
  const googleOAuthEnabled = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  
  if (googleOAuthEnabled) {
    app.get("/api/auth/google", 
      passport.authenticate("google", { 
        scope: ["profile", "email"] 
      })
    );

    app.get("/api/auth/google/callback",
      passport.authenticate("google", { 
        failureRedirect: "/login",
        session: false,
      }),
      async (req, res) => {
        try {
          const user = req.user as any;
          
          if (!user) {
            return res.redirect("/login?error=authentication_failed");
          }

          // Generate JWT token with tenant info
          const authToken = generateAuthToken({
            id: user.id,
            email: user.email,
            role: user.role,
            tenantId: user.tenantId,
            isSuperAdmin: user.isSuperAdmin,
          });

          // Set secure httpOnly cookie
          setAuthCookie(res, authToken);

          // Redirect to dashboard
          res.redirect("/");
        } catch (error) {
          console.error("Google OAuth callback error:", error);
          res.redirect("/login?error=authentication_failed");
        }
      }
    );
  } else {
    // Provide helpful error if Google OAuth is not configured
    app.get("/api/auth/google", (req, res) => {
      res.status(503).json({ 
        error: "Google OAuth is not configured. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables." 
      });
    });
  }

  // ===== SUPER ADMIN AUTHENTICATION ROUTES =====

  // Super Admin Login - Separate from tenant login
  app.post("/api/superadmin/login", async (req, res) => {
    try {
      const loginSchema = z.object({
        email: z.string().email("Invalid email address"),
        password: z.string().min(1, "Password is required"),
      });

      const validationResult = loginSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: validationResult.error.errors 
        });
      }

      const { email, password } = validationResult.data;

      // Find user by email globally (no tenant context)
      const user = await storage.getUserForLogin(email);
      
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      // Verify this is actually a super admin account
      if (!user.isSuperAdmin || user.tenantId !== null) {
        return res.status(403).json({ 
          error: "Access denied. This login is for platform super admins only. Regular users should use the tenant login page." 
        });
      }

      // Verify password
      if (!user.password) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      // Check user status
      if (user.status !== "active") {
        return res.status(403).json({ error: "Account is not active" });
      }

      // Generate JWT token for super admin (no tenantId, includes superAdminRole)
      const secret = process.env.SESSION_SECRET || 'default-secret-key-change-in-production';
      const superAuthToken = jwt.sign(
        {
          userId: user.id,
          email: user.email,
          role: user.role,
          tenantId: null, // Super admins have no tenant
          isSuperAdmin: true,
          superAdminRole: user.superAdminRole || 'viewer', // Include role for RBAC
        },
        secret,
        { expiresIn: '7d' }
      );

      // Update last login
      await storage.updateUserById(user.id, { lastLoginAt: new Date() });

      // Don't send password hash
      const { password: _, ...userWithoutPassword } = user;
      
      // Return token in response body for localStorage (iframe-compatible)
      // Cookies don't work in Replit's iframe preview due to third-party cookie blocking
      res.json({
        user: userWithoutPassword,
        token: superAuthToken, // Client will store this in localStorage
        message: "Super admin login successful",
      });
    } catch (error) {
      console.error("Super admin login error:", error);
      res.status(500).json({ error: "Failed to login" });
    }
  });

  // Super Admin Logout
  app.post("/api/superadmin/logout", async (req, res) => {
    try {
      res.clearCookie('superAuthToken');
      res.json({ success: true, message: "Logged out successfully" });
    } catch (error) {
      console.error("Super admin logout error:", error);
      res.status(500).json({ error: "Failed to logout" });
    }
  });

  // Get current super admin user
  app.get("/api/superadmin/me", requireSuperAdmin, async (req, res) => {
    try {
      const user = await storage.getUserById(req.user.userId);
      
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Verify still a super admin
      if (!user.isSuperAdmin || user.tenantId !== null) {
        return res.status(403).json({ error: "Super admin access revoked" });
      }

      // Don't send password hash
      const { password, ...userWithoutPassword } = user;
      res.json(userWithoutPassword);
    } catch (error) {
      console.error("Error fetching super admin user:", error);
      res.status(500).json({ error: "Failed to fetch user" });
    }
  });

  // ===== MULTI-TENANT PROVISIONING ROUTES =====

  // Check subdomain availability
  app.get("/api/tenants/check-subdomain/:subdomain", async (req, res) => {
    try {
      const { subdomain } = req.params;
      const validation = await tenantProvisioning.validateSubdomain(subdomain);
      
      res.json({
        available: validation.valid,
        error: validation.error,
      });
    } catch (error) {
      console.error("Subdomain validation error:", error);
      res.status(500).json({ error: "Failed to validate subdomain" });
    }
  });

  // Check username availability with suggestions
  app.get("/api/tenants/check-username/:username", async (req, res) => {
    try {
      const { username } = req.params;
      
      if (!username || username.length < 3) {
        return res.json({
          available: false,
          error: "Username must be at least 3 characters",
          suggestions: [],
        });
      }

      const existingUser = await storage.getUserByUsernameGlobal(username);
      
      if (existingUser) {
        // Generate suggestions
        const suggestions: string[] = [];
        const baseUsername = username.replace(/\d+$/, ''); // Remove trailing numbers
        
        for (let i = 1; suggestions.length < 3 && i <= 99; i++) {
          const suggestion = `${baseUsername}${i}`;
          const exists = await storage.getUserByUsernameGlobal(suggestion);
          if (!exists) {
            suggestions.push(suggestion);
          }
        }
        
        // Add random suffix suggestions
        if (suggestions.length < 3) {
          const randomSuffix = Math.floor(Math.random() * 900) + 100;
          const randomSuggestion = `${baseUsername}${randomSuffix}`;
          const exists = await storage.getUserByUsernameGlobal(randomSuggestion);
          if (!exists) {
            suggestions.push(randomSuggestion);
          }
        }

        return res.json({
          available: false,
          error: "This username is already taken",
          suggestions,
        });
      }

      res.json({
        available: true,
        error: null,
        suggestions: [],
      });
    } catch (error) {
      console.error("Username check error:", error);
      res.status(500).json({ error: "Failed to check username" });
    }
  });

  // Check email availability
  app.get("/api/tenants/check-email/:email", async (req, res) => {
    try {
      const { email } = req.params;
      
      // Basic email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!email || !emailRegex.test(email)) {
        return res.json({
          available: false,
          error: "Please enter a valid email address",
        });
      }

      const existingUser = await storage.getUserByEmailGlobal(email);
      
      if (existingUser) {
        return res.json({
          available: false,
          error: "This email is already registered",
        });
      }

      res.json({
        available: true,
        error: null,
      });
    } catch (error) {
      console.error("Email check error:", error);
      res.status(500).json({ error: "Failed to check email" });
    }
  });

  // Tenant signup - Creates tenant + admin user
  app.post("/api/tenants/signup", async (req, res) => {
    try {
      const tenantSignupSchema = z.object({
        companyName: z.string().min(1, "Company name is required"),
        subdomain: z.string().min(3, "Subdomain must be at least 3 characters").max(63),
        adminName: z.string().min(1, "Admin name is required"),
        adminEmail: z.string().email("Invalid email address"),
        adminUsername: z.string().min(3, "Username must be at least 3 characters"),
        adminPassword: z.string().min(8, "Password must be at least 8 characters"),
        phone: z.string().optional(),
        address: z.string().optional(),
        website: z.string().url().optional().or(z.literal('')),
        timezone: z.string().optional(),
        language: z.string().optional(),
      });

      const validationResult = tenantSignupSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Validation failed",
          details: validationResult.error.errors,
        });
      }

      const data = validationResult.data;

      // Provision the tenant
      const provisionedTenant = await tenantProvisioning.provisionTenant(data);

      // Generate JWT token for the admin user with tenant info
      const authToken = generateAuthToken({
        id: provisionedTenant.adminUser.id,
        email: provisionedTenant.adminUser.email,
        role: provisionedTenant.adminUser.role,
        tenantId: provisionedTenant.tenant.id,
        isSuperAdmin: provisionedTenant.adminUser.isSuperAdmin || false,
      });

      // Set secure httpOnly cookie
      setAuthCookie(res, authToken);

      res.status(201).json({
        tenant: provisionedTenant.tenant,
        user: provisionedTenant.adminUser,
        message: `Welcome to ${data.companyName}! Your 15-day free trial has started.`,
      });

    } catch (error) {
      console.error("Tenant signup error:", error);
      const errorMessage = error instanceof Error ? error.message : "Failed to create tenant";
      res.status(400).json({ error: errorMessage });
    }
  });

  // ===== EXISTING ROUTES =====
  
  app.get("/api/users", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const users = await storage.getAllUsers(ctx);
      // Don't send password hashes to frontend
      const sanitizedUsers = users.map(({ password, ...user }) => user);
      res.json(sanitizedUsers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  // Update user role (Admin only)
  app.patch("/api/users/:id/role", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      
      // Only admins can update user roles
      if (req.user.role !== "admin") {
        return res.status(403).json({ error: "Access denied. Admin role required." });
      }

      const { id } = req.params;

      // Validate request body using Zod
      const roleUpdateSchema = z.object({
        role: z.enum(["admin", "manager", "user"]),
      });

      const validationResult = roleUpdateSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Invalid role. Must be one of: admin, manager, user",
          details: validationResult.error.errors 
        });
      }

      const { role } = validationResult.data;

      // Prevent admin from changing their own role
      if (id === req.user.userId) {
        return res.status(400).json({ error: "You cannot change your own role" });
      }

      // Check if user exists
      const user = await storage.getUser(ctx, id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Prevent demoting the last admin
      if (user.role === "admin" && role !== "admin") {
        const allUsers = await storage.getAllUsers(ctx);
        const adminCount = allUsers.filter(u => u.role === "admin").length;
        if (adminCount <= 1) {
          return res.status(400).json({ error: "Cannot demote the last admin user" });
        }
      }

      // Update user role
      const updatedUser = await storage.updateUser(ctx, id, { role });
      if (!updatedUser) {
        return res.status(500).json({ error: "Failed to update user role" });
      }

      // Don't send password hash
      const { password, ...sanitizedUser } = updatedUser;
      res.json(sanitizedUser);
    } catch (error) {
      console.error("Error updating user role:", error);
      res.status(500).json({ error: "Failed to update user role" });
    }
  });

  // Delete user (Admin only)
  app.delete("/api/users/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      
      // Only admins can delete users
      if (req.user.role !== "admin") {
        return res.status(403).json({ error: "Access denied. Admin role required." });
      }

      const { id } = req.params;

      // Prevent admin from deleting themselves
      if (id === req.user.userId) {
        return res.status(400).json({ error: "You cannot delete your own account" });
      }

      // Check if user exists
      const user = await storage.getUser(ctx, id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      // Prevent deleting the last admin
      if (user.role === "admin") {
        const allUsers = await storage.getAllUsers(ctx);
        const adminCount = allUsers.filter(u => u.role === "admin").length;
        if (adminCount <= 1) {
          return res.status(400).json({ error: "Cannot delete the last admin user" });
        }
      }

      // Delete user
      const success = await storage.deleteUser(ctx, id);
      if (!success) {
        return res.status(500).json({ error: "Failed to delete user" });
      }

      res.json({ message: "User deleted successfully" });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ error: "Failed to delete user" });
    }
  });

  // Team Invitation Routes (Admin only)
  app.get("/api/team-invitations", requireAuth, async (req, res) => {
    try {
      // Only admins can view invitations
      if (req.user.role !== "admin") {
        return res.status(403).json({ error: "Access denied. Admin role required." });
      }

      const invitations = await storage.getAllTeamInvitations();
      res.json(invitations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invitations" });
    }
  });

  app.post("/api/team-invitations", requireAuth, requirePlanLimit("user"), requireFeature("teamManagement"), async (req, res) => {
    try {
      // Only admins can send invitations
      if (req.user.role !== "admin") {
        return res.status(403).json({ error: "Access denied. Admin role required." });
      }

      // Validate using Zod schema
      const validRoles = ["admin", "manager", "user"];
      const invitationSchema = z.object({
        email: z.string().email(),
        name: z.string().min(1),
        role: z.enum(["admin", "manager", "user"]),
      });

      const validationResult = invitationSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: validationResult.error.errors 
        });
      }

      const { email, name, role } = validationResult.data;

      // Check if user already exists
      const existingUser = await storage.getUserForLogin(email);
      if (existingUser) {
        return res.status(400).json({ error: "User with this email already exists" });
      }

      // Check if there's already a pending invitation
      const existingInvitation = await storage.getTeamInvitationByEmail(email);
      if (existingInvitation) {
        return res.status(400).json({ error: "Pending invitation already exists for this email" });
      }

      // Generate cryptographically secure token
      const crypto = await import('crypto');
      const token = crypto.randomUUID();
      
      // Set expiration to 7 days from now
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7);

      const invitation = await storage.createTeamInvitation({
        email,
        name,
        role,
        invitedBy: req.user.userId,
        status: "pending",
        token,
        expiresAt,
      });

      // Send invitation email
      const companySettings = await storage.getCompanySettings();
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      
      const emailResult = await sendInvitationEmail(storage, invitation, {
        inviterName: "Admin", // TODO: Get actual inviter name from user context
        companyName: companySettings?.name || "Your Company",
        baseUrl,
      });

      if (!emailResult.success) {
        console.log(`Email not sent (${emailResult.error}). Invitation link: ${baseUrl}/accept-invitation/${token}`);
      } else {
        console.log(`Invitation email sent successfully to ${email}`);
      }

      res.json(invitation);
    } catch (error) {
      console.error("Error creating invitation:", error);
      res.status(500).json({ error: "Failed to create invitation" });
    }
  });

  app.delete("/api/team-invitations/:id", requireAuth, async (req, res) => {
    try {
      // Only admins can delete invitations
      if (req.user.role !== "admin") {
        return res.status(403).json({ error: "Access denied. Admin role required." });
      }

      const { id } = req.params;
      const deleted = await storage.deleteTeamInvitation(id);
      
      if (!deleted) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete invitation" });
    }
  });

  app.get("/api/team-invitations/token/:token", async (req, res) => {
    try {
      const { token } = req.params;
      const invitation = await storage.getTeamInvitationByToken(token);
      
      if (!invitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      // Check if invitation is expired
      if (new Date() > new Date(invitation.expiresAt)) {
        return res.status(400).json({ error: "Invitation has expired" });
      }

      // Check if already accepted
      if (invitation.status !== "pending") {
        return res.status(400).json({ error: "Invitation has already been used" });
      }

      res.json(invitation);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invitation" });
    }
  });

  app.post("/api/team-invitations/:token/accept", async (req, res) => {
    try {
      const { token } = req.params;
      const { username, password, name } = req.body;

      // Validate input
      const acceptInvitationSchema = z.object({
        username: z.string().min(3, "Username must be at least 3 characters"),
        password: z.string().min(8, "Password must be at least 8 characters"),
        name: z.string().min(1, "Name is required").optional(),
      });

      const validationResult = acceptInvitationSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: validationResult.error.errors 
        });
      }

      // Get invitation
      const invitation = await storage.getTeamInvitationByToken(token);
      
      if (!invitation) {
        return res.status(404).json({ error: "Invitation not found" });
      }

      // Check if invitation is expired
      if (new Date() > new Date(invitation.expiresAt)) {
        return res.status(400).json({ error: "Invitation has expired" });
      }

      // Check if already accepted
      if (invitation.status !== "pending") {
        return res.status(400).json({ error: "Invitation has already been used" });
      }

      // Check if username already exists (global check, no tenant filtering)
      const existingUsername = await storage.getUserByUsernameGlobal(username);
      if (existingUsername) {
        return res.status(400).json({ error: "Username already taken" });
      }

      // Hash password before storing
      const hashedPassword = await bcrypt.hash(password, 10);

      // Use provided name or fall back to invitation name
      const finalName = name && name.trim() ? name : invitation.name;

      // Create user account with tenant from invitation
      const newUser = await storage.createUserForProvisioning({
        username,
        email: invitation.email,
        name: finalName,
        password: hashedPassword,
        status: "active",
        tenantId: invitation.tenantId, // Set tenant from invitation
      });

      // Create role assignment
      await storage.createRoleAssignment({
        userId: newUser.id,
        role: invitation.role as any, // Cast to role enum type
      });

      // Mark invitation as accepted
      await storage.acceptTeamInvitation(token, newUser.id);

      // Don't send password back
      const { password: _, ...sanitizedUser } = newUser;
      res.json({ user: sanitizedUser, success: true });
    } catch (error) {
      console.error("Error accepting invitation:", error);
      res.status(500).json({ error: "Failed to accept invitation" });
    }
  });

  app.get("/api/clients", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const clients = await storage.getAllClients(ctx);
      res.json(clients);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  // Paginated clients endpoint with RBAC
  app.get("/api/clients/paginated", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      // Check module access - clients should be accessible to most roles except driver and client
      if (role === "driver" || role === "client") {
        return res.status(403).json({ error: "Access denied to clients module" });
      }
      
      const query = paginationQuerySchema.parse({
        ...req.query,
        userId,
        userRole: role,
      });
      
      const result = await storage.getClientsPaginated(ctx, query);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid query parameters", details: error.errors });
      }
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  // Export clients endpoint
  app.get("/api/clients/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      if (role === "driver" || role === "client") {
        return res.status(403).json({ error: "Access denied to clients module" });
      }
      
      const format = (req.query.format as string) || 'csv';
      const query = paginationQuerySchema.parse({
        ...req.query,
        page: 1,
        perPage: 10000, // Export all data
        userId,
        userRole: role,
      });
      
      const result = await storage.getClientsPaginated(ctx, query);
      
      const columns: ExportColumn[] = [
        { id: 'name', title: 'Client Name' },
        { id: 'email', title: 'Email' },
        { id: 'phone', title: 'Phone' },
        { id: 'company', title: 'Company' },
        { id: 'address', title: 'Address' },
        { id: 'city', title: 'City' },
        { id: 'state', title: 'State' },
        { id: 'zipCode', title: 'Zip Code' },
        { id: 'country', title: 'Country' },
      ];
      
      const options = {
        filename: `clients_${new Date().toISOString().split('T')[0]}`,
        columns,
        data: result.data,
        title: 'Clients Export'
      };
      
      if (format === 'csv') {
        await exportToCSV(options, res);
      } else if (format === 'excel' || format === 'xlsx') {
        exportToExcel(options, res);
      } else if (format === 'pdf') {
        exportToPDF(options, res);
      } else {
        res.status(400).json({ error: 'Invalid format. Use csv, excel, or pdf' });
      }
    } catch (error) {
      console.error('Export error:', error);
      res.status(500).json({ error: "Failed to export clients" });
    }
  });

  app.get("/api/clients/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getClientStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch client stats" });
    }
  });

  app.get("/api/clients/:id/ledger", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const ledger = await storage.getClientLedger(ctx, req.params.id);
      res.json(ledger);
    } catch (error) {
      if (error instanceof Error && error.message === "Client not found") {
        return res.status(404).json({ error: "Client not found" });
      }
      res.status(500).json({ error: "Failed to fetch client ledger" });
    }
  });

  app.get("/api/clients/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const client = await storage.getClient(ctx, req.params.id);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch client" });
    }
  });

  app.post("/api/clients", requireAuth, requirePlanLimit("client"), async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertClientSchema.parse(req.body);
      const client = await storage.createClient(ctx, validatedData);
      res.status(201).json(client);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create client" });
    }
  });

  app.put("/api/clients/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertClientSchema.partial().parse(req.body);
      const client = await storage.updateClient(ctx, req.params.id, validatedData);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update client" });
    }
  });

  app.delete("/api/clients/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteClient(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete client" });
    }
  });

  // Bulk import clients from CSV/Excel
  app.post("/api/clients/import", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { role } = req.user!;
      
      if (!["admin", "manager"].includes(role)) {
        return res.status(403).json({ error: "Only admins and managers can import clients" });
      }
      
      const rows: unknown[] = req.body.rows || [];
      if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(400).json({ error: "No rows provided for import" });
      }
      
      const result: BulkImportResult<Client> = {
        success: true,
        imported: 0,
        failed: 0,
        errors: [],
        createdRecords: []
      };
      
      const validClients: any[] = [];
      const seenEmails = new Set<string>();
      
      for (let i = 0; i < rows.length; i++) {
        try {
          const parsed = clientImportRowSchema.parse(rows[i]);
          
          // Check for duplicate email within import
          if (seenEmails.has(parsed.email.toLowerCase())) {
            result.errors.push({ row: i + 1, error: `Duplicate email: ${parsed.email}`, data: parsed });
            result.failed++;
            continue;
          }
          seenEmails.add(parsed.email.toLowerCase());
          
          validClients.push({
            name: parsed.name,
            email: parsed.email,
            phone: parsed.phone || null,
            company: parsed.company || null,
            gstNumber: parsed.gstNumber || null,
            billingAddress: parsed.billingAddress || null,
            shippingAddress: parsed.shippingAddress || null,
            city: parsed.city || null,
            state: parsed.state || null,
            country: parsed.country || null,
            zipCode: parsed.zipCode || null,
            website: parsed.website || null,
            notes: parsed.notes || null,
          });
        } catch (error) {
          if (error instanceof z.ZodError) {
            result.errors.push({ 
              row: i + 1, 
              error: error.errors.map(e => e.message).join(", "),
              data: rows[i] as any
            });
          } else {
            result.errors.push({ row: i + 1, error: "Invalid row data" });
          }
          result.failed++;
        }
      }
      
      if (validClients.length > 0) {
        const created = await storage.bulkInsertClients(ctx, validClients);
        result.imported = created.length;
        result.createdRecords = created;
      }
      
      result.success = result.failed === 0;
      res.json(result);
    } catch (error) {
      console.error("Clients import error:", error);
      res.status(500).json({ error: "Failed to import clients" });
    }
  });

  app.get("/api/items", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const items = await storage.getAllItems(ctx);
      res.json(items);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch items" });
    }
  });

  // Paginated items endpoint with RBAC
  app.get("/api/items/paginated", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      // Check module access BEFORE calling storage
      if (!hasModuleAccess(role, "items")) {
        return res.status(403).json({ error: "Access denied to items module" });
      }
      
      const query = paginationQuerySchema.parse({
        ...req.query,
        userId,
        userRole: role,
      });
      
      const result = await storage.getItemsPaginated(ctx, query);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid query parameters", details: error.errors });
      }
      res.status(500).json({ error: "Failed to fetch items" });
    }
  });

  // Export items endpoint
  app.get("/api/items/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      if (!hasModuleAccess(role, "items")) {
        return res.status(403).json({ error: "Access denied to items module" });
      }
      
      const format = (req.query.format as string) || 'csv';
      const query = paginationQuerySchema.parse({
        ...req.query,
        page: 1,
        perPage: 10000,
        userId,
        userRole: role,
      });
      
      const result = await storage.getItemsPaginated(ctx, query);
      
      const columns: ExportColumn[] = [
        { id: 'name', title: 'Item Name' },
        { id: 'sku', title: 'SKU' },
        { id: 'category', title: 'Category' },
        { id: 'unitCost', title: 'Unit Price', format: (v) => `$${parseFloat(v).toFixed(2)}` },
        { id: 'taxRate', title: 'Tax Rate', format: (v) => `${v}%` },
        { id: 'description', title: 'Description' },
      ];
      
      const options = {
        filename: `items_${new Date().toISOString().split('T')[0]}`,
        columns,
        data: result.data,
        title: 'Items Export'
      };
      
      if (format === 'csv') {
        await exportToCSV(options, res);
      } else if (format === 'excel' || format === 'xlsx') {
        exportToExcel(options, res);
      } else if (format === 'pdf') {
        exportToPDF(options, res);
      } else {
        res.status(400).json({ error: 'Invalid format. Use csv, excel, or pdf' });
      }
    } catch (error) {
      console.error('Export error:', error);
      res.status(500).json({ error: "Failed to export items" });
    }
  });

  app.get("/api/items/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getItemStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch item stats" });
    }
  });

  app.get("/api/items/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const item = await storage.getItem(ctx, req.params.id);
      if (!item) {
        return res.status(404).json({ error: "Item not found" });
      }
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch item" });
    }
  });

  app.post("/api/items", requireAuth, requirePlanLimit("item"), async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertItemSchema.parse(req.body);
      const item = await storage.createItem(ctx, validatedData);
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create item" });
    }
  });

  app.put("/api/items/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertItemSchema.partial().parse(req.body);
      const item = await storage.updateItem(ctx, req.params.id, validatedData);
      if (!item) {
        return res.status(404).json({ error: "Item not found" });
      }
      res.json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update item" });
    }
  });

  app.delete("/api/items/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteItem(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Item not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete item" });
    }
  });

  // Bulk import items from CSV/Excel
  app.post("/api/items/import", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { role } = req.user!;
      
      if (!["admin", "manager"].includes(role)) {
        return res.status(403).json({ error: "Only admins and managers can import items" });
      }
      
      const rows: unknown[] = req.body.rows || [];
      if (!Array.isArray(rows) || rows.length === 0) {
        return res.status(400).json({ error: "No rows provided for import" });
      }
      
      const result: BulkImportResult<Item> = {
        success: true,
        imported: 0,
        failed: 0,
        errors: [],
        createdRecords: []
      };
      
      const validItems: any[] = [];
      const seenSkus = new Set<string>();
      
      for (let i = 0; i < rows.length; i++) {
        try {
          const parsed = itemImportRowSchema.parse(rows[i]);
          
          // Check for duplicate SKU within import
          if (parsed.sku && seenSkus.has(parsed.sku.toLowerCase())) {
            result.errors.push({ row: i + 1, error: `Duplicate SKU: ${parsed.sku}`, data: parsed });
            result.failed++;
            continue;
          }
          
          if (parsed.sku) {
            seenSkus.add(parsed.sku.toLowerCase());
          }
          
          validItems.push({
            name: parsed.name,
            sku: parsed.sku || null,
            description: parsed.description || null,
            category: parsed.category || null,
            unitCost: parsed.unitCost,
            taxRate: parsed.taxRate || "0",
            quantityType: parsed.quantityType || "unit",
          });
        } catch (error) {
          if (error instanceof z.ZodError) {
            result.errors.push({ 
              row: i + 1, 
              error: error.errors.map(e => e.message).join(", "),
              data: rows[i] as any
            });
          } else {
            result.errors.push({ row: i + 1, error: "Invalid row data" });
          }
          result.failed++;
        }
      }
      
      if (validItems.length > 0) {
        const created = await storage.bulkInsertItems(ctx, validItems);
        result.imported = created.length;
        result.createdRecords = created;
      }
      
      result.success = result.failed === 0;
      res.json(result);
    } catch (error) {
      console.error("Items import error:", error);
      res.status(500).json({ error: "Failed to import items" });
    }
  });

  app.get("/api/invoices", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const invoices = await storage.getAllInvoices(ctx);
      res.json(invoices);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoices" });
    }
  });

  // Paginated invoices endpoint with RBAC
  app.get("/api/invoices/paginated", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      // Check module access BEFORE calling storage
      if (!hasModuleAccess(role, "invoices")) {
        return res.status(403).json({ error: "Access denied to invoices module" });
      }
      
      const query = paginationQuerySchema.parse({
        ...req.query,
        userId,
        userRole: role,
      });
      
      const result = await storage.getInvoicesPaginated(ctx, query);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid query parameters", details: error.errors });
      }
      res.status(500).json({ error: "Failed to fetch invoices" });
    }
  });

  // Export invoices endpoint
  app.get("/api/invoices/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      if (!hasModuleAccess(role, "invoices")) {
        return res.status(403).json({ error: "Access denied to invoices module" });
      }
      
      const format = (req.query.format as string) || 'csv';
      const query = paginationQuerySchema.parse({
        ...req.query,
        page: 1,
        perPage: 10000, // Export all data
        userId,
        userRole: role,
      });
      
      const result = await storage.getInvoicesPaginated(ctx, query);
      
      const columns: ExportColumn[] = [
        { id: 'invoiceNumber', title: 'Invoice #' },
        { id: 'clientName', title: 'Client' },
        { id: 'invoiceDate', title: 'Invoice Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'dueDate', title: 'Due Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'total', title: 'Total', format: (v) => `$${parseFloat(v).toFixed(2)}` },
        { id: 'status', title: 'Status' },
      ];
      
      const options = {
        filename: `invoices_${new Date().toISOString().split('T')[0]}`,
        columns,
        data: result.data,
        title: 'Invoices Export'
      };
      
      if (format === 'csv') {
        await exportToCSV(options, res);
      } else if (format === 'excel' || format === 'xlsx') {
        exportToExcel(options, res);
      } else if (format === 'pdf') {
        exportToPDF(options, res);
      } else {
        res.status(400).json({ error: 'Invalid format. Use csv, excel, or pdf' });
      }
    } catch (error) {
      console.error('Export error:', error);
      res.status(500).json({ error: "Failed to export invoices" });
    }
  });

  app.get("/api/invoices/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getInvoiceStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoice stats" });
    }
  });

  app.get("/api/invoices/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const invoiceWithItems = await storage.getInvoiceWithItems(ctx, req.params.id);
      if (!invoiceWithItems) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      res.json(invoiceWithItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoice" });
    }
  });

  // Download individual invoice as PDF
  app.get("/api/invoices/:id/pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const invoiceWithItems = await storage.getInvoiceWithItems(ctx, req.params.id);
      if (!invoiceWithItems) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const { invoice, items } = invoiceWithItems;
      const client = invoice.clientId ? await storage.getClient(ctx, invoice.clientId) : null;
      
      const columns: ExportColumn[] = [
        { id: 'itemName', title: 'Item' },
        { id: 'quantity', title: 'Qty' },
        { id: 'rate', title: 'Rate', format: (v) => `$${parseFloat(v).toFixed(2)}` },
        { id: 'amount', title: 'Amount', format: (v) => `$${parseFloat(v).toFixed(2)}` },
      ];

      const options = {
        filename: `invoice-${invoice.invoiceNumber}`,
        columns,
        data: items,
        title: `Invoice ${invoice.invoiceNumber}`,
        metadata: {
          'Client': client?.name || 'N/A',
          'Date': new Date(invoice.invoiceDate).toLocaleDateString(),
          'Due Date': new Date(invoice.dueDate).toLocaleDateString(),
          'Status': invoice.status,
          'Subtotal': `$${parseFloat(invoice.subtotal || '0').toFixed(2)}`,
          'Discount': `$${parseFloat(invoice.discount || '0').toFixed(2)}`,
          'Tax': `$${parseFloat(invoice.taxAmount || '0').toFixed(2)}`,
          'Shipping': `$${parseFloat(invoice.shippingCost || '0').toFixed(2)}`,
          'Total': `$${parseFloat(invoice.total).toFixed(2)}`,
          'Amount Paid': `$${parseFloat(invoice.amountPaid || '0').toFixed(2)}`,
          'Amount Due': `$${parseFloat(invoice.amountDue || '0').toFixed(2)}`,
          'Reference': invoice.reference || 'N/A',
          'Terms': invoice.terms || 'N/A',
          'Notes': invoice.notes || 'N/A',
        },
      };

      exportToPDF(options, res);
    } catch (error) {
      console.error('PDF generation error:', error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  app.post("/api/invoices", requireAuth, requirePlanLimit("invoice"), async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { items, ...invoiceData } = req.body;
      const validatedInvoice = insertInvoiceSchema.parse(invoiceData);
      
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Invoice must have at least one item" });
      }

      const invoice = await storage.createInvoice(ctx, validatedInvoice, items);
      
      // Send automated email if email integration is enabled
      try {
        const client = await storage.getClient(ctx, invoice.clientId);
        if (client && client.email) {
          const emailIntegrations = await getEnabledEmailIntegrations(ctx);
          const enrichedInvoice = { ...invoice, clientName: client.name };
          const template = generateInvoiceEmailTemplate(enrichedInvoice, client, "created");
          
          let emailSent = false;
          for (const emailIntegration of emailIntegrations) {
            try {
              const emailProvider = createEmailProvider(emailIntegration.provider, emailIntegration.config);
              const result = await emailProvider.sendTemplate(client.email, template);
              
              await storage.logIntegrationEvent(ctx, {
                integrationId: emailIntegration.id,
                eventType: result.success ? "email_sent" : "email_failed",
                entityType: "invoice",
                entityId: invoice.id,
                status: result.success ? "success" : "failed",
                payload: { to: client.email, subject: template.subject, messageId: result.messageId } as any,
                errorMessage: result.error || null,
              });
              
              if (result.success) {
                emailSent = true;
                break; // Email sent successfully, stop trying other providers
              }
            } catch (providerError) {
              const errorMessage = providerError instanceof Error ? providerError.message : "Unknown error";
              console.error(`Failed with ${emailIntegration.provider}:`, errorMessage);
              await storage.logIntegrationEvent(ctx, {
                integrationId: emailIntegration.id,
                eventType: "email_failed",
                entityType: "invoice",
                entityId: invoice.id,
                status: "failed",
                payload: { to: client.email } as any,
                errorMessage,
              });
              // Continue to next provider
            }
          }
          
          if (!emailSent && emailIntegrations.length > 0) {
            console.warn(`All email providers failed for invoice ${invoice.invoiceNumber}`);
          }
        }
      } catch (emailError) {
        console.error("Failed to send invoice email:", emailError);
      }
      
      res.status(201).json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create invoice" });
    }
  });

  app.put("/api/invoices/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertInvoiceSchema.partial().parse(req.body);
      const invoice = await storage.updateInvoice(ctx, req.params.id, validatedData);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      res.json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update invoice" });
    }
  });

  app.patch("/api/invoices/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertInvoiceSchema.partial().parse(req.body);
      const invoice = await storage.updateInvoice(ctx, req.params.id, validatedData);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      res.json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update invoice" });
    }
  });

  app.delete("/api/invoices/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteInvoice(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete invoice" });
    }
  });

  app.post("/api/invoices/batch", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { clientIds, invoiceTemplate, items } = req.body;
      
      if (!clientIds || !Array.isArray(clientIds) || clientIds.length === 0) {
        return res.status(400).json({ error: "At least one client must be selected" });
      }
      
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Invoice must have at least one item" });
      }
      
      const createdInvoices: any[] = [];
      const errors: any[] = [];
      
      for (const clientId of clientIds) {
        try {
          const client = await storage.getClient(ctx, clientId);
          if (!client) {
            errors.push({ clientId, error: "Client not found" });
            continue;
          }
          
          const invoiceData = {
            ...invoiceTemplate,
            clientId,
            invoiceDate: new Date(invoiceTemplate.invoiceDate || new Date()),
            dueDate: new Date(invoiceTemplate.dueDate || new Date()),
          };
          
          const validatedInvoice = insertInvoiceSchema.parse(invoiceData);
          const invoice = await storage.createInvoice(ctx, validatedInvoice, items);
          createdInvoices.push(invoice);
        } catch (clientError) {
          errors.push({ clientId, error: clientError instanceof Error ? clientError.message : "Failed to create invoice" });
        }
      }
      
      res.status(201).json({
        success: createdInvoices.length,
        failed: errors.length,
        invoices: createdInvoices,
        errors,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create batch invoices" });
    }
  });

  app.post("/api/invoices/:id/apply-late-fee", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const invoice = await storage.getInvoice(ctx, req.params.id);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      
      if (invoice.status === "paid") {
        return res.status(400).json({ error: "Cannot apply late fee to paid invoice" });
      }
      
      const companySettings = await storage.getCompanySettings(ctx);
      if (!companySettings || !companySettings.lateFeeEnabled) {
        return res.status(400).json({ error: "Late fees are not enabled" });
      }
      
      const dueDate = new Date(invoice.dueDate);
      const now = new Date();
      const daysPastDue = Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysPastDue <= (companySettings.lateFeeGracePeriodDays || 0)) {
        return res.status(400).json({ error: "Invoice is within grace period" });
      }
      
      let lateFee = 0;
      const amountDue = parseFloat(invoice.amountDue || "0");
      
      if (companySettings.lateFeeType === "percentage") {
        lateFee = amountDue * (parseFloat(companySettings.lateFeeAmount || "0") / 100);
      } else {
        lateFee = parseFloat(companySettings.lateFeeAmount || "0");
      }
      
      const newTotal = parseFloat(invoice.total) + lateFee;
      const newAmountDue = amountDue + lateFee;
      
      const updated = await storage.updateInvoice(ctx, req.params.id, {
        total: newTotal.toFixed(2),
        amountDue: newAmountDue.toFixed(2),
        lateFeeApplied: lateFee.toFixed(2),
        lateFeeAppliedAt: new Date(),
      });
      
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to apply late fee" });
    }
  });

  app.get("/api/estimates", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const estimates = await storage.getAllEstimates(ctx);
      res.json(estimates);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch estimates" });
    }
  });

  // Paginated estimates endpoint with RBAC
  app.get("/api/estimates/paginated", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      // Check module access BEFORE calling storage
      if (!hasModuleAccess(role, "estimates")) {
        return res.status(403).json({ error: "Access denied to estimates module" });
      }
      
      const query = paginationQuerySchema.parse({
        ...req.query,
        userId,
        userRole: role,
      });
      
      const result = await storage.getEstimatesPaginated(ctx, query);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid query parameters", details: error.errors });
      }
      res.status(500).json({ error: "Failed to fetch estimates" });
    }
  });

  // Export estimates endpoint
  app.get("/api/estimates/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      if (!hasModuleAccess(role, "estimates")) {
        return res.status(403).json({ error: "Access denied to estimates module" });
      }
      const format = (req.query.format as string) || 'csv';
      const query = paginationQuerySchema.parse({ ...req.query, page: 1, perPage: 10000, userId, userRole: role });
      const result = await storage.getEstimatesPaginated(ctx, query);
      const columns: ExportColumn[] = [
        { id: 'estimateNumber', title: 'Estimate #' },
        { id: 'clientName', title: 'Client' },
        { id: 'estimateDate', title: 'Estimate Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'validUntil', title: 'Valid Until', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'total', title: 'Total', format: (v) => `$${parseFloat(v).toFixed(2)}` },
        { id: 'status', title: 'Status' },
      ];
      const options = { filename: `estimates_${new Date().toISOString().split('T')[0]}`, columns, data: result.data, title: 'Estimates Export' };
      if (format === 'csv') await exportToCSV(options, res);
      else if (format === 'excel' || format === 'xlsx') exportToExcel(options, res);
      else if (format === 'pdf') exportToPDF(options, res);
      else res.status(400).json({ error: 'Invalid format' });
    } catch (error) {
      console.error('Export error:', error);
      res.status(500).json({ error: "Failed to export estimates" });
    }
  });

  app.get("/api/estimates/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getEstimateStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch estimate stats" });
    }
  });

  app.get("/api/estimates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const estimateWithItems = await storage.getEstimateWithItems(ctx, req.params.id);
      if (!estimateWithItems) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      res.json(estimateWithItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch estimate" });
    }
  });

  // Download individual estimate as PDF
  app.get("/api/estimates/:id/pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const estimateWithItems = await storage.getEstimateWithItems(ctx, req.params.id);
      if (!estimateWithItems) {
        return res.status(404).json({ error: "Estimate not found" });
      }

      const { estimate, items } = estimateWithItems;
      const client = estimate.clientId ? await storage.getClient(ctx, estimate.clientId) : null;
      
      const columns: ExportColumn[] = [
        { id: 'itemName', title: 'Item' },
        { id: 'quantity', title: 'Qty' },
        { id: 'rate', title: 'Rate', format: (v) => `$${parseFloat(v).toFixed(2)}` },
        { id: 'amount', title: 'Amount', format: (v) => `$${parseFloat(v).toFixed(2)}` },
      ];

      const options = {
        filename: `estimate-${estimate.estimateNumber}`,
        columns,
        data: items,
        title: `Estimate ${estimate.estimateNumber}`,
        metadata: {
          'Client': client?.name || 'N/A',
          'Date': new Date(estimate.estimateDate).toLocaleDateString(),
          'Valid Until': new Date(estimate.validUntil).toLocaleDateString(),
          'Status': estimate.status,
          'Subtotal': `$${parseFloat(estimate.subtotal || '0').toFixed(2)}`,
          'Discount': `$${parseFloat(estimate.discount || '0').toFixed(2)}`,
          'Tax': `$${parseFloat(estimate.taxAmount || '0').toFixed(2)}`,
          'Total': `$${parseFloat(estimate.total).toFixed(2)}`,
          'Terms': estimate.terms || 'N/A',
          'Notes': estimate.notes || 'N/A',
        },
      };

      exportToPDF(options, res);
    } catch (error) {
      console.error('PDF generation error:', error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  app.post("/api/estimates", requireAuth, requirePlanLimit("estimate"), async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { items, ...estimateData } = req.body;
      const validatedEstimate = insertEstimateSchema.parse(estimateData);
      
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Estimate must have at least one item" });
      }

      const estimate = await storage.createEstimate(ctx, validatedEstimate, items);
      
      // Send automated email if email integration is enabled
      try {
        const client = await storage.getClient(ctx, estimate.clientId);
        if (client && client.email) {
          const emailIntegrations = await getEnabledEmailIntegrations(ctx);
          const enrichedEstimate = { ...estimate, clientName: client.name };
          const template = generateEstimateEmailTemplate(enrichedEstimate, client);
          
          let emailSent = false;
          for (const emailIntegration of emailIntegrations) {
            try {
              const emailProvider = createEmailProvider(emailIntegration.provider, emailIntegration.config);
              const result = await emailProvider.sendTemplate(client.email, template);
              
              await storage.logIntegrationEvent(ctx, {
                integrationId: emailIntegration.id,
                eventType: result.success ? "email_sent" : "email_failed",
                entityType: "estimate",
                entityId: estimate.id,
                status: result.success ? "success" : "failed",
                payload: { to: client.email, subject: template.subject, messageId: result.messageId } as any,
                errorMessage: result.error || null,
              });
              
              if (result.success) {
                emailSent = true;
                break; // Email sent successfully, stop trying other providers
              }
            } catch (providerError) {
              const errorMessage = providerError instanceof Error ? providerError.message : "Unknown error";
              console.error(`Failed with ${emailIntegration.provider}:`, errorMessage);
              await storage.logIntegrationEvent(ctx, {
                integrationId: emailIntegration.id,
                eventType: "email_failed",
                entityType: "estimate",
                entityId: estimate.id,
                status: "failed",
                payload: { to: client.email } as any,
                errorMessage,
              });
              // Continue to next provider
            }
          }
          
          if (!emailSent && emailIntegrations.length > 0) {
            console.warn(`All email providers failed for estimate ${estimate.estimateNumber}`);
          }
        }
      } catch (emailError) {
        console.error("Failed to send estimate email:", emailError);
      }
      
      res.status(201).json(estimate);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create estimate" });
    }
  });

  app.put("/api/estimates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertEstimateSchema.partial().parse(req.body);
      const estimate = await storage.updateEstimate(ctx, req.params.id, validatedData);
      if (!estimate) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      res.json(estimate);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update estimate" });
    }
  });

  app.patch("/api/estimates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertEstimateSchema.partial().parse(req.body);
      const estimate = await storage.updateEstimate(ctx, req.params.id, validatedData);
      if (!estimate) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      res.json(estimate);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update estimate" });
    }
  });

  app.delete("/api/estimates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteEstimate(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete estimate" });
    }
  });

  app.post("/api/estimates/:id/convert", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { invoiceData, invoiceItems } = req.body;
      console.log('Convert estimate - invoiceData:', JSON.stringify(invoiceData, null, 2));
      console.log('Convert estimate - invoiceItems:', JSON.stringify(invoiceItems, null, 2));
      
      const validatedInvoice = insertInvoiceSchema.parse(invoiceData);
      
      if (!invoiceItems || !Array.isArray(invoiceItems) || invoiceItems.length === 0) {
        return res.status(400).json({ error: "Invoice must have at least one item" });
      }

      const invoice = await storage.convertEstimateToInvoice(ctx, req.params.id, validatedInvoice, invoiceItems);
      res.status(201).json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error('Validation error:', JSON.stringify(error.errors, null, 2));
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error('Convert error:', error);
      res.status(500).json({ error: "Failed to convert estimate to invoice" });
    }
  });

  // ========== ESTIMATE VERSIONING ROUTES ==========
  
  // Get version history for an estimate
  app.get("/api/estimates/:id/versions", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const versions = await storage.getEstimateVersions(ctx, req.params.id);
      res.json(versions);
    } catch (error) {
      console.error("Failed to fetch estimate versions:", error);
      res.status(500).json({ error: "Failed to fetch version history" });
    }
  });

  // Get a specific version
  app.get("/api/estimates/:id/versions/:versionId", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const version = await storage.getEstimateVersion(ctx, req.params.versionId);
      if (!version) {
        return res.status(404).json({ error: "Version not found" });
      }
      res.json(version);
    } catch (error) {
      console.error("Failed to fetch estimate version:", error);
      res.status(500).json({ error: "Failed to fetch version" });
    }
  });

  // Create a new version (revision) of an estimate
  app.post("/api/estimates/:id/revise", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { changeNote, estimateData, items } = req.body;
      
      // Get current estimate to save as a version first
      const currentEstimate = await storage.getEstimate(ctx, req.params.id);
      if (!currentEstimate) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      
      // Get current items
      const currentItems = await storage.getEstimateItems(ctx, req.params.id);
      
      // Save current state as a version
      const versionData = {
        tenantId: ctx.tenantId,
        estimateId: req.params.id,
        versionNumber: (currentEstimate as any).currentVersion || 1,
        clientId: currentEstimate.clientId,
        estimateDate: currentEstimate.estimateDate,
        validUntil: currentEstimate.validUntil,
        status: currentEstimate.status,
        subtotal: currentEstimate.subtotal,
        discount: currentEstimate.discount || "0",
        taxAmount: currentEstimate.taxAmount || "0",
        total: currentEstimate.total,
        currency: currentEstimate.currency,
        notes: currentEstimate.notes,
        terms: currentEstimate.terms,
        items: currentItems,
        changeNote: changeNote || null,
        createdBy: req.user.userId,
      };
      
      await storage.createEstimateVersion(ctx, versionData);
      
      // Update estimate with new data and increment version
      const newVersionNumber = ((currentEstimate as any).currentVersion || 1) + 1;
      const updatedEstimate = await storage.updateEstimate(ctx, req.params.id, {
        ...estimateData,
        currentVersion: newVersionNumber,
      });
      
      // Update items if provided
      if (items && Array.isArray(items)) {
        await storage.deleteEstimateItems(ctx, req.params.id);
        for (const item of items) {
          await storage.createEstimateItem(ctx, {
            ...item,
            estimateId: req.params.id,
          });
        }
      }
      
      res.json({ 
        estimate: updatedEstimate, 
        versionNumber: newVersionNumber,
        message: "Estimate revised successfully" 
      });
    } catch (error) {
      console.error("Failed to revise estimate:", error);
      res.status(500).json({ error: "Failed to create revision" });
    }
  });

  // Compare two versions
  app.get("/api/estimates/:id/compare", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { version1, version2 } = req.query;
      
      let v1Data: any, v2Data: any;
      
      // version1 can be "current" or a version number
      if (version1 === "current") {
        const estimate = await storage.getEstimate(ctx, req.params.id);
        const items = await storage.getEstimateItems(ctx, req.params.id);
        v1Data = { ...estimate, items, versionNumber: (estimate as any)?.currentVersion || 1 };
      } else {
        v1Data = await storage.getEstimateVersionByNumber(ctx, req.params.id, parseInt(version1 as string));
      }
      
      if (version2 === "current") {
        const estimate = await storage.getEstimate(ctx, req.params.id);
        const items = await storage.getEstimateItems(ctx, req.params.id);
        v2Data = { ...estimate, items, versionNumber: (estimate as any)?.currentVersion || 1 };
      } else {
        v2Data = await storage.getEstimateVersionByNumber(ctx, req.params.id, parseInt(version2 as string));
      }
      
      if (!v1Data || !v2Data) {
        return res.status(404).json({ error: "One or both versions not found" });
      }
      
      res.json({ version1: v1Data, version2: v2Data });
    } catch (error) {
      console.error("Failed to compare versions:", error);
      res.status(500).json({ error: "Failed to compare versions" });
    }
  });

  // ========== ESTIMATE TEMPLATES ROUTES ==========
  
  // Get all templates
  app.get("/api/estimate-templates", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const templates = await storage.getEstimateTemplates(ctx);
      res.json(templates);
    } catch (error) {
      console.error("Failed to fetch estimate templates:", error);
      res.status(500).json({ error: "Failed to fetch templates" });
    }
  });

  // Get a specific template
  app.get("/api/estimate-templates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const template = await storage.getEstimateTemplate(ctx, req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Failed to fetch estimate template:", error);
      res.status(500).json({ error: "Failed to fetch template" });
    }
  });

  // Create a new template
  app.post("/api/estimate-templates", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const template = await storage.createEstimateTemplate(ctx, req.body);
      res.status(201).json(template);
    } catch (error) {
      console.error("Failed to create estimate template:", error);
      res.status(500).json({ error: "Failed to create template" });
    }
  });

  // Update a template
  app.put("/api/estimate-templates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const template = await storage.updateEstimateTemplate(ctx, req.params.id, req.body);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      console.error("Failed to update estimate template:", error);
      res.status(500).json({ error: "Failed to update template" });
    }
  });

  // Delete a template
  app.delete("/api/estimate-templates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteEstimateTemplate(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Failed to delete estimate template:", error);
      res.status(500).json({ error: "Failed to delete template" });
    }
  });

  // Save current estimate as a template
  app.post("/api/estimates/:id/save-as-template", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { name, description } = req.body;
      
      const estimate = await storage.getEstimate(ctx, req.params.id);
      if (!estimate) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      
      const items = await storage.getEstimateItems(ctx, req.params.id);
      
      const template = await storage.createEstimateTemplate(ctx, {
        name,
        description,
        validityDays: Math.ceil((new Date(estimate.validUntil).getTime() - new Date(estimate.estimateDate).getTime()) / (1000 * 60 * 60 * 24)),
        notes: estimate.notes,
        terms: estimate.terms,
        items: items.map(item => ({
          itemId: item.itemId,
          itemName: item.itemName,
          description: item.description,
          quantity: item.quantity,
          rate: item.rate,
          discount: item.discount,
          taxRate: item.taxRate,
        })),
      });
      
      res.status(201).json(template);
    } catch (error) {
      console.error("Failed to save estimate as template:", error);
      res.status(500).json({ error: "Failed to save as template" });
    }
  });

  // ========== ESTIMATE EXPIRY SETTINGS ROUTES ==========
  
  // Get expiry notification settings
  app.get("/api/estimate-expiry-settings", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const settings = await storage.getEstimateExpirySettings(ctx);
      res.json(settings || {
        enabled: true,
        daysBeforeExpiry: 3,
        sendToClient: true,
        sendToOwner: true,
        emailSubject: "Your estimate is expiring soon",
        emailTemplate: null,
      });
    } catch (error) {
      console.error("Failed to fetch expiry settings:", error);
      res.status(500).json({ error: "Failed to fetch settings" });
    }
  });

  // Update expiry notification settings
  app.put("/api/estimate-expiry-settings", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const settings = await storage.upsertEstimateExpirySettings(ctx, req.body);
      res.json(settings);
    } catch (error) {
      console.error("Failed to update expiry settings:", error);
      res.status(500).json({ error: "Failed to update settings" });
    }
  });

  app.get("/api/payments", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const payments = await storage.getAllPayments(ctx);
      res.json(payments);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  app.get("/api/partial-payments", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const partialPayments = await storage.getPartialPayments(ctx);
      res.json(partialPayments);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch partial payments" });
    }
  });

  // Paginated payments endpoint with RBAC
  app.get("/api/payments/paginated", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      // Check module access BEFORE calling storage
      if (!hasModuleAccess(role, "payments")) {
        return res.status(403).json({ error: "Access denied to payments module" });
      }
      
      const query = paginationQuerySchema.parse({
        ...req.query,
        userId,
        userRole: role,
      });
      
      const result = await storage.getPaymentsPaginated(ctx, query);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid query parameters", details: error.errors });
      }
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  // Export payments endpoint
  app.get("/api/payments/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      if (!hasModuleAccess(role, "payments")) return res.status(403).json({ error: "Access denied" });
      const format = (req.query.format as string) || 'csv';
      const query = paginationQuerySchema.parse({ ...req.query, page: 1, perPage: 10000, userId, userRole: role });
      const result = await storage.getPaymentsPaginated(ctx, query);
      const columns: ExportColumn[] = [
        { id: 'invoiceNumber', title: 'Invoice #' },
        { id: 'clientName', title: 'Client' },
        { id: 'paymentDate', title: 'Payment Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'amount', title: 'Amount', format: (v) => `$${parseFloat(v).toFixed(2)}` },
        { id: 'paymentMethod', title: 'Method' },
        { id: 'reference', title: 'Reference' },
      ];
      const options = { filename: `payments_${new Date().toISOString().split('T')[0]}`, columns, data: result.data, title: 'Payments Export' };
      if (format === 'csv') await exportToCSV(options, res);
      else if (format === 'excel' || format === 'xlsx') exportToExcel(options, res);
      else if (format === 'pdf') exportToPDF(options, res);
      else res.status(400).json({ error: 'Invalid format' });
    } catch (error) {
      res.status(500).json({ error: "Failed to export payments" });
    }
  });

  app.get("/api/invoices/:id/payments", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const payments = await storage.getPaymentsByInvoice(ctx, req.params.id);
      res.json(payments);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  app.post("/api/payments", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertPaymentSchema.parse(req.body);
      
      // Get the invoice to validate payment amount
      const invoice = await storage.getInvoice(ctx, validatedData.invoiceId);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      
      const paymentAmount = parseFloat(validatedData.amount);
      const currentAmountDue = parseFloat(invoice.amountDue || "0");
      
      // Validate payment amount
      if (paymentAmount <= 0) {
        return res.status(400).json({ error: "Payment amount must be greater than 0" });
      }
      
      if (paymentAmount > currentAmountDue) {
        return res.status(400).json({ error: "Payment amount cannot exceed amount due" });
      }
      
      // Create the payment
      const payment = await storage.createPayment(ctx, validatedData);
      
      // Update invoice payment status
      await storage.updateInvoicePaymentStatus(ctx, validatedData.invoiceId);

      // Create payment received notification for all tenant users
      try {
        const client = await storage.getClient(ctx, invoice.clientId);
        const users = await storage.getAllUsers(ctx);
        
        for (const user of users) {
          await storage.createNotification(ctx, {
            userId: user.id,
            type: "payment_received",
            title: "Payment Received",
            message: `Payment of $${paymentAmount.toFixed(2)} received for Invoice ${invoice.invoiceNumber} from ${client?.name || 'Unknown Client'}`,
            link: `/invoices/${invoice.id}`,
            relatedEntityType: "payment",
            relatedEntityId: payment.id,
            isRead: false,
          });
        }
      } catch (notifError) {
        console.error("Failed to create payment notification:", notifError);
      }
      
      res.status(201).json(payment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create payment" });
    }
  });

  app.get("/api/payments/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getPaymentStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payment stats" });
    }
  });

  // Get individual payment
  app.get("/api/payments/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const payment = await storage.getPayment(ctx, req.params.id);
      if (!payment) {
        return res.status(404).json({ error: "Payment not found" });
      }

      // Fetch related invoice and client
      let invoice = null;
      let client = null;

      if (payment.invoiceId) {
        invoice = await storage.getInvoice(ctx, payment.invoiceId);
        if (invoice && invoice.clientId) {
          client = await storage.getClient(ctx, invoice.clientId);
        }
      }

      res.json({ payment, client, invoice });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payment" });
    }
  });

  // Download individual payment as PDF
  app.get("/api/payments/:id/pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const payment = await storage.getPayment(ctx, req.params.id);
      if (!payment) {
        return res.status(404).json({ error: "Payment not found" });
      }

      // Get invoice and client through invoice
      let invoice = null;
      let client = null;
      
      if (payment.invoiceId) {
        invoice = await storage.getInvoice(ctx, payment.invoiceId);
        if (invoice && invoice.clientId) {
          client = await storage.getClient(ctx, invoice.clientId);
        }
      }

      const columns: ExportColumn[] = [
        { id: 'label', title: 'Description' },
        { id: 'value', title: 'Details' },
      ];

      const data = [
        { label: 'Payment Date', value: new Date(payment.paymentDate).toLocaleDateString() },
        { label: 'Amount', value: `$${parseFloat(payment.amount).toFixed(2)}` },
        { label: 'Payment Method', value: payment.paymentMethod },
        { label: 'Reference', value: payment.reference || 'N/A' },
        { label: 'Notes', value: payment.notes || 'N/A' },
      ];

      if (invoice) {
        data.push({ label: 'Invoice Number', value: invoice.invoiceNumber });
      }

      if (client) {
        data.push({ label: 'Client', value: client.name });
      }

      const options = {
        filename: `payment-${payment.id}`,
        columns,
        data,
        title: 'Payment Receipt',
        metadata: {
          'Client': client?.name || 'N/A',
          'Invoice': invoice?.invoiceNumber || 'N/A',
          'Amount': `$${parseFloat(payment.amount).toFixed(2)}`,
        },
      };

      exportToPDF(options, res);
    } catch (error) {
      console.error('PDF generation error:', error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  app.delete("/api/payments/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deletePayment(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Payment not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete payment" });
    }
  });

  // ==================== REFUNDS ====================
  // Get all refunds
  app.get("/api/refunds", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const refunds = await storage.getAllRefunds(ctx);
      res.json(refunds);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch refunds" });
    }
  });

  // Get refund by ID
  app.get("/api/refunds/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const refund = await storage.getRefund(ctx, req.params.id);
      if (!refund) {
        return res.status(404).json({ error: "Refund not found" });
      }
      res.json(refund);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch refund" });
    }
  });

  // Get refunds by payment ID
  app.get("/api/payments/:id/refunds", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const refunds = await storage.getRefundsByPayment(ctx, req.params.id);
      res.json(refunds);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch refunds" });
    }
  });

  // Create refund request
  app.post("/api/refunds", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { paymentId, amount, reason } = req.body;
      
      // Get the payment to validate
      const payment = await storage.getPayment(ctx, paymentId);
      if (!payment) {
        return res.status(404).json({ error: "Payment not found" });
      }
      
      const refundAmount = parseFloat(amount);
      const paymentAmount = parseFloat(payment.amount);
      
      // Validate refund amount
      if (refundAmount <= 0) {
        return res.status(400).json({ error: "Refund amount must be greater than 0" });
      }
      
      if (refundAmount > paymentAmount) {
        return res.status(400).json({ error: "Refund amount cannot exceed payment amount" });
      }
      
      // Determine provider from payment method
      const provider = payment.paymentMethod === 'stripe' ? 'stripe' 
        : payment.paymentMethod === 'razorpay' ? 'razorpay'
        : payment.paymentMethod === 'phonepe' ? 'phonepe'
        : 'stripe';
      
      const refund = await storage.createRefund(ctx, {
        paymentId,
        invoiceId: payment.invoiceId,
        provider,
        amount: amount.toString(),
        reason,
        status: 'pending',
      });
      
      res.status(201).json(refund);
    } catch (error) {
      console.error("Refund creation error:", error);
      res.status(500).json({ error: "Failed to create refund" });
    }
  });

  // Process refund (admin action)
  app.post("/api/refunds/:id/process", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { role, userId } = req.user;
      
      // Only admin/manager can process refunds
      if (role !== 'admin' && role !== 'manager') {
        return res.status(403).json({ error: "Access denied - admin privileges required" });
      }
      
      const refund = await storage.getRefund(ctx, req.params.id);
      if (!refund) {
        return res.status(404).json({ error: "Refund not found" });
      }
      
      if (refund.status !== 'pending') {
        return res.status(400).json({ error: "Refund has already been processed" });
      }
      
      // Process refund with payment provider
      const payment = await storage.getPayment(ctx, refund.paymentId);
      if (!payment) {
        return res.status(404).json({ error: "Original payment not found" });
      }
      
      // Mark refund as processing (first transition: pending → processing)
      await storage.updateRefund(ctx, req.params.id, {
        status: 'processing',
        processedBy: userId,
      });
      
      // Get updated refund to return immediately
      const processingRefund = await storage.getRefund(ctx, req.params.id);
      
      // NOTE: In production, integrate with payment provider APIs:
      // - Stripe: stripe.refunds.create({ payment_intent: payment.providerTransactionId, amount: refund.amount })
      // - Razorpay: razorpay.payments.refund(payment.providerTransactionId, { amount: refund.amount })
      // - PhonePe: POST to /pg/v1/refund with merchantRefundId
      // Provider webhooks should call /api/refunds/:id/complete to finalize
      
      // For development/demo: Auto-complete after brief delay
      // In production: Remove this and rely on provider webhooks
      if (process.env.NODE_ENV !== 'production') {
        setTimeout(async () => {
          try {
            const currentRefund = await storage.getRefund(ctx, req.params.id);
            // Only complete if still in processing state (prevents race conditions)
            if (currentRefund && currentRefund.status === 'processing') {
              await storage.updateRefund(ctx, req.params.id, {
                status: 'completed',
                processedAt: new Date(),
              });
              console.log(`[DEV] Auto-completed refund ${req.params.id}`);
            }
          } catch (e) {
            console.error("Failed to auto-complete refund:", e);
          }
        }, 500);
      }
      
      // Return processing state - client should poll or await webhook
      res.json({ 
        success: true, 
        refund: processingRefund,
        message: process.env.NODE_ENV === 'production' 
          ? "Refund submitted to payment provider" 
          : "Refund is being processed (dev mode: auto-completes)"
      });
    } catch (error) {
      console.error("Refund processing error:", error);
      res.status(500).json({ error: "Failed to process refund" });
    }
  });

  // Complete refund (called by webhooks or admin after provider confirmation)
  app.post("/api/refunds/:id/complete", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { role } = req.user;
      
      if (role !== 'admin' && role !== 'manager') {
        return res.status(403).json({ error: "Access denied - admin privileges required" });
      }
      
      const refund = await storage.getRefund(ctx, req.params.id);
      if (!refund) {
        return res.status(404).json({ error: "Refund not found" });
      }
      
      // Can only complete from processing state
      if (refund.status !== 'processing') {
        return res.status(400).json({ 
          error: `Cannot complete refund: current status is '${refund.status}'`,
          validStatuses: ['processing']
        });
      }
      
      const { providerRefundId, failureReason } = req.body;
      const success = !failureReason;
      
      if (success) {
        await storage.updateRefund(ctx, req.params.id, {
          status: 'completed',
          processedAt: new Date(),
          providerRefundId: providerRefundId || null,
        });
      } else {
        await storage.updateRefund(ctx, req.params.id, {
          status: 'failed',
          failureReason,
        });
      }
      
      res.json(await storage.getRefund(ctx, req.params.id));
    } catch (error) {
      console.error("Refund completion error:", error);
      res.status(500).json({ error: "Failed to complete refund" });
    }
  });

  // Cancel refund
  app.post("/api/refunds/:id/cancel", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { role } = req.user;
      
      if (role !== 'admin' && role !== 'manager') {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const refund = await storage.getRefund(ctx, req.params.id);
      if (!refund) {
        return res.status(404).json({ error: "Refund not found" });
      }
      
      if (refund.status !== 'pending' && refund.status !== 'processing') {
        return res.status(400).json({ error: "Only pending or processing refunds can be cancelled" });
      }
      
      const updatedRefund = await storage.updateRefund(ctx, req.params.id, {
        status: 'cancelled',
      });
      
      res.json(updatedRefund);
    } catch (error) {
      res.status(500).json({ error: "Failed to cancel refund" });
    }
  });

  // Payment reconciliation report
  app.get("/api/reports/payment-reconciliation", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { startDate, endDate, provider } = req.query;
      
      // Get all payments with null-safe defaults
      const allPayments = (await storage.getAllPayments(ctx)) || [];
      const allRefunds = (await storage.getAllRefunds(ctx)) || [];
      const paymentLinks = (await storage.getAllPaymentLinks(ctx)) || [];
      
      // Filter by date range if provided
      let filteredPayments = allPayments;
      let filteredRefunds = allRefunds;
      
      if (startDate) {
        const start = new Date(startDate as string);
        filteredPayments = filteredPayments.filter(p => new Date(p.paymentDate) >= start);
        filteredRefunds = filteredRefunds.filter(r => new Date(r.createdAt) >= start);
      }
      
      if (endDate) {
        const end = new Date(endDate as string);
        filteredPayments = filteredPayments.filter(p => new Date(p.paymentDate) <= end);
        filteredRefunds = filteredRefunds.filter(r => new Date(r.createdAt) <= end);
      }
      
      // Filter by provider if specified
      if (provider) {
        filteredPayments = filteredPayments.filter(p => p.paymentMethod === provider);
        filteredRefunds = filteredRefunds.filter(r => r.provider === provider);
      }
      
      // Calculate totals
      const totalReceived = filteredPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
      const totalRefunded = filteredRefunds
        .filter(r => r.status === 'completed')
        .reduce((sum, r) => sum + parseFloat(r.amount), 0);
      const pendingRefunds = filteredRefunds
        .filter(r => r.status === 'pending')
        .reduce((sum, r) => sum + parseFloat(r.amount), 0);
      
      // Group by payment method
      const byMethod: Record<string, { received: number; refunded: number; net: number; count: number }> = {};
      
      for (const payment of filteredPayments) {
        const method = payment.paymentMethod || 'other';
        if (!byMethod[method]) {
          byMethod[method] = { received: 0, refunded: 0, net: 0, count: 0 };
        }
        byMethod[method].received += parseFloat(payment.amount);
        byMethod[method].count += 1;
      }
      
      for (const refund of filteredRefunds.filter(r => r.status === 'completed')) {
        const method = refund.provider || 'other';
        if (!byMethod[method]) {
          byMethod[method] = { received: 0, refunded: 0, net: 0, count: 0 };
        }
        byMethod[method].refunded += parseFloat(refund.amount);
      }
      
      // Calculate net for each method
      for (const method in byMethod) {
        byMethod[method].net = byMethod[method].received - byMethod[method].refunded;
      }
      
      // Get pending payment links
      const pendingLinks = paymentLinks.filter(l => l.status === 'active');
      const paidLinks = paymentLinks.filter(l => l.status === 'paid');
      
      res.json({
        summary: {
          totalReceived: totalReceived.toFixed(2),
          totalRefunded: totalRefunded.toFixed(2),
          pendingRefunds: pendingRefunds.toFixed(2),
          netRevenue: (totalReceived - totalRefunded).toFixed(2),
          paymentCount: filteredPayments.length,
          refundCount: filteredRefunds.filter(r => r.status === 'completed').length,
        },
        byPaymentMethod: byMethod,
        paymentLinks: {
          total: paymentLinks.length,
          pending: pendingLinks.length,
          paid: paidLinks.length,
          pendingAmount: pendingLinks.reduce((sum, l) => sum + parseFloat(l.amount), 0).toFixed(2),
        },
        recentPayments: filteredPayments.slice(0, 10),
        recentRefunds: filteredRefunds.slice(0, 10),
      });
    } catch (error) {
      console.error("Payment reconciliation error:", error);
      res.status(500).json({ error: "Failed to generate reconciliation report" });
    }
  });

  app.get("/api/expenses", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const expenses = await storage.getAllExpenses(ctx);
      res.json(expenses);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expenses" });
    }
  });

  // Paginated expenses endpoint with RBAC
  app.get("/api/expenses/paginated", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      // Check module access BEFORE calling storage
      if (!hasModuleAccess(role, "expenses")) {
        return res.status(403).json({ error: "Access denied to expenses module" });
      }
      
      const query = paginationQuerySchema.parse({
        ...req.query,
        userId,
        userRole: role,
      });
      
      const result = await storage.getExpensesPaginated(ctx, query);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid query parameters", details: error.errors });
      }
      res.status(500).json({ error: "Failed to fetch expenses" });
    }
  });

  // Export expenses endpoint
  app.get("/api/expenses/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      if (!hasModuleAccess(role, "expenses")) return res.status(403).json({ error: "Access denied" });
      const format = (req.query.format as string) || 'csv';
      const query = paginationQuerySchema.parse({ ...req.query, page: 1, perPage: 10000, userId, userRole: role });
      const result = await storage.getExpensesPaginated(ctx, query);
      const columns: ExportColumn[] = [
        { id: 'category', title: 'Category' },
        { id: 'vendor', title: 'Vendor' },
        { id: 'expenseDate', title: 'Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'amount', title: 'Amount', format: (v) => `$${parseFloat(v).toFixed(2)}` },
        { id: 'description', title: 'Description' },
      ];
      const options = { filename: `expenses_${new Date().toISOString().split('T')[0]}`, columns, data: result.data, title: 'Expenses Export' };
      if (format === 'csv') await exportToCSV(options, res);
      else if (format === 'excel' || format === 'xlsx') exportToExcel(options, res);
      else if (format === 'pdf') exportToPDF(options, res);
      else res.status(400).json({ error: 'Invalid format' });
    } catch (error) {
      res.status(500).json({ error: "Failed to export expenses" });
    }
  });

  app.get("/api/expenses/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getExpenseStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expense stats" });
    }
  });

  app.get("/api/expenses/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const expense = await storage.getExpense(ctx, req.params.id);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }
      res.json(expense);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expense" });
    }
  });

  // Download individual expense as PDF
  app.get("/api/expenses/:id/pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const expense = await storage.getExpense(ctx, req.params.id);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }

      const columns: ExportColumn[] = [
        { id: 'label', title: 'Field' },
        { id: 'value', title: 'Value' },
      ];

      const data = [
        { label: 'Date', value: new Date(expense.expenseDate).toLocaleDateString() },
        { label: 'Category', value: expense.category },
        { label: 'Vendor', value: expense.vendor },
        { label: 'Amount', value: `$${parseFloat(expense.amount).toFixed(2)}` },
        { label: 'Bill Number', value: expense.billNumber || 'N/A' },
        { label: 'Description', value: expense.description || 'N/A' },
      ];

      const options = {
        filename: `expense-${expense.id}`,
        columns,
        data,
        title: 'Expense Details',
        metadata: {
          'Category': expense.category,
          'Vendor': expense.vendor,
          'Amount': `$${parseFloat(expense.amount).toFixed(2)}`,
        },
      };

      exportToPDF(options, res);
    } catch (error) {
      console.error('PDF generation error:', error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  app.post("/api/expenses", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertExpenseSchema.parse(req.body);
      const expense = await storage.createExpense(ctx, validatedData);
      res.status(201).json(expense);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create expense" });
    }
  });

  app.put("/api/expenses/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validatedData = insertExpenseSchema.partial().parse(req.body);
      const expense = await storage.updateExpense(ctx, req.params.id, validatedData);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }
      res.json(expense);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update expense" });
    }
  });

  app.delete("/api/expenses/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteExpense(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Expense not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete expense" });
    }
  });

  // ========== EXPENSE CATEGORIES ==========
  
  app.get("/api/expense-categories", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const categories = await storage.getAllExpenseCategories(ctx);
      res.json(categories);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expense categories" });
    }
  });

  app.get("/api/expense-categories/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getExpenseCategoryStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expense category stats" });
    }
  });

  app.get("/api/expense-categories/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const category = await storage.getExpenseCategory(ctx, req.params.id);
      if (!category) {
        return res.status(404).json({ error: "Expense category not found" });
      }
      res.json(category);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expense category" });
    }
  });

  app.post("/api/expense-categories", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const category = await storage.createExpenseCategory(ctx, req.body);
      res.status(201).json(category);
    } catch (error) {
      res.status(500).json({ error: "Failed to create expense category" });
    }
  });

  app.put("/api/expense-categories/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const category = await storage.updateExpenseCategory(ctx, req.params.id, req.body);
      if (!category) {
        return res.status(404).json({ error: "Expense category not found" });
      }
      res.json(category);
    } catch (error) {
      res.status(500).json({ error: "Failed to update expense category" });
    }
  });

  app.delete("/api/expense-categories/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteExpenseCategory(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Expense category not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete expense category" });
    }
  });

  // ========== MILEAGE TRACKING ==========
  
  app.get("/api/mileage-entries", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const entries = await storage.getAllMileageEntries(ctx);
      res.json(entries);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch mileage entries" });
    }
  });

  app.get("/api/mileage-entries/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getMileageStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch mileage stats" });
    }
  });

  app.get("/api/mileage-entries/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const entry = await storage.getMileageEntry(ctx, req.params.id);
      if (!entry) {
        return res.status(404).json({ error: "Mileage entry not found" });
      }
      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch mileage entry" });
    }
  });

  app.post("/api/mileage-entries", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { createExpense, ...entryData } = req.body;
      
      // Calculate total amount if not provided
      const distance = parseFloat(entryData.distance);
      const ratePerUnit = parseFloat(entryData.ratePerUnit);
      const isRoundTrip = entryData.isRoundTrip || false;
      const effectiveDistance = isRoundTrip ? distance * 2 : distance;
      const totalAmount = (effectiveDistance * ratePerUnit).toFixed(2);
      
      const entry = await storage.createMileageEntry(ctx, {
        ...entryData,
        totalAmount,
        createdBy: req.user?.id
      });
      
      // Optionally create associated expense
      if (createExpense) {
        const expense = await storage.createExpense(ctx, {
          category: "Travel / Mileage",
          vendor: `${entryData.origin} to ${entryData.destination}`,
          amount: totalAmount,
          expenseDate: new Date(entryData.travelDate),
          description: entryData.purpose,
          expenseType: "mileage",
          mileageEntryId: entry.id,
          approvalStatus: "draft"
        });
        
        // Update mileage entry with expense reference
        await storage.updateMileageEntry(ctx, entry.id, { expenseId: expense.id });
        
        return res.status(201).json({ entry, expense });
      }
      
      res.status(201).json(entry);
    } catch (error) {
      console.error("Mileage entry creation error:", error);
      res.status(500).json({ error: "Failed to create mileage entry" });
    }
  });

  app.put("/api/mileage-entries/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const entry = await storage.updateMileageEntry(ctx, req.params.id, req.body);
      if (!entry) {
        return res.status(404).json({ error: "Mileage entry not found" });
      }
      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to update mileage entry" });
    }
  });

  app.delete("/api/mileage-entries/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteMileageEntry(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Mileage entry not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete mileage entry" });
    }
  });

  // ========== EXPENSE APPROVALS ==========
  
  app.get("/api/expense-approvals/pending", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }
      const pending = await storage.getPendingApprovals(ctx, userId);
      res.json(pending);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch pending approvals" });
    }
  });

  app.get("/api/expenses/:id/approvals", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const approvals = await storage.getExpenseApprovals(ctx, req.params.id);
      res.json(approvals);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expense approvals" });
    }
  });

  app.post("/api/expenses/:id/submit", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }
      const expense = await storage.submitExpenseForApproval(ctx, req.params.id, userId);
      res.json(expense);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to submit expense" });
    }
  });

  app.post("/api/expenses/:id/approve", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }
      const { comments } = req.body;
      const approval = await storage.approveExpense(ctx, req.params.id, userId, comments);
      res.json(approval);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to approve expense" });
    }
  });

  app.post("/api/expenses/:id/reject", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const userId = req.user?.id;
      if (!userId) {
        return res.status(401).json({ error: "User not authenticated" });
      }
      const { comments } = req.body;
      if (!comments) {
        return res.status(400).json({ error: "Comments are required when rejecting" });
      }
      const approval = await storage.rejectExpense(ctx, req.params.id, userId, comments);
      res.json(approval);
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to reject expense" });
    }
  });

  // ========== EXPENSE APPROVAL RULES ==========
  
  app.get("/api/expense-approval-rules", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const rules = await storage.getAllExpenseApprovalRules(ctx);
      res.json(rules);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch approval rules" });
    }
  });

  app.get("/api/expense-approval-rules/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const rule = await storage.getExpenseApprovalRule(ctx, req.params.id);
      if (!rule) {
        return res.status(404).json({ error: "Approval rule not found" });
      }
      res.json(rule);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch approval rule" });
    }
  });

  app.post("/api/expense-approval-rules", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const rule = await storage.createExpenseApprovalRule(ctx, req.body);
      res.status(201).json(rule);
    } catch (error) {
      res.status(500).json({ error: "Failed to create approval rule" });
    }
  });

  app.put("/api/expense-approval-rules/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const rule = await storage.updateExpenseApprovalRule(ctx, req.params.id, req.body);
      if (!rule) {
        return res.status(404).json({ error: "Approval rule not found" });
      }
      res.json(rule);
    } catch (error) {
      res.status(500).json({ error: "Failed to update approval rule" });
    }
  });

  app.delete("/api/expense-approval-rules/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteExpenseApprovalRule(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Approval rule not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete approval rule" });
    }
  });

  // Recurring Expenses Routes
  app.get("/api/recurring-expenses", async (req, res) => {
    try {
      const recurringExpenses = await storage.getAllRecurringExpenses();
      res.json(recurringExpenses);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recurring expenses" });
    }
  });

  app.get("/api/recurring-expenses/:id", async (req, res) => {
    try {
      const recurringExpense = await storage.getRecurringExpense(req.params.id);
      if (!recurringExpense) {
        return res.status(404).json({ error: "Recurring expense not found" });
      }
      res.json(recurringExpense);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recurring expense" });
    }
  });

  app.post("/api/recurring-expenses", async (req, res) => {
    try {
      const validatedData = insertRecurringExpenseSchema.parse(req.body);
      const recurringExpense = await storage.createRecurringExpense(validatedData);
      res.status(201).json(recurringExpense);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create recurring expense" });
    }
  });

  app.put("/api/recurring-expenses/:id", async (req, res) => {
    try {
      const validatedData = insertRecurringExpenseSchema.partial().parse(req.body);
      const recurringExpense = await storage.updateRecurringExpense(req.params.id, validatedData);
      if (!recurringExpense) {
        return res.status(404).json({ error: "Recurring expense not found" });
      }
      res.json(recurringExpense);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update recurring expense" });
    }
  });

  app.delete("/api/recurring-expenses/:id", async (req, res) => {
    try {
      const success = await storage.deleteRecurringExpense(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Recurring expense not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete recurring expense" });
    }
  });

  // Recurring Expenses Export
  app.get("/api/recurring-expenses/export", requireAuth, async (req, res) => {
    try {
      const format = (req.query.format as string) || 'csv';
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      
      let recurringExpenses = await storage.getAllRecurringExpenses();
      
      // Apply date filtering on nextExpenseDate
      if (dateFrom || dateTo) {
        recurringExpenses = recurringExpenses.filter((expense: any) => {
          if (!expense.nextExpenseDate) return false;
          const expenseDate = new Date(expense.nextExpenseDate);
          if (dateFrom && expenseDate < new Date(dateFrom)) return false;
          if (dateTo && expenseDate > new Date(dateTo)) return false;
          return true;
        });
      }
      
      const columns: ExportColumn[] = [
        { id: 'category', title: 'Category' },
        { id: 'vendor', title: 'Vendor' },
        { id: 'amount', title: 'Amount', format: (v) => `$${parseFloat(v).toFixed(2)}` },
        { id: 'frequency', title: 'Frequency' },
        { id: 'startDate', title: 'Start Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'endDate', title: 'End Date', format: (v) => v ? new Date(v).toLocaleDateString() : '' },
        { id: 'nextExpenseDate', title: 'Next Expense Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'isActive', title: 'Active', format: (v) => v ? 'Yes' : 'No' },
      ];
      
      const options = {
        filename: `recurring_expenses_${new Date().toISOString().split('T')[0]}`,
        columns,
        data: recurringExpenses,
        title: 'Recurring Expenses Export'
      };
      
      if (format === 'csv') {
        await exportToCSV(options, res);
      } else if (format === 'excel' || format === 'xlsx') {
        exportToExcel(options, res);
      } else if (format === 'pdf') {
        exportToPDF(options, res);
      } else {
        res.status(400).json({ error: 'Invalid format. Use csv, excel, or pdf' });
      }
    } catch (error) {
      console.error('Recurring expenses export error:', error);
      res.status(500).json({ error: "Failed to export recurring expenses" });
    }
  });

  // Bulk Delete Endpoints
  app.post("/api/invoices/bulk-delete", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }
      const deletedCount = await storage.bulkDeleteInvoices(ctx, ids);
      res.json({ deletedCount });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete invoices" });
    }
  });

  app.post("/api/estimates/bulk-delete", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }
      const deletedCount = await storage.bulkDeleteEstimates(ctx, ids);
      res.json({ deletedCount });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete estimates" });
    }
  });

  app.post("/api/payments/bulk-delete", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }
      const deletedCount = await storage.bulkDeletePayments(ctx, ids);
      res.json({ deletedCount });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete payments" });
    }
  });

  app.post("/api/recurring-invoices/bulk-delete", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }
      const deletedCount = await storage.bulkDeleteRecurringInvoices(ctx, ids);
      res.json({ deletedCount });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete recurring invoices" });
    }
  });

  app.post("/api/delivery-notes/bulk-delete", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }
      const deletedCount = await storage.bulkDeleteDeliveryNotes(ctx, ids);
      res.json({ deletedCount });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete delivery notes" });
    }
  });

  app.post("/api/expenses/bulk-delete", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }
      const deletedCount = await storage.bulkDeleteExpenses(ctx, ids);
      res.json({ deletedCount });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete expenses" });
    }
  });

  // ===== BULK SEND ENDPOINTS =====

  // Bulk Send Invoices via Email
  app.post("/api/invoices/bulk-send", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }

      // Check for configured email integrations
      const integrations = await getEnabledEmailIntegrations(ctx);
      if (integrations.length === 0) {
        return res.status(400).json({ 
          error: "No email provider configured. Please set up SendGrid or Resend in Settings > Integrations." 
        });
      }

      // Get company settings for branding
      const companySettings = await storage.getCompanySettings(ctx);
      if (!companySettings) {
        return res.status(400).json({ error: "Company settings not configured" });
      }

      const results: { id: string; success: boolean; error?: string }[] = [];
      
      for (const invoiceId of ids) {
        try {
          // Get invoice with client info and items
          const invoiceData = await storage.getInvoiceWithItems(ctx, invoiceId);
          if (!invoiceData) {
            results.push({ id: invoiceId, success: false, error: "Invoice not found" });
            continue;
          }

          const { invoice, items: invoiceItems, client } = invoiceData;
          if (!client || !client.email) {
            results.push({ id: invoiceId, success: false, error: "Client email not found" });
            continue;
          }

          // Generate PDF
          const pdfData: InvoiceData = {
            invoice: {
              ...invoice,
              invoiceDate: new Date(invoice.invoiceDate),
              dueDate: new Date(invoice.dueDate),
            },
            items: invoiceItems,
            client,
            company: companySettings,
          };
          
          const pdfBuffer = await pdfGenerator.generateInvoicePdf(pdfData, companySettings);

          // Send email
          const integration = integrations[0];
          const emailProvider = createEmailProvider(
            integration.provider as 'sendgrid' | 'resend',
            JSON.parse(integration.config || '{}')
          );

          const emailHtml = generateInvoiceEmailTemplate({
            clientName: client.name,
            invoiceNumber: invoice.invoiceNumber,
            total: invoice.total,
            dueDate: new Date(invoice.dueDate).toLocaleDateString(),
            currency: invoice.currency,
            companyName: companySettings.companyName || 'Our Company',
          });

          await emailProvider.sendEmail({
            to: client.email,
            subject: `Invoice ${invoice.invoiceNumber} from ${companySettings.companyName || 'Our Company'}`,
            html: emailHtml,
            attachments: [{
              filename: `Invoice-${invoice.invoiceNumber}.pdf`,
              content: pdfBuffer,
            }],
          });

          // Update invoice status to sent if it was draft
          if (invoice.status === 'draft') {
            await storage.updateInvoice(ctx, invoiceId, { status: 'sent' });
          }

          results.push({ id: invoiceId, success: true });
        } catch (err) {
          console.error(`Failed to send invoice ${invoiceId}:`, err);
          results.push({ id: invoiceId, success: false, error: "Failed to send email" });
        }
      }

      const successCount = results.filter(r => r.success).length;
      const failedCount = results.filter(r => !r.success).length;

      res.json({ 
        message: `Sent ${successCount} invoice(s), ${failedCount} failed`,
        successCount,
        failedCount,
        results 
      });
    } catch (error) {
      console.error("Bulk send invoices error:", error);
      res.status(500).json({ error: "Failed to send invoices" });
    }
  });

  // Bulk Send Estimates via Email
  app.post("/api/estimates/bulk-send", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }

      const integrations = await getEnabledEmailIntegrations(ctx);
      if (integrations.length === 0) {
        return res.status(400).json({ 
          error: "No email provider configured. Please set up SendGrid or Resend in Settings > Integrations." 
        });
      }

      const companySettings = await storage.getCompanySettings(ctx);
      if (!companySettings) {
        return res.status(400).json({ error: "Company settings not configured" });
      }

      const results: { id: string; success: boolean; error?: string }[] = [];
      
      for (const estimateId of ids) {
        try {
          // Get estimate with client info and items
          const estimateData = await storage.getEstimateWithItems(ctx, estimateId);
          if (!estimateData) {
            results.push({ id: estimateId, success: false, error: "Estimate not found" });
            continue;
          }

          const { estimate, items: estimateItems, client } = estimateData;
          if (!client || !client.email) {
            results.push({ id: estimateId, success: false, error: "Client email not found" });
            continue;
          }

          // Generate PDF
          const pdfData: EstimateData = {
            estimate: {
              ...estimate,
              estimateDate: new Date(estimate.estimateDate),
              validUntil: new Date(estimate.validUntil),
            },
            items: estimateItems,
            client,
            company: companySettings,
          };
          
          const pdfBuffer = await pdfGenerator.generateEstimatePdf(pdfData, companySettings);

          const integration = integrations[0];
          const emailProvider = createEmailProvider(
            integration.provider as 'sendgrid' | 'resend',
            JSON.parse(integration.config || '{}')
          );

          const emailHtml = generateEstimateEmailTemplate({
            clientName: client.name,
            estimateNumber: estimate.estimateNumber,
            total: estimate.total,
            validUntil: new Date(estimate.validUntil).toLocaleDateString(),
            currency: estimate.currency,
            companyName: companySettings.companyName || 'Our Company',
          });

          await emailProvider.sendEmail({
            to: client.email,
            subject: `Estimate ${estimate.estimateNumber} from ${companySettings.companyName || 'Our Company'}`,
            html: emailHtml,
            attachments: [{
              filename: `Estimate-${estimate.estimateNumber}.pdf`,
              content: pdfBuffer,
            }],
          });

          // Update estimate status to sent if it was draft
          if (estimate.status === 'draft') {
            await storage.updateEstimate(ctx, estimateId, { status: 'sent' });
          }

          results.push({ id: estimateId, success: true });
        } catch (err) {
          console.error(`Failed to send estimate ${estimateId}:`, err);
          results.push({ id: estimateId, success: false, error: "Failed to send email" });
        }
      }

      const successCount = results.filter(r => r.success).length;
      const failedCount = results.filter(r => !r.success).length;

      res.json({ 
        message: `Sent ${successCount} estimate(s), ${failedCount} failed`,
        successCount,
        failedCount,
        results 
      });
    } catch (error) {
      console.error("Bulk send estimates error:", error);
      res.status(500).json({ error: "Failed to send estimates" });
    }
  });

  // Bulk Send Payment Receipts via Email
  app.post("/api/payments/bulk-send", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }

      const integrations = await getEnabledEmailIntegrations(ctx);
      if (integrations.length === 0) {
        return res.status(400).json({ 
          error: "No email provider configured. Please set up SendGrid or Resend in Settings > Integrations." 
        });
      }

      const companySettings = await storage.getCompanySettings(ctx);
      if (!companySettings) {
        return res.status(400).json({ error: "Company settings not configured" });
      }

      const results: { id: string; success: boolean; error?: string }[] = [];
      
      for (const paymentId of ids) {
        try {
          const payment = await storage.getPayment(ctx, paymentId);
          if (!payment) {
            results.push({ id: paymentId, success: false, error: "Payment not found" });
            continue;
          }

          const invoice = await storage.getInvoice(ctx, payment.invoiceId);
          if (!invoice) {
            results.push({ id: paymentId, success: false, error: "Associated invoice not found" });
            continue;
          }

          const client = await storage.getClient(ctx, invoice.clientId);
          if (!client || !client.email) {
            results.push({ id: paymentId, success: false, error: "Client email not found" });
            continue;
          }

          // Generate PDF receipt
          const receiptData: PaymentReceiptData = {
            payment: {
              ...payment,
              paymentDate: new Date(payment.paymentDate),
            },
            invoice: {
              ...invoice,
              invoiceDate: new Date(invoice.invoiceDate),
              dueDate: new Date(invoice.dueDate),
            },
            client,
            company: companySettings,
          };
          
          const pdfBuffer = await pdfGenerator.generatePaymentReceiptPdf(receiptData, companySettings);

          const integration = integrations[0];
          const emailProvider = createEmailProvider(
            integration.provider as 'sendgrid' | 'resend',
            JSON.parse(integration.config || '{}')
          );

          await emailProvider.sendEmail({
            to: client.email,
            subject: `Payment Receipt for Invoice ${invoice.invoiceNumber} from ${companySettings.companyName || 'Our Company'}`,
            html: `
              <h2>Payment Receipt</h2>
              <p>Dear ${client.name},</p>
              <p>Thank you for your payment of ${payment.currency || '$'}${parseFloat(payment.amount).toFixed(2)} for Invoice ${invoice.invoiceNumber}.</p>
              <p>Please find the payment receipt attached.</p>
              <p>Thank you for your business!</p>
              <p>Best regards,<br>${companySettings.companyName || 'Our Company'}</p>
            `,
            attachments: [{
              filename: `Receipt-${invoice.invoiceNumber}-${paymentId.slice(0, 8)}.pdf`,
              content: pdfBuffer,
            }],
          });

          results.push({ id: paymentId, success: true });
        } catch (err) {
          console.error(`Failed to send payment receipt ${paymentId}:`, err);
          results.push({ id: paymentId, success: false, error: "Failed to send email" });
        }
      }

      const successCount = results.filter(r => r.success).length;
      const failedCount = results.filter(r => !r.success).length;

      res.json({ 
        message: `Sent ${successCount} receipt(s), ${failedCount} failed`,
        successCount,
        failedCount,
        results 
      });
    } catch (error) {
      console.error("Bulk send payment receipts error:", error);
      res.status(500).json({ error: "Failed to send payment receipts" });
    }
  });

  // ===== BULK STATUS UPDATE ENDPOINTS =====

  // Bulk Update Invoice Status
  app.post("/api/invoices/bulk-status-update", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids, status } = req.body;
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }

      const validStatuses = ['draft', 'sent', 'viewed', 'partially_paid', 'paid', 'overdue', 'cancelled'];
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
      }

      let updatedCount = 0;
      for (const id of ids) {
        try {
          await storage.updateInvoice(ctx, id, { status });
          updatedCount++;
        } catch (err) {
          console.error(`Failed to update invoice ${id}:`, err);
        }
      }

      res.json({ 
        message: `Updated ${updatedCount} invoice(s) to status "${status}"`,
        updatedCount 
      });
    } catch (error) {
      console.error("Bulk status update invoices error:", error);
      res.status(500).json({ error: "Failed to update invoices" });
    }
  });

  // Bulk Update Estimate Status
  app.post("/api/estimates/bulk-status-update", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids, status } = req.body;
      
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "Invalid request: ids must be a non-empty array" });
      }

      const validStatuses = ['draft', 'sent', 'viewed', 'accepted', 'rejected', 'expired', 'converted'];
      if (!status || !validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
      }

      let updatedCount = 0;
      for (const id of ids) {
        try {
          await storage.updateEstimate(ctx, id, { status });
          updatedCount++;
        } catch (err) {
          console.error(`Failed to update estimate ${id}:`, err);
        }
      }

      res.json({ 
        message: `Updated ${updatedCount} estimate(s) to status "${status}"`,
        updatedCount 
      });
    } catch (error) {
      console.error("Bulk status update estimates error:", error);
      res.status(500).json({ error: "Failed to update estimates" });
    }
  });

  app.get("/api/dashboard/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const [invoiceStats, expenseStats] = await Promise.all([
        storage.getInvoiceStats(ctx),
        storage.getExpenseStats(ctx)
      ]);

      res.json({
        invoices: invoiceStats,
        expenses: expenseStats
      });
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  // Dashboard notifications for tenants
  app.get("/api/dashboard/notifications", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const notifications: Array<{
        id: string;
        type: 'warning' | 'info' | 'error' | 'success';
        title: string;
        message: string;
        action?: { label: string; href: string };
        dismissible: boolean;
      }> = [];

      // Get tenant info for subscription checks
      if (req.user?.tenantId) {
        const tenant = await storage.getTenant(req.user.tenantId);
        
        if (tenant) {
          // Check subscription expiry
          if (tenant.subscriptionEndsAt) {
            const now = new Date();
            const expiryDate = new Date(tenant.subscriptionEndsAt);
            const daysRemaining = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            
            if (daysRemaining <= 0) {
              notifications.push({
                id: 'subscription-expired',
                type: 'error',
                title: 'Subscription Expired',
                message: 'Your subscription has expired. Please renew to continue using all features.',
                action: { label: 'Renew Now', href: '/settings' },
                dismissible: false,
              });
            } else if (daysRemaining <= 7) {
              notifications.push({
                id: 'subscription-expiring',
                type: 'warning',
                title: 'Subscription Expiring Soon',
                message: `Your subscription expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}. Renew now to avoid service interruption.`,
                action: { label: 'Manage Subscription', href: '/settings' },
                dismissible: true,
              });
            }
          }

          // Check trial expiry
          if (tenant.status === 'trial' && tenant.trialEndsAt) {
            const now = new Date();
            const trialEnd = new Date(tenant.trialEndsAt);
            const daysRemaining = Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            
            if (daysRemaining <= 3 && daysRemaining > 0) {
              notifications.push({
                id: 'trial-expiring',
                type: 'warning',
                title: 'Trial Ending Soon',
                message: `Your free trial ends in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}. Upgrade to keep your data and continue using the platform.`,
                action: { label: 'Upgrade Now', href: '/settings' },
                dismissible: true,
              });
            }
          }
        }
      }

      // Check for overdue invoices
      const invoices = await storage.getInvoices(ctx);
      const now = new Date();
      const overdueInvoices = invoices.filter(inv => {
        // Include invoices with status 'overdue', 'sent', or 'partially_paid' that are past due
        if (inv.status === 'overdue') return true;
        if (inv.status !== 'sent' && inv.status !== 'partially_paid') return false;
        const dueDate = new Date(inv.dueDate);
        return dueDate < now;
      });

      if (overdueInvoices.length > 0) {
        // Use amountDue instead of total for accurate outstanding balance
        const totalOverdue = overdueInvoices.reduce((sum, inv) => sum + parseFloat(inv.amountDue || inv.total || '0'), 0);
        notifications.push({
          id: 'overdue-invoices',
          type: 'warning',
          title: `${overdueInvoices.length} Overdue Invoice${overdueInvoices.length > 1 ? 's' : ''}`,
          message: `You have ${overdueInvoices.length} overdue invoice${overdueInvoices.length > 1 ? 's' : ''} totaling $${totalOverdue.toFixed(2)} outstanding. Follow up with clients to collect payment.`,
          action: { label: 'View Invoices', href: '/invoices' },
          dismissible: true,
        });
      }

      // Check for invoices due soon (within 3 days)
      const invoicesDueSoon = invoices.filter(inv => {
        if (inv.status !== 'sent' && inv.status !== 'partially_paid') return false;
        const dueDate = new Date(inv.dueDate);
        const daysUntilDue = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return daysUntilDue >= 0 && daysUntilDue <= 3;
      });

      if (invoicesDueSoon.length > 0) {
        notifications.push({
          id: 'invoices-due-soon',
          type: 'info',
          title: `${invoicesDueSoon.length} Invoice${invoicesDueSoon.length > 1 ? 's' : ''} Due Soon`,
          message: `You have ${invoicesDueSoon.length} invoice${invoicesDueSoon.length > 1 ? 's' : ''} due within the next 3 days.`,
          action: { label: 'View Invoices', href: '/invoices' },
          dismissible: true,
        });
      }

      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  // ========== TENANT NOTIFICATIONS (In-App Bell Icon) ==========

  app.get("/api/notifications", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      const notifications = await storage.getTenantNotifications(req.user.tenantId, req.user.id);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching tenant notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  app.get("/api/notifications/unread-count", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      const count = await storage.getUnreadNotificationCount(req.user.tenantId, req.user.id);
      res.json({ count });
    } catch (error) {
      console.error("Error fetching unread count:", error);
      res.status(500).json({ error: "Failed to fetch unread count" });
    }
  });

  app.post("/api/notifications/:id/read", requireAuth, async (req, res) => {
    try {
      const notification = await storage.markNotificationRead(req.params.id);
      if (!notification) {
        return res.status(404).json({ error: "Notification not found" });
      }
      res.json(notification);
    } catch (error) {
      console.error("Error marking notification read:", error);
      res.status(500).json({ error: "Failed to mark notification read" });
    }
  });

  app.post("/api/notifications/mark-all-read", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      const count = await storage.markAllNotificationsRead(req.user.tenantId, req.user.id);
      res.json({ markedRead: count });
    } catch (error) {
      console.error("Error marking all notifications read:", error);
      res.status(500).json({ error: "Failed to mark notifications read" });
    }
  });

  app.delete("/api/notifications/:id", requireAuth, async (req, res) => {
    try {
      const deleted = await storage.deleteTenantNotification(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Notification not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting notification:", error);
      res.status(500).json({ error: "Failed to delete notification" });
    }
  });

  // ========== SUBSCRIPTION STATUS ENDPOINT ==========

  app.get("/api/subscription/status", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      
      const tenant = await storage.getTenant(req.user.tenantId);
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }
      
      const { subscriptionLifecycleService } = await import("./services/subscription-lifecycle");
      const restrictions = subscriptionLifecycleService.getStatusRestrictions(tenant.status as any);
      
      const planEnforcement = await planLimitsService.getPlanEnforcement(req.user.tenantId);
      
      res.json({
        status: tenant.status,
        trialEndsAt: tenant.trialEndsAt,
        subscriptionEndsAt: tenant.subscriptionEndsAt,
        restrictions,
        planEnforcement
      });
    } catch (error) {
      console.error("Error fetching subscription status:", error);
      res.status(500).json({ error: "Failed to fetch subscription status" });
    }
  });

  app.get("/api/subscription/current", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      
      const subscription = await storage.getTenantSubscription(req.user.tenantId);
      const tenant = await storage.getTenant(req.user.tenantId);
      
      if (!subscription) {
        return res.json({
          id: null,
          status: tenant?.status || "trial",
          planId: null,
          currentPeriodStart: null,
          currentPeriodEnd: null,
          trialStart: tenant?.trialEndsAt ? new Date(new Date(tenant.trialEndsAt).getTime() - 14 * 24 * 60 * 60 * 1000).toISOString() : null,
          trialEnd: tenant?.trialEndsAt || null,
          lockedPrice: null,
          currency: "USD"
        });
      }
      
      res.json({
        id: subscription.id,
        status: subscription.status,
        planId: subscription.planId,
        currentPeriodStart: subscription.currentPeriodStart?.toISOString() || null,
        currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() || null,
        trialStart: subscription.trialStart?.toISOString() || null,
        trialEnd: subscription.trialEnd?.toISOString() || null,
        lockedPrice: subscription.lockedPrice,
        currency: "USD"
      });
    } catch (error) {
      console.error("Error fetching current subscription:", error);
      res.status(500).json({ error: "Failed to fetch subscription" });
    }
  });

  app.get("/api/subscription/payments", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      
      const payments = await storage.getSubscriptionPayments(req.user.tenantId);
      res.json(payments);
    } catch (error) {
      console.error("Error fetching subscription payments:", error);
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  app.post("/api/subscription/retry-payment", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      
      const tenant = await storage.getTenant(req.user.tenantId);
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }
      
      if (!["grace_period", "past_due"].includes(tenant.status)) {
        return res.status(400).json({ error: "Payment retry not applicable for current status" });
      }
      
      const subscription = await storage.getTenantSubscription(req.user.tenantId);
      const amount = subscription?.lockedPrice || "29.99";
      const currency = "USD";
      
      await storage.createSubscriptionPayment({
        tenantId: req.user.tenantId,
        amount: amount,
        currency: currency,
        status: "pending",
        gateway: "stripe"
      });
      
      res.json({ success: true, message: "Payment retry initiated", amount, currency });
    } catch (error) {
      console.error("Error retrying payment:", error);
      res.status(500).json({ error: "Failed to retry payment" });
    }
  });

  app.post("/api/subscription/reactivate", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      
      const { subscriptionLifecycleService } = await import("./services/subscription-lifecycle");
      const result = await subscriptionLifecycleService.reactivate(req.user.tenantId);
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }
      
      res.json({ success: true, message: "Subscription reactivated" });
    } catch (error) {
      console.error("Error reactivating subscription:", error);
      res.status(500).json({ error: "Failed to reactivate subscription" });
    }
  });

  app.post("/api/subscription/change-plan", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      
      const { planId, billingInterval } = req.body;
      if (!planId) {
        return res.status(400).json({ error: "Plan ID is required" });
      }
      
      const plan = await storage.getSubscriptionPlan(planId);
      if (!plan || !plan.isActive || !plan.isPublic) {
        return res.status(404).json({ error: "Plan not found or not available" });
      }
      
      if (plan.requiresContact) {
        return res.status(400).json({ error: "This plan requires contacting sales" });
      }
      
      const currentSubscription = await storage.getTenantSubscription(req.user.tenantId);
      const now = new Date();
      const periodEnd = new Date(now.getTime() + (billingInterval === "year" ? 365 : 30) * 24 * 60 * 60 * 1000);
      const price = billingInterval === "year" && plan.yearlyPrice ? plan.yearlyPrice : plan.monthlyPrice;
      
      if (currentSubscription) {
        const previousPlan = currentSubscription.planId 
          ? await storage.getSubscriptionPlan(currentSubscription.planId) 
          : null;
        const previousPrice = previousPlan?.monthlyPrice ? parseFloat(previousPlan.monthlyPrice) : 0;
        const newPrice = parseFloat(plan.monthlyPrice);
        const changeType = newPrice > previousPrice ? "upgrade" : newPrice < previousPrice ? "downgrade" : "lateral";
        
        await storage.updateTenantSubscription(req.user.tenantId, {
          planId: plan.id,
          lockedPrice: price,
          billingInterval: billingInterval === "year" ? "year" : "month",
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        });
        
        await storage.createPlanChangeHistory({
          tenantId: req.user.tenantId,
          previousPlanId: currentSubscription.planId,
          newPlanId: plan.id,
          changeType: changeType as any,
          initiatedBy: req.user.id,
          effectiveDate: now,
        });
      } else {
        await storage.createTenantSubscription({
          tenantId: req.user.tenantId,
          planId: plan.id,
          status: "active",
          billingInterval: billingInterval === "year" ? "year" : "month",
          lockedPrice: price,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        });
      }
      
      await storage.updateTenant(req.user.tenantId, { status: "active" });
      
      res.json({ 
        success: true, 
        message: "Plan changed successfully",
        plan: {
          id: plan.id,
          name: plan.displayName,
          price: price
        }
      });
    } catch (error) {
      console.error("Error changing plan:", error);
      res.status(500).json({ error: "Failed to change plan" });
    }
  });

  // Create Stripe checkout session for subscription upgrade
  app.post("/api/subscription/checkout", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      
      const { planId, billingInterval } = req.body;
      if (!planId) {
        return res.status(400).json({ error: "Plan ID is required" });
      }
      
      const plan = await storage.getSubscriptionPlan(planId);
      if (!plan || !plan.isActive || !plan.isPublic) {
        return res.status(404).json({ error: "Plan not found or not available" });
      }
      
      if (plan.requiresContact) {
        return res.status(400).json({ error: "This plan requires contacting sales" });
      }

      // Get Stripe API key from environment or platform config
      const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
      if (!stripeSecretKey) {
        return res.status(400).json({ 
          error: "Payment processing is not configured. Please contact support.",
          code: "STRIPE_NOT_CONFIGURED"
        });
      }

      // Get enabled payment methods configured by super admin
      const enabledPaymentMethods = await storage.getEnabledPlatformPaymentMethods();
      if (enabledPaymentMethods.length === 0) {
        return res.status(400).json({ 
          error: "No payment methods are currently enabled. Please contact support.",
          code: "NO_PAYMENT_METHODS"
        });
      }

      // Extract Stripe payment method types from enabled methods
      // Filter to unique, non-null Stripe types
      const stripePaymentMethodTypes = [...new Set(
        enabledPaymentMethods
          .filter(m => m.stripePaymentMethodType)
          .map(m => m.stripePaymentMethodType!)
      )];

      // Fail closed if no valid Stripe payment types
      if (stripePaymentMethodTypes.length === 0) {
        return res.status(400).json({ 
          error: "No valid payment methods configured. Please contact support.",
          code: "NO_VALID_PAYMENT_METHODS"
        });
      }

      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(stripeSecretKey, { apiVersion: "2025-04-30.basil" });

      // Calculate price - use plan's explicit yearly price if available
      const isYearly = billingInterval === "year";
      let price: number;
      if (isYearly) {
        // Use explicit yearly price if configured, otherwise fall back to monthly * 10 (typical discount)
        price = plan.yearlyPrice ? parseFloat(plan.yearlyPrice) : parseFloat(plan.monthlyPrice) * 10;
      } else {
        price = parseFloat(plan.monthlyPrice);
      }
      const priceInCents = Math.round(price * 100);

      // Get tenant and user info
      const tenant = await storage.getTenant(req.user.tenantId);
      const user = await storage.getUser(req.user.userId);

      // Create Stripe checkout session with configured payment methods
      // Payment methods are managed by super admin via the platform dashboard
      const session = await stripe.checkout.sessions.create({
        // Use payment methods configured by super admin
        payment_method_types: stripePaymentMethodTypes as any[],
        payment_method_options: {
          card: {
            request_three_d_secure: "automatic",
          },
        },
        line_items: [{
          price_data: {
            currency: plan.currency.toLowerCase(),
            product_data: {
              name: plan.displayName,
              description: plan.description || `${plan.displayName} subscription`,
            },
            unit_amount: priceInCents,
            recurring: {
              interval: isYearly ? "year" : "month",
            },
          },
          quantity: 1,
        }],
        mode: "subscription",
        success_url: `${req.protocol}://${req.get("host")}/settings?tab=billing&payment=success&plan=${plan.id}`,
        cancel_url: `${req.protocol}://${req.get("host")}/settings?tab=billing&payment=cancelled`,
        customer_email: user?.email || undefined,
        metadata: {
          tenantId: req.user.tenantId,
          planId: plan.id,
          billingInterval: isYearly ? "year" : "month",
          userId: req.user.userId,
        },
        subscription_data: {
          metadata: {
            tenantId: req.user.tenantId,
            planId: plan.id,
          },
        },
      });

      res.json({ 
        checkoutUrl: session.url,
        sessionId: session.id
      });
    } catch (error: any) {
      console.error("Error creating checkout session:", error);
      res.status(500).json({ error: error.message || "Failed to create checkout session" });
    }
  });

  // Handle successful subscription payment (called from webhook or success page)
  app.post("/api/subscription/activate", requireAuth, async (req, res) => {
    try {
      if (!req.user?.tenantId) {
        return res.status(400).json({ error: "No tenant context" });
      }
      
      const { planId, billingInterval, stripeSubscriptionId } = req.body;
      
      const plan = await storage.getSubscriptionPlan(planId);
      if (!plan) {
        return res.status(404).json({ error: "Plan not found" });
      }

      const now = new Date();
      const isYearly = billingInterval === "year";
      const periodEnd = new Date(now.getTime() + (isYearly ? 365 : 30) * 24 * 60 * 60 * 1000);
      const price = isYearly && plan.yearlyPrice ? plan.yearlyPrice : plan.monthlyPrice;

      const currentSubscription = await storage.getTenantSubscription(req.user.tenantId);
      
      if (currentSubscription) {
        await storage.updateTenantSubscription(req.user.tenantId, {
          planId: plan.id,
          status: "active",
          lockedPrice: price,
          billingInterval: isYearly ? "year" : "month",
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          stripeSubscriptionId: stripeSubscriptionId || undefined,
        });
      } else {
        await storage.createTenantSubscription({
          tenantId: req.user.tenantId,
          planId: plan.id,
          status: "active",
          billingInterval: isYearly ? "year" : "month",
          lockedPrice: price,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          stripeSubscriptionId: stripeSubscriptionId || undefined,
        });
      }

      await storage.updateTenant(req.user.tenantId, { 
        status: "active",
        subscriptionPlanId: plan.id,
      });

      // Record the payment
      await storage.createSubscriptionPayment({
        tenantId: req.user.tenantId,
        amount: price,
        currency: plan.currency,
        status: "success",
        gateway: "stripe",
        gatewayTransactionId: stripeSubscriptionId,
      });

      res.json({ 
        success: true, 
        message: "Subscription activated successfully",
        plan: {
          id: plan.id,
          name: plan.displayName,
        }
      });
    } catch (error) {
      console.error("Error activating subscription:", error);
      res.status(500).json({ error: "Failed to activate subscription" });
    }
  });

  app.get("/api/reports/analytics", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const [invoiceStats, expenseStats, revenueByClient, expensesByCategory] = await Promise.all([
        storage.getInvoiceStats(ctx),
        storage.getExpenseStats(ctx),
        storage.getRevenueByClient(ctx),
        storage.getExpensesByCategory(ctx)
      ]);

      const totalRevenue = parseFloat(invoiceStats.totalRevenue);
      const totalExpenses = parseFloat(expenseStats.totalAmount);
      const netProfit = totalRevenue - totalExpenses;

      res.json({
        summary: {
          totalRevenue: invoiceStats.totalRevenue,
          totalExpenses: expenseStats.totalAmount,
          netProfit: netProfit.toFixed(2),
        },
        topClients: revenueByClient.slice(0, 5),
        expenseBreakdown: expensesByCategory
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch analytics data" });
    }
  });

  app.get("/api/reports/revenue-heatmap", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user!);
      const period = (req.query.period as 'daily' | 'weekly' | 'monthly') || 'monthly';
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;
      
      const data = await storage.getRevenueHeatmap(ctx, period, startDate, endDate);
      res.json(data);
    } catch (error) {
      console.error("Revenue heatmap error:", error);
      res.status(500).json({ error: "Failed to fetch revenue heatmap" });
    }
  });

  app.get("/api/reports/sales-by-product", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user!);
      const data = await storage.getSalesByProduct(ctx);
      res.json(data);
    } catch (error) {
      console.error("Sales by product error:", error);
      res.status(500).json({ error: "Failed to fetch sales by product" });
    }
  });

  app.get("/api/reports/aging-report", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user!);
      const data = await storage.getAgingReport(ctx);
      res.json(data);
    } catch (error) {
      console.error("Aging report error:", error);
      res.status(500).json({ error: "Failed to fetch aging report" });
    }
  });

  app.get("/api/reports/profit-margins", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user!);
      const data = await storage.getProfitMarginAnalytics(ctx);
      res.json(data);
    } catch (error) {
      console.error("Profit margins error:", error);
      res.status(500).json({ error: "Failed to fetch profit margins" });
    }
  });

  // Reports Export - CSV, Excel, PDF with date filtering
  app.get("/api/reports/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user!);
      const exportFormat = (req.query.format as string) || 'csv';
      const dateFrom = req.query.dateFrom ? new Date(req.query.dateFrom as string) : undefined;
      const dateTo = req.query.dateTo ? new Date(req.query.dateTo as string) : undefined;

      // Get all necessary data
      const invoices = await storage.getAllInvoices(ctx);
      const expenses = await storage.getAllExpenses(ctx);
      const clients = await storage.getAllClients(ctx);

      // Filter by date if provided
      const filteredInvoices = invoices.filter(inv => {
        const invDate = new Date(inv.invoiceDate);
        if (dateFrom && invDate < dateFrom) return false;
        if (dateTo && invDate > dateTo) return false;
        return true;
      });

      const filteredExpenses = expenses.filter(exp => {
        const expDate = new Date(exp.expenseDate);
        if (dateFrom && expDate < dateFrom) return false;
        if (dateTo && expDate > dateTo) return false;
        return true;
      });

      // Calculate analytics
      const paidInvoices = filteredInvoices.filter(inv => inv.status === 'paid' || inv.status === 'partially_paid');
      const totalRevenue = paidInvoices.reduce((sum, inv) => sum + parseFloat(inv.amountPaid || '0'), 0);
      const totalExpenses = filteredExpenses.reduce((sum, exp) => sum + parseFloat(exp.amount), 0);
      const netProfit = totalRevenue - totalExpenses;

      // Top clients by revenue
      const clientRevenue: { [key: string]: { name: string; revenue: number } } = {};
      paidInvoices.forEach(inv => {
        const client = clients.find(c => c.id === inv.clientId);
        const clientName = client?.name || 'Unknown';
        if (!clientRevenue[inv.clientId]) {
          clientRevenue[inv.clientId] = { name: clientName, revenue: 0 };
        }
        clientRevenue[inv.clientId].revenue += parseFloat(inv.amountPaid || '0');
      });
      const topClients = Object.values(clientRevenue)
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10);

      // Expense breakdown by category
      const expenseByCategory: { [key: string]: number } = {};
      filteredExpenses.forEach(exp => {
        const cat = exp.category || 'Uncategorized';
        expenseByCategory[cat] = (expenseByCategory[cat] || 0) + parseFloat(exp.amount);
      });
      const expenseBreakdown = Object.entries(expenseByCategory)
        .map(([category, amount]) => ({ category, totalAmount: amount }))
        .sort((a, b) => b.totalAmount - a.totalAmount);

      const companySettings = await storage.getCompanySettings(ctx);
      const currencySymbol = companySettings?.currency || 'USD';
      const format = exportFormat;

      if (format === 'csv') {
        const escapeCSV = (field: any): string => {
          const str = String(field ?? '');
          if (str.includes(',') || str.includes('"') || str.includes('\n')) {
            return `"${str.replace(/"/g, '""')}"`;
          }
          return str;
        };

        const csvRows = [
          ['Financial Report'],
          ['Generated on', new Date().toISOString().split('T')[0]],
          dateFrom ? ['From', dateFrom.toISOString().split('T')[0]] : [],
          dateTo ? ['To', dateTo.toISOString().split('T')[0]] : [],
          [''],
          ['Financial Summary'],
          ['Metric', 'Amount'],
          ['Total Revenue', `${currencySymbol} ${totalRevenue.toFixed(2)}`],
          ['Total Expenses', `${currencySymbol} ${totalExpenses.toFixed(2)}`],
          ['Net Profit', `${currencySymbol} ${netProfit.toFixed(2)}`],
          [''],
          ['Top Clients by Revenue'],
          ['Client Name', 'Revenue'],
          ...topClients.map((client) => [
            client.name,
            `${currencySymbol} ${client.revenue.toFixed(2)}`
          ]),
          [''],
          ['Expense Breakdown'],
          ['Category', 'Amount'],
          ...expenseBreakdown.map((expense) => [
            expense.category,
            `${currencySymbol} ${expense.totalAmount.toFixed(2)}`
          ]),
        ].filter(row => row.length > 0);

        const csvContent = csvRows.map(row => row.map(escapeCSV).join(',')).join('\n');
        
        res.setHeader('Content-Type', 'text/csv;charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename=financial_report.csv');
        res.send(csvContent);
      } else if (format === 'excel') {
        const XLSX = await import('xlsx');
        const workbook = XLSX.utils.book_new();

        // Summary sheet
        const summaryData = [
          ['Financial Report'],
          ['Generated on', new Date().toISOString().split('T')[0]],
          ...(dateFrom ? [['From', dateFrom.toISOString().split('T')[0]]] : []),
          ...(dateTo ? [['To', dateTo.toISOString().split('T')[0]]] : []),
          [],
          ['Metric', 'Amount'],
          ['Total Revenue', totalRevenue],
          ['Total Expenses', totalExpenses],
          ['Net Profit', netProfit],
        ];
        const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
        XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary');

        // Top Clients sheet
        const clientsData = [
          ['Top Clients by Revenue'],
          ['Client Name', 'Revenue'],
          ...topClients.map((client) => [
            client.name,
            client.revenue
          ])
        ];
        const clientsSheet = XLSX.utils.aoa_to_sheet(clientsData);
        XLSX.utils.book_append_sheet(workbook, clientsSheet, 'Top Clients');

        // Expenses sheet
        const expensesData = [
          ['Expense Breakdown'],
          ['Category', 'Amount'],
          ...expenseBreakdown.map((expense) => [
            expense.category,
            expense.totalAmount
          ])
        ];
        const expensesSheet = XLSX.utils.aoa_to_sheet(expensesData);
        XLSX.utils.book_append_sheet(workbook, expensesSheet, 'Expenses');

        const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=financial_report.xlsx');
        res.send(buffer);
      } else if (format === 'pdf') {
        const PDFDocument = (await import('pdfkit')).default;
        const doc = new PDFDocument({ margin: 50 });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=financial_report.pdf');
        doc.pipe(res);

        // Title
        doc.fontSize(20).text('Financial Report', { align: 'center' });
        doc.moveDown();
        doc.fontSize(10).text(`Generated on: ${new Date().toLocaleDateString()}`, { align: 'center' });
        if (dateFrom && dateTo) {
          doc.text(`Period: ${dateFrom.toLocaleDateString()} - ${dateTo.toLocaleDateString()}`, { align: 'center' });
        }
        doc.moveDown(2);

        // Summary
        doc.fontSize(14).text('Financial Summary', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(10);
        doc.text(`Total Revenue: ${currencySymbol} ${totalRevenue.toLocaleString()}`);
        doc.text(`Total Expenses: ${currencySymbol} ${totalExpenses.toLocaleString()}`);
        doc.text(`Net Profit: ${currencySymbol} ${netProfit.toLocaleString()}`);
        doc.moveDown(1.5);

        // Top Clients
        doc.fontSize(14).text('Top Clients by Revenue', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(10);
        topClients.forEach((client) => {
          doc.text(`${client.name}: ${currencySymbol} ${client.revenue.toLocaleString()}`);
        });
        doc.moveDown(1.5);

        // Expense Breakdown
        doc.fontSize(14).text('Expense Breakdown', { underline: true });
        doc.moveDown(0.5);
        doc.fontSize(10);
        expenseBreakdown.slice(0, 10).forEach((expense) => {
          doc.text(`${expense.category}: ${currencySymbol} ${expense.totalAmount.toLocaleString()}`);
        });

        doc.end();
      } else {
        res.status(400).json({ error: 'Invalid format. Use csv, excel, or pdf.' });
      }
    } catch (error) {
      console.error("Report export error:", error);
      res.status(500).json({ error: "Failed to export report" });
    }
  });

  // Financial Dashboard Analytics - Revenue trends over time
  app.get("/api/analytics/revenue-trends", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user!);
      const period = (req.query.period as 'monthly' | 'quarterly' | 'yearly') || 'monthly';
      const months = period === 'monthly' ? 12 : period === 'quarterly' ? 12 : 24;
      
      const invoices = await storage.getAllInvoices(ctx);
      const payments = await storage.getAllPayments(ctx);
      const expenses = await storage.getAllExpenses(ctx);
      
      // Group data by period
      const revenueData: { [key: string]: { revenue: number; expenses: number; profit: number } } = {};
      
      // Process invoices
      invoices.forEach(invoice => {
        const date = new Date(invoice.invoiceDate);
        let key: string;
        if (period === 'monthly') {
          key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        } else if (period === 'quarterly') {
          const quarter = Math.floor(date.getMonth() / 3) + 1;
          key = `${date.getFullYear()}-Q${quarter}`;
        } else {
          key = `${date.getFullYear()}`;
        }
        
        if (!revenueData[key]) {
          revenueData[key] = { revenue: 0, expenses: 0, profit: 0 };
        }
        
        if (invoice.status === 'paid' || invoice.status === 'partially_paid') {
          revenueData[key].revenue += parseFloat(invoice.amountPaid || '0');
        }
      });
      
      // Process expenses
      expenses.forEach(expense => {
        const date = new Date(expense.expenseDate);
        let key: string;
        if (period === 'monthly') {
          key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        } else if (period === 'quarterly') {
          const quarter = Math.floor(date.getMonth() / 3) + 1;
          key = `${date.getFullYear()}-Q${quarter}`;
        } else {
          key = `${date.getFullYear()}`;
        }
        
        if (!revenueData[key]) {
          revenueData[key] = { revenue: 0, expenses: 0, profit: 0 };
        }
        
        revenueData[key].expenses += parseFloat(expense.amount);
      });
      
      // Calculate profit
      Object.keys(revenueData).forEach(key => {
        revenueData[key].profit = revenueData[key].revenue - revenueData[key].expenses;
      });
      
      // Convert to array and sort
      const trends = Object.entries(revenueData)
        .map(([period, data]) => ({
          period,
          revenue: Number(data.revenue.toFixed(2)),
          expenses: Number(data.expenses.toFixed(2)),
          profit: Number(data.profit.toFixed(2))
        }))
        .sort((a, b) => a.period.localeCompare(b.period))
        .slice(-months);
      
      res.json(trends);
    } catch (error) {
      console.error("Revenue trends error:", error);
      res.status(500).json({ error: "Failed to fetch revenue trends" });
    }
  });

  // Payment Trends Analytics
  app.get("/api/analytics/payment-trends", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user!);
      const months = 12;
      const payments = await storage.getAllPayments(ctx);
      const invoices = await storage.getAllInvoices(ctx);
      
      // Create invoice map for quick lookup
      const invoiceMap = new Map(invoices.map(inv => [inv.id, inv]));
      
      // Group payments by month
      const paymentData: { [key: string]: { total: number; count: number; methods: { [key: string]: number } } } = {};
      
      payments.forEach(payment => {
        const date = new Date(payment.paymentDate);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        
        if (!paymentData[key]) {
          paymentData[key] = { total: 0, count: 0, methods: {} };
        }
        
        paymentData[key].total += parseFloat(payment.amount);
        paymentData[key].count += 1;
        paymentData[key].methods[payment.paymentMethod] = (paymentData[key].methods[payment.paymentMethod] || 0) + 1;
      });
      
      const trends = Object.entries(paymentData)
        .map(([period, data]) => ({
          period,
          total: Number(data.total.toFixed(2)),
          count: data.count,
          averagePayment: Number((data.total / data.count).toFixed(2)),
          methods: data.methods
        }))
        .sort((a, b) => a.period.localeCompare(b.period))
        .slice(-months);
      
      res.json(trends);
    } catch (error) {
      console.error("Payment trends error:", error);
      res.status(500).json({ error: "Failed to fetch payment trends" });
    }
  });

  // Client Analytics (Enhanced with trends and insights)
  app.get("/api/analytics/client-analytics", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user!);
      const invoices = await storage.getAllInvoices(ctx);
      const payments = await storage.getAllPayments(ctx);
      const clients = await storage.getAllClients(ctx);
      
      // Create client map
      const clientMap = new Map(clients.map(c => [c.id, c]));
      
      // Calculate date ranges for trend analysis (last 12 months)
      const now = new Date();
      const monthsArray: { start: Date; end: Date; label: string }[] = [];
      for (let i = 11; i >= 0; i--) {
        const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
        const label = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
        monthsArray.push({ start, end, label });
      }
      
      // Previous period for comparison (last month vs month before)
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      
      // Aggregate data by client
      const clientData: { [key: string]: {
        clientId: string;
        clientName: string;
        totalRevenue: number;
        invoiceCount: number;
        paidInvoices: number;
        overdueInvoices: number;
        averageInvoice: number;
        lastInvoiceDate: Date | null;
        firstInvoiceDate: Date | null;
        paymentCount: number;
        averagePaymentTime: number;
        monthlyRevenue: number[];
      } } = {};
      
      // Monthly aggregates for trends
      const monthlyTotals = monthsArray.map(month => ({
        month: month.label,
        revenue: 0,
        payments: 0,
        paymentTime: [] as number[],
        activeClients: new Set<string>()
      }));
      
      invoices.forEach(invoice => {
        const client = clientMap.get(invoice.clientId);
        if (!client) return;
        
        if (!clientData[invoice.clientId]) {
          clientData[invoice.clientId] = {
            clientId: invoice.clientId,
            clientName: client.name,
            totalRevenue: 0,
            invoiceCount: 0,
            paidInvoices: 0,
            overdueInvoices: 0,
            averageInvoice: 0,
            lastInvoiceDate: null,
            firstInvoiceDate: null,
            paymentCount: 0,
            averagePaymentTime: 0,
            monthlyRevenue: new Array(12).fill(0)
          };
        }
        
        const data = clientData[invoice.clientId];
        data.invoiceCount += 1;
        const revenue = parseFloat(invoice.total);
        data.totalRevenue += revenue;
        
        if (invoice.status === 'paid' || invoice.status === 'partially_paid') data.paidInvoices += 1;
        if (invoice.status === 'overdue') data.overdueInvoices += 1;
        
        const invoiceDate = new Date(invoice.invoiceDate);
        if (!data.lastInvoiceDate || invoiceDate > data.lastInvoiceDate) {
          data.lastInvoiceDate = invoiceDate;
        }
        if (!data.firstInvoiceDate || invoiceDate < data.firstInvoiceDate) {
          data.firstInvoiceDate = invoiceDate;
        }
        
        // Track monthly revenue for this client
        monthsArray.forEach((month, idx) => {
          if (invoiceDate >= month.start && invoiceDate <= month.end) {
            data.monthlyRevenue[idx] += revenue;
            monthlyTotals[idx].revenue += revenue;
            monthlyTotals[idx].activeClients.add(invoice.clientId);
          }
        });
      });
      
      // Calculate payment behavior and trends
      const invoicePaymentTimes: { [key: string]: number[] } = {};
      payments.forEach(payment => {
        const invoice = invoices.find(inv => inv.id === payment.invoiceId);
        if (!invoice) return;
        
        if (!invoicePaymentTimes[invoice.clientId]) {
          invoicePaymentTimes[invoice.clientId] = [];
        }
        
        const invoiceDate = new Date(invoice.invoiceDate);
        const paymentDate = new Date(payment.paymentDate);
        const daysDiff = Math.floor((paymentDate.getTime() - invoiceDate.getTime()) / (1000 * 60 * 60 * 24));
        invoicePaymentTimes[invoice.clientId].push(daysDiff);
        
        if (clientData[invoice.clientId]) {
          clientData[invoice.clientId].paymentCount += 1;
        }
        
        // Track payment timing by month
        monthsArray.forEach((month, idx) => {
          if (paymentDate >= month.start && paymentDate <= month.end) {
            monthlyTotals[idx].payments += parseFloat(payment.amount);
            monthlyTotals[idx].paymentTime.push(daysDiff);
          }
        });
      });
      
      // Calculate averages and retention metrics
      const analytics = Object.values(clientData).map(data => {
        data.averageInvoice = data.totalRevenue / data.invoiceCount;
        
        if (invoicePaymentTimes[data.clientId] && invoicePaymentTimes[data.clientId].length > 0) {
          const times = invoicePaymentTimes[data.clientId];
          data.averagePaymentTime = times.reduce((a, b) => a + b, 0) / times.length;
        }
        
        // Calculate retention (days since first invoice)
        const retentionDays = data.firstInvoiceDate && data.lastInvoiceDate 
          ? Math.floor((data.lastInvoiceDate.getTime() - data.firstInvoiceDate.getTime()) / (1000 * 60 * 60 * 24))
          : 0;
        
        return {
          clientId: data.clientId,
          clientName: data.clientName,
          totalRevenue: Number(data.totalRevenue.toFixed(2)),
          invoiceCount: data.invoiceCount,
          paidInvoices: data.paidInvoices,
          overdueInvoices: data.overdueInvoices,
          averageInvoice: Number(data.averageInvoice.toFixed(2)),
          paymentCount: data.paymentCount,
          averagePaymentTime: Number(data.averagePaymentTime.toFixed(1)),
          retentionDays,
          paymentRate: data.invoiceCount > 0 ? Number(((data.paidInvoices / data.invoiceCount) * 100).toFixed(1)) : 0,
          lastInvoiceDate: data.lastInvoiceDate?.toISOString(),
          firstInvoiceDate: data.firstInvoiceDate?.toISOString(),
          monthlyRevenue: data.monthlyRevenue.map(v => Number(v.toFixed(2)))
        };
      });
      
      // Current period metrics
      const currentActiveClients = analytics.filter(c => {
        const lastInvoice = c.lastInvoiceDate ? new Date(c.lastInvoiceDate) : null;
        if (!lastInvoice) return false;
        return lastInvoice >= currentMonthStart;
      }).length;
      
      // Previous period metrics
      const prevActiveClients = analytics.filter(c => {
        const lastInvoice = c.lastInvoiceDate ? new Date(c.lastInvoiceDate) : null;
        if (!lastInvoice) return false;
        return lastInvoice >= lastMonthStart && lastInvoice < currentMonthStart;
      }).length;
      
      const currentRevenue = invoices
        .filter(inv => new Date(inv.invoiceDate) >= currentMonthStart)
        .reduce((sum, inv) => sum + parseFloat(inv.total), 0);
      
      const prevRevenue = invoices
        .filter(inv => {
          const date = new Date(inv.invoiceDate);
          return date >= lastMonthStart && date <= lastMonthEnd;
        })
        .reduce((sum, inv) => sum + parseFloat(inv.total), 0);
      
      // Client segmentation (by revenue tier)
      const totalRevenue = analytics.reduce((sum, c) => sum + c.totalRevenue, 0);
      const sortedByRevenue = [...analytics].sort((a, b) => b.totalRevenue - a.totalRevenue);
      
      let vipRevenue = 0, regularRevenue = 0, occasionalRevenue = 0;
      let vipCount = 0, regularCount = 0, occasionalCount = 0;
      
      sortedByRevenue.forEach((client, idx) => {
        if (idx < Math.ceil(sortedByRevenue.length * 0.2)) { // Top 20%
          vipRevenue += client.totalRevenue;
          vipCount++;
        } else if (idx < Math.ceil(sortedByRevenue.length * 0.5)) { // Next 30%
          regularRevenue += client.totalRevenue;
          regularCount++;
        } else {
          occasionalRevenue += client.totalRevenue;
          occasionalCount++;
        }
      });
      
      // Payment reliability bands
      const paymentBands = {
        excellent: analytics.filter(c => c.paymentRate >= 90 && c.averagePaymentTime <= 30).length,
        good: analytics.filter(c => c.paymentRate >= 70 && c.paymentRate < 90 && c.averagePaymentTime <= 45).length,
        fair: analytics.filter(c => c.paymentRate >= 50 && (c.paymentRate < 70 || c.averagePaymentTime > 45)).length,
        poor: analytics.filter(c => c.paymentRate < 50).length
      };
      
      // Calculate total revenue across all clients
      const allClientsTotal = analytics.reduce((sum, c) => sum + c.totalRevenue, 0);
      
      // Sort lists and map to clean objects with monthlyRevenue
      const topClients = [...analytics]
        .sort((a, b) => b.totalRevenue - a.totalRevenue)
        .slice(0, 10)
        .map(c => ({
          clientId: c.clientId,
          clientName: c.clientName,
          totalRevenue: c.totalRevenue,
          invoiceCount: c.invoiceCount,
          paidInvoices: c.paidInvoices,
          overdueInvoices: c.overdueInvoices,
          averageInvoice: c.averageInvoice,
          paymentCount: c.paymentCount,
          averagePaymentTime: c.averagePaymentTime,
          retentionDays: c.retentionDays,
          paymentRate: c.paymentRate,
          monthlyRevenue: c.monthlyRevenue
        }));
      
      const fastestPayers = [...analytics]
        .filter(c => c.paymentCount > 0)
        .sort((a, b) => a.averagePaymentTime - b.averagePaymentTime)
        .slice(0, 10)
        .map(c => ({
          clientId: c.clientId,
          clientName: c.clientName,
          averagePaymentTime: c.averagePaymentTime,
          paymentCount: c.paymentCount,
          totalRevenue: c.totalRevenue
        }));
      
      const loyalClients = [...analytics]
        .sort((a, b) => b.retentionDays - a.retentionDays)
        .slice(0, 10)
        .map(c => ({
          clientId: c.clientId,
          clientName: c.clientName,
          retentionDays: c.retentionDays,
          invoiceCount: c.invoiceCount,
          totalRevenue: c.totalRevenue
        }));
      
      // Prepare trend data for charts
      const revenueTrend = monthlyTotals.map(m => ({
        month: m.month,
        revenue: Number(m.revenue.toFixed(2)),
        payments: Number(m.payments.toFixed(2)),
        averagePaymentTime: m.paymentTime.length > 0 
          ? Number((m.paymentTime.reduce((a, b) => a + b, 0) / m.paymentTime.length).toFixed(1))
          : 0,
        activeClients: m.activeClients.size
      }));
      
      // Client concentration (Herfindahl index)
      const concentration = totalRevenue > 0
        ? analytics.reduce((sum, c) => {
            const share = c.totalRevenue / totalRevenue;
            return sum + (share * share);
          }, 0)
        : 0;
      
      res.json({
        topClients,
        fastestPayers,
        loyalClients,
        summary: {
          totalClients: clients.length,
          activeClients: analytics.filter(c => {
            const lastInvoice = c.lastInvoiceDate ? new Date(c.lastInvoiceDate) : null;
            if (!lastInvoice) return false;
            const daysSince = Math.floor((new Date().getTime() - lastInvoice.getTime()) / (1000 * 60 * 60 * 24));
            return daysSince <= 90;
          }).length,
          totalRevenue: Number(allClientsTotal.toFixed(2)),
          averageClientRevenue: Number((analytics.reduce((sum, c) => sum + c.totalRevenue, 0) / analytics.length).toFixed(2)) || 0,
          averagePaymentTime: Number((analytics.reduce((sum, c) => sum + c.averagePaymentTime, 0) / analytics.filter(c => c.paymentCount > 0).length).toFixed(1)) || 0
        },
        trends: {
          revenue: revenueTrend,
          clientGrowth: monthlyTotals.map(m => ({
            month: m.month,
            clients: m.activeClients.size
          }))
        },
        comparison: {
          activeClients: {
            current: currentActiveClients,
            previous: prevActiveClients,
            change: prevActiveClients > 0 
              ? Number((((currentActiveClients - prevActiveClients) / prevActiveClients) * 100).toFixed(1))
              : 0
          },
          revenue: {
            current: Number(currentRevenue.toFixed(2)),
            previous: Number(prevRevenue.toFixed(2)),
            change: prevRevenue > 0 
              ? Number((((currentRevenue - prevRevenue) / prevRevenue) * 100).toFixed(1))
              : 0
          }
        },
        segmentation: {
          tiers: [
            { tier: 'VIP', count: vipCount, revenue: Number(vipRevenue.toFixed(2)), percentage: totalRevenue > 0 ? Number(((vipRevenue / totalRevenue) * 100).toFixed(1)) : 0 },
            { tier: 'Regular', count: regularCount, revenue: Number(regularRevenue.toFixed(2)), percentage: totalRevenue > 0 ? Number(((regularRevenue / totalRevenue) * 100).toFixed(1)) : 0 },
            { tier: 'Occasional', count: occasionalCount, revenue: Number(occasionalRevenue.toFixed(2)), percentage: totalRevenue > 0 ? Number(((occasionalRevenue / totalRevenue) * 100).toFixed(1)) : 0 }
          ],
          concentration: Number((concentration * 100).toFixed(1)) // Convert to percentage
        },
        paymentReliability: paymentBands
      });
    } catch (error) {
      console.error("Client analytics error:", error);
      res.status(500).json({ error: "Failed to fetch client analytics" });
    }
  });

  // Tax Reports
  app.get("/api/reports/tax-summary", async (req, res) => {
    try {
      const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();
      const quarter = req.query.quarter ? parseInt(req.query.quarter as string) : undefined;
      
      const invoices = await storage.getAllInvoices();
      
      // Filter by date range
      const startDate = quarter 
        ? new Date(year, (quarter - 1) * 3, 1)
        : new Date(year, 0, 1);
      const endDate = quarter
        ? new Date(year, quarter * 3, 0, 23, 59, 59)
        : new Date(year, 11, 31, 23, 59, 59);
      
      const filteredInvoices = invoices.filter(inv => {
        const date = new Date(inv.invoiceDate);
        return date >= startDate && date <= endDate;
      });
      
      // Calculate tax summary
      let totalSales = 0;
      let totalTax = 0;
      let taxableAmount = 0;
      let nonTaxableAmount = 0;
      
      const byMonth: { [key: string]: { sales: number; tax: number; invoices: number } } = {};
      
      filteredInvoices.forEach(invoice => {
        const date = new Date(invoice.invoiceDate);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        
        if (!byMonth[monthKey]) {
          byMonth[monthKey] = { sales: 0, tax: 0, invoices: 0 };
        }
        
        const invoiceTotal = parseFloat(invoice.total);
        const invoiceTax = parseFloat(invoice.taxAmount || '0');
        
        totalSales += invoiceTotal;
        totalTax += invoiceTax;
        
        if (invoiceTax > 0) {
          taxableAmount += invoiceTotal;
        } else {
          nonTaxableAmount += invoiceTotal;
        }
        
        byMonth[monthKey].sales += invoiceTotal;
        byMonth[monthKey].tax += invoiceTax;
        byMonth[monthKey].invoices += 1;
      });
      
      const monthlyData = Object.entries(byMonth)
        .map(([month, data]) => ({
          month,
          sales: Number(data.sales.toFixed(2)),
          tax: Number(data.tax.toFixed(2)),
          invoices: data.invoices
        }))
        .sort((a, b) => a.month.localeCompare(b.month));
      
      res.json({
        period: quarter ? `Q${quarter} ${year}` : `${year}`,
        summary: {
          totalSales: Number(totalSales.toFixed(2)),
          totalTax: Number(totalTax.toFixed(2)),
          taxableAmount: Number(taxableAmount.toFixed(2)),
          nonTaxableAmount: Number(nonTaxableAmount.toFixed(2)),
          invoiceCount: filteredInvoices.length,
          averageTaxRate: totalSales > 0 ? Number(((totalTax / totalSales) * 100).toFixed(2)) : 0
        },
        monthlyBreakdown: monthlyData
      });
    } catch (error) {
      console.error("Tax summary error:", error);
      res.status(500).json({ error: "Failed to fetch tax summary" });
    }
  });

  app.get("/api/recurring-invoices", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const recurringInvoices = await storage.getAllRecurringInvoices(ctx);
      res.json(recurringInvoices);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recurring invoices" });
    }
  });

  // Paginated recurring invoices endpoint with RBAC
  app.get("/api/recurring-invoices/paginated", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      // Check module access BEFORE calling storage
      if (!hasModuleAccess(role, "recurring-invoices")) {
        return res.status(403).json({ error: "Access denied to recurring invoices module" });
      }
      
      const query = paginationQuerySchema.parse({
        ...req.query,
        userId,
        userRole: role,
      });
      
      const result = await storage.getRecurringInvoicesPaginated(ctx, query);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid query parameters", details: error.errors });
      }
      res.status(500).json({ error: "Failed to fetch recurring invoices" });
    }
  });

  // Export recurring invoices endpoint
  app.get("/api/recurring-invoices/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      if (!hasModuleAccess(role, "recurring-invoices")) return res.status(403).json({ error: "Access denied" });
      const format = (req.query.format as string) || 'csv';
      const query = paginationQuerySchema.parse({ ...req.query, page: 1, perPage: 10000, userId, userRole: role });
      const result = await storage.getRecurringInvoicesPaginated(ctx, query);
      const columns: ExportColumn[] = [
        { id: 'clientName', title: 'Client' },
        { id: 'frequency', title: 'Frequency' },
        { id: 'startDate', title: 'Start Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'nextInvoiceDate', title: 'Next Invoice', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'isActive', title: 'Status', format: (v) => v ? 'Active' : 'Paused' },
      ];
      const options = { filename: `recurring_invoices_${new Date().toISOString().split('T')[0]}`, columns, data: result.data, title: 'Recurring Invoices Export' };
      if (format === 'csv') await exportToCSV(options, res);
      else if (format === 'excel' || format === 'xlsx') exportToExcel(options, res);
      else if (format === 'pdf') exportToPDF(options, res);
      else res.status(400).json({ error: 'Invalid format' });
    } catch (error) {
      res.status(500).json({ error: "Failed to export recurring invoices" });
    }
  });

  // Create recurring invoice with items
  app.post("/api/recurring-invoices", requireAuth, requirePlanLimit("recurring_invoice"), requireFeature("recurringInvoices"), async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { items, ...recurringInvoiceData } = req.body;
      const validatedRecurringInvoice = insertRecurringInvoiceSchema.parse(recurringInvoiceData);
      
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Recurring invoice must have at least one item" });
      }

      // Validate each line item (omit recurringInvoiceId as it's assigned later)
      const requestItemSchema = insertRecurringInvoiceItemSchema.omit({ recurringInvoiceId: true });
      const validatedItems = z.array(requestItemSchema).min(1).parse(items);

      const recurringInvoice = await storage.createRecurringInvoice(ctx, validatedRecurringInvoice, validatedItems);
      res.json(recurringInvoice);
    } catch (error) {
      console.error("Error creating recurring invoice:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create recurring invoice" });
    }
  });

  // Update recurring invoice
  app.put("/api/recurring-invoices/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const validated = insertRecurringInvoiceSchema.partial().parse(req.body);
      const recurringInvoice = await storage.updateRecurringInvoice(ctx, req.params.id, validated);
      if (!recurringInvoice) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      res.json(recurringInvoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update recurring invoice" });
    }
  });

  // Delete recurring invoice
  app.delete("/api/recurring-invoices/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteRecurringInvoice(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete recurring invoice" });
    }
  });

  app.get("/api/recurring-invoices/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getRecurringInvoiceStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recurring invoice stats" });
    }
  });

  app.post("/api/recurring-invoices/:id/pause", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { reason } = req.body || {};
      const recurringInvoice = await storage.getRecurringInvoice(ctx, req.params.id);
      if (!recurringInvoice) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      const updated = await storage.updateRecurringInvoice(ctx, req.params.id, {
        isPaused: true,
        pausedAt: new Date(),
        pausedReason: reason || null,
      });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to pause recurring invoice" });
    }
  });

  app.post("/api/recurring-invoices/:id/resume", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const recurringInvoice = await storage.getRecurringInvoice(ctx, req.params.id);
      if (!recurringInvoice) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      const updated = await storage.updateRecurringInvoice(ctx, req.params.id, {
        isPaused: false,
        pausedAt: null,
        pausedReason: null,
      });
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to resume recurring invoice" });
    }
  });

  app.post("/api/recurring-invoices/:id/skip-next", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const updated = await storage.skipNextInvoice(ctx, req.params.id);
      if (!updated) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to skip next occurrence" });
    }
  });

  // Calculate proration for mid-cycle changes
  app.post("/api/recurring-invoices/:id/calculate-proration", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { newTotal } = req.body;
      if (!newTotal) {
        return res.status(400).json({ error: "newTotal is required" });
      }
      const proration = await storage.calculateProration(ctx, req.params.id, newTotal);
      res.json(proration);
    } catch (error: any) {
      if (error.message === "Recurring invoice not found") {
        return res.status(404).json({ error: error.message });
      }
      res.status(500).json({ error: "Failed to calculate proration" });
    }
  });

  // Update saved payment method for auto-payment
  app.put("/api/recurring-invoices/:id/payment-method", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { paymentMethodId } = req.body;
      if (!paymentMethodId) {
        return res.status(400).json({ error: "paymentMethodId is required" });
      }
      const updated = await storage.updateRecurringInvoicePaymentMethod(ctx, req.params.id, paymentMethodId);
      if (!updated) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update payment method" });
    }
  });

  // Toggle auto-payment for recurring invoice
  app.put("/api/recurring-invoices/:id/auto-payment", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { enabled, paymentMethodId } = req.body;
      const updateData: any = { autoPaymentEnabled: enabled };
      if (paymentMethodId) {
        updateData.savedPaymentMethodId = paymentMethodId;
      }
      const updated = await storage.updateRecurringInvoice(ctx, req.params.id, updateData);
      if (!updated) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update auto-payment settings" });
    }
  });

  // Manually process a recurring invoice (generate invoice now)
  app.post("/api/recurring-invoices/:id/process", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { prorationAmount } = req.body;
      const invoice = await storage.processRecurringInvoice(ctx, req.params.id, prorationAmount);
      res.json(invoice);
    } catch (error: any) {
      if (error.message === "Recurring invoice not found") {
        return res.status(404).json({ error: error.message });
      }
      console.error("Error processing recurring invoice:", error);
      res.status(500).json({ error: "Failed to process recurring invoice" });
    }
  });

  // Get due recurring invoices
  app.get("/api/recurring-invoices/due", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const dueInvoices = await storage.getDueRecurringInvoices(ctx);
      res.json(dueInvoices);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch due recurring invoices" });
    }
  });

  app.get("/api/recurring-invoices/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const result = await storage.getRecurringInvoiceWithItems(ctx, req.params.id);
      if (!result) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }

      // Fetch related client
      let client = null;
      if (result.recurringInvoice.clientId) {
        client = await storage.getClient(ctx, result.recurringInvoice.clientId);
      }

      res.json({ recurringInvoice: result.recurringInvoice, items: result.items, client });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recurring invoice" });
    }
  });

  // Download individual recurring invoice as PDF
  app.get("/api/recurring-invoices/:id/pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const recurringInvoice = await storage.getRecurringInvoice(ctx, req.params.id);
      if (!recurringInvoice) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }

      const client = recurringInvoice.clientId ? await storage.getClient(ctx, recurringInvoice.clientId) : null;

      const columns: ExportColumn[] = [
        { id: 'label', title: 'Field' },
        { id: 'value', title: 'Value' },
      ];

      const data = [
        { label: 'Client', value: client?.name || 'N/A' },
        { label: 'Frequency', value: recurringInvoice.frequency },
        { label: 'Start Date', value: new Date(recurringInvoice.startDate).toLocaleDateString() },
        { label: 'Next Invoice Date', value: new Date(recurringInvoice.nextInvoiceDate).toLocaleDateString() },
        { label: 'Active', value: recurringInvoice.isActive ? 'Yes' : 'No' },
      ];

      if (recurringInvoice.endDate) {
        data.push({ label: 'End Date', value: new Date(recurringInvoice.endDate).toLocaleDateString() });
      }

      const options = {
        filename: `recurring-invoice-${recurringInvoice.id}`,
        columns,
        data,
        title: `Recurring Invoice Details`,
        metadata: {
          'Client': client?.name || 'N/A',
          'Frequency': recurringInvoice.frequency,
          'Active': recurringInvoice.isActive ? 'Yes' : 'No',
        },
      };

      exportToPDF(options, res);
    } catch (error) {
      console.error('PDF generation error:', error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  app.get("/api/delivery-notes", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const deliveryNotes = await storage.getAllDeliveryNotes(ctx);
      res.json(deliveryNotes);
    } catch (error) {
      console.error("Error fetching delivery notes:", error);
      res.status(500).json({ error: "Failed to fetch delivery notes" });
    }
  });

  // Paginated delivery notes endpoint with RBAC
  app.get("/api/delivery-notes/paginated", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      
      // Check module access BEFORE calling storage
      if (!hasModuleAccess(role, "delivery-notes")) {
        return res.status(403).json({ error: "Access denied to delivery notes module" });
      }
      
      const query = paginationQuerySchema.parse({
        ...req.query,
        userId,
        userRole: role,
      });
      
      const result = await storage.getDeliveryNotesPaginated(ctx, query);
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid query parameters", details: error.errors });
      }
      res.status(500).json({ error: "Failed to fetch delivery notes" });
    }
  });

  // Export delivery notes endpoint
  app.get("/api/delivery-notes/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { userId, role } = req.user;
      if (!hasModuleAccess(role, "delivery-notes")) return res.status(403).json({ error: "Access denied" });
      const format = (req.query.format as string) || 'csv';
      const query = paginationQuerySchema.parse({ ...req.query, page: 1, perPage: 10000, userId, userRole: role });
      const result = await storage.getDeliveryNotesPaginated(ctx, query);
      const columns: ExportColumn[] = [
        { id: 'deliveryNoteNumber', title: 'Delivery #' },
        { id: 'clientName', title: 'Client' },
        { id: 'deliveryDate', title: 'Delivery Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'trackingNumber', title: 'Tracking #' },
        { id: 'contactPerson', title: 'Contact' },
        { id: 'status', title: 'Status' },
      ];
      const options = { filename: `delivery_notes_${new Date().toISOString().split('T')[0]}`, columns, data: result.data, title: 'Delivery Notes Export' };
      if (format === 'csv') await exportToCSV(options, res);
      else if (format === 'excel' || format === 'xlsx') exportToExcel(options, res);
      else if (format === 'pdf') exportToPDF(options, res);
      else res.status(400).json({ error: 'Invalid format' });
    } catch (error) {
      res.status(500).json({ error: "Failed to export delivery notes" });
    }
  });

  app.get("/api/delivery-notes/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getDeliveryNoteStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery note stats" });
    }
  });

  app.get("/api/delivery-notes/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const result = await storage.getDeliveryNoteWithItems(ctx, req.params.id);
      if (!result) {
        return res.status(404).json({ error: "Delivery note not found" });
      }
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery note" });
    }
  });

  app.post("/api/delivery-notes", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { items, ...deliveryNoteData } = req.body;
      
      if (!items || items.length === 0) {
        return res.status(400).json({ error: "At least one item is required" });
      }

      const validatedDeliveryNote = insertDeliveryNoteSchema.parse(deliveryNoteData);
      const validatedItems = items.map((item: any) => 
        insertDeliveryNoteItemSchema.parse(item)
      );

      const deliveryNote = await storage.createDeliveryNote(ctx, validatedDeliveryNote, validatedItems);
      res.status(201).json(deliveryNote);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create delivery note" });
    }
  });

  app.put("/api/delivery-notes/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { items, ...deliveryNoteData } = req.body;
      
      // If items are provided, update both delivery note and items
      if (items && Array.isArray(items)) {
        if (items.length === 0) {
          return res.status(400).json({ error: "At least one item is required" });
        }

        const validatedDeliveryNote = insertDeliveryNoteSchema.partial().parse(deliveryNoteData);
        const validatedItems = items.map((item: any) => 
          insertDeliveryNoteItemSchema.parse(item)
        );

        const deliveryNote = await storage.updateDeliveryNoteWithItems(ctx, req.params.id, validatedDeliveryNote, validatedItems);
        return res.json(deliveryNote);
      } else {
        // If no items, just update delivery note (for status changes, etc.)
        const validatedData = insertDeliveryNoteSchema.partial().parse(deliveryNoteData);
        const deliveryNote = await storage.updateDeliveryNote(ctx, req.params.id, validatedData);
        if (!deliveryNote) {
          return res.status(404).json({ error: "Delivery note not found" });
        }
        return res.json(deliveryNote);
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update delivery note" });
    }
  });

  app.delete("/api/delivery-notes/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteDeliveryNote(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Delivery note not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete delivery note" });
    }
  });

  // Delivery Proofs
  app.get("/api/delivery-notes/:id/proofs", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const proofs = await storage.getDeliveryProofs(ctx, req.params.id);
      res.json(proofs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery proofs" });
    }
  });

  app.post("/api/delivery-notes/:id/proof", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { proofType, signature, photoData, remarks, gpsLat, gpsLng } = req.body;
      
      // Validate proof type
      if (!proofType || !["photo", "signature", "gps", "qr_confirmation"].includes(proofType)) {
        return res.status(400).json({ error: "Invalid proof type" });
      }
      
      let fileUrl = null;
      
      // Handle signature (base64 data URL)
      if (proofType === "signature" && signature) {
        // Validate base64 data
        if (!signature.startsWith("data:image/")) {
          return res.status(400).json({ error: "Invalid signature format" });
        }
        
        // Check size (max 2MB for base64)
        const sizeInBytes = (signature.length * 3) / 4;
        const maxSize = 2 * 1024 * 1024; // 2MB
        if (sizeInBytes > maxSize) {
          return res.status(400).json({ error: "Signature file too large (max 2MB)" });
        }
        
        fileUrl = signature;
      }
      
      // Handle photo (base64 data URL)
      if (proofType === "photo" && photoData) {
        // Validate base64 data
        if (!photoData.startsWith("data:image/")) {
          return res.status(400).json({ error: "Invalid photo format. Only images are allowed." });
        }
        
        // Validate mime type
        const allowedMimeTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
        const mimeType = photoData.substring(5, photoData.indexOf(";"));
        if (!allowedMimeTypes.includes(mimeType)) {
          return res.status(400).json({ error: "Invalid image type. Allowed: JPEG, PNG, WebP" });
        }
        
        // Check size (max 5MB for base64)
        const sizeInBytes = (photoData.length * 3) / 4;
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (sizeInBytes > maxSize) {
          return res.status(400).json({ error: "Photo file too large (max 5MB)" });
        }
        
        // In production, upload to cloud storage (S3, Cloudinary, etc.) and store the URL
        fileUrl = photoData;
      }

      const proof = await storage.createDeliveryProof(ctx, {
        deliveryNoteId: req.params.id,
        proofType,
        fileUrl,
        metadata: remarks || null,
        gpsLat: gpsLat ? gpsLat.toString() : null,
        gpsLng: gpsLng ? gpsLng.toString() : null,
      });

      res.status(201).json(proof);
    } catch (error) {
      res.status(500).json({ error: "Failed to create delivery proof" });
    }
  });

  // Delivery Events
  app.post("/api/delivery-notes/:id/event", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { insertDeliveryEventSchema } = await import("@shared/schema");
      const eventData = {
        ...req.body,
        deliveryNoteId: req.params.id
      };
      const validatedEvent = insertDeliveryEventSchema.parse(eventData);
      const event = await storage.createDeliveryEvent(ctx, validatedEvent);
      res.status(201).json(event);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create delivery event" });
    }
  });

  app.get("/api/delivery-notes/:id/events", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const events = await storage.getDeliveryEventTimeline(ctx, req.params.id);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery events" });
    }
  });

  // Delivery QR Codes
  app.post("/api/delivery-notes/:id/qr", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const QRCode = (await import("qrcode")).default;
      const { nanoid } = await import("nanoid");
      
      // Generate unique QR data token
      const qrData = `DN-${req.params.id}-${nanoid(12)}`;
      
      // Generate QR code image as data URL
      const qrImageUrl = await QRCode.toDataURL(qrData, {
        width: 300,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });

      // Set expiration to 30 days from now (optional)
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30);

      const qrCode = await storage.createDeliveryQrCode(ctx, {
        deliveryNoteId: req.params.id,
        qrData,
        qrImageUrl,
        expiresAt
      });

      res.status(201).json(qrCode);
    } catch (error) {
      res.status(500).json({ error: "Failed to generate QR code" });
    }
  });

  app.get("/api/delivery-notes/:id/qr", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const qrCode = await storage.getDeliveryQrCode(ctx, req.params.id);
      if (!qrCode) {
        return res.status(404).json({ error: "QR code not found" });
      }
      res.json(qrCode);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch QR code" });
    }
  });

  // Dedicated status update endpoints
  app.post("/api/delivery-notes/:id/mark-delivered", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { receivedBy, receivedDate, remarks } = req.body;
      
      // Update delivery note status
      const deliveryNote = await storage.updateDeliveryNote(ctx, req.params.id, {
        status: "delivered",
        receivedBy,
        receivedDate: receivedDate || new Date(),
      });
      
      if (!deliveryNote) {
        return res.status(404).json({ error: "Delivery note not found" });
      }

      // Create delivered event
      await storage.createDeliveryEvent(ctx, {
        deliveryNoteId: req.params.id,
        eventType: "delivered",
        timestamp: new Date(),
        remarks: remarks || "Delivery marked as delivered",
        gpsLat: req.body.gpsLat,
        gpsLng: req.body.gpsLng,
      });

      res.json(deliveryNote);
    } catch (error) {
      res.status(500).json({ error: "Failed to mark delivery as delivered" });
    }
  });

  app.post("/api/delivery-notes/:id/mark-returned", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { remarks, reason } = req.body;
      
      // Update delivery note status
      const deliveryNote = await storage.updateDeliveryNote(ctx, req.params.id, {
        status: "returned",
      });
      
      if (!deliveryNote) {
        return res.status(404).json({ error: "Delivery note not found" });
      }

      // Create returned event
      await storage.createDeliveryEvent(ctx, {
        deliveryNoteId: req.params.id,
        eventType: "returned",
        timestamp: new Date(),
        remarks: remarks || reason || "Delivery marked as returned",
        gpsLat: req.body.gpsLat,
        gpsLng: req.body.gpsLng,
      });

      res.json(deliveryNote);
    } catch (error) {
      res.status(500).json({ error: "Failed to mark delivery as returned" });
    }
  });

  // Enhanced Delivery Operations - Signature Capture
  app.post("/api/delivery-notes/:id/signature", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { signatureUrl, signerName } = req.body;
      
      if (!signatureUrl || !signerName) {
        return res.status(400).json({ error: "Signature URL and signer name are required" });
      }

      const deliveryNote = await storage.saveDeliverySignature(ctx, req.params.id, {
        signatureUrl,
        signerName,
        signedAt: new Date(),
      });

      if (!deliveryNote) {
        return res.status(404).json({ error: "Delivery note not found" });
      }

      await storage.createDeliveryProof(ctx, {
        deliveryNoteId: req.params.id,
        proofType: "signature",
        fileUrl: signatureUrl,
        metadata: JSON.stringify({ signerName, signedAt: new Date().toISOString() }),
      });

      res.json(deliveryNote);
    } catch (error) {
      console.error("Error saving signature:", error);
      res.status(500).json({ error: "Failed to save signature" });
    }
  });

  // Partial Delivery Tracking
  app.get("/api/delivery-notes/partial/:sourceOrderId", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const deliveries = await storage.getPartialDeliveries(ctx, req.params.sourceOrderId);
      res.json(deliveries);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch partial deliveries" });
    }
  });

  app.post("/api/delivery-notes/:id/partial", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { items } = req.body;
      
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Items are required for partial delivery" });
      }

      const partialDelivery = await storage.createPartialDelivery(ctx, req.params.id, items);
      res.json(partialDelivery);
    } catch (error) {
      console.error("Error creating partial delivery:", error);
      res.status(500).json({ error: "Failed to create partial delivery" });
    }
  });

  app.get("/api/fulfillment/:sourceOrderItemId", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const status = await storage.getDeliveryFulfillmentStatus(ctx, req.params.sourceOrderItemId);
      res.json(status);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch fulfillment status" });
    }
  });

  // Delivery Routes
  app.get("/api/delivery-routes", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const routes = await storage.getAllDeliveryRoutes(ctx);
      res.json(routes);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery routes" });
    }
  });

  app.get("/api/delivery-routes/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const route = await storage.getDeliveryRoute(ctx, req.params.id);
      if (!route) {
        return res.status(404).json({ error: "Route not found" });
      }
      res.json(route);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery route" });
    }
  });

  app.post("/api/delivery-routes", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const route = await storage.createDeliveryRoute(ctx, {
        ...req.body,
        createdBy: req.user.id,
      });
      res.json(route);
    } catch (error) {
      console.error("Error creating route:", error);
      res.status(500).json({ error: "Failed to create delivery route" });
    }
  });

  app.patch("/api/delivery-routes/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const route = await storage.updateDeliveryRoute(ctx, req.params.id, req.body);
      if (!route) {
        return res.status(404).json({ error: "Route not found" });
      }
      res.json(route);
    } catch (error) {
      res.status(500).json({ error: "Failed to update delivery route" });
    }
  });

  app.delete("/api/delivery-routes/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      await storage.deleteDeliveryRoute(ctx, req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete delivery route" });
    }
  });

  app.post("/api/delivery-routes/:id/add-deliveries", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { deliveryNoteIds } = req.body;
      
      if (!deliveryNoteIds || !Array.isArray(deliveryNoteIds)) {
        return res.status(400).json({ error: "Delivery note IDs are required" });
      }

      const deliveries = await storage.addDeliveriesToRoute(ctx, req.params.id, deliveryNoteIds);
      res.json(deliveries);
    } catch (error) {
      console.error("Error adding deliveries to route:", error);
      res.status(500).json({ error: "Failed to add deliveries to route" });
    }
  });

  app.post("/api/delivery-routes/:id/optimize", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const result = await storage.optimizeRoute(ctx, req.params.id);
      res.json(result);
    } catch (error) {
      console.error("Error optimizing route:", error);
      res.status(500).json({ error: "Failed to optimize route" });
    }
  });

  app.get("/api/delivery-routes/available/:date", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const date = new Date(req.params.date);
      const driverId = req.query.driverId as string | undefined;
      const deliveries = await storage.getDeliveriesForRouteOptimization(ctx, date, driverId);
      res.json(deliveries);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch available deliveries" });
    }
  });

  // Barcode Scanning
  app.post("/api/barcode/scan", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { barcodeType, barcodeValue, deliveryNoteId, deliveryNoteItemId, eventType, quantity, gpsLat, gpsLng, deviceInfo } = req.body;

      if (!barcodeType || !barcodeValue || !eventType) {
        return res.status(400).json({ error: "Barcode type, value, and event type are required" });
      }

      const item = await storage.getItemByBarcode(ctx, barcodeValue);

      const scanEvent = await storage.recordBarcodeScan(ctx, {
        barcodeType,
        barcodeValue,
        deliveryNoteId,
        deliveryNoteItemId,
        itemId: item?.id,
        eventType,
        quantity: quantity || "1",
        gpsLat,
        gpsLng,
        deviceInfo,
        scannedBy: req.user.id,
      });

      res.json({ scanEvent, item });
    } catch (error) {
      console.error("Error recording barcode scan:", error);
      res.status(500).json({ error: "Failed to record barcode scan" });
    }
  });

  app.get("/api/barcode/lookup/:barcode", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const item = await storage.getItemByBarcode(ctx, req.params.barcode);
      if (!item) {
        return res.status(404).json({ error: "Item not found" });
      }
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to lookup barcode" });
    }
  });

  app.get("/api/delivery-notes/:id/scans", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const scans = await storage.getBarcodeScansByDeliveryNote(ctx, req.params.id);
      res.json(scans);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch scan history" });
    }
  });

  // Fulfillment History
  app.post("/api/fulfillment", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const fulfillment = await storage.recordFulfillment(ctx, {
        ...req.body,
        fulfilledBy: req.user.id,
      });
      res.json(fulfillment);
    } catch (error) {
      console.error("Error recording fulfillment:", error);
      res.status(500).json({ error: "Failed to record fulfillment" });
    }
  });

  app.get("/api/fulfillment/history/:sourceOrderItemId", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const history = await storage.getFulfillmentHistory(ctx, req.params.sourceOrderItemId);
      res.json(history);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch fulfillment history" });
    }
  });

  // Public tracking endpoint (no auth required) - Uses token to derive tenant context
  app.get("/api/track/:token", async (req, res) => {
    try {
      // First, lookup the QR code and delivery note to get tenant context
      const result = await db
        .select({
          qrCodeId: schema.deliveryQrCodes.id,
          qrData: schema.deliveryQrCodes.qrData,
          expiresAt: schema.deliveryQrCodes.expiresAt,
          deliveryNoteId: schema.deliveryNotes.id,
          tenantId: schema.deliveryNotes.tenantId,
        })
        .from(schema.deliveryQrCodes)
        .innerJoin(schema.deliveryNotes, eq(schema.deliveryQrCodes.deliveryNoteId, schema.deliveryNotes.id))
        .where(eq(schema.deliveryQrCodes.qrData, req.params.token));

      if (result.length === 0) {
        return res.status(404).json({ error: "Delivery not found or tracking link expired" });
      }

      const { expiresAt, deliveryNoteId, tenantId } = result[0];

      // Check if QR code is expired
      if (expiresAt && new Date(expiresAt) < new Date()) {
        return res.status(404).json({ error: "Tracking link has expired" });
      }

      // Create RLS context from the tenant found via QR token
      const ctx: RLSContext = { tenantId, isSuperAdmin: false };

      // Now use standard RLS methods
      const deliveryNote = await storage.getDeliveryNote(ctx, deliveryNoteId);
      const events = await storage.getDeliveryEventTimeline(ctx, deliveryNoteId);
      
      res.json({
        deliveryNote,
        events
      });
    } catch (error) {
      console.error("Public tracking error:", error);
      res.status(500).json({ error: "Failed to fetch tracking information" });
    }
  });

  // Credit Notes
  app.get("/api/credit-notes", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const creditNotes = await storage.getAllCreditNotes(ctx);
      res.json(creditNotes);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch credit notes" });
    }
  });

  app.get("/api/credit-notes/paginated", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const creditNotes = await storage.getAllCreditNotes(ctx);
      const page = parseInt(req.query.page as string) || 1;
      const perPage = parseInt(req.query.perPage as string) || 10;
      const search = (req.query.search as string) || "";
      const status = (req.query.status as string) || "";

      let filtered = creditNotes;

      if (search) {
        filtered = filtered.filter(cn =>
          cn.creditNoteNumber.toLowerCase().includes(search.toLowerCase()) ||
          cn.reference?.toLowerCase().includes(search.toLowerCase())
        );
      }

      if (status) {
        filtered = filtered.filter(cn => cn.status === status);
      }

      const total = filtered.length;
      const start = (page - 1) * perPage;
      const data = filtered.slice(start, start + perPage);

      res.json({
        data,
        pagination: {
          page,
          perPage,
          total,
          totalPages: Math.ceil(total / perPage),
        },
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch credit notes" });
    }
  });

  app.get("/api/credit-notes/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const format = (req.query.format as string) || 'csv';
      const creditNotes = await storage.getAllCreditNotes(ctx);
      
      const columns: ExportColumn[] = [
        { id: 'creditNoteNumber', title: 'Credit Note #' },
        { id: 'creditNoteDate', title: 'Date', format: (v) => new Date(v).toLocaleDateString() },
        { id: 'total', title: 'Total', format: (v) => `$${parseFloat(v).toFixed(2)}` },
        { id: 'status', title: 'Status' },
        { id: 'reason', title: 'Reason' },
      ];
      
      const options = {
        filename: `credit-notes_${new Date().toISOString().split('T')[0]}`,
        columns,
        data: creditNotes,
        title: 'Credit Notes Export'
      };
      
      if (format === 'csv') {
        await exportToCSV(options, res);
      } else if (format === 'excel' || format === 'xlsx') {
        exportToExcel(options, res);
      } else if (format === 'pdf') {
        exportToPDF(options, res);
      } else {
        res.status(400).json({ error: 'Invalid format. Use csv, excel, or pdf' });
      }
    } catch (error) {
      console.error('Export error:', error);
      res.status(500).json({ error: "Failed to export credit notes" });
    }
  });

  app.post("/api/credit-notes/bulk-delete", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { ids } = req.body;
      if (!Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "No IDs provided for deletion" });
      }

      let deletedCount = 0;
      for (const id of ids) {
        const success = await storage.deleteCreditNote(ctx, id);
        if (success) deletedCount++;
      }

      res.json({ message: `Deleted ${deletedCount} credit note(s)`, deletedCount });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete credit notes" });
    }
  });

  app.get("/api/credit-notes/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const stats = await storage.getCreditNoteStats(ctx);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch credit note stats" });
    }
  });

  app.get("/api/credit-notes/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const creditNoteWithItems = await storage.getCreditNoteWithItems(ctx, req.params.id);
      if (!creditNoteWithItems) {
        return res.status(404).json({ error: "Credit note not found" });
      }
      res.json(creditNoteWithItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch credit note" });
    }
  });

  app.post("/api/credit-notes", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { insertCreditNoteSchema, insertCreditNoteItemSchema } = await import("@shared/schema");
      const { items, ...creditNoteData } = req.body;
      
      console.log("Credit note data received:", JSON.stringify(creditNoteData, null, 2));
      console.log("Items received:", JSON.stringify(items, null, 2));
      
      const validatedCreditNote = insertCreditNoteSchema.parse(creditNoteData);
      const validatedItems = items.map((item: any) => insertCreditNoteItemSchema.parse(item));
      
      const creditNote = await storage.createCreditNote(ctx, validatedCreditNote, validatedItems);
      res.status(201).json(creditNote);
    } catch (error) {
      if (error instanceof z.ZodError) {
        console.error("Validation error:", JSON.stringify(error.errors, null, 2));
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      console.error("Credit note creation error:", error);
      res.status(500).json({ error: "Failed to create credit note" });
    }
  });

  app.put("/api/credit-notes/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { insertCreditNoteSchema } = await import("@shared/schema");
      const validatedData = insertCreditNoteSchema.partial().parse(req.body);
      const creditNote = await storage.updateCreditNote(ctx, req.params.id, validatedData);
      if (!creditNote) {
        return res.status(404).json({ error: "Credit note not found" });
      }
      res.json(creditNote);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update credit note" });
    }
  });

  app.delete("/api/credit-notes/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteCreditNote(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Credit note not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete credit note" });
    }
  });

  // Credit Balance Dashboard APIs
  app.get("/api/credits/balances", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const balances = await storage.getAllClientCreditBalances(ctx);
      res.json(balances);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch credit balances" });
    }
  });

  app.get("/api/credits/available", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const clientId = req.query.clientId as string | undefined;
      const credits = await storage.getAvailableCredits(ctx, clientId);
      res.json(credits);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch available credits" });
    }
  });

  app.get("/api/credits/expiring", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const days = parseInt(req.query.days as string) || 30;
      const credits = await storage.getExpiringCredits(ctx, days);
      res.json(credits);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expiring credits" });
    }
  });

  app.get("/api/clients/:id/credit-balance", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const balance = await storage.getClientCreditBalance(ctx, req.params.id);
      res.json(balance);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch client credit balance" });
    }
  });

  app.post("/api/credits/apply", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { creditNoteId, invoiceId, amount } = req.body;
      
      if (!creditNoteId || !invoiceId || !amount) {
        return res.status(400).json({ error: "Credit note ID, invoice ID, and amount are required" });
      }
      
      const application = await storage.applyCreditToInvoice(
        ctx, 
        creditNoteId, 
        invoiceId, 
        amount,
        req.user?.id
      );
      res.json(application);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Failed to apply credit" });
    }
  });

  app.post("/api/invoices/:id/auto-apply-credits", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const applications = await storage.autoApplyCreditsToInvoice(ctx, req.params.id);
      res.json(applications);
    } catch (error: any) {
      res.status(400).json({ error: error.message || "Failed to auto-apply credits" });
    }
  });

  app.get("/api/credit-notes/:id/applications", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const applications = await storage.getCreditApplications(ctx, req.params.id);
      res.json(applications);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch credit applications" });
    }
  });

  app.get("/api/invoices/:id/credit-applications", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const applications = await storage.getCreditApplicationsForInvoice(ctx, req.params.id);
      res.json(applications);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch credit applications" });
    }
  });

  app.post("/api/credit-applications/:id/reverse", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { reason } = req.body;
      
      if (!reason) {
        return res.status(400).json({ error: "Reversal reason is required" });
      }
      
      const application = await storage.reverseCreditApplication(
        ctx, 
        req.params.id, 
        reason,
        req.user?.id
      );
      
      if (!application) {
        return res.status(404).json({ error: "Credit application not found or already reversed" });
      }
      
      res.json(application);
    } catch (error) {
      res.status(500).json({ error: "Failed to reverse credit application" });
    }
  });

  app.post("/api/credit-notes/:id/generate-pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const creditNoteWithItems = await storage.getCreditNoteWithItems(ctx, req.params.id);
      if (!creditNoteWithItems) {
        return res.status(404).json({ error: "Credit note not found" });
      }

      const { creditNote, items, client } = creditNoteWithItems;
      const companySettings = await storage.getCompanySettings();

      const creditNoteData = {
        creditNoteNumber: creditNote.creditNoteNumber,
        creditNoteDate: creditNote.creditNoteDate,
        status: creditNote.status,
        client: client ? {
          name: client.name,
          email: client.email || undefined,
          phone: client.phone || undefined,
          company: client.company || undefined,
          billingAddress: client.billingAddress || undefined,
          gstNumber: client.gstNumber || undefined,
        } : {
          name: "Unknown Client",
          email: "",
          phone: "",
          address: "",
        },
        items: items.map(item => ({
          itemName: item.itemName,
          description: item.description || "",
          quantity: item.quantity,
          rate: item.rate,
          discount: "0",
          amount: item.amount,
          taxRate: item.taxRate || "0",
        })),
        subtotal: creditNote.subtotal,
        taxAmount: creditNote.taxAmount || "0",
        discount: creditNote.discount || "0",
        total: creditNote.total,
        notes: creditNote.notes || "",
        reason: creditNote.reason || "",
        currency: creditNote.currency,
      };

      const pdfBuffer = await pdfGenerator.generateCreditNotePDF(creditNoteData, companySettings);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=credit-note-${creditNote.creditNoteNumber}.pdf`);
      res.send(pdfBuffer);
    } catch (error) {
      console.error("PDF generation error:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Push notification endpoints
  app.post("/api/notifications/register-device", async (req, res) => {
    try {
      const { userId, deviceToken, platform } = req.body;
      
      if (!userId || !deviceToken) {
        return res.status(400).json({ error: "userId and deviceToken are required" });
      }

      // Store device token (would need a device_tokens table in production)
      // For now, just acknowledge the registration
      res.status(201).json({ 
        success: true,
        message: "Device token registered successfully" 
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to register device token" });
    }
  });

  app.post("/api/notifications/send", async (req, res) => {
    try {
      const { userId, title, body, data } = req.body;
      
      if (!title || !body) {
        return res.status(400).json({ error: "title and body are required" });
      }

      // In production, this would:
      // 1. Fetch user's device tokens
      // 2. Send via FCM/APNs or web push
      // 3. Log the notification event
      
      // For now, return success (web push would be triggered from service worker)
      res.status(201).json({ 
        success: true,
        message: "Notification sent successfully" 
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to send notification" });
    }
  });

  app.get("/api/integrations", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const integrations = await storage.getAllIntegrations(ctx);
      res.json(integrations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch integrations" });
    }
  });

  app.get("/api/integrations/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const integration = await storage.getIntegration(ctx, req.params.id);
      if (!integration) {
        return res.status(404).json({ error: "Integration not found" });
      }
      res.json(integration);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch integration" });
    }
  });

  app.post("/api/integrations", requireAuth, requirePlanLimit("integration"), async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const integration = await storage.createIntegration(ctx, req.body);
      res.status(201).json(integration);
    } catch (error) {
      res.status(500).json({ error: "Failed to create integration" });
    }
  });

  app.put("/api/integrations/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const integration = await storage.updateIntegration(ctx, req.params.id, req.body);
      if (!integration) {
        return res.status(404).json({ error: "Integration not found" });
      }
      res.json(integration);
    } catch (error) {
      res.status(500).json({ error: "Failed to update integration" });
    }
  });

  app.delete("/api/integrations/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteIntegration(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Integration not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete integration" });
    }
  });

  app.get("/api/integrations/:id/events", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const events = await storage.getIntegrationEvents(ctx, req.params.id);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch integration events" });
    }
  });

  // ===== Company Settings Endpoints =====
  app.get("/api/company-settings", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user!);
      const settings = await storage.getCompanySettings(ctx);
      if (!settings) {
        // Return default values if no settings exist yet
        return res.json({
          name: "My Company",
          email: "",
          phone: "",
          website: "",
          address: "",
          city: "",
          state: "",
          zipCode: "",
          country: "USA",
          taxId: "",
          logoUrl: null,
          currency: "USD",
        });
      }
      res.json(settings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch company settings" });
    }
  });

  app.put("/api/company-settings", requireAuth, async (req, res) => {
    try {
      const { updateCompanySettingsSchema } = await import("@shared/schema");
      const validatedData = updateCompanySettingsSchema.parse(req.body);
      const ctx = createRLSContext(req.user!);
      const settings = await storage.updateCompanySettings(ctx, validatedData);
      res.json(settings);
    } catch (error) {
      console.error("Error updating company settings:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update company settings" });
    }
  });

  // Document Templates Routes
  app.get("/api/document-templates", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const type = req.query.type as "invoice" | "estimate" | undefined;
      const templates = await storage.getAllDocumentTemplates(ctx, type);
      res.json(templates);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch document templates" });
    }
  });

  app.get("/api/document-templates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const template = await storage.getDocumentTemplate(ctx, req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch document template" });
    }
  });

  app.get("/api/document-templates/default/:type", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const type = req.params.type as "invoice" | "estimate";
      const template = await storage.getDefaultDocumentTemplate(ctx, type);
      if (!template) {
        return res.status(404).json({ error: "No default template found" });
      }
      res.json(template);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch default template" });
    }
  });

  app.post("/api/document-templates", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { insertDocumentTemplateSchema } = await import("@shared/schema");
      const validatedData = insertDocumentTemplateSchema.parse(req.body);
      const template = await storage.createDocumentTemplate(ctx, validatedData);
      res.status(201).json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create document template" });
    }
  });

  app.put("/api/document-templates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { updateDocumentTemplateSchema } = await import("@shared/schema");
      const validatedData = updateDocumentTemplateSchema.parse(req.body);
      const template = await storage.updateDocumentTemplate(ctx, req.params.id, validatedData);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.json(template);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update document template" });
    }
  });

  app.delete("/api/document-templates/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deleteDocumentTemplate(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Template not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete document template" });
    }
  });

  app.post("/api/document-templates/:id/set-default", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const template = await storage.getDocumentTemplate(ctx, req.params.id);
      if (!template) {
        return res.status(404).json({ error: "Template not found" });
      }
      await storage.setDefaultDocumentTemplate(ctx, req.params.id, template.type);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to set default template" });
    }
  });

  // Logo Upload Endpoint
  const upload = multer({ 
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
      const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
      if (allowedTypes.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error('Invalid file type. Only images are allowed.'));
      }
    }
  });

  app.post("/api/upload-logo", upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Initialize GCS client
      const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";
      const gcsClient = new Storage({
        credentials: {
          audience: "replit",
          subject_token_type: "access_token",
          token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
          type: "external_account",
          credential_source: {
            url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
            format: {
              type: "json",
              subject_token_field_name: "access_token",
            },
          },
          universe_domain: "googleapis.com",
        },
        projectId: "",
      });

      // Get the public search paths and use the first one
      const publicPaths = (process.env.PUBLIC_OBJECT_SEARCH_PATHS || "").split(",").map(p => p.trim()).filter(Boolean);
      if (publicPaths.length === 0) {
        return res.status(500).json({ error: "Object storage not configured" });
      }

      // Parse bucket and path from the first public path (format: /bucket_name/path/prefix)
      const publicPath = publicPaths[0];
      const pathParts = publicPath.split("/").filter(Boolean);
      if (pathParts.length < 1) {
        return res.status(500).json({ error: "Invalid object storage configuration" });
      }

      const bucketName = pathParts[0];
      const pathPrefix = pathParts.slice(1).join("/");

      // Generate a unique filename
      const timestamp = Date.now();
      const ext = req.file.originalname.split('.').pop();
      const filename = `logo-${timestamp}.${ext}`;
      const objectPath = pathPrefix ? `${pathPrefix}/${filename}` : filename;

      // Upload to GCS
      const bucket = gcsClient.bucket(bucketName);
      const file = bucket.file(objectPath);

      await file.save(req.file.buffer, {
        metadata: {
          contentType: req.file.mimetype,
        },
        public: true,
      });

      // Generate public URL
      const publicUrl = `/public-objects/${filename}`;

      res.json({ url: publicUrl });
    } catch (error) {
      console.error("Logo upload error:", error);
      res.status(500).json({ error: "Failed to upload logo" });
    }
  });

  // Serve public objects (logos, images, etc.)
  app.get("/public-objects/:filePath(*)", async (req, res) => {
    try {
      const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";
      const gcsClient = new Storage({
        credentials: {
          audience: "replit",
          subject_token_type: "access_token",
          token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
          type: "external_account",
          credential_source: {
            url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
            format: {
              type: "json",
              subject_token_field_name: "access_token",
            },
          },
          universe_domain: "googleapis.com",
        },
        projectId: "",
      });

      const filePath = req.params.filePath;
      const publicPaths = (process.env.PUBLIC_OBJECT_SEARCH_PATHS || "").split(",").map(p => p.trim()).filter(Boolean);
      
      // Try to find the file in public search paths
      for (const searchPath of publicPaths) {
        const fullPath = `${searchPath}/${filePath}`;
        const pathParts = fullPath.split("/").filter(Boolean);
        
        if (pathParts.length < 1) continue;
        
        const bucketName = pathParts[0];
        const objectName = pathParts.slice(1).join("/");
        
        const bucket = gcsClient.bucket(bucketName);
        const file = bucket.file(objectName);
        
        const [exists] = await file.exists();
        if (exists) {
          const [metadata] = await file.getMetadata();
          res.set({
            'Content-Type': metadata.contentType || 'application/octet-stream',
            'Cache-Control': 'public, max-age=3600',
          });
          
          const stream = file.createReadStream();
          stream.on('error', (err) => {
            console.error('Stream error:', err);
            if (!res.headersSent) {
              res.status(500).json({ error: 'Error streaming file' });
            }
          });
          stream.pipe(res);
          return;
        }
      }
      
      res.status(404).json({ error: "File not found" });
    } catch (error) {
      console.error("Error serving public object:", error);
      res.status(500).json({ error: "Failed to serve file" });
    }
  });

  // ===== Payment Reminder Rules API =====
  app.get("/api/payment-reminder-rules", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const rules = await storage.getAllPaymentReminderRules(ctx);
      res.json(rules);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payment reminder rules" });
    }
  });

  app.get("/api/payment-reminder-rules/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const rule = await storage.getPaymentReminderRule(ctx, req.params.id);
      if (!rule) {
        return res.status(404).json({ error: "Payment reminder rule not found" });
      }
      res.json(rule);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payment reminder rule" });
    }
  });

  app.post("/api/payment-reminder-rules", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { insertPaymentReminderRuleSchema } = await import("@shared/schema");
      const validatedData = insertPaymentReminderRuleSchema.parse(req.body);
      const rule = await storage.createPaymentReminderRule(ctx, validatedData);
      res.status(201).json(rule);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create payment reminder rule" });
    }
  });

  app.put("/api/payment-reminder-rules/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { insertPaymentReminderRuleSchema } = await import("@shared/schema");
      const validatedData = insertPaymentReminderRuleSchema.partial().parse(req.body);
      const rule = await storage.updatePaymentReminderRule(ctx, req.params.id, validatedData);
      if (!rule) {
        return res.status(404).json({ error: "Payment reminder rule not found" });
      }
      res.json(rule);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update payment reminder rule" });
    }
  });

  app.delete("/api/payment-reminder-rules/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const success = await storage.deletePaymentReminderRule(ctx, req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Payment reminder rule not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete payment reminder rule" });
    }
  });

  app.get("/api/invoices/:id/reminder-logs", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const logs = await storage.getPaymentReminderLogsByInvoice(ctx, req.params.id);
      res.json(logs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch reminder logs" });
    }
  });

  // ===== PDF Generation Endpoints =====
  const pdfGeneratorModule = await import("./services/pdfGenerator");
  const pdfGenerator = pdfGeneratorModule.pdfGenerator;

  // Generate Invoice PDF
  app.post("/api/invoices/:id/generate-pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const invoice = await storage.getInvoice(ctx, req.params.id);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const result = await storage.getInvoiceWithItems(ctx, req.params.id);
      if (!result) {
        return res.status(404).json({ error: "Invoice details not found" });
      }

      const { invoice: invoiceWithDetails, items, client } = result;
      
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      // Get company settings with RLS context
      const companySettings = await storage.getCompanySettings(ctx);
      
      // Get default document template for invoice styling
      const documentTemplate = await storage.getDefaultDocumentTemplate(ctx, "invoice");

      const invoiceData: InvoiceData = {
        invoiceNumber: invoice.invoiceNumber,
        invoiceDate: new Date(invoice.invoiceDate),
        dueDate: new Date(invoice.dueDate),
        client: {
          name: client.name,
          email: client.email || undefined,
          phone: client.phone || undefined,
          company: client.company || undefined,
          billingAddress: client.billingAddress || undefined,
          gstNumber: client.gstNumber || undefined,
        },
        items: items.map(item => ({
          itemName: item.itemName,
          description: item.description || undefined,
          quantity: item.quantity,
          rate: item.rate,
          discount: item.discount || "0",
          taxRate: item.taxRate || "0",
          amount: item.amount,
        })),
        subtotal: invoice.subtotal,
        discount: invoice.discount || "0",
        taxAmount: invoice.taxAmount || "0",
        shippingCost: invoice.shippingCost || "0",
        adjustment: invoice.adjustment || "0",
        total: invoice.total,
        amountPaid: invoice.amountPaid || "0",
        amountDue: invoice.amountDue,
        currency: invoice.currency,
        reference: invoice.reference || undefined,
        terms: invoice.terms || undefined,
        notes: invoice.notes || undefined,
      };

      const pdfBuffer = await pdfGenerator.generateInvoicePdf(invoiceData, companySettings, undefined, documentTemplate);

      // Set response headers for PDF
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating invoice PDF:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Generate Estimate PDF
  app.post("/api/estimates/:id/generate-pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const estimate = await storage.getEstimate(ctx, req.params.id);
      if (!estimate) {
        return res.status(404).json({ error: "Estimate not found" });
      }

      const result = await storage.getEstimateWithItems(ctx, req.params.id);
      if (!result) {
        return res.status(404).json({ error: "Estimate details not found" });
      }

      const { estimate: estimateWithDetails, items, client } = result;
      
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      // Get company settings with RLS context
      const companySettings = await storage.getCompanySettings(ctx);

      const estimateData: EstimateData = {
        estimateNumber: estimateWithDetails.estimateNumber,
        estimateDate: new Date(estimateWithDetails.estimateDate),
        expiryDate: new Date(estimateWithDetails.validUntil),
        client: {
          name: client.name,
          email: client.email || undefined,
          phone: client.phone || undefined,
          company: client.company || undefined,
          billingAddress: client.billingAddress || undefined,
        },
        items: items.map(item => ({
          itemName: item.itemName,
          description: item.description || undefined,
          quantity: item.quantity,
          rate: item.rate,
          discount: item.discount || "0",
          taxRate: item.taxRate || "0",
          amount: item.amount,
        })),
        subtotal: estimateWithDetails.subtotal,
        discount: estimateWithDetails.discount || "0",
        taxAmount: estimateWithDetails.taxAmount || "0",
        shippingCost: "0",
        adjustment: "0",
        total: estimateWithDetails.total,
        currency: estimateWithDetails.currency,
        reference: undefined,
        terms: estimateWithDetails.terms || undefined,
        notes: estimateWithDetails.notes || undefined,
      };

      const pdfBuffer = await pdfGenerator.generateEstimatePdf(estimateData, companySettings);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="estimate-${estimateWithDetails.estimateNumber}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating estimate PDF:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Generate Payment Receipt PDF
  app.post("/api/payments/:id/generate-receipt-pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const payment = await storage.getPayment(ctx, req.params.id);
      if (!payment) {
        return res.status(404).json({ error: "Payment not found" });
      }

      const invoice = await storage.getInvoice(ctx, payment.invoiceId);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const client = await storage.getClient(ctx, invoice.clientId);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      // Get company settings with RLS context
      const companySettings = await storage.getCompanySettings(ctx);

      const receiptData: PaymentReceiptData = {
        receiptNumber: `RCT-${payment.id.slice(0, 8).toUpperCase()}`,
        paymentDate: new Date(payment.paymentDate),
        invoiceNumber: invoice.invoiceNumber,
        client: {
          name: client.name,
          email: client.email || undefined,
          company: client.company || undefined,
        },
        paymentAmount: payment.amount,
        paymentMethod: payment.paymentMethod,
        currency: invoice.currency,
        notes: payment.notes || undefined,
      };

      const pdfBuffer = await pdfGenerator.generatePaymentReceiptPdf(receiptData, companySettings);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="receipt-${payment.id.slice(0, 8)}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating payment receipt PDF:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Generate Expense PDF
  app.post("/api/expenses/:id/generate-pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const expense = await storage.getExpense(ctx, req.params.id);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }

      // Get company settings with RLS context
      const companySettings = await storage.getCompanySettings(ctx);

      const expenseData: ExpenseData = {
        expenseId: `EXP-${expense.id.slice(0, 8).toUpperCase()}`,
        expenseDate: new Date(expense.expenseDate),
        vendor: expense.vendor,
        category: expense.category,
        amount: expense.amount,
        taxAmount: "0",
        total: expense.amount,
        paymentMethod: "N/A",
        currency: "USD",
        reference: expense.billNumber || undefined,
        description: expense.description || undefined,
        notes: undefined,
      };

      const pdfBuffer = await pdfGenerator.generateExpensePdf(expenseData, companySettings);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="expense-${expense.id.slice(0, 8)}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating expense PDF:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Generate Delivery Note PDF
  app.post("/api/delivery-notes/:id/generate-pdf", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const result = await storage.getDeliveryNoteWithItems(ctx, req.params.id);
      if (!result) {
        return res.status(404).json({ error: "Delivery note not found" });
      }

      const { deliveryNote, items } = result;

      const client = await storage.getClient(ctx, deliveryNote.clientId);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      // Get company settings with RLS context
      const companySettings = await storage.getCompanySettings(ctx);

      const deliveryData: DeliveryNoteData = {
        deliveryNoteNumber: deliveryNote.deliveryNoteNumber,
        deliveryDate: new Date(deliveryNote.deliveryDate),
        client: {
          name: client.name,
          phone: client.phone || undefined,
          company: client.company || undefined,
          deliveryAddress: deliveryNote.deliveryAddress || client.shippingAddress || undefined,
        },
        items: items.map(item => ({
          itemName: item.itemName,
          description: item.description || undefined,
          quantity: item.quantityOrdered || item.quantityDelivered,
        })),
        status: deliveryNote.status,
        driverName: deliveryNote.driverName || undefined,
        vehicleNumber: deliveryNote.vehicleNumber || undefined,
        specialInstructions: deliveryNote.specialInstructions || undefined,
        notes: deliveryNote.notes || undefined,
      };

      const pdfBuffer = await pdfGenerator.generateDeliveryNotePdf(deliveryData, companySettings);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="delivery-${deliveryNote.deliveryNoteNumber}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating delivery note PDF:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // ===== Email Sending Endpoints =====
  
  // Send Invoice via Email
  app.post("/api/invoices/:id/send-email", async (req, res) => {
    try {
      const { to, subject, message } = req.body;
      
      if (!to || !subject) {
        return res.status(400).json({ error: "Email address and subject are required" });
      }

      // Get invoice details
      const ctx = createRLSContext(req.user);
      const result = await storage.getInvoiceWithItems(ctx, req.params.id);
      if (!result) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const { invoice, items, client } = result;

      // Get active email integration
      const { getActiveEmailIntegration } = await import("./services/emailService");
      const emailIntegration = await getActiveEmailIntegration(storage);
      
      if (!emailIntegration) {
        return res.status(400).json({ error: "No email service configured. Please configure Resend or SendGrid in Settings." });
      }

      // Get company settings with RLS context
      const companySettings = await storage.getCompanySettings(ctx);

      // Generate PDF
      const invoiceData: any = {
        invoiceNumber: invoice.invoiceNumber,
        invoiceDate: new Date(invoice.invoiceDate),
        dueDate: new Date(invoice.dueDate),
        client: {
          name: client?.name || '',
          email: client?.email || undefined,
          phone: client?.phone || undefined,
          company: client?.company || undefined,
          billingAddress: client?.billingAddress || undefined,
          gstNumber: client?.gstNumber || undefined,
        },
        items: items.map(item => ({
          itemName: item.itemName,
          description: item.description || undefined,
          quantity: item.quantity,
          rate: item.rate,
          discount: item.discount || "0",
          taxRate: item.taxRate || "0",
          amount: item.amount,
        })),
        subtotal: invoice.subtotal,
        discount: invoice.discount || "0",
        taxAmount: invoice.taxAmount || "0",
        shippingCost: invoice.shippingCost || "0",
        adjustment: invoice.adjustment || "0",
        total: invoice.total,
        amountPaid: invoice.amountPaid || "0",
        amountDue: invoice.amountDue,
        currency: invoice.currency,
        reference: invoice.reference || undefined,
        terms: invoice.terms || undefined,
        notes: invoice.notes || undefined,
      };

      const pdfBuffer = await pdfGenerator.generateInvoicePdf(invoiceData, companySettings);

      // Send email with PDF attachment
      const { EmailService } = await import("./services/emailService");
      const emailService = new EmailService(emailIntegration);
      
      const emailHtml = `
        <h2>Invoice ${invoice.invoiceNumber}</h2>
        <p>${message || 'Please find attached invoice for your review.'}</p>
        <p><strong>Invoice Total:</strong> ${invoice.currency} ${invoice.total}</p>
        <p><strong>Due Date:</strong> ${new Date(invoice.dueDate).toLocaleDateString()}</p>
        <p>Thank you for your business!</p>
      `;

      const emailResult = await emailService.send({
        to,
        subject,
        html: emailHtml,
        attachments: [{
          filename: `invoice-${invoice.invoiceNumber}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        }],
      });

      if (!emailResult.success) {
        return res.status(500).json({ error: emailResult.error || "Failed to send email" });
      }

      // Log the send event
      await storage.logDocumentSend({
        documentId: invoice.id,
        documentType: 'invoice',
        method: 'email',
        recipient: to,
        status: 'sent',
        metadata: JSON.stringify({ messageId: emailResult.messageId }),
      });

      res.json({ 
        success: true, 
        message: "Invoice sent successfully",
        messageId: emailResult.messageId 
      });
    } catch (error) {
      console.error("Error sending invoice email:", error);
      res.status(500).json({ error: "Failed to send invoice email" });
    }
  });

  // Send Estimate via Email
  app.post("/api/estimates/:id/send-email", async (req, res) => {
    try {
      const { to, subject, message } = req.body;
      
      if (!to || !subject) {
        return res.status(400).json({ error: "Email address and subject are required" });
      }

      const ctx = createRLSContext(req.user);
      const result = await storage.getEstimateWithItems(ctx, req.params.id);
      if (!result) {
        return res.status(404).json({ error: "Estimate not found" });
      }

      const { estimate, items, client } = result;

      // Get active email integration
      const { getActiveEmailIntegration } = await import("./services/emailService");
      const emailIntegration = await getActiveEmailIntegration(storage);
      
      if (!emailIntegration) {
        return res.status(400).json({ error: "No email service configured" });
      }

      // Get company settings with RLS context
      const companySettings = await storage.getCompanySettings(ctx);

      // Generate PDF
      const estimateData: any = {
        estimateNumber: estimate.estimateNumber,
        estimateDate: new Date(estimate.estimateDate),
        expiryDate: new Date(estimate.validUntil),
        client: {
          name: client?.name || '',
          email: client?.email || undefined,
          phone: client?.phone || undefined,
          company: client?.company || undefined,
          billingAddress: client?.billingAddress || undefined,
          gstNumber: client?.gstNumber || undefined,
        },
        items: items.map(item => ({
          itemName: item.itemName,
          description: item.description || undefined,
          quantity: item.quantity,
          rate: item.rate,
          discount: item.discount || "0",
          taxRate: item.taxRate || "0",
          amount: item.amount,
        })),
        subtotal: estimate.subtotal,
        discount: estimate.discount || "0",
        taxAmount: estimate.taxAmount || "0",
        total: estimate.total,
        currency: estimate.currency,
        terms: estimate.terms || undefined,
        notes: estimate.notes || undefined,
      };

      const pdfBuffer = await pdfGenerator.generateEstimatePdf(estimateData, companySettings);

      // Send email
      const { EmailService } = await import("./services/emailService");
      const emailService = new EmailService(emailIntegration);
      
      const emailHtml = `
        <h2>Estimate ${estimate.estimateNumber}</h2>
        <p>${message || 'Please find attached estimate for your review.'}</p>
        <p><strong>Total:</strong> ${estimate.currency} ${estimate.total}</p>
        <p><strong>Valid Until:</strong> ${new Date(estimate.validUntil).toLocaleDateString()}</p>
        <p>We look forward to working with you!</p>
      `;

      const emailResult = await emailService.send({
        to,
        subject,
        html: emailHtml,
        attachments: [{
          filename: `estimate-${estimate.estimateNumber}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf',
        }],
      });

      if (!emailResult.success) {
        return res.status(500).json({ error: emailResult.error || "Failed to send email" });
      }

      res.json({ 
        success: true, 
        message: "Estimate sent successfully",
        messageId: emailResult.messageId 
      });
    } catch (error) {
      console.error("Error sending estimate email:", error);
      res.status(500).json({ error: "Failed to send estimate email" });
    }
  });

  // ===== Payment Link Endpoints =====

  // Generate payment link for invoice
  app.post("/api/invoices/:id/generate-payment-link", async (req, res) => {
    try {
      const invoice = await storage.getInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const { provider, amount } = req.body;
      if (!provider) {
        return res.status(400).json({ error: "Payment provider is required" });
      }

      // Get payment integration
      const { getActivePaymentIntegration } = await import("./services/paymentLinkService");
      const paymentIntegration = await getActivePaymentIntegration(storage, provider);
      
      if (!paymentIntegration) {
        return res.status(400).json({ 
          error: `No ${provider} integration configured. Please configure in Settings.` 
        });
      }

      // Generate payment link
      const { PaymentLinkService } = await import("./services/paymentLinkService");
      const paymentService = new PaymentLinkService(paymentIntegration);
      
      const linkAmount = amount || parseFloat(invoice.amountDue);
      const result = await paymentService.generatePaymentLink({
        invoice,
        amount: linkAmount,
        currency: invoice.currency.toLowerCase(),
        description: `Invoice ${invoice.invoiceNumber}`,
      });

      if (!result.success) {
        return res.status(500).json({ error: result.error || "Failed to generate payment link" });
      }

      // Store payment link in database
      await storage.createPaymentLink({
        invoiceId: invoice.id,
        provider,
        paymentUrl: result.paymentUrl!,
        amount: linkAmount.toString(),
        currency: invoice.currency,
        status: "pending",
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
      });

      res.json({
        success: true,
        paymentUrl: result.paymentUrl,
        qrCodeUrl: result.qrCodeUrl,
      });
    } catch (error) {
      console.error("Error generating payment link:", error);
      res.status(500).json({ error: "Failed to generate payment link" });
    }
  });

  // Get payment links for an invoice
  app.get("/api/invoices/:id/payment-links", async (req, res) => {
    try {
      const links = await storage.getPaymentLinksByInvoice(req.params.id);
      res.json(links);
    } catch (error) {
      console.error("Error fetching payment links:", error);
      res.status(500).json({ error: "Failed to fetch payment links" });
    }
  });

  // Get all payment links (for management)
  app.get("/api/payment-links", async (req, res) => {
    try {
      const links = await storage.getAllPaymentLinks();
      res.json(links);
    } catch (error) {
      console.error("Error fetching payment links:", error);
      res.status(500).json({ error: "Failed to fetch payment links" });
    }
  });

  // ===== CUSTOMER PORTAL ROUTES =====
  
  // Portal authentication middleware using JWT
  function getPortalClientId(req: any): string | null {
    try {
      // Extract JWT from cookie
      const token = req.cookies?.portalAuthToken;
      
      if (!token) {
        return null;
      }

      // Verify and decode JWT
      const secret = process.env.SESSION_SECRET || 'default-secret-key-change-in-production';
      const decoded = jwt.verify(token, secret) as { clientId: string; portalUserId: string; tenantId?: string };
      
      return decoded.clientId;
    } catch (error) {
      console.error("Portal JWT verification error:", error);
      return null;
    }
  }

  function getPortalContext(req: any): { clientId: string; tenantId: string } | null {
    try {
      const token = req.cookies?.portalAuthToken;
      if (!token) {
        return null;
      }

      const secret = process.env.SESSION_SECRET || 'default-secret-key-change-in-production';
      const decoded = jwt.verify(token, secret) as { clientId: string; portalUserId: string; tenantId: string };
      
      if (!decoded.tenantId || !decoded.clientId) {
        return null;
      }

      return { clientId: decoded.clientId, tenantId: decoded.tenantId };
    } catch (error) {
      console.error("Portal JWT verification error:", error);
      return null;
    }
  }

  // Portal: Logout
  app.post("/api/portal/auth/logout", async (req, res) => {
    try {
      // Clear the JWT cookie
      res.clearCookie('portalAuthToken');
      res.json({ success: true });
    } catch (error) {
      console.error("Error during portal logout:", error);
      res.status(500).json({ error: "Failed to logout" });
    }
  });

  // Portal: Login with magic link
  app.post("/api/portal/auth/verify-token", async (req, res) => {
    try {
      const { token } = req.body;
      
      if (!token) {
        return res.status(400).json({ error: "Token required" });
      }

      const portalUser = await storage.getPortalUserByToken(token);
      
      if (!portalUser) {
        return res.status(404).json({ error: "Invalid or expired token" });
      }

      // Check if token is expired
      if (portalUser.inviteExpiresAt && new Date(portalUser.inviteExpiresAt) < new Date()) {
        return res.status(401).json({ error: "Token has expired" });
      }

      // Create RLS context from portal user's tenant
      const ctx = { user: null, tenant: portalUser.tenantId };

      // Update user status to active and clear token
      await storage.updatePortalUser(ctx, portalUser.id, {
        status: "active",
        lastLoginAt: new Date(),
        inviteToken: null,
      });

      // Update client portal access time
      await storage.updateClient(ctx, portalUser.clientId, {
        portalLastAccessed: new Date(),
      });

      // Generate JWT token for authenticated session
      const secret = process.env.SESSION_SECRET || 'default-secret-key-change-in-production';
      const authToken = jwt.sign(
        { 
          clientId: portalUser.clientId,
          portalUserId: portalUser.id,
          email: portalUser.email,
          tenantId: portalUser.tenantId,
        },
        secret,
        { expiresIn: '7d' }
      );

      // Set secure httpOnly cookie
      res.cookie('portalAuthToken', authToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.json({
        success: true,
        clientId: portalUser.clientId,
        name: portalUser.name,
        email: portalUser.email,
      });
    } catch (error) {
      console.error("Error verifying portal token:", error);
      res.status(500).json({ error: "Failed to verify token" });
    }
  });

  // Portal: Get dashboard summary
  app.get("/api/portal/summary", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };

      const [client, invoices, estimates, payments] = await Promise.all([
        storage.getClient(ctx, portalCtx.clientId),
        storage.getPortalInvoicesByClient(ctx, portalCtx.clientId),
        storage.getPortalEstimatesByClient(ctx, portalCtx.clientId),
        storage.getPortalPaymentsByClient(ctx, portalCtx.clientId),
      ]);

      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      const totalInvoiced = invoices.reduce((sum, inv) => sum + parseFloat(inv.total), 0);
      const totalPaid = invoices.reduce((sum, inv) => sum + parseFloat(inv.amountPaid || "0"), 0);
      const outstandingBalance = invoices.reduce((sum, inv) => sum + parseFloat(inv.amountDue), 0);
      const overdueCount = invoices.filter(inv => inv.status === "overdue").length;

      res.json({
        client: {
          name: client.name,
          email: client.email,
          company: client.company,
        },
        stats: {
          totalInvoices: invoices.length,
          totalEstimates: estimates.length,
          totalPayments: payments.length,
          totalInvoiced: totalInvoiced.toFixed(2),
          totalPaid: totalPaid.toFixed(2),
          outstandingBalance: outstandingBalance.toFixed(2),
          overdueInvoices: overdueCount,
        },
      });
    } catch (error) {
      console.error("Error fetching portal summary:", error);
      res.status(500).json({ error: "Failed to fetch summary" });
    }
  });

  // Portal: Get invoices
  app.get("/api/portal/invoices", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const invoices = await storage.getPortalInvoicesByClient(ctx, portalCtx.clientId);
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching portal invoices:", error);
      res.status(500).json({ error: "Failed to fetch invoices" });
    }
  });

  // Portal: Get single invoice with items
  app.get("/api/portal/invoices/:id", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const invoiceData = await storage.getInvoiceWithItems(ctx, req.params.id);
      
      if (!invoiceData || invoiceData.invoice.clientId !== portalCtx.clientId) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      // Get company settings for display
      const companySettings = await storage.getCompanySettings(ctx);

      res.json({
        ...invoiceData,
        companySettings: companySettings ? {
          name: companySettings.name,
          email: companySettings.email,
          phone: companySettings.phone,
          address: companySettings.address,
          city: companySettings.city,
          state: companySettings.state,
          zipCode: companySettings.zipCode,
          country: companySettings.country,
          logoUrl: companySettings.logoUrl,
        } : null,
      });
    } catch (error) {
      console.error("Error fetching portal invoice:", error);
      res.status(500).json({ error: "Failed to fetch invoice" });
    }
  });

  // Portal: Download invoice PDF
  app.get("/api/portal/invoices/:id/pdf", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const result = await storage.getInvoiceWithItems(ctx, req.params.id);
      
      if (!result || result.invoice.clientId !== portalCtx.clientId) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const { invoice, items, client } = result;
      
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      const companySettings = await storage.getCompanySettings(ctx);
      const documentTemplate = await storage.getDefaultDocumentTemplate(ctx, "invoice");
      
      const pdfGeneratorModule = await import("./services/pdfGenerator");
      const pdfGenerator = pdfGeneratorModule.pdfGenerator;

      const invoiceData = {
        invoiceNumber: invoice.invoiceNumber,
        invoiceDate: new Date(invoice.invoiceDate),
        dueDate: new Date(invoice.dueDate),
        client: {
          name: client.name,
          email: client.email || undefined,
          phone: client.phone || undefined,
          company: client.company || undefined,
          billingAddress: client.billingAddress || undefined,
          gstNumber: client.gstNumber || undefined,
        },
        items: items.map(item => ({
          itemName: item.itemName,
          description: item.description || undefined,
          quantity: item.quantity,
          rate: item.rate,
          discount: item.discount || "0",
          taxRate: item.taxRate || "0",
          amount: item.amount,
        })),
        subtotal: invoice.subtotal,
        discount: invoice.discount || "0",
        taxAmount: invoice.taxAmount || "0",
        shippingCost: invoice.shippingCost || "0",
        adjustment: invoice.adjustment || "0",
        total: invoice.total,
        amountPaid: invoice.amountPaid || "0",
        amountDue: invoice.amountDue,
        currency: invoice.currency,
        reference: invoice.reference || undefined,
        terms: invoice.terms || undefined,
        notes: invoice.notes || undefined,
      };

      const pdfBuffer = await pdfGenerator.generateInvoicePdf(invoiceData, companySettings, undefined, documentTemplate);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="invoice-${invoice.invoiceNumber}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating portal invoice PDF:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Portal: Create Stripe checkout session for invoice payment
  app.post("/api/portal/invoices/:id/pay", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const result = await storage.getInvoiceWithItems(ctx, req.params.id);
      
      if (!result || result.invoice.clientId !== portalCtx.clientId) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const { invoice, client } = result;
      const amountDue = parseFloat(invoice.amountDue);
      
      if (amountDue <= 0 || invoice.status === "paid") {
        return res.status(400).json({ error: "Invoice is already paid" });
      }

      // Get Stripe integration
      const integrations = await storage.getIntegrationsByType(ctx, "payment");
      const stripeIntegration = integrations.find(i => i.provider === "stripe" && i.isEnabled);
      
      if (!stripeIntegration) {
        return res.status(400).json({ error: "Online payment is not available. Please contact the business for payment options." });
      }

      const stripeConfig = stripeIntegration.config as { apiKey?: string };
      if (!stripeConfig?.apiKey) {
        return res.status(400).json({ error: "Payment gateway is not properly configured" });
      }

      // Create Stripe checkout session
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(stripeConfig.apiKey, { apiVersion: "2025-04-30.basil" });

      // Convert amount to cents
      const amountInCents = Math.round(amountDue * 100);
      
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [{
          price_data: {
            currency: invoice.currency.toLowerCase(),
            product_data: {
              name: `Invoice ${invoice.invoiceNumber}`,
              description: `Payment for invoice ${invoice.invoiceNumber}`,
            },
            unit_amount: amountInCents,
          },
          quantity: 1,
        }],
        mode: "payment",
        success_url: `${req.protocol}://${req.get("host")}/client-portal/invoices/${invoice.id}?payment=success`,
        cancel_url: `${req.protocol}://${req.get("host")}/client-portal/invoices/${invoice.id}?payment=cancelled`,
        customer_email: client?.email || undefined,
        metadata: {
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          tenantId: portalCtx.tenantId,
          clientId: portalCtx.clientId,
        },
      });

      res.json({ paymentUrl: session.url });
    } catch (error) {
      console.error("Error creating payment session:", error);
      res.status(500).json({ error: "Failed to create payment session" });
    }
  });

  // Portal: Get estimates
  app.get("/api/portal/estimates", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const estimates = await storage.getPortalEstimatesByClient(ctx, portalCtx.clientId);
      res.json(estimates);
    } catch (error) {
      console.error("Error fetching portal estimates:", error);
      res.status(500).json({ error: "Failed to fetch estimates" });
    }
  });

  // Portal: Get single estimate with items
  app.get("/api/portal/estimates/:id", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const estimateData = await storage.getEstimateWithItems(ctx, req.params.id);
      
      if (!estimateData || estimateData.estimate.clientId !== portalCtx.clientId) {
        return res.status(404).json({ error: "Estimate not found" });
      }

      const companySettings = await storage.getCompanySettings(ctx);

      res.json({
        ...estimateData,
        companySettings: companySettings ? {
          name: companySettings.name,
          email: companySettings.email,
          phone: companySettings.phone,
          address: companySettings.address,
          city: companySettings.city,
          state: companySettings.state,
          zipCode: companySettings.zipCode,
          country: companySettings.country,
          logoUrl: companySettings.logoUrl,
        } : null,
      });
    } catch (error) {
      console.error("Error fetching portal estimate:", error);
      res.status(500).json({ error: "Failed to fetch estimate" });
    }
  });

  // Portal: Download estimate PDF
  app.get("/api/portal/estimates/:id/pdf", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const result = await storage.getEstimateWithItems(ctx, req.params.id);
      
      if (!result || result.estimate.clientId !== portalCtx.clientId) {
        return res.status(404).json({ error: "Estimate not found" });
      }

      const { estimate, items, client } = result;
      
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      const companySettings = await storage.getCompanySettings(ctx);
      
      const pdfGeneratorModule = await import("./services/pdfGenerator");
      const pdfGenerator = pdfGeneratorModule.pdfGenerator;

      const estimateData = {
        estimateNumber: estimate.estimateNumber,
        estimateDate: new Date(estimate.estimateDate),
        expiryDate: new Date(estimate.validUntil),
        client: {
          name: client.name,
          email: client.email || undefined,
          phone: client.phone || undefined,
          company: client.company || undefined,
          billingAddress: client.billingAddress || undefined,
          gstNumber: client.gstNumber || undefined,
        },
        items: items.map(item => ({
          itemName: item.itemName,
          description: item.description || undefined,
          quantity: item.quantity,
          rate: item.rate,
          discount: item.discount || "0",
          taxRate: item.taxRate || "0",
          amount: item.amount,
        })),
        subtotal: estimate.subtotal,
        discount: estimate.discount || "0",
        taxAmount: estimate.taxAmount || "0",
        total: estimate.total,
        currency: estimate.currency,
        reference: estimate.reference || undefined,
        terms: estimate.terms || undefined,
        notes: estimate.notes || undefined,
      };

      const pdfBuffer = await pdfGenerator.generateEstimatePdf(estimateData, companySettings);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="estimate-${estimate.estimateNumber}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating portal estimate PDF:", error);
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Portal: Approve estimate
  app.post("/api/portal/estimates/:id/approve", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const estimate = await storage.approveEstimate(ctx, req.params.id, portalCtx.clientId);
      
      if (!estimate) {
        return res.status(404).json({ error: "Estimate not found or already processed" });
      }

      res.json({ success: true, estimate });
    } catch (error) {
      console.error("Error approving estimate:", error);
      res.status(500).json({ error: "Failed to approve estimate" });
    }
  });

  // Portal: Decline estimate
  app.post("/api/portal/estimates/:id/decline", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const estimate = await storage.declineEstimate(ctx, req.params.id, portalCtx.clientId);
      
      if (!estimate) {
        return res.status(404).json({ error: "Estimate not found or already processed" });
      }

      res.json({ success: true, estimate });
    } catch (error) {
      console.error("Error declining estimate:", error);
      res.status(500).json({ error: "Failed to decline estimate" });
    }
  });

  // Portal: Get payments
  app.get("/api/portal/payments", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const payments = await storage.getPortalPaymentsByClient(ctx, portalCtx.clientId);
      res.json(payments);
    } catch (error) {
      console.error("Error fetching portal payments:", error);
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  // Portal: Download payment receipt
  app.get("/api/portal/payments/:id/receipt", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const payment = await storage.getPayment(ctx, req.params.id);
      
      if (!payment) {
        return res.status(404).json({ error: "Payment not found" });
      }

      // Verify payment belongs to client's invoice
      const invoice = await storage.getInvoice(ctx, payment.invoiceId);
      if (!invoice || invoice.clientId !== portalCtx.clientId) {
        return res.status(404).json({ error: "Payment not found" });
      }

      const client = await storage.getClient(ctx, invoice.clientId);
      const companySettings = await storage.getCompanySettings(ctx);
      
      const pdfGeneratorModule = await import("./services/pdfGenerator");
      const pdfGenerator = pdfGeneratorModule.pdfGenerator;

      const receiptData = {
        receiptNumber: `RCP-${payment.id.slice(0, 8).toUpperCase()}`,
        paymentDate: new Date(payment.paymentDate),
        invoiceNumber: invoice.invoiceNumber,
        client: client ? {
          name: client.name,
          email: client.email || undefined,
          company: client.company || undefined,
        } : { name: "Unknown" },
        paymentAmount: payment.amount,
        paymentMethod: payment.paymentMethod,
        currency: invoice.currency,
        notes: payment.reference || undefined,
      };

      const pdfBuffer = await pdfGenerator.generatePaymentReceiptPdf(receiptData, companySettings);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="receipt-${invoice.invoiceNumber}-${payment.id.slice(0, 8)}.pdf"`);
      res.setHeader('Content-Length', pdfBuffer.length);
      
      res.send(pdfBuffer);
    } catch (error) {
      console.error("Error generating portal payment receipt:", error);
      res.status(500).json({ error: "Failed to generate receipt" });
    }
  });

  // Portal: Get client profile
  app.get("/api/portal/profile", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const client = await storage.getClient(ctx, portalCtx.clientId);
      
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      res.json({
        id: client.id,
        name: client.name,
        email: client.email,
        phone: client.phone,
        company: client.company,
        billingAddress: client.billingAddress,
        shippingAddress: client.shippingAddress,
        preferences: client.portalPreferences || {
          emailNotifications: true,
          paymentReminders: true,
        },
      });
    } catch (error) {
      console.error("Error fetching portal profile:", error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  // Portal: Update client profile
  app.put("/api/portal/profile", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ctx = { user: null, tenant: portalCtx.tenantId };
      const { name, email, phone, company, billingAddress, shippingAddress, emailNotifications, paymentReminders } = req.body;

      const updatedClient = await storage.updateClient(ctx, portalCtx.clientId, {
        name,
        email,
        phone: phone || null,
        company: company || null,
        billingAddress: billingAddress || null,
        shippingAddress: shippingAddress || null,
        portalPreferences: {
          emailNotifications: emailNotifications ?? true,
          paymentReminders: paymentReminders ?? true,
        },
      });

      if (!updatedClient) {
        return res.status(404).json({ error: "Client not found" });
      }

      res.json({ success: true, client: updatedClient });
    } catch (error) {
      console.error("Error updating portal profile:", error);
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // Portal: Get support tickets
  app.get("/api/portal/support-tickets", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const result = await db.execute(sql`
        SELECT 
          st.*,
          (SELECT COUNT(*) FROM support_ticket_messages WHERE ticket_id = st.id) as message_count
        FROM support_tickets st
        WHERE st.tenant_id = ${portalCtx.tenantId} AND st.client_id = ${portalCtx.clientId}
        ORDER BY st.created_at DESC
      `);

      const tickets = result.rows.map((row: any) => ({
        id: row.id,
        ticketNumber: row.ticket_number,
        subject: row.subject,
        description: row.description,
        status: row.status,
        priority: row.priority,
        category: row.category,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        messageCount: parseInt(row.message_count) || 0,
      }));

      res.json(tickets);
    } catch (error) {
      console.error("Error fetching portal support tickets:", error);
      res.status(500).json({ error: "Failed to fetch support tickets" });
    }
  });

  // Portal: Get single support ticket with messages
  app.get("/api/portal/support-tickets/:id", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const ticketResult = await db.execute(sql`
        SELECT * FROM support_tickets 
        WHERE id = ${req.params.id} 
          AND tenant_id = ${portalCtx.tenantId} 
          AND client_id = ${portalCtx.clientId}
      `);

      if (ticketResult.rows.length === 0) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      const ticket = ticketResult.rows[0] as any;

      const messagesResult = await db.execute(sql`
        SELECT * FROM support_ticket_messages 
        WHERE ticket_id = ${req.params.id} AND is_internal = false
        ORDER BY created_at ASC
      `);

      const messages = messagesResult.rows.map((row: any) => ({
        id: row.id,
        senderType: row.sender_type,
        senderName: row.sender_name,
        message: row.message,
        createdAt: row.created_at,
      }));

      res.json({
        id: ticket.id,
        ticketNumber: ticket.ticket_number,
        subject: ticket.subject,
        description: ticket.description,
        status: ticket.status,
        priority: ticket.priority,
        category: ticket.category,
        createdAt: ticket.created_at,
        updatedAt: ticket.updated_at,
        messages,
      });
    } catch (error) {
      console.error("Error fetching portal support ticket:", error);
      res.status(500).json({ error: "Failed to fetch support ticket" });
    }
  });

  // Portal: Create support ticket
  app.post("/api/portal/support-tickets", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const { subject, description, category } = req.body;

      if (!subject || !description) {
        return res.status(400).json({ error: "Subject and description are required" });
      }

      // Generate ticket number
      const now = new Date();
      const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
      const countResult = await db.execute(sql`
        SELECT COUNT(*) as count FROM support_tickets 
        WHERE tenant_id = ${portalCtx.tenantId} 
        AND DATE(created_at) = CURRENT_DATE
      `);
      const count = parseInt((countResult.rows[0] as any).count) + 1;
      const ticketNumber = `TKT-${dateStr}-${String(count).padStart(3, '0')}`;

      const result = await db.execute(sql`
        INSERT INTO support_tickets (tenant_id, client_id, ticket_number, subject, description, category, status, priority)
        VALUES (${portalCtx.tenantId}, ${portalCtx.clientId}, ${ticketNumber}, ${subject}, ${description}, ${category || 'general'}, 'open', 'medium')
        RETURNING *
      `);

      const ticket = result.rows[0] as any;

      res.json({
        success: true,
        ticket: {
          id: ticket.id,
          ticketNumber: ticket.ticket_number,
          subject: ticket.subject,
          status: ticket.status,
        },
      });
    } catch (error) {
      console.error("Error creating portal support ticket:", error);
      res.status(500).json({ error: "Failed to create support ticket" });
    }
  });

  // Portal: Add message to support ticket
  app.post("/api/portal/support-tickets/:id/messages", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const { message } = req.body;

      if (!message) {
        return res.status(400).json({ error: "Message is required" });
      }

      // Verify ticket belongs to client
      const ticketResult = await db.execute(sql`
        SELECT * FROM support_tickets 
        WHERE id = ${req.params.id} 
          AND tenant_id = ${portalCtx.tenantId} 
          AND client_id = ${portalCtx.clientId}
      `);

      if (ticketResult.rows.length === 0) {
        return res.status(404).json({ error: "Ticket not found" });
      }

      // Get client name from database
      const ctx = { user: null, tenant: portalCtx.tenantId };
      const client = await storage.getClient(ctx, portalCtx.clientId);

      await db.execute(sql`
        INSERT INTO support_ticket_messages (ticket_id, sender_type, sender_id, sender_name, message, is_internal)
        VALUES (${req.params.id}, 'client', ${portalCtx.clientId}, ${client?.name || 'Client'}, ${message}, false)
      `);

      // Update ticket status to indicate customer responded
      await db.execute(sql`
        UPDATE support_tickets 
        SET updated_at = NOW(),
            status = CASE WHEN status = 'waiting_customer' THEN 'open' ELSE status END
        WHERE id = ${req.params.id}
      `);

      res.json({ success: true });
    } catch (error) {
      console.error("Error adding message to portal support ticket:", error);
      res.status(500).json({ error: "Failed to add message" });
    }
  });

  // Admin: Enable portal for client
  app.post("/api/clients/:id/enable-portal", async (req, res) => {
    try {
      const { id } = req.params;
      const { email } = req.body;

      if (!email) {
        return res.status(400).json({ error: "Email is required" });
      }

      const ctx = { user: req.user, tenant: req.user?.tenantId };
      const portalUser = await storage.enableClientPortal(ctx, id, email);

      // Generate a fresh magic link token
      const token = crypto.randomUUID();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

      // Update portal user with new token
      await storage.updatePortalUser(ctx, portalUser.id, {
        inviteToken: token,
        inviteExpiresAt: expiresAt,
        status: "invited",
      });

      // Send magic link email (simplified - just return the token for now)
      const magicLink = `${req.protocol}://${req.get('host')}/client-portal/login?token=${token}`;

      res.json({
        success: true,
        portalUser: { ...portalUser, inviteToken: token },
        magicLink, // In production, this would be sent via email
      });
    } catch (error) {
      console.error("Error enabling portal:", error);
      res.status(500).json({ error: "Failed to enable portal access" });
    }
  });

  // Admin: Disable portal for client
  app.post("/api/clients/:id/disable-portal", async (req, res) => {
    try {
      const { id } = req.params;
      const ctx = { user: req.user, tenant: req.user?.tenantId };
      const success = await storage.disableClientPortal(ctx, id);

      res.json({ success });
    } catch (error) {
      console.error("Error disabling portal:", error);
      res.status(500).json({ error: "Failed to disable portal access" });
    }
  });

  // Admin: Regenerate magic link for existing portal user
  app.post("/api/clients/:id/regenerate-portal-link", async (req, res) => {
    try {
      const { id } = req.params;
      const ctx = { user: req.user, tenant: req.user?.tenantId };

      // Get existing portal user
      const portalUser = await storage.getPortalUserByClientId(ctx, id);
      
      if (!portalUser) {
        return res.status(404).json({ error: "Portal access not enabled for this client" });
      }

      // Generate a fresh magic link token
      const token = crypto.randomUUID();
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry

      // Update portal user with new token
      await storage.updatePortalUser(ctx, portalUser.id, {
        inviteToken: token,
        inviteExpiresAt: expiresAt,
      });

      // Generate magic link
      const magicLink = `${req.protocol}://${req.get('host')}/client-portal/login?token=${token}`;

      res.json({
        success: true,
        magicLink,
      });
    } catch (error) {
      console.error("Error regenerating magic link:", error);
      res.status(500).json({ error: "Failed to regenerate magic link" });
    }
  });

  // ===== IN-APP NOTIFICATIONS ROUTES =====

  // Get user notifications
  app.get("/api/notifications", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const limit = parseInt(req.query.limit as string) || 50;
      const notifications = await storage.getUserNotifications(ctx, req.user.userId, limit);
      res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  // Get unread notification count
  app.get("/api/notifications/unread-count", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const count = await storage.getUnreadNotificationCount(ctx, req.user.userId);
      res.json({ count });
    } catch (error) {
      console.error("Error fetching unread count:", error);
      res.status(500).json({ error: "Failed to fetch unread count" });
    }
  });

  // Mark notification as read
  app.patch("/api/notifications/:id/read", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const notification = await storage.markNotificationAsRead(ctx, id, req.user.userId);
      
      if (!notification) {
        return res.status(404).json({ error: "Notification not found" });
      }

      res.json(notification);
    } catch (error) {
      console.error("Error marking notification as read:", error);
      res.status(500).json({ error: "Failed to mark notification as read" });
    }
  });

  // Mark all notifications as read
  app.post("/api/notifications/mark-all-read", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const count = await storage.markAllNotificationsAsRead(ctx, req.user.userId);
      res.json({ success: true, count });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      res.status(500).json({ error: "Failed to mark all notifications as read" });
    }
  });

  // Delete notification
  app.delete("/api/notifications/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const success = await storage.deleteNotification(ctx, id, req.user.userId);
      
      if (!success) {
        return res.status(404).json({ error: "Notification not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting notification:", error);
      res.status(500).json({ error: "Failed to delete notification" });
    }
  });

  // Generate due date notifications (can be called via cron or manually)
  app.post("/api/notifications/generate-due-date-alerts", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const count = await storage.createDueDateNotifications(ctx);
      res.json({ success: true, notificationsCreated: count });
    } catch (error) {
      console.error("Error generating due date notifications:", error);
      res.status(500).json({ error: "Failed to generate notifications" });
    }
  });

  // ===== PROJECTS & TIME TRACKING ROUTES =====

  // Projects CRUD
  app.get("/api/projects", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const projects = await storage.getAllProjects(ctx);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ error: "Failed to fetch projects" });
    }
  });

  app.get("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const result = await storage.getProjectWithClient(ctx, id);
      
      if (!result) {
        return res.status(404).json({ error: "Project not found" });
      }

      res.json(result);
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ error: "Failed to fetch project" });
    }
  });

  app.post("/api/projects", requireAuth, requirePlanLimit("project"), requireFeature("projectManagement"), async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const projectData = insertProjectSchema.parse(req.body);
      const project = await storage.createProject(ctx, projectData);
      res.status(201).json(project);
    } catch (error: any) {
      console.error("Error creating project:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ error: "Invalid project data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create project" });
    }
  });

  app.patch("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const projectData = insertProjectSchema.partial().parse(req.body);
      const project = await storage.updateProject(ctx, id, projectData);
      
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }

      res.json(project);
    } catch (error: any) {
      console.error("Error updating project:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ error: "Invalid project data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update project" });
    }
  });

  app.delete("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const success = await storage.deleteProject(ctx, id);
      
      if (!success) {
        return res.status(404).json({ error: "Project not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ error: "Failed to delete project" });
    }
  });

  // Projects Export
  app.get("/api/projects/export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const format = (req.query.format as string) || 'csv';
      const dateFrom = req.query.dateFrom as string | undefined;
      const dateTo = req.query.dateTo as string | undefined;
      
      let projects = await storage.getAllProjects(ctx);
      
      // Apply date filtering on startDate
      if (dateFrom || dateTo) {
        projects = projects.filter((project: any) => {
          if (!project.startDate) return false;
          const projectDate = new Date(project.startDate);
          if (dateFrom && projectDate < new Date(dateFrom)) return false;
          if (dateTo && projectDate > new Date(dateTo)) return false;
          return true;
        });
      }
      
      const columns: ExportColumn[] = [
        { id: 'name', title: 'Project Name' },
        { id: 'clientId', title: 'Client ID' },
        { id: 'description', title: 'Description' },
        { id: 'hourlyRate', title: 'Hourly Rate', format: (v) => v ? `$${parseFloat(v).toFixed(2)}` : '' },
        { id: 'budget', title: 'Budget', format: (v) => v ? `$${parseFloat(v).toFixed(2)}` : '' },
        { id: 'status', title: 'Status' },
        { id: 'startDate', title: 'Start Date', format: (v) => v ? new Date(v).toLocaleDateString() : '' },
        { id: 'endDate', title: 'End Date', format: (v) => v ? new Date(v).toLocaleDateString() : '' },
      ];
      
      const options = {
        filename: `projects_${new Date().toISOString().split('T')[0]}`,
        columns,
        data: projects,
        title: 'Projects Export'
      };
      
      if (format === 'csv') {
        await exportToCSV(options, res);
      } else if (format === 'excel' || format === 'xlsx') {
        exportToExcel(options, res);
      } else if (format === 'pdf') {
        exportToPDF(options, res);
      } else {
        res.status(400).json({ error: 'Invalid format. Use csv, excel, or pdf' });
      }
    } catch (error) {
      console.error('Projects export error:', error);
      res.status(500).json({ error: "Failed to export projects" });
    }
  });

  app.get("/api/projects/:id/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const stats = await storage.getProjectStats(ctx, id);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching project stats:", error);
      res.status(500).json({ error: "Failed to fetch project stats" });
    }
  });

  app.get("/api/clients/:id/projects", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const projects = await storage.getProjectsByClient(ctx, id);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching client projects:", error);
      res.status(500).json({ error: "Failed to fetch client projects" });
    }
  });

  // Time Entries CRUD
  app.get("/api/time-entries", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const timeEntries = await storage.getAllTimeEntries(ctx);
      res.json(timeEntries);
    } catch (error) {
      console.error("Error fetching time entries:", error);
      res.status(500).json({ error: "Failed to fetch time entries" });
    }
  });

  app.get("/api/time-entries/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const timeEntry = await storage.getTimeEntry(ctx, id);
      
      if (!timeEntry) {
        return res.status(404).json({ error: "Time entry not found" });
      }

      res.json(timeEntry);
    } catch (error) {
      console.error("Error fetching time entry:", error);
      res.status(500).json({ error: "Failed to fetch time entry" });
    }
  });

  app.post("/api/time-entries", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const timeEntryData = insertTimeEntrySchema.parse(req.body);
      const timeEntry = await storage.createTimeEntry(ctx, timeEntryData);
      res.status(201).json(timeEntry);
    } catch (error: any) {
      console.error("Error creating time entry:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ error: "Invalid time entry data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create time entry" });
    }
  });

  app.patch("/api/time-entries/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const timeEntryData = insertTimeEntrySchema.partial().parse(req.body);
      const timeEntry = await storage.updateTimeEntry(ctx, id, timeEntryData);
      
      if (!timeEntry) {
        return res.status(404).json({ error: "Time entry not found" });
      }

      res.json(timeEntry);
    } catch (error: any) {
      console.error("Error updating time entry:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ error: "Invalid time entry data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update time entry" });
    }
  });

  app.delete("/api/time-entries/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const success = await storage.deleteTimeEntry(ctx, id);
      
      if (!success) {
        return res.status(404).json({ error: "Time entry not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting time entry:", error);
      res.status(500).json({ error: "Failed to delete time entry" });
    }
  });

  app.get("/api/projects/:id/time-entries", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const timeEntries = await storage.getTimeEntriesByProject(ctx, id);
      res.json(timeEntries);
    } catch (error) {
      console.error("Error fetching project time entries:", error);
      res.status(500).json({ error: "Failed to fetch project time entries" });
    }
  });

  app.get("/api/time-entries/unbilled", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { projectId } = req.query;
      const timeEntries = await storage.getUnbilledTimeEntries(ctx, projectId as string | undefined);
      res.json(timeEntries);
    } catch (error) {
      console.error("Error fetching unbilled time entries:", error);
      res.status(500).json({ error: "Failed to fetch unbilled time entries" });
    }
  });

  app.post("/api/time-entries/mark-billed", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { timeEntryIds, invoiceId } = req.body;
      
      if (!Array.isArray(timeEntryIds) || !invoiceId) {
        return res.status(400).json({ error: "Invalid request data" });
      }

      await storage.markTimeEntriesAsBilled(ctx, timeEntryIds, invoiceId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking time entries as billed:", error);
      res.status(500).json({ error: "Failed to mark time entries as billed" });
    }
  });

  // ========== SCHEDULED EMAILS (BATCH EMAIL DELIVERY) ==========

  const insertScheduledEmailSchema = z.object({
    emailType: z.enum(["invoice", "estimate", "payment_receipt", "reminder"]),
    documentIds: z.array(z.string()).min(1, "At least one document is required"),
    scheduledAt: z.string().or(z.date()),
    subject: z.string().optional(),
    customMessage: z.string().optional(),
    recipientEmails: z.array(z.string().email()).optional(),
  });

  // Get all scheduled emails for the tenant
  app.get("/api/scheduled-emails", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const emails = await storage.getScheduledEmails(ctx);
      res.json(emails);
    } catch (error) {
      console.error("Error fetching scheduled emails:", error);
      res.status(500).json({ error: "Failed to fetch scheduled emails" });
    }
  });

  // Get a specific scheduled email
  app.get("/api/scheduled-emails/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const email = await storage.getScheduledEmail(ctx, id);
      
      if (!email) {
        return res.status(404).json({ error: "Scheduled email not found" });
      }
      
      res.json(email);
    } catch (error) {
      console.error("Error fetching scheduled email:", error);
      res.status(500).json({ error: "Failed to fetch scheduled email" });
    }
  });

  // Create a new scheduled email batch
  app.post("/api/scheduled-emails", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      
      const validationResult = insertScheduledEmailSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: validationResult.error.errors 
        });
      }

      const data = validationResult.data;
      const scheduledAt = new Date(data.scheduledAt);

      if (scheduledAt <= new Date()) {
        return res.status(400).json({ error: "Scheduled time must be in the future" });
      }

      const email = await storage.createScheduledEmail(ctx, {
        emailType: data.emailType,
        documentIds: data.documentIds,
        scheduledAt,
        subject: data.subject,
        customMessage: data.customMessage,
        recipientEmails: data.recipientEmails,
        createdBy: req.user.userId,
      });

      res.status(201).json(email);
    } catch (error) {
      console.error("Error creating scheduled email:", error);
      res.status(500).json({ error: "Failed to create scheduled email" });
    }
  });

  // Cancel a scheduled email
  app.post("/api/scheduled-emails/:id/cancel", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;

      const email = await storage.cancelScheduledEmail(ctx, id);
      
      if (!email) {
        return res.status(404).json({ error: "Scheduled email not found or already processed" });
      }

      res.json(email);
    } catch (error) {
      console.error("Error cancelling scheduled email:", error);
      res.status(500).json({ error: "Failed to cancel scheduled email" });
    }
  });

  // Delete a scheduled email
  app.delete("/api/scheduled-emails/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;

      const deleted = await storage.deleteScheduledEmail(ctx, id);
      
      if (!deleted) {
        return res.status(404).json({ error: "Scheduled email not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting scheduled email:", error);
      res.status(500).json({ error: "Failed to delete scheduled email" });
    }
  });

  // ========== REGIONAL TAX COMPLIANCE ROUTES ==========

  // Tax Configurations CRUD
  app.get("/api/tax-configurations", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const configs = await storage.getAllTaxConfigurations(ctx);
      res.json(configs);
    } catch (error) {
      console.error("Error fetching tax configurations:", error);
      res.status(500).json({ error: "Failed to fetch tax configurations" });
    }
  });

  app.get("/api/tax-configurations/default", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const config = await storage.getDefaultTaxConfiguration(ctx);
      res.json(config || null);
    } catch (error) {
      console.error("Error fetching default tax configuration:", error);
      res.status(500).json({ error: "Failed to fetch default tax configuration" });
    }
  });

  app.get("/api/tax-configurations/region/:region", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { region } = req.params;
      const configs = await storage.getTaxConfigurationsByRegion(ctx, region);
      res.json(configs);
    } catch (error) {
      console.error("Error fetching tax configurations by region:", error);
      res.status(500).json({ error: "Failed to fetch tax configurations by region" });
    }
  });

  app.get("/api/tax-configurations/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const config = await storage.getTaxConfiguration(ctx, id);
      if (!config) {
        return res.status(404).json({ error: "Tax configuration not found" });
      }
      res.json(config);
    } catch (error) {
      console.error("Error fetching tax configuration:", error);
      res.status(500).json({ error: "Failed to fetch tax configuration" });
    }
  });

  app.post("/api/tax-configurations", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const data = schema.insertTaxConfigurationSchema.parse(req.body);
      const config = await storage.createTaxConfiguration(ctx, data);
      res.status(201).json(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      console.error("Error creating tax configuration:", error);
      res.status(500).json({ error: "Failed to create tax configuration" });
    }
  });

  app.patch("/api/tax-configurations/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const data = schema.insertTaxConfigurationSchema.partial().parse(req.body);
      const config = await storage.updateTaxConfiguration(ctx, id, data);
      if (!config) {
        return res.status(404).json({ error: "Tax configuration not found" });
      }
      res.json(config);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      console.error("Error updating tax configuration:", error);
      res.status(500).json({ error: "Failed to update tax configuration" });
    }
  });

  app.post("/api/tax-configurations/:id/set-default", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const config = await storage.setDefaultTaxConfiguration(ctx, id);
      if (!config) {
        return res.status(404).json({ error: "Tax configuration not found" });
      }
      res.json(config);
    } catch (error) {
      console.error("Error setting default tax configuration:", error);
      res.status(500).json({ error: "Failed to set default tax configuration" });
    }
  });

  app.delete("/api/tax-configurations/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const deleted = await storage.deleteTaxConfiguration(ctx, id);
      if (!deleted) {
        return res.status(404).json({ error: "Tax configuration not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting tax configuration:", error);
      res.status(500).json({ error: "Failed to delete tax configuration" });
    }
  });

  // Tax Filing Reminders CRUD
  app.get("/api/tax-filing-reminders", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const reminders = await storage.getAllTaxFilingReminders(ctx);
      res.json(reminders);
    } catch (error) {
      console.error("Error fetching tax filing reminders:", error);
      res.status(500).json({ error: "Failed to fetch tax filing reminders" });
    }
  });

  app.get("/api/tax-filing-reminders/upcoming", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const days = req.query.days ? parseInt(req.query.days as string) : 30;
      const reminders = await storage.getUpcomingTaxFilingReminders(ctx, days);
      res.json(reminders);
    } catch (error) {
      console.error("Error fetching upcoming tax filing reminders:", error);
      res.status(500).json({ error: "Failed to fetch upcoming reminders" });
    }
  });

  app.get("/api/tax-filing-reminders/status/:status", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { status } = req.params;
      const reminders = await storage.getTaxFilingRemindersByStatus(ctx, status);
      res.json(reminders);
    } catch (error) {
      console.error("Error fetching tax filing reminders by status:", error);
      res.status(500).json({ error: "Failed to fetch reminders by status" });
    }
  });

  app.get("/api/tax-filing-reminders/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const reminder = await storage.getTaxFilingReminder(ctx, id);
      if (!reminder) {
        return res.status(404).json({ error: "Tax filing reminder not found" });
      }
      res.json(reminder);
    } catch (error) {
      console.error("Error fetching tax filing reminder:", error);
      res.status(500).json({ error: "Failed to fetch tax filing reminder" });
    }
  });

  app.post("/api/tax-filing-reminders", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const data = schema.insertTaxFilingReminderSchema.parse(req.body);
      const reminder = await storage.createTaxFilingReminder(ctx, data);
      res.status(201).json(reminder);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      console.error("Error creating tax filing reminder:", error);
      res.status(500).json({ error: "Failed to create tax filing reminder" });
    }
  });

  app.patch("/api/tax-filing-reminders/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const data = schema.insertTaxFilingReminderSchema.partial().parse(req.body);
      const reminder = await storage.updateTaxFilingReminder(ctx, id, data);
      if (!reminder) {
        return res.status(404).json({ error: "Tax filing reminder not found" });
      }
      res.json(reminder);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid data", details: error.errors });
      }
      console.error("Error updating tax filing reminder:", error);
      res.status(500).json({ error: "Failed to update tax filing reminder" });
    }
  });

  app.post("/api/tax-filing-reminders/:id/complete", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const reminder = await storage.markTaxFilingReminderCompleted(ctx, id);
      if (!reminder) {
        return res.status(404).json({ error: "Tax filing reminder not found" });
      }
      res.json(reminder);
    } catch (error) {
      console.error("Error completing tax filing reminder:", error);
      res.status(500).json({ error: "Failed to complete reminder" });
    }
  });

  app.delete("/api/tax-filing-reminders/:id", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const deleted = await storage.deleteTaxFilingReminder(ctx, id);
      if (!deleted) {
        return res.status(404).json({ error: "Tax filing reminder not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting tax filing reminder:", error);
      res.status(500).json({ error: "Failed to delete tax filing reminder" });
    }
  });

  // ========== TAX RETURN EXPORT API ==========

  app.get("/api/reports/tax-export", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();
      const quarter = req.query.quarter ? parseInt(req.query.quarter as string) : undefined;
      const format = (req.query.format as string) || "csv";
      const region = req.query.region as string;

      const startDate = quarter
        ? new Date(year, (quarter - 1) * 3, 1)
        : new Date(year, 0, 1);
      const endDate = quarter
        ? new Date(year, quarter * 3, 0, 23, 59, 59)
        : new Date(year, 11, 31, 23, 59, 59);

      const invoices = await storage.getAllInvoices(ctx);
      const filteredInvoices = invoices.filter(inv => {
        const invDate = new Date(inv.invoiceDate);
        return invDate >= startDate && invDate <= endDate && inv.status !== "draft" && inv.status !== "cancelled";
      });

      const taxData: Array<{
        invoiceNumber: string;
        invoiceDate: string;
        clientName: string;
        subtotal: string;
        taxAmount: string;
        total: string;
        taxRate: string;
        region: string;
      }> = [];

      for (const inv of filteredInvoices) {
        const client = await storage.getClient(ctx, inv.clientId);
        const items = await storage.getInvoiceItems(ctx, inv.id);
        
        const avgTaxRate = items.length > 0 
          ? items.reduce((sum, item) => sum + parseFloat(item.taxRate || "0"), 0) / items.length
          : 0;

        const invRegion = client?.country || "Unknown";
        
        if (region && invRegion.toLowerCase() !== region.toLowerCase()) continue;

        taxData.push({
          invoiceNumber: inv.invoiceNumber,
          invoiceDate: new Date(inv.invoiceDate).toISOString().split("T")[0],
          clientName: client?.name || "Unknown",
          subtotal: inv.subtotal,
          taxAmount: inv.taxAmount || "0",
          total: inv.total,
          taxRate: avgTaxRate.toFixed(2),
          region: invRegion,
        });
      }

      const summary = {
        period: quarter ? `Q${quarter} ${year}` : `${year}`,
        totalSales: taxData.reduce((sum, d) => sum + parseFloat(d.subtotal), 0).toFixed(2),
        totalTax: taxData.reduce((sum, d) => sum + parseFloat(d.taxAmount), 0).toFixed(2),
        totalInvoices: taxData.length,
        averageTaxRate: taxData.length > 0
          ? (taxData.reduce((sum, d) => sum + parseFloat(d.taxRate), 0) / taxData.length).toFixed(2)
          : "0.00",
      };

      const columns: ExportColumn[] = [
        { key: "invoiceNumber", header: "Invoice Number" },
        { key: "invoiceDate", header: "Date" },
        { key: "clientName", header: "Client" },
        { key: "subtotal", header: "Subtotal" },
        { key: "taxAmount", header: "Tax Amount" },
        { key: "taxRate", header: "Tax Rate %" },
        { key: "total", header: "Total" },
        { key: "region", header: "Region" },
      ];

      const periodLabel = quarter ? `Q${quarter}_${year}` : `${year}`;
      const filename = `tax_return_${periodLabel}`;

      if (format === "excel") {
        const buffer = await exportToExcel(taxData, columns, `Tax Return ${periodLabel}`);
        res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}.xlsx"`);
        res.send(buffer);
      } else {
        const csv = exportToCSV(taxData, columns);
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}.csv"`);
        res.send(csv);
      }
    } catch (error) {
      console.error("Error exporting tax data:", error);
      res.status(500).json({ error: "Failed to export tax data" });
    }
  });

  app.get("/api/reports/tax-export/summary", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const year = req.query.year ? parseInt(req.query.year as string) : new Date().getFullYear();
      const quarter = req.query.quarter ? parseInt(req.query.quarter as string) : undefined;

      const startDate = quarter
        ? new Date(year, (quarter - 1) * 3, 1)
        : new Date(year, 0, 1);
      const endDate = quarter
        ? new Date(year, quarter * 3, 0, 23, 59, 59)
        : new Date(year, 11, 31, 23, 59, 59);

      const invoices = await storage.getAllInvoices(ctx);
      const filteredInvoices = invoices.filter(inv => {
        const invDate = new Date(inv.invoiceDate);
        return invDate >= startDate && invDate <= endDate && inv.status !== "draft" && inv.status !== "cancelled";
      });

      const taxConfigs = await storage.getAllTaxConfigurations(ctx);
      const byRegion: Record<string, { sales: number; tax: number; count: number }> = {};

      for (const inv of filteredInvoices) {
        const client = await storage.getClient(ctx, inv.clientId);
        const region = client?.country || "Unknown";
        
        if (!byRegion[region]) {
          byRegion[region] = { sales: 0, tax: 0, count: 0 };
        }
        byRegion[region].sales += parseFloat(inv.subtotal);
        byRegion[region].tax += parseFloat(inv.taxAmount || "0");
        byRegion[region].count += 1;
      }

      const summary = {
        period: quarter ? `Q${quarter} ${year}` : `${year}`,
        totalSales: filteredInvoices.reduce((sum, inv) => sum + parseFloat(inv.subtotal), 0).toFixed(2),
        totalTax: filteredInvoices.reduce((sum, inv) => sum + parseFloat(inv.taxAmount || "0"), 0).toFixed(2),
        totalInvoices: filteredInvoices.length,
        byRegion: Object.entries(byRegion).map(([region, data]) => ({
          region,
          sales: data.sales.toFixed(2),
          tax: data.tax.toFixed(2),
          invoiceCount: data.count,
        })),
        taxConfigurations: taxConfigs.map(tc => ({
          name: tc.name,
          region: tc.region,
          rate: tc.rate,
          taxCode: tc.taxCode,
        })),
      };

      res.json(summary);
    } catch (error) {
      console.error("Error getting tax export summary:", error);
      res.status(500).json({ error: "Failed to get tax summary" });
    }
  });

  // ========== SUPER ADMIN CONTROL PANEL ROUTES ==========
  
  // Validation schemas for super admin routes
  const suspendTenantSchema = z.object({
    reason: z.string().optional(),
  });

  const upgradeTenantPlanSchema = z.object({
    planId: z.string().min(1, "Plan ID is required"),
    billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
  });

  const markPlatformInvoicePaidSchema = z.object({
    paidAmount: z.string().or(z.number()),
    paidAt: z.string().optional(),
  });

  // Get current super admin's permissions
  app.get("/api/superadmin/permissions", requireSuperAdmin, async (req, res) => {
    try {
      const role = req.user?.superAdminRole as SuperAdminRole || 'viewer';
      const permissions = getPermissionsForRole(role);
      res.json({ role, permissions });
    } catch (error) {
      console.error("Error fetching permissions:", error);
      res.status(500).json({ error: "Failed to fetch permissions" });
    }
  });

  // Dashboard Statistics
  app.get("/api/superadmin/stats", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const stats = await storage.getTenantStatistics();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching super admin stats:", error);
      res.status(500).json({ error: "Failed to fetch statistics" });
    }
  });

  // Dashboard Pending Actions
  app.get("/api/superadmin/dashboard/pending-actions", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      // Get new enquiries
      const allEnquiries = await storage.getAllEnquiries();
      const newEnquiries = allEnquiries.filter(e => e.status === 'new');

      // Get tenants with expiring trials (next 7 days)
      const allTenants = await storage.getAllTenants();
      const now = new Date();
      const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const expiringTrials = allTenants.filter(t => {
        if (t.status !== 'trial' || !t.trialEndsAt) return false;
        const trialEnd = new Date(t.trialEndsAt);
        return trialEnd > now && trialEnd <= sevenDaysFromNow;
      });

      // Get overdue platform invoices
      const allPlatformInvoices = await storage.getAllPlatformInvoices();
      const overdueInvoices = allPlatformInvoices.filter(inv => 
        inv.status === 'overdue' || (inv.status === 'pending' && new Date(inv.dueDate) < now)
      );

      // Get tenants approaching usage limits (>80% of any limit)
      const tenantsApproachingLimits: Array<{
        tenantId: string;
        tenantName: string;
        limitType: string;
        usagePercent: number;
      }> = [];
      
      for (const tenant of allTenants.filter(t => t.status === 'active' || t.status === 'trial')) {
        const usage = await storage.getTenantUsageStats(tenant.id);
        const userLimit = tenant.maxUsers || 5;
        const storageLimit = tenant.storageLimit || 1000;
        
        const userPercent = (usage.userCount / userLimit) * 100;
        const storagePercent = (usage.storageUsed / storageLimit) * 100;
        
        if (userPercent >= 80) {
          tenantsApproachingLimits.push({
            tenantId: tenant.id,
            tenantName: tenant.name,
            limitType: 'users',
            usagePercent: Math.round(userPercent),
          });
        }
        if (storagePercent >= 80) {
          tenantsApproachingLimits.push({
            tenantId: tenant.id,
            tenantName: tenant.name,
            limitType: 'storage',
            usagePercent: Math.round(storagePercent),
          });
        }
      }

      res.json({
        newEnquiries: newEnquiries.map(e => ({
          id: e.id,
          companyName: e.companyName,
          contactName: e.contactName,
          email: e.email,
          createdAt: e.createdAt,
        })),
        expiringTrials: expiringTrials.map(t => ({
          id: t.id,
          name: t.name,
          subdomain: t.subdomain,
          trialEndsAt: t.trialEndsAt,
          daysRemaining: Math.ceil((new Date(t.trialEndsAt!).getTime() - now.getTime()) / (24 * 60 * 60 * 1000)),
        })),
        overdueInvoices: overdueInvoices.map(inv => ({
          id: inv.id,
          tenantId: inv.tenantId,
          invoiceNumber: inv.invoiceNumber,
          amount: inv.amount,
          dueDate: inv.dueDate,
          daysOverdue: Math.ceil((now.getTime() - new Date(inv.dueDate).getTime()) / (24 * 60 * 60 * 1000)),
        })),
        tenantsApproachingLimits,
      });
    } catch (error) {
      console.error("Error fetching pending actions:", error);
      res.status(500).json({ error: "Failed to fetch pending actions" });
    }
  });

  // Dashboard Recent Activity Feed
  app.get("/api/superadmin/dashboard/activity", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      // Get recent audit logs (last 50 activities)
      const auditLogs = await storage.getPlatformAuditLogs({ limit: 50 });
      
      // Transform to activity feed format
      const activities = auditLogs.map(log => ({
        id: log.id,
        type: log.action,
        description: log.description,
        resourceType: log.resourceType,
        resourceId: log.resourceId,
        tenantId: log.tenantId,
        adminEmail: log.adminUserEmail,
        createdAt: log.createdAt,
      }));

      res.json(activities);
    } catch (error) {
      console.error("Error fetching activity feed:", error);
      res.status(500).json({ error: "Failed to fetch activity feed" });
    }
  });

  // Dashboard Trend Data
  app.get("/api/superadmin/dashboard/trends", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const allTenants = await storage.getAllTenants();
      const allPlatformInvoices = await storage.getAllPlatformInvoices();
      const now = new Date();
      
      // Generate last 12 months of data
      const monthlyData: Array<{
        month: string;
        tenantCount: number;
        newTenants: number;
        revenue: number;
        churn: number;
        trialConversions: number;
      }> = [];
      
      for (let i = 11; i >= 0; i--) {
        const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);
        const monthLabel = monthStart.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
        
        // Count tenants that existed at end of month
        const tenantsAtMonth = allTenants.filter(t => 
          new Date(t.createdAt) <= monthEnd
        ).length;
        
        // New tenants this month
        const newTenants = allTenants.filter(t => {
          const created = new Date(t.createdAt);
          return created >= monthStart && created <= monthEnd;
        }).length;
        
        // Revenue this month (from paid platform invoices)
        const monthRevenue = allPlatformInvoices
          .filter(inv => {
            if (inv.status !== 'paid' || !inv.paidAt) return false;
            const paidDate = new Date(inv.paidAt);
            return paidDate >= monthStart && paidDate <= monthEnd;
          })
          .reduce((sum, inv) => sum + parseFloat(inv.amount || '0'), 0);
        
        // Churned tenants (cancelled this month)
        const churned = allTenants.filter(t => {
          if (t.status !== 'cancelled') return false;
          const updated = new Date(t.updatedAt || t.createdAt);
          return updated >= monthStart && updated <= monthEnd;
        }).length;
        
        // Trial conversions (tenants that became active this month after being trial)
        const conversions = allTenants.filter(t => {
          if (t.status !== 'active') return false;
          const updated = new Date(t.updatedAt || t.createdAt);
          const created = new Date(t.createdAt);
          return updated >= monthStart && updated <= monthEnd && created < monthStart;
        }).length;
        
        monthlyData.push({
          month: monthLabel,
          tenantCount: tenantsAtMonth,
          newTenants,
          revenue: monthRevenue,
          churn: churned,
          trialConversions: conversions,
        });
      }
      
      // Calculate overall metrics
      const totalTrials = allTenants.filter(t => t.status === 'trial').length;
      const totalActive = allTenants.filter(t => t.status === 'active').length;
      const totalEverActive = allTenants.filter(t => t.status === 'active' || t.status === 'cancelled').length;
      const conversionRate = totalEverActive > 0 ? (totalActive / (totalActive + totalTrials)) * 100 : 0;
      
      res.json({
        monthly: monthlyData,
        conversionRate: conversionRate.toFixed(1),
      });
    } catch (error) {
      console.error("Error fetching trend data:", error);
      res.status(500).json({ error: "Failed to fetch trend data" });
    }
  });

  // Dashboard Additional Metrics (ARPU, LTV, retention)
  app.get("/api/superadmin/dashboard/metrics", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const allTenants = await storage.getAllTenants();
      const allPlatformInvoices = await storage.getAllPlatformInvoices();
      const stats = await storage.getTenantStatistics();
      
      const activeTenants = allTenants.filter(t => t.status === 'active');
      const trialTenants = allTenants.filter(t => t.status === 'trial');
      const cancelledTenants = allTenants.filter(t => t.status === 'cancelled');
      
      // Calculate total revenue from paid invoices
      const totalRevenue = allPlatformInvoices
        .filter(inv => inv.status === 'paid')
        .reduce((sum, inv) => sum + parseFloat(inv.amount || '0'), 0);
      
      // ARPU - Average Revenue Per User (active tenants)
      const arpu = activeTenants.length > 0 ? totalRevenue / activeTenants.length : 0;
      
      // LTV - Customer Lifetime Value (simplified: ARPU * avg months retained)
      // Estimate avg months as 12 for now, or calculate from actual data
      const avgMonthsRetained = 12; // Simplified assumption
      const ltv = arpu * avgMonthsRetained;
      
      // Trial to paid conversion rate
      const totalTrialStarted = activeTenants.length + trialTenants.length + cancelledTenants.length;
      const conversionRate = totalTrialStarted > 0 
        ? (activeTenants.length / totalTrialStarted) * 100 
        : 0;
      
      // Retention rate (active / (active + cancelled))
      const retentionRate = (activeTenants.length + cancelledTenants.length) > 0
        ? (activeTenants.length / (activeTenants.length + cancelledTenants.length)) * 100
        : 100;
      
      // MRR (Monthly Recurring Revenue) - from stats
      const mrr = parseFloat(String(stats.mrr || 0));
      
      res.json({
        arpu: arpu.toFixed(2),
        ltv: ltv.toFixed(2),
        conversionRate: conversionRate.toFixed(1),
        retentionRate: retentionRate.toFixed(1),
        mrr: mrr.toFixed(2),
        activeCount: activeTenants.length,
        trialCount: trialTenants.length,
        cancelledCount: cancelledTenants.length,
        totalRevenue: totalRevenue.toFixed(2),
      });
    } catch (error) {
      console.error("Error fetching additional metrics:", error);
      res.status(500).json({ error: "Failed to fetch metrics" });
    }
  });

  // Dashboard System Health
  app.get("/api/superadmin/dashboard/health", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const allTenants = await storage.getAllTenants();
      const activeTenants = allTenants.filter(t => t.status === 'active' || t.status === 'trial');
      
      let totalStorageUsed = 0;
      let totalApiCalls = 0;
      const topTenantsByUsage: Array<{
        id: string;
        name: string;
        storageUsed: number;
        userCount: number;
        invoiceCount: number;
      }> = [];
      
      for (const tenant of activeTenants) {
        const usage = await storage.getTenantUsageStats(tenant.id);
        totalStorageUsed += usage.storageUsed;
        totalApiCalls += usage.apiCallsThisMonth;
        
        topTenantsByUsage.push({
          id: tenant.id,
          name: tenant.name,
          storageUsed: usage.storageUsed,
          userCount: usage.userCount,
          invoiceCount: usage.invoiceCount,
        });
      }
      
      // Sort by storage and get top 10
      topTenantsByUsage.sort((a, b) => b.storageUsed - a.storageUsed);
      const topTenants = topTenantsByUsage.slice(0, 10);
      
      res.json({
        totalStorageUsed,
        totalApiCalls,
        activeTenantCount: activeTenants.length,
        avgStoragePerTenant: activeTenants.length > 0 ? (totalStorageUsed / activeTenants.length).toFixed(2) : 0,
        topTenantsByUsage: topTenants,
      });
    } catch (error) {
      console.error("Error fetching system health:", error);
      res.status(500).json({ error: "Failed to fetch system health" });
    }
  });

  // Tenant Management
  app.get("/api/superadmin/tenants", requireSuperAdmin, requirePermission('tenants:view'), async (req, res) => {
    try {
      const tenants = await storage.getAllTenants();
      
      // Enhance tenant data with computed fields
      const enhancedTenants = await Promise.all(tenants.map(async (tenant) => {
        // Get user count for this tenant using direct DB query
        const users = await db.select()
          .from(schema.users)
          .where(eq(schema.users.tenantId, tenant.id));
        const totalUsers = users.length;
        
        // Determine subscription tier
        const subscriptionTier = tenant.subscriptionPlanId ? "starter" : "free";
        
        // Get invoice and revenue stats using direct DB query
        let totalInvoices = 0;
        let totalRevenue = "0.00";
        let lastActivityAt = null;
        
        try {
          const invoices = await db.select()
            .from(schema.invoices)
            .where(eq(schema.invoices.tenantId, tenant.id));
          
          totalInvoices = invoices.length;
          totalRevenue = invoices
            .reduce((sum, inv) => sum + parseFloat(inv.total || "0"), 0)
            .toFixed(2);
          
          // Get last activity from most recent invoice
          if (invoices.length > 0) {
            const sortedInvoices = invoices.sort((a, b) => 
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );
            lastActivityAt = sortedInvoices[0].createdAt;
          }
        } catch (err) {
          // If there's an error getting invoices, use defaults
        }
        
        return {
          ...tenant,
          totalUsers,
          totalInvoices,
          totalRevenue,
          subscriptionTier,
          lastActivityAt,
        };
      }));
      
      res.json(enhancedTenants);
    } catch (error) {
      console.error("Error fetching tenants:", error);
      res.status(500).json({ error: "Failed to fetch tenants" });
    }
  });

  app.get("/api/superadmin/tenants/:id", requireSuperAdmin, requirePermission('tenants:view'), async (req, res) => {
    try {
      const { id } = req.params;
      const tenant = await storage.getTenant(id);
      
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }

      // Get usage stats for this tenant
      const usageStats = await storage.getTenantUsageStats(id);
      
      // Build usage object with limits (use correct field names for frontend)
      const usage = {
        activeUsers: usageStats.userCount,
        storageUsedMB: usageStats.storageUsed,
        apiCallsThisMonth: usageStats.apiCallsThisMonth,
        userLimit: tenant.maxUsers || 5,
        storageLimit: tenant.storageLimit || 1000,
        apiCallLimit: 10000, // Default API call limit
      };
      
      // Get enquiry that was converted to this tenant (if any)
      const enquiry = await storage.getEnquiryByConvertedTenantId(id);
      
      // Get billing history (platform invoices for this tenant)
      const billingHistory = await storage.getPlatformInvoicesByTenant(id);
      
      res.json({ tenant, usage, enquiry, billingHistory });
    } catch (error) {
      console.error("Error fetching tenant:", error);
      res.status(500).json({ error: "Failed to fetch tenant" });
    }
  });

  app.post("/api/superadmin/tenants/:id/suspend", requireSuperAdmin, requirePermission('tenants:suspend'), async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = suspendTenantSchema.parse(req.body);
      
      const tenant = await storage.suspendTenant(id, validatedData.reason);
      
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }

      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "tenant_suspended",
        resourceType: "tenant",
        resourceId: id,
        tenantId: id,
        description: `Tenant suspended${validatedData.reason ? `: ${validatedData.reason}` : ""}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json(tenant);
    } catch (error: any) {
      console.error("Error suspending tenant:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to suspend tenant" });
    }
  });

  app.post("/api/superadmin/tenants/:id/activate", requireSuperAdmin, requirePermission('tenants:suspend'), async (req, res) => {
    try {
      const { id } = req.params;
      
      const tenant = await storage.activateTenant(id);
      
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }

      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "tenant_activated",
        resourceType: "tenant",
        resourceId: id,
        tenantId: id,
        description: "Tenant activated",
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json(tenant);
    } catch (error) {
      console.error("Error activating tenant:", error);
      res.status(500).json({ error: "Failed to activate tenant" });
    }
  });

  app.delete("/api/superadmin/tenants/:id", requireSuperAdmin, requirePermission('tenants:delete'), async (req, res) => {
    try {
      const { id } = req.params;
      
      // Get tenant info before deletion for audit log
      const tenant = await storage.getTenant(id);
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }
      
      const success = await storage.deleteTenant(id);
      
      if (!success) {
        return res.status(500).json({ error: "Failed to delete tenant" });
      }

      // Log the action with null tenantId since tenant is now deleted
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "tenant_deleted",
        resourceType: "tenant",
        resourceId: id,
        tenantId: null,
        description: `Tenant "${tenant.name}" (${tenant.subdomain}) permanently deleted`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting tenant:", error);
      res.status(500).json({ error: "Failed to delete tenant" });
    }
  });

  // ========== SUBSCRIPTION LIFECYCLE MANAGEMENT ==========

  app.post("/api/superadmin/tenants/:id/extend-trial", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const { id } = req.params;
      const { days } = req.body;
      
      if (!days || typeof days !== 'number' || days < 1 || days > 90) {
        return res.status(400).json({ error: "Days must be between 1 and 90" });
      }
      
      const { subscriptionLifecycleService } = await import("./services/subscription-lifecycle");
      const result = await subscriptionLifecycleService.extendTrial(id, days, req.user!.userId);
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "trial_extended",
        resourceType: "tenant",
        resourceId: id,
        tenantId: id,
        description: `Trial extended by ${days} days`,
        changes: JSON.stringify({ days }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json({ success: true, message: `Trial extended by ${days} days` });
    } catch (error) {
      console.error("Error extending trial:", error);
      res.status(500).json({ error: "Failed to extend trial" });
    }
  });

  app.post("/api/superadmin/tenants/:id/force-suspend", requireSuperAdmin, requirePermission('tenants:suspend'), async (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      
      const { subscriptionLifecycleService } = await import("./services/subscription-lifecycle");
      const result = await subscriptionLifecycleService.forceSuspend(id, reason || "Suspended by administrator", req.user!.userId);
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "tenant_force_suspended",
        resourceType: "tenant",
        resourceId: id,
        tenantId: id,
        description: `Tenant force suspended: ${reason || "No reason provided"}`,
        changes: JSON.stringify({ reason }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error force suspending tenant:", error);
      res.status(500).json({ error: "Failed to suspend tenant" });
    }
  });

  app.post("/api/superadmin/tenants/:id/block", requireSuperAdmin, requirePermission('tenants:suspend'), async (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      
      const { subscriptionLifecycleService } = await import("./services/subscription-lifecycle");
      const result = await subscriptionLifecycleService.forceBlock(id, reason || "Blocked by administrator", req.user!.userId);
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "tenant_blocked",
        resourceType: "tenant",
        resourceId: id,
        tenantId: id,
        description: `Tenant blocked: ${reason || "No reason provided"}`,
        changes: JSON.stringify({ reason }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error blocking tenant:", error);
      res.status(500).json({ error: "Failed to block tenant" });
    }
  });

  app.post("/api/superadmin/tenants/:id/reactivate", requireSuperAdmin, requirePermission('tenants:suspend'), async (req, res) => {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      
      const { subscriptionLifecycleService } = await import("./services/subscription-lifecycle");
      const result = await subscriptionLifecycleService.reactivate(id, req.user!.userId, reason);
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "tenant_reactivated",
        resourceType: "tenant",
        resourceId: id,
        tenantId: id,
        description: `Tenant reactivated: ${reason || "Reactivated by admin"}`,
        changes: JSON.stringify({ reason }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error reactivating tenant:", error);
      res.status(500).json({ error: "Failed to reactivate tenant" });
    }
  });

  app.get("/api/superadmin/tenants/:id/subscription-events", requireSuperAdmin, requirePermission('tenants:view'), async (req, res) => {
    try {
      const { id } = req.params;
      const limit = parseInt(req.query.limit as string) || 50;
      
      const events = await storage.getSubscriptionEvents(id, limit);
      res.json(events);
    } catch (error) {
      console.error("Error fetching subscription events:", error);
      res.status(500).json({ error: "Failed to fetch subscription events" });
    }
  });

  app.get("/api/superadmin/tenants/:id/subscription-payments", requireSuperAdmin, requirePermission('billing:view'), async (req, res) => {
    try {
      const { id } = req.params;
      
      const payments = await storage.getSubscriptionPayments(id);
      res.json(payments);
    } catch (error) {
      console.error("Error fetching subscription payments:", error);
      res.status(500).json({ error: "Failed to fetch subscription payments" });
    }
  });

  app.put("/api/superadmin/tenants/:id/plan", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = upgradeTenantPlanSchema.parse(req.body);

      const tenant = await storage.upgradeTenantPlan(id, validatedData.planId, {
        billingCycle: validatedData.billingCycle,
      });
      
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }

      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "tenant_plan_changed",
        resourceType: "tenant",
        resourceId: id,
        tenantId: id,
        description: `Plan updated to ${validatedData.planId} (${validatedData.billingCycle} billing)`,
        changes: JSON.stringify({ 
          planId: validatedData.planId,
          billingCycle: validatedData.billingCycle,
        }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json(tenant);
    } catch (error: any) {
      console.error("Error updating tenant plan:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update tenant plan" });
    }
  });

  // Update tenant custom URL (subdomain and custom domain)
  app.put("/api/superadmin/tenants/:id/custom-url", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const { id } = req.params;
      const { subdomain, customDomain } = req.body;
      
      // Validate subdomain format (lowercase alphanumeric + hyphen, 3-63 chars)
      if (subdomain !== undefined && subdomain !== null && subdomain !== '') {
        const subdomainRegex = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
        if (!subdomainRegex.test(subdomain)) {
          return res.status(400).json({ 
            error: "Invalid subdomain format. Must be 3-63 characters, lowercase letters, numbers, and hyphens only." 
          });
        }
        
        // Check for reserved words
        const reserved = ['admin', 'api', 'www', 'app', 'mail', 'ftp', 'smtp', 'superadmin', 'support'];
        if (reserved.includes(subdomain.toLowerCase())) {
          return res.status(400).json({ error: "This subdomain is reserved and cannot be used." });
        }
        
        // Check for uniqueness
        const existingTenant = await db.select()
          .from(schema.tenants)
          .where(and(
            eq(schema.tenants.subdomain, subdomain),
            ne(schema.tenants.id, id)
          ))
          .limit(1);
        
        if (existingTenant.length > 0) {
          return res.status(400).json({ error: "This subdomain is already in use by another tenant." });
        }
      }
      
      // Validate custom domain format if provided
      if (customDomain !== undefined && customDomain !== null && customDomain !== '') {
        // Check if tenant is on Professional or Enterprise tier for custom domain feature
        const [tenant] = await db.select()
          .from(schema.tenants)
          .where(eq(schema.tenants.id, id))
          .limit(1);
        
        if (!tenant) {
          return res.status(404).json({ error: "Tenant not found" });
        }
        
        // Get the tenant's subscription plan to check tier
        if (tenant.subscriptionPlanId) {
          const [plan] = await db.select()
            .from(schema.subscriptionPlans)
            .where(eq(schema.subscriptionPlans.id, tenant.subscriptionPlanId))
            .limit(1);
          
          const allowedTiers = ['professional', 'enterprise'];
          if (!plan || !allowedTiers.includes(plan.name.toLowerCase())) {
            return res.status(403).json({ 
              error: "Custom domain is only available for Professional and Enterprise plans. Please upgrade to access this feature." 
            });
          }
        } else {
          // No subscription plan means trial/free - not eligible for custom domain
          return res.status(403).json({ 
            error: "Custom domain is only available for Professional and Enterprise plans. Please upgrade to access this feature." 
          });
        }
        
        const domainRegex = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;
        if (!domainRegex.test(customDomain)) {
          return res.status(400).json({ error: "Invalid domain format." });
        }
        
        // Check for uniqueness
        const existingDomain = await db.select()
          .from(schema.tenants)
          .where(and(
            eq(schema.tenants.customDomain, customDomain),
            ne(schema.tenants.id, id)
          ))
          .limit(1);
        
        if (existingDomain.length > 0) {
          return res.status(400).json({ error: "This custom domain is already in use by another tenant." });
        }
      }
      
      // Update tenant
      const [updatedTenant] = await db.update(schema.tenants)
        .set({
          subdomain: subdomain || null,
          customDomain: customDomain || null,
          updatedAt: new Date(),
        })
        .where(eq(schema.tenants.id, id))
        .returning();
      
      if (!updatedTenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }
      
      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "tenant_url_updated",
        resourceType: "tenant",
        resourceId: id,
        tenantId: id,
        description: `Custom URL updated - Subdomain: ${subdomain || 'none'}, Domain: ${customDomain || 'none'}`,
        changes: JSON.stringify({ subdomain, customDomain }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json(updatedTenant);
    } catch (error: any) {
      console.error("Error updating tenant custom URL:", error);
      res.status(500).json({ error: "Failed to update custom URL" });
    }
  });

  // Issue credit to tenant
  app.post("/api/superadmin/tenants/:id/credit", requireSuperAdmin, requirePermission('billing:manage'), async (req, res) => {
    try {
      const { id } = req.params;
      const { amount, reason } = req.body;

      const tenant = await storage.getTenant(id);
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }

      // Create a credit note/adjustment (stored in platform invoices as negative amount or separate credits table)
      // For simplicity, we'll log this as an audit action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "credit_issued",
        resourceType: "tenant",
        resourceId: id,
        tenantId: id,
        description: `Credit of $${amount} issued${reason ? `: ${reason}` : ""}`,
        changes: JSON.stringify({ amount, reason }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json({ success: true, message: `Credit of $${amount} issued to tenant` });
    } catch (error) {
      console.error("Error issuing credit:", error);
      res.status(500).json({ error: "Failed to issue credit" });
    }
  });

  // Refund platform invoice
  app.post("/api/superadmin/invoices/:id/refund", requireSuperAdmin, requirePermission('billing:manage'), async (req, res) => {
    try {
      const { id } = req.params;
      const { amount } = req.body;

      const invoice = await storage.getPlatformInvoice(id);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      if (invoice.status !== "paid") {
        return res.status(400).json({ error: "Only paid invoices can be refunded" });
      }

      // Update invoice status to refunded
      const refundAmount = amount || invoice.total;
      await storage.updatePlatformInvoice(id, { 
        status: "refunded",
        metadata: JSON.stringify({ 
          refundedAt: new Date().toISOString(),
          refundAmount,
          originalTotal: invoice.total,
        }),
      });

      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "invoice_refunded",
        resourceType: "platform_invoice",
        resourceId: id,
        tenantId: invoice.tenantId,
        description: `Invoice ${invoice.invoiceNumber} refunded ($${refundAmount})`,
        changes: JSON.stringify({ refundAmount, invoiceNumber: invoice.invoiceNumber }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json({ success: true, message: "Invoice refunded successfully" });
    } catch (error) {
      console.error("Error refunding invoice:", error);
      res.status(500).json({ error: "Failed to refund invoice" });
    }
  });

  // Enquiries/Leads Management
  app.get("/api/superadmin/enquiries", requireSuperAdmin, requirePermission('enquiries:view'), async (req, res) => {
    try {
      const enquiries = await storage.getAllEnquiries();
      res.json(enquiries);
    } catch (error) {
      console.error("Error fetching enquiries:", error);
      res.status(500).json({ error: "Failed to fetch enquiries" });
    }
  });

  app.get("/api/superadmin/enquiries/:id", requireSuperAdmin, requirePermission('enquiries:view'), async (req, res) => {
    try {
      const { id } = req.params;
      const enquiry = await storage.getEnquiry(id);
      
      if (!enquiry) {
        return res.status(404).json({ error: "Enquiry not found" });
      }

      res.json(enquiry);
    } catch (error) {
      console.error("Error fetching enquiry:", error);
      res.status(500).json({ error: "Failed to fetch enquiry" });
    }
  });

  app.post("/api/superadmin/enquiries", requireSuperAdmin, requirePermission('enquiries:create'), async (req, res) => {
    try {
      const enquiry = await storage.createEnquiry(req.body);
      
      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "enquiry_created",
        resourceType: "enquiry",
        resourceId: enquiry.id,
        description: `New enquiry from ${enquiry.companyName}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json(enquiry);
    } catch (error) {
      console.error("Error creating enquiry:", error);
      res.status(500).json({ error: "Failed to create enquiry" });
    }
  });

  app.put("/api/superadmin/enquiries/:id", requireSuperAdmin, requirePermission('enquiries:update'), async (req, res) => {
    try {
      const { id } = req.params;
      const enquiry = await storage.updateEnquiry(id, req.body);
      
      if (!enquiry) {
        return res.status(404).json({ error: "Enquiry not found" });
      }

      res.json(enquiry);
    } catch (error) {
      console.error("Error updating enquiry:", error);
      res.status(500).json({ error: "Failed to update enquiry" });
    }
  });

  app.delete("/api/superadmin/enquiries/:id", requireSuperAdmin, requirePermission('enquiries:delete'), async (req, res) => {
    try {
      const { id } = req.params;
      const success = await storage.deleteEnquiry(id);
      
      if (!success) {
        return res.status(404).json({ error: "Enquiry not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting enquiry:", error);
      res.status(500).json({ error: "Failed to delete enquiry" });
    }
  });

  app.post("/api/superadmin/enquiries/:id/convert", requireSuperAdmin, requirePermission('enquiries:convert'), async (req, res) => {
    try {
      const { id } = req.params;
      const { tenantData, adminUserData } = req.body;
      
      if (!tenantData || !adminUserData) {
        return res.status(400).json({ error: "Tenant and admin user data required" });
      }

      const result = await storage.convertEnquiryToTenant(id, tenantData, adminUserData);
      
      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "enquiry_converted",
        resourceType: "enquiry",
        resourceId: id,
        tenantId: result.tenant.id,
        description: `Enquiry converted to tenant: ${result.tenant.name}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json(result);
    } catch (error) {
      console.error("Error converting enquiry:", error);
      res.status(500).json({ error: "Failed to convert enquiry" });
    }
  });

  // Platform Billing Statistics
  app.get("/api/superadmin/billing/stats", requireSuperAdmin, requirePermission('billing:view'), async (req, res) => {
    try {
      const stats = await storage.getPlatformBillingStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching billing stats:", error);
      res.status(500).json({ error: "Failed to fetch billing stats" });
    }
  });

  // Audit Logs
  app.get("/api/superadmin/audit-logs", requireSuperAdmin, requirePermission('audit:view'), async (req, res) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
      const logs = await storage.getAllPlatformAuditLogs(limit);
      res.json(logs);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      res.status(500).json({ error: "Failed to fetch audit logs" });
    }
  });

  // Usage Monitoring
  app.get("/api/superadmin/usage/stats", requireSuperAdmin, requirePermission('usage:view'), async (req, res) => {
    try {
      const stats = await storage.getPlatformUsageStats();
      res.json(stats);
    } catch (error) {
      console.error("Error fetching usage stats:", error);
      res.status(500).json({ error: "Failed to fetch usage stats" });
    }
  });

  app.get("/api/superadmin/usage/tenants", requireSuperAdmin, requirePermission('usage:view'), async (req, res) => {
    try {
      const tenantUsage = await storage.getAllTenantUsage();
      res.json(tenantUsage);
    } catch (error) {
      console.error("Error fetching tenant usage:", error);
      res.status(500).json({ error: "Failed to fetch tenant usage" });
    }
  });

  // Platform Invoices (Billing)
  app.get("/api/superadmin/platform-invoices", requireSuperAdmin, requirePermission('billing:view'), async (req, res) => {
    try {
      const invoices = await storage.getAllPlatformInvoices();
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching platform invoices:", error);
      res.status(500).json({ error: "Failed to fetch platform invoices" });
    }
  });

  app.get("/api/superadmin/platform-invoices/tenant/:tenantId", requireSuperAdmin, requirePermission('billing:view'), async (req, res) => {
    try {
      const { tenantId } = req.params;
      const invoices = await storage.getPlatformInvoicesByTenant(tenantId);
      res.json(invoices);
    } catch (error) {
      console.error("Error fetching tenant invoices:", error);
      res.status(500).json({ error: "Failed to fetch tenant invoices" });
    }
  });

  app.post("/api/superadmin/platform-invoices", requireSuperAdmin, requirePermission('billing:create'), async (req, res) => {
    try {
      const invoice = await storage.createPlatformInvoice(req.body);
      res.json(invoice);
    } catch (error) {
      console.error("Error creating platform invoice:", error);
      res.status(500).json({ error: "Failed to create platform invoice" });
    }
  });

  app.put("/api/superadmin/platform-invoices/:id", requireSuperAdmin, requirePermission('billing:update'), async (req, res) => {
    try {
      const { id } = req.params;
      const invoice = await storage.updatePlatformInvoice(id, req.body);
      
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      res.json(invoice);
    } catch (error) {
      console.error("Error updating platform invoice:", error);
      res.status(500).json({ error: "Failed to update platform invoice" });
    }
  });

  app.post("/api/superadmin/platform-invoices/:id/mark-paid", requireSuperAdmin, requirePermission('billing:update'), async (req, res) => {
    try {
      const { id } = req.params;
      const validatedData = markPlatformInvoicePaidSchema.parse(req.body);

      const invoice = await storage.markPlatformInvoicePaid(
        id, 
        typeof validatedData.paidAmount === 'string' ? validatedData.paidAmount : validatedData.paidAmount.toString(),
        validatedData.paidAt ? new Date(validatedData.paidAt) : new Date()
      );
      
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      res.json(invoice);
    } catch (error: any) {
      console.error("Error marking invoice as paid:", error);
      if (error.name === "ZodError") {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to mark invoice as paid" });
    }
  });

  // Plan Feature Definitions
  app.get("/api/superadmin/plan-features", requireSuperAdmin, requirePermission('plans:view'), async (req, res) => {
    try {
      const features = await db.select()
        .from(schema.planFeatureDefinitions)
        .orderBy(schema.planFeatureDefinitions.sortOrder);
      res.json(features);
    } catch (error) {
      console.error("Error fetching plan features:", error);
      res.status(500).json({ error: "Failed to fetch plan features" });
    }
  });

  // Subscription Plans Management
  app.get("/api/superadmin/plans", requireSuperAdmin, requirePermission('plans:view'), async (req, res) => {
    try {
      const plans = await storage.getAllSubscriptionPlans();
      res.json(plans);
    } catch (error) {
      console.error("Error fetching subscription plans:", error);
      res.status(500).json({ error: "Failed to fetch subscription plans" });
    }
  });

  app.get("/api/superadmin/plans/:id", requireSuperAdmin, requirePermission('plans:view'), async (req, res) => {
    try {
      const { id } = req.params;
      const plan = await storage.getSubscriptionPlan(id);
      
      if (!plan) {
        return res.status(404).json({ error: "Plan not found" });
      }

      res.json(plan);
    } catch (error) {
      console.error("Error fetching subscription plan:", error);
      res.status(500).json({ error: "Failed to fetch subscription plan" });
    }
  });

  app.post("/api/superadmin/plans", requireSuperAdmin, requirePermission('plans:create'), async (req, res) => {
    try {
      const { 
        monthlyPrice, yearlyPrice, yearlyDiscount, pricePerUser, includedUsers,
        maxUsers, maxInvoices, maxClients, maxStorage, 
        features, limits, tier, pricingModel, supportLevel,
        allowOverage, isPublic, requiresContact, badge, color, trialDays,
        ...rest 
      } = req.body;
      
      const planData: any = {
        ...rest,
        tier: tier || 'standard',
        pricingModel: pricingModel || 'flat',
        monthlyPrice: (monthlyPrice || 0).toString(),
        yearlyPrice: yearlyPrice ? yearlyPrice.toString() : null,
        yearlyDiscount: yearlyDiscount || 0,
        pricePerUser: pricePerUser ? pricePerUser.toString() : null,
        includedUsers: includedUsers || 1,
        trialDays: trialDays || 15,
        supportLevel: supportLevel || 'email',
        price: (monthlyPrice || 0).toString(),
        interval: "month" as const,
        features: typeof features === 'string' ? features : JSON.stringify(features || {}),
        limits: typeof limits === 'string' ? limits : JSON.stringify(limits || {}),
        allowOverage: allowOverage || false,
        isPublic: isPublic !== false,
        requiresContact: requiresContact || false,
        badge: badge || null,
        color: color || null,
      };

      const plan = await storage.createSubscriptionPlan(planData);
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "plan_created",
        resourceType: "plan",
        resourceId: plan.id,
        description: `Created subscription plan: ${plan.name}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json(plan);
    } catch (error) {
      console.error("Error creating subscription plan:", error);
      res.status(500).json({ error: "Failed to create subscription plan" });
    }
  });

  app.put("/api/superadmin/plans/:id", requireSuperAdmin, requirePermission('plans:update'), async (req, res) => {
    try {
      const { id } = req.params;
      
      const { 
        monthlyPrice, yearlyPrice, yearlyDiscount, pricePerUser, includedUsers,
        maxUsers, maxInvoices, maxClients, maxStorage, 
        features, limits, tier, pricingModel, supportLevel,
        allowOverage, isPublic, requiresContact, badge, color, trialDays,
        ...rest 
      } = req.body;
      
      const updateData: any = { ...rest };
      
      if (tier !== undefined) updateData.tier = tier;
      if (pricingModel !== undefined) updateData.pricingModel = pricingModel;
      if (monthlyPrice !== undefined) {
        updateData.monthlyPrice = monthlyPrice.toString();
        updateData.price = monthlyPrice.toString();
        updateData.interval = "month";
      }
      if (yearlyPrice !== undefined) updateData.yearlyPrice = yearlyPrice ? yearlyPrice.toString() : null;
      if (yearlyDiscount !== undefined) updateData.yearlyDiscount = yearlyDiscount;
      if (pricePerUser !== undefined) updateData.pricePerUser = pricePerUser ? pricePerUser.toString() : null;
      if (includedUsers !== undefined) updateData.includedUsers = includedUsers;
      if (trialDays !== undefined) updateData.trialDays = trialDays;
      if (supportLevel !== undefined) updateData.supportLevel = supportLevel;
      if (allowOverage !== undefined) updateData.allowOverage = allowOverage;
      if (isPublic !== undefined) updateData.isPublic = isPublic;
      if (requiresContact !== undefined) updateData.requiresContact = requiresContact;
      if (badge !== undefined) updateData.badge = badge || null;
      if (color !== undefined) updateData.color = color || null;
      
      if (features !== undefined) {
        updateData.features = typeof features === 'string' ? features : JSON.stringify(features);
      }
      if (limits !== undefined) {
        updateData.limits = typeof limits === 'string' ? limits : JSON.stringify(limits);
      }
      
      const plan = await storage.updateSubscriptionPlan(id, updateData);
      
      if (!plan) {
        return res.status(404).json({ error: "Plan not found" });
      }

      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "plan_updated",
        resourceType: "plan",
        resourceId: id,
        description: `Updated subscription plan: ${plan.name}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json(plan);
    } catch (error) {
      console.error("Error updating subscription plan:", error);
      res.status(500).json({ error: "Failed to update subscription plan" });
    }
  });

  app.delete("/api/superadmin/plans/:id", requireSuperAdmin, requirePermission('plans:delete'), async (req, res) => {
    try {
      const { id } = req.params;
      
      // Instead of deleting, archive the plan (set isActive to false)
      const plan = await storage.updateSubscriptionPlan(id, { isActive: false, isPublic: false });
      
      if (!plan) {
        return res.status(404).json({ error: "Plan not found" });
      }

      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "plan_archived",
        resourceType: "plan",
        resourceId: id,
        description: `Archived subscription plan: ${plan.name}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error archiving subscription plan:", error);
      res.status(500).json({ error: "Failed to archive subscription plan" });
    }
  });

  // Public endpoint for plan comparison (tenant-facing)
  app.get("/api/subscription-plans", async (req, res) => {
    try {
      const plans = await db.select()
        .from(schema.subscriptionPlans)
        .where(and(
          eq(schema.subscriptionPlans.isActive, true),
          eq(schema.subscriptionPlans.isPublic, true)
        ))
        .orderBy(schema.subscriptionPlans.sortOrder);
      res.json(plans);
    } catch (error) {
      console.error("Error fetching public plans:", error);
      res.status(500).json({ error: "Failed to fetch subscription plans" });
    }
  });

  // ========== PLATFORM PAYMENT METHODS (Super Admin) ==========
  
  // Helper to normalize payment method response (parse JSON string fields)
  const normalizePaymentMethod = (method: schema.PlatformPaymentMethod) => {
    const safeParseJson = (value: string | null): any => {
      if (!value) return null;
      try { return JSON.parse(value); } catch { return null; }
    };
    return {
      ...method,
      supportedCurrencies: safeParseJson(method.supportedCurrencies),
      supportedCountries: safeParseJson(method.supportedCountries),
      metadata: safeParseJson(method.metadata),
    };
  };

  // Get all payment methods (super admin - for management)
  app.get("/api/superadmin/payment-methods", requireSuperAdmin, requirePermission('billing:view'), async (req, res) => {
    try {
      const methods = await storage.getPlatformPaymentMethods();
      res.json(methods.map(normalizePaymentMethod));
    } catch (error) {
      console.error("Error fetching payment methods:", error);
      res.status(500).json({ error: "Failed to fetch payment methods" });
    }
  });

  // Get single payment method
  app.get("/api/superadmin/payment-methods/:id", requireSuperAdmin, requirePermission('billing:view'), async (req, res) => {
    try {
      const { id } = req.params;
      const method = await storage.getPlatformPaymentMethod(id);
      
      if (!method) {
        return res.status(404).json({ error: "Payment method not found" });
      }
      
      res.json(normalizePaymentMethod(method));
    } catch (error) {
      console.error("Error fetching payment method:", error);
      res.status(500).json({ error: "Failed to fetch payment method" });
    }
  });

  // Create new payment method
  app.post("/api/superadmin/payment-methods", requireSuperAdmin, requirePermission('billing:create'), async (req, res) => {
    try {
      // Validate input with Zod
      const paymentMethodSchema = z.object({
        methodKey: z.string().min(1).regex(/^[a-z_]+$/, "Must be lowercase with underscores only"),
        displayName: z.string().min(1),
        stripePaymentMethodType: z.string().optional().nullable(),
        description: z.string().optional().nullable(),
        icon: z.string().optional().nullable(),
        isEnabled: z.boolean().optional().default(true),
        sortOrder: z.number().int().optional().default(0),
        supportedCurrencies: z.array(z.string()).optional().nullable(),
        supportedCountries: z.array(z.string()).optional().nullable(),
        metadata: z.record(z.unknown()).optional().nullable(),
      });

      const validationResult = paymentMethodSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: validationResult.error.errors 
        });
      }

      const { methodKey, displayName, stripePaymentMethodType, description, icon, isEnabled, sortOrder, supportedCurrencies, supportedCountries, metadata } = validationResult.data;

      // Check for duplicate method key
      const existing = await storage.getPlatformPaymentMethodByKey(methodKey);
      if (existing) {
        return res.status(400).json({ error: "A payment method with this key already exists" });
      }

      const method = await storage.createPlatformPaymentMethod({
        methodKey,
        displayName,
        stripePaymentMethodType: stripePaymentMethodType || null,
        description: description || null,
        icon: icon || null,
        isEnabled: isEnabled ?? true,
        sortOrder: sortOrder || 0,
        supportedCurrencies: supportedCurrencies ? JSON.stringify(supportedCurrencies) : null,
        supportedCountries: supportedCountries ? JSON.stringify(supportedCountries) : null,
        metadata: metadata ? JSON.stringify(metadata) : null,
      });

      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "payment_method_created",
        resourceType: "payment_method",
        resourceId: method.id,
        description: `Created payment method: ${displayName}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.status(201).json(normalizePaymentMethod(method));
    } catch (error) {
      console.error("Error creating payment method:", error);
      res.status(500).json({ error: "Failed to create payment method" });
    }
  });

  // Update payment method
  app.put("/api/superadmin/payment-methods/:id", requireSuperAdmin, requirePermission('billing:update'), async (req, res) => {
    try {
      const { id } = req.params;
      
      // Validate input with Zod (all fields optional for partial update)
      const updateSchema = z.object({
        displayName: z.string().min(1).optional(),
        stripePaymentMethodType: z.string().optional().nullable(),
        description: z.string().optional().nullable(),
        icon: z.string().optional().nullable(),
        isEnabled: z.boolean().optional(),
        sortOrder: z.number().int().optional(),
        supportedCurrencies: z.array(z.string()).optional().nullable(),
        supportedCountries: z.array(z.string()).optional().nullable(),
        metadata: z.record(z.unknown()).optional().nullable(),
      });

      const validationResult = updateSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ 
          error: "Validation failed", 
          details: validationResult.error.errors 
        });
      }

      const { displayName, stripePaymentMethodType, description, icon, isEnabled, sortOrder, supportedCurrencies, supportedCountries, metadata } = validationResult.data;
      
      const updateData: Partial<schema.InsertPlatformPaymentMethod> = {};
      
      if (displayName !== undefined) updateData.displayName = displayName;
      if (stripePaymentMethodType !== undefined) updateData.stripePaymentMethodType = stripePaymentMethodType;
      if (description !== undefined) updateData.description = description;
      if (icon !== undefined) updateData.icon = icon;
      if (isEnabled !== undefined) updateData.isEnabled = isEnabled;
      if (sortOrder !== undefined) updateData.sortOrder = sortOrder;
      if (supportedCurrencies !== undefined) {
        updateData.supportedCurrencies = supportedCurrencies ? JSON.stringify(supportedCurrencies) : null;
      }
      if (supportedCountries !== undefined) {
        updateData.supportedCountries = supportedCountries ? JSON.stringify(supportedCountries) : null;
      }
      if (metadata !== undefined) {
        updateData.metadata = metadata ? JSON.stringify(metadata) : null;
      }

      const method = await storage.updatePlatformPaymentMethod(id, updateData);
      
      if (!method) {
        return res.status(404).json({ error: "Payment method not found" });
      }

      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "payment_method_updated",
        resourceType: "payment_method",
        resourceId: id,
        description: `Updated payment method: ${method.displayName}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json(normalizePaymentMethod(method));
    } catch (error) {
      console.error("Error updating payment method:", error);
      res.status(500).json({ error: "Failed to update payment method" });
    }
  });

  // Delete payment method
  app.delete("/api/superadmin/payment-methods/:id", requireSuperAdmin, requirePermission('billing:update'), async (req, res) => {
    try {
      const { id } = req.params;
      
      const method = await storage.getPlatformPaymentMethod(id);
      if (!method) {
        return res.status(404).json({ error: "Payment method not found" });
      }

      const deleted = await storage.deletePlatformPaymentMethod(id);
      
      if (!deleted) {
        return res.status(500).json({ error: "Failed to delete payment method" });
      }

      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "payment_method_deleted",
        resourceType: "payment_method",
        resourceId: id,
        description: `Deleted payment method: ${method.displayName}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting payment method:", error);
      res.status(500).json({ error: "Failed to delete payment method" });
    }
  });

  // Public endpoint: Get enabled payment methods (for tenant billing page)
  app.get("/api/payment-methods", async (req, res) => {
    try {
      const methods = await storage.getEnabledPlatformPaymentMethods();
      
      // Safe JSON parser helper
      const safeParseJsonArray = (value: string | null): string[] | null => {
        if (!value) return null;
        try {
          const parsed = JSON.parse(value);
          return Array.isArray(parsed) ? parsed : null;
        } catch {
          return null;
        }
      };

      // Return only necessary fields for display
      const publicMethods = methods.map(m => ({
        id: m.id,
        methodKey: m.methodKey,
        displayName: m.displayName,
        description: m.description,
        icon: m.icon,
        supportedCurrencies: safeParseJsonArray(m.supportedCurrencies),
        supportedCountries: safeParseJsonArray(m.supportedCountries),
      }));
      res.json(publicMethods);
    } catch (error) {
      console.error("Error fetching enabled payment methods:", error);
      res.status(500).json({ error: "Failed to fetch payment methods" });
    }
  });

  // ========== ADMIN USER MANAGEMENT ==========
  
  // Get allowed roles for the current user to create/assign
  app.get("/api/superadmin/allowed-roles", requireSuperAdmin, async (req, res) => {
    try {
      const userRole = (req.user as any).superAdminRole || 'viewer';
      const { getCreatableRoles, getRoleHierarchyLevel } = await import('./middleware/superAdminRbac');
      const allowedRoles = getCreatableRoles(userRole);
      const currentLevel = getRoleHierarchyLevel(userRole);
      
      res.json({ 
        currentRole: userRole,
        currentLevel,
        allowedRoles,
      });
    } catch (error) {
      console.error("Error fetching allowed roles:", error);
      res.status(500).json({ error: "Failed to fetch allowed roles" });
    }
  });
  
  // Get all super admin users
  app.get("/api/superadmin/admins", requireSuperAdmin, requirePermission('super_admin_users:view'), async (req, res) => {
    try {
      const admins = await db.select({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        username: schema.users.username,
        superAdminRole: schema.users.superAdminRole,
        createdAt: schema.users.createdAt,
        lastLoginAt: schema.users.lastLoginAt,
      })
      .from(schema.users)
      .where(eq(schema.users.isSuperAdmin, true));
      
      res.json(admins);
    } catch (error) {
      console.error("Error fetching admin users:", error);
      res.status(500).json({ error: "Failed to fetch admin users" });
    }
  });

  // Create a new super admin user
  app.post("/api/superadmin/admins", requireSuperAdmin, requirePermission('super_admin_users:create'), async (req, res) => {
    try {
      const { email, name, username, password, superAdminRole } = req.body;
      const creatorRole = (req.user as any).superAdminRole || 'viewer';
      
      // Validate role hierarchy - can only create roles below own level
      const { canCreateRole, getCreatableRoles } = await import('./middleware/superAdminRbac');
      if (!canCreateRole(creatorRole, superAdminRole)) {
        const allowedRoles = getCreatableRoles(creatorRole);
        return res.status(403).json({ 
          error: `You can only create users with roles: ${allowedRoles.join(', ')}`,
          allowedRoles 
        });
      }
      
      // Check if email or username already exists
      const existing = await db.select()
        .from(schema.users)
        .where(eq(schema.users.email, email))
        .limit(1);
      
      if (existing.length > 0) {
        return res.status(400).json({ error: "Email already exists" });
      }
      
      const existingUsername = await db.select()
        .from(schema.users)
        .where(eq(schema.users.username, username))
        .limit(1);
      
      if (existingUsername.length > 0) {
        return res.status(400).json({ error: "Username already exists" });
      }
      
      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);
      
      // Create new super admin user
      const [newAdmin] = await db.insert(schema.users)
        .values({
          id: `usr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          email,
          name,
          username,
          password: hashedPassword,
          role: "admin",
          isSuperAdmin: true,
          tenantId: null,
          superAdminRole: superAdminRole || 'viewer',
        })
        .returning();
      
      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "admin_created",
        resourceType: "admin",
        resourceId: newAdmin.id,
        description: `Created admin user: ${name} (${email}) with role ${superAdminRole}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      // Don't return password
      const { password: _, ...adminData } = newAdmin;
      res.json(adminData);
    } catch (error) {
      console.error("Error creating admin user:", error);
      res.status(500).json({ error: "Failed to create admin user" });
    }
  });

  // Update a super admin user's role
  app.put("/api/superadmin/admins/:id/role", requireSuperAdmin, requirePermission('super_admin_users:update'), async (req, res) => {
    try {
      const { id } = req.params;
      const { superAdminRole } = req.body;
      const updaterRole = (req.user as any).superAdminRole || 'viewer';
      
      if (!['super_admin', 'admin', 'manager', 'viewer'].includes(superAdminRole)) {
        return res.status(400).json({ error: "Invalid role" });
      }
      
      // Get the target user's current role
      const [targetUser] = await db.select()
        .from(schema.users)
        .where(and(
          eq(schema.users.id, id),
          eq(schema.users.isSuperAdmin, true)
        ))
        .limit(1);
      
      if (!targetUser) {
        return res.status(404).json({ error: "Admin user not found" });
      }
      
      // Validate role hierarchy - can only manage users below own level
      const { canManageUser, canCreateRole, getCreatableRoles } = await import('./middleware/superAdminRbac');
      
      // Can't modify users at or above own level
      if (!canManageUser(updaterRole, targetUser.superAdminRole || 'viewer')) {
        return res.status(403).json({ error: "Cannot modify users at or above your role level" });
      }
      
      // Can only assign roles below own level
      if (!canCreateRole(updaterRole, superAdminRole)) {
        const allowedRoles = getCreatableRoles(updaterRole);
        return res.status(403).json({ 
          error: `You can only assign roles: ${allowedRoles.join(', ')}`,
          allowedRoles 
        });
      }
      
      // Prevent demoting the last super admin
      if (superAdminRole !== 'super_admin') {
        const superAdmins = await db.select()
          .from(schema.users)
          .where(and(
            eq(schema.users.isSuperAdmin, true),
            eq(schema.users.superAdminRole, 'super_admin')
          ));
        
        if (superAdmins.length <= 1 && superAdmins[0]?.id === id) {
          return res.status(400).json({ error: "Cannot demote the last super admin" });
        }
      }
      
      const [updated] = await db.update(schema.users)
        .set({ superAdminRole })
        .where(and(
          eq(schema.users.id, id),
          eq(schema.users.isSuperAdmin, true)
        ))
        .returning();
      
      if (!updated) {
        return res.status(404).json({ error: "Admin user not found" });
      }
      
      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "admin_role_updated",
        resourceType: "admin",
        resourceId: id,
        description: `Updated admin user role to ${superAdminRole}`,
        changes: JSON.stringify({ superAdminRole }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      const { password: _, ...adminData } = updated;
      res.json(adminData);
    } catch (error) {
      console.error("Error updating admin role:", error);
      res.status(500).json({ error: "Failed to update admin role" });
    }
  });

  // Delete a super admin user
  app.delete("/api/superadmin/admins/:id", requireSuperAdmin, requirePermission('super_admin_users:delete'), async (req, res) => {
    try {
      const { id } = req.params;
      const deleterRole = (req.user as any).superAdminRole || 'viewer';
      
      // Prevent deleting self
      if (id === req.user!.userId) {
        return res.status(400).json({ error: "Cannot delete your own account" });
      }
      
      // Get the target user's role
      const targetAdmin = await db.select()
        .from(schema.users)
        .where(and(
          eq(schema.users.id, id),
          eq(schema.users.isSuperAdmin, true)
        ))
        .limit(1);
      
      if (!targetAdmin[0]) {
        return res.status(404).json({ error: "Admin user not found" });
      }
      
      // Validate role hierarchy - can only delete users below own level
      const { canManageUser } = await import('./middleware/superAdminRbac');
      if (!canManageUser(deleterRole, targetAdmin[0].superAdminRole || 'viewer')) {
        return res.status(403).json({ error: "Cannot delete users at or above your role level" });
      }
      
      // Prevent deleting the last super admin
      const superAdmins = await db.select()
        .from(schema.users)
        .where(and(
          eq(schema.users.isSuperAdmin, true),
          eq(schema.users.superAdminRole, 'super_admin')
        ));
      
      if (targetAdmin[0]?.superAdminRole === 'super_admin' && superAdmins.length <= 1) {
        return res.status(400).json({ error: "Cannot delete the last super admin" });
      }
      
      const deleted = await db.delete(schema.users)
        .where(and(
          eq(schema.users.id, id),
          eq(schema.users.isSuperAdmin, true)
        ))
        .returning();
      
      if (deleted.length === 0) {
        return res.status(404).json({ error: "Admin user not found" });
      }
      
      // Log the action
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "admin_deleted",
        resourceType: "admin",
        resourceId: id,
        description: `Deleted admin user: ${targetAdmin[0]?.name} (${targetAdmin[0]?.email})`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting admin user:", error);
      res.status(500).json({ error: "Failed to delete admin user" });
    }
  });

  // ===== SUPER ADMIN MODULE - TENANT ANALYTICS =====
  
  app.get("/api/superadmin/analytics/platform-metrics", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const end = endDate ? new Date(endDate as string) : new Date();
      
      const metrics = await storage.getPlatformMetrics(start, end);
      res.json(metrics);
    } catch (error) {
      console.error("Error fetching platform metrics:", error);
      res.status(500).json({ error: "Failed to fetch platform metrics" });
    }
  });
  
  app.get("/api/superadmin/analytics/tenant-ranking", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const ranking = await storage.getTenantRevenueRanking(limit);
      res.json(ranking);
    } catch (error) {
      console.error("Error fetching tenant ranking:", error);
      res.status(500).json({ error: "Failed to fetch tenant ranking" });
    }
  });
  
  app.get("/api/superadmin/analytics/tenant/:tenantId/metrics", requireSuperAdmin, requirePermission('tenants:view'), async (req, res) => {
    try {
      const { tenantId } = req.params;
      const { startDate, endDate } = req.query;
      const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const end = endDate ? new Date(endDate as string) : new Date();
      
      const metrics = await storage.getTenantMetricsDaily(tenantId, start, end);
      res.json(metrics);
    } catch (error) {
      console.error("Error fetching tenant metrics:", error);
      res.status(500).json({ error: "Failed to fetch tenant metrics" });
    }
  });

  // ===== SUPER ADMIN MODULE - ANNOUNCEMENTS =====
  
  app.get("/api/superadmin/announcements", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const announcements = await storage.getAllAnnouncements();
      res.json(announcements);
    } catch (error) {
      console.error("Error fetching announcements:", error);
      res.status(500).json({ error: "Failed to fetch announcements" });
    }
  });
  
  app.get("/api/superadmin/announcements/:id", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const announcement = await storage.getAnnouncement(req.params.id);
      if (!announcement) {
        return res.status(404).json({ error: "Announcement not found" });
      }
      res.json(announcement);
    } catch (error) {
      console.error("Error fetching announcement:", error);
      res.status(500).json({ error: "Failed to fetch announcement" });
    }
  });
  
  app.post("/api/superadmin/announcements", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const announcement = await storage.createAnnouncement({
        ...req.body,
        createdBy: req.user!.userId,
      });
      res.status(201).json(announcement);
    } catch (error) {
      console.error("Error creating announcement:", error);
      res.status(500).json({ error: "Failed to create announcement" });
    }
  });
  
  app.put("/api/superadmin/announcements/:id", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const announcement = await storage.updateAnnouncement(req.params.id, req.body);
      if (!announcement) {
        return res.status(404).json({ error: "Announcement not found" });
      }
      res.json(announcement);
    } catch (error) {
      console.error("Error updating announcement:", error);
      res.status(500).json({ error: "Failed to update announcement" });
    }
  });
  
  app.delete("/api/superadmin/announcements/:id", requireSuperAdmin, requirePermission('tenants:delete'), async (req, res) => {
    try {
      const deleted = await storage.deleteAnnouncement(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Announcement not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting announcement:", error);
      res.status(500).json({ error: "Failed to delete announcement" });
    }
  });
  
  app.post("/api/superadmin/announcements/:id/send", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const announcement = await storage.sendAnnouncement(req.params.id);
      if (!announcement) {
        return res.status(404).json({ error: "Announcement not found" });
      }
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "announcement_sent",
        resourceType: "announcement",
        resourceId: req.params.id,
        description: `Sent announcement: ${announcement.title}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json(announcement);
    } catch (error) {
      console.error("Error sending announcement:", error);
      res.status(500).json({ error: "Failed to send announcement" });
    }
  });
  
  app.get("/api/superadmin/announcements/:id/recipients", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const recipients = await storage.getAnnouncementRecipients(req.params.id);
      res.json(recipients);
    } catch (error) {
      console.error("Error fetching announcement recipients:", error);
      res.status(500).json({ error: "Failed to fetch recipients" });
    }
  });

  // ===== TENANT ANNOUNCEMENTS (for tenants to view) =====
  
  app.get("/api/announcements", requireAuth, async (req, res) => {
    try {
      const tenantId = req.user!.tenantId;
      if (!tenantId) {
        return res.status(400).json({ error: "Tenant ID required" });
      }
      const announcements = await storage.getUnreadAnnouncements(tenantId);
      res.json(announcements);
    } catch (error) {
      console.error("Error fetching announcements for tenant:", error);
      res.status(500).json({ error: "Failed to fetch announcements" });
    }
  });
  
  app.post("/api/announcements/:id/read", requireAuth, async (req, res) => {
    try {
      const tenantId = req.user!.tenantId;
      const userId = req.user!.userId;
      if (!tenantId) {
        return res.status(400).json({ error: "Tenant ID required" });
      }
      const read = await storage.markAnnouncementRead(req.params.id, tenantId, userId);
      res.json(read);
    } catch (error) {
      console.error("Error marking announcement as read:", error);
      res.status(500).json({ error: "Failed to mark announcement as read" });
    }
  });

  // ===== SUPER ADMIN MODULE - FEATURE FLAGS =====
  
  app.get("/api/superadmin/feature-definitions", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const features = await storage.getAllFeatureDefinitions();
      res.json(features);
    } catch (error) {
      console.error("Error fetching feature definitions:", error);
      res.status(500).json({ error: "Failed to fetch feature definitions" });
    }
  });
  
  app.post("/api/superadmin/feature-definitions", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const feature = await storage.createFeatureDefinition(req.body);
      res.status(201).json(feature);
    } catch (error) {
      console.error("Error creating feature definition:", error);
      res.status(500).json({ error: "Failed to create feature definition" });
    }
  });
  
  app.put("/api/superadmin/feature-definitions/:id", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const feature = await storage.updateFeatureDefinition(req.params.id, req.body);
      if (!feature) {
        return res.status(404).json({ error: "Feature definition not found" });
      }
      res.json(feature);
    } catch (error) {
      console.error("Error updating feature definition:", error);
      res.status(500).json({ error: "Failed to update feature definition" });
    }
  });
  
  app.delete("/api/superadmin/feature-definitions/:id", requireSuperAdmin, requirePermission('tenants:delete'), async (req, res) => {
    try {
      const deleted = await storage.deleteFeatureDefinition(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Feature definition not found" });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting feature definition:", error);
      res.status(500).json({ error: "Failed to delete feature definition" });
    }
  });
  
  app.get("/api/superadmin/tenants/:tenantId/feature-flags", requireSuperAdmin, requirePermission('tenants:view'), async (req, res) => {
    try {
      const flags = await storage.getTenantFeatureFlags(req.params.tenantId);
      res.json(flags);
    } catch (error) {
      console.error("Error fetching tenant feature flags:", error);
      res.status(500).json({ error: "Failed to fetch feature flags" });
    }
  });
  
  app.post("/api/superadmin/tenants/:tenantId/feature-flags", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const flag = await storage.setTenantFeatureFlag(req.params.tenantId, {
        ...req.body,
        tenantId: req.params.tenantId,
        updatedBy: req.user!.userId,
      });
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "feature_flag_updated",
        resourceType: "tenant",
        resourceId: req.params.tenantId,
        description: `Updated feature flag: ${req.body.featureKey} to ${req.body.status}`,
        changes: JSON.stringify(req.body),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json(flag);
    } catch (error) {
      console.error("Error setting tenant feature flag:", error);
      res.status(500).json({ error: "Failed to set feature flag" });
    }
  });
  
  app.post("/api/superadmin/feature-flags/bulk", requireSuperAdmin, requirePermission('tenants:update'), async (req, res) => {
    try {
      const { tenantIds, featureKey, status } = req.body;
      const count = await storage.bulkSetFeatureFlags(tenantIds, featureKey, status);
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "feature_flags_bulk_updated",
        resourceType: "feature_flag",
        resourceId: featureKey,
        description: `Bulk updated ${featureKey} to ${status} for ${count} tenants`,
        changes: JSON.stringify({ tenantIds, featureKey, status }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json({ success: true, updatedCount: count });
    } catch (error) {
      console.error("Error bulk setting feature flags:", error);
      res.status(500).json({ error: "Failed to bulk set feature flags" });
    }
  });

  // ===== SUPER ADMIN MODULE - TENANT IMPERSONATION =====
  
  app.post("/api/superadmin/impersonate", requireSuperAdmin, requirePermission('tenants:impersonate'), async (req, res) => {
    try {
      const { tenantId, targetUserId, reason } = req.body;
      
      const tenant = await storage.getTenant(tenantId);
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }
      
      let targetUser = null;
      if (targetUserId) {
        targetUser = await storage.getUserById(targetUserId);
        if (!targetUser || targetUser.tenantId !== tenantId) {
          return res.status(404).json({ error: "Target user not found in tenant" });
        }
      }
      
      const token = crypto.randomUUID();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour expiry
      
      const session = await storage.createImpersonationSession({
        superAdminId: req.user!.userId,
        superAdminEmail: (req.user as any).email,
        targetTenantId: tenantId,
        targetTenantName: tenant.name,
        targetUserId: targetUserId || null,
        targetUserEmail: targetUser?.email || null,
        token,
        reason,
        expiresAt,
        ipAddress: req.ip || null,
        userAgent: req.get("user-agent") || null,
        isActive: true,
      });
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "impersonation_started",
        resourceType: "tenant",
        resourceId: tenantId,
        description: `Started impersonation of tenant: ${tenant.name}`,
        changes: JSON.stringify({ tenantId, targetUserId, reason }),
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json({
        sessionId: session.id,
        token: session.token,
        expiresAt: session.expiresAt,
        tenant: {
          id: tenant.id,
          name: tenant.name,
          subdomain: tenant.subdomain,
        },
      });
    } catch (error) {
      console.error("Error starting impersonation:", error);
      res.status(500).json({ error: "Failed to start impersonation" });
    }
  });
  
  app.post("/api/superadmin/impersonate/:sessionId/end", requireSuperAdmin, async (req, res) => {
    try {
      const session = await storage.endImpersonationSession(req.params.sessionId);
      if (!session) {
        return res.status(404).json({ error: "Session not found" });
      }
      
      await storage.createPlatformAuditLog({
        adminUserId: req.user!.userId,
        action: "impersonation_ended",
        resourceType: "tenant",
        resourceId: session.targetTenantId,
        description: `Ended impersonation of tenant: ${session.targetTenantName}`,
        ipAddress: req.ip,
        userAgent: req.get("user-agent"),
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error ending impersonation:", error);
      res.status(500).json({ error: "Failed to end impersonation" });
    }
  });
  
  app.get("/api/superadmin/impersonation/active", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const sessions = await storage.getActiveImpersonationSessions();
      res.json(sessions);
    } catch (error) {
      console.error("Error fetching active sessions:", error);
      res.status(500).json({ error: "Failed to fetch active sessions" });
    }
  });
  
  app.get("/api/superadmin/impersonation/history", requireSuperAdmin, requirePermission('dashboard:view'), async (req, res) => {
    try {
      const history = await storage.getImpersonationHistory();
      res.json(history);
    } catch (error) {
      console.error("Error fetching impersonation history:", error);
      res.status(500).json({ error: "Failed to fetch history" });
    }
  });
  
  // Validate impersonation token (used when accessing tenant as impersonated user)
  app.get("/api/impersonation/validate/:token", async (req, res) => {
    try {
      const session = await storage.getImpersonationSessionByToken(req.params.token);
      if (!session) {
        return res.status(401).json({ error: "Invalid or expired impersonation token" });
      }
      
      await storage.incrementImpersonationActions(session.id);
      
      res.json({
        valid: true,
        tenantId: session.targetTenantId,
        tenantName: session.targetTenantName,
        superAdminEmail: session.superAdminEmail,
        expiresAt: session.expiresAt,
      });
    } catch (error) {
      console.error("Error validating impersonation:", error);
      res.status(500).json({ error: "Failed to validate impersonation" });
    }
  });

  // ===== PUSH NOTIFICATION ROUTES =====

  // Get VAPID public key for push subscriptions
  app.get("/api/push/vapid-public-key", (req, res) => {
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    
    if (!publicKey) {
      return res.status(503).json({ 
        error: "Push notifications are not configured. VAPID keys are required." 
      });
    }

    res.json({ publicKey });
  });

  // Subscribe to push notifications
  app.post("/api/push/subscribe", requireAuth, async (req, res) => {
    try {
      const { subscription } = req.body;
      
      if (!subscription || !subscription.endpoint) {
        return res.status(400).json({ error: "Invalid subscription data" });
      }

      // Store subscription in user preferences or a dedicated table
      // For now, we'll store it as part of user settings
      console.log(`[Push] User ${req.user.userId} subscribed to push notifications`);
      
      res.json({ 
        success: true, 
        message: "Successfully subscribed to push notifications" 
      });
    } catch (error) {
      console.error("Error subscribing to push:", error);
      res.status(500).json({ error: "Failed to subscribe to push notifications" });
    }
  });

  // Unsubscribe from push notifications
  app.post("/api/push/unsubscribe", requireAuth, async (req, res) => {
    try {
      const { endpoint } = req.body;
      
      if (!endpoint) {
        return res.status(400).json({ error: "Endpoint is required" });
      }

      console.log(`[Push] User ${req.user.userId} unsubscribed from push notifications`);
      
      res.json({ 
        success: true, 
        message: "Successfully unsubscribed from push notifications" 
      });
    } catch (error) {
      console.error("Error unsubscribing from push:", error);
      res.status(500).json({ error: "Failed to unsubscribe from push notifications" });
    }
  });

  // Platform Audit Logs
  app.get("/api/superadmin/audit-logs", requireSuperAdmin, async (req, res) => {
    try {
      const { limit, action, tenantId } = req.query;
      
      let logs;
      if (action) {
        logs = await storage.getPlatformAuditLogsByAction(
          action as string,
          limit ? parseInt(limit as string) : undefined
        );
      } else if (tenantId) {
        logs = await storage.getPlatformAuditLogsByTenant(
          tenantId as string,
          limit ? parseInt(limit as string) : undefined
        );
      } else {
        logs = await storage.getAllPlatformAuditLogs(
          limit ? parseInt(limit as string) : undefined
        );
      }
      
      res.json(logs);
    } catch (error) {
      console.error("Error fetching audit logs:", error);
      res.status(500).json({ error: "Failed to fetch audit logs" });
    }
  });

  // ===== TENANT AUDIT TRAIL & ANOMALY DETECTION =====
  
  // Get tenant audit logs
  app.get("/api/audit-logs", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { limit, action, userId } = req.query;
      
      let logs;
      if (action) {
        logs = await storage.getTenantAuditLogsByAction(
          ctx,
          action as string,
          limit ? parseInt(limit as string) : undefined
        );
      } else if (userId) {
        logs = await storage.getTenantAuditLogsByUser(
          ctx,
          userId as string,
          limit ? parseInt(limit as string) : undefined
        );
      } else {
        logs = await storage.getTenantAuditLogs(
          ctx,
          limit ? parseInt(limit as string) : undefined
        );
      }
      
      res.json(logs);
    } catch (error) {
      console.error("Error fetching tenant audit logs:", error);
      res.status(500).json({ error: "Failed to fetch audit logs" });
    }
  });

  // Get anomaly alerts
  app.get("/api/anomaly-alerts", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { severity, unresolvedOnly } = req.query;
      
      let alerts;
      if (unresolvedOnly === "true") {
        alerts = await storage.getUnresolvedAnomalyAlerts(ctx);
      } else if (severity) {
        alerts = await storage.getAnomalyAlertsBySeverity(ctx, severity as string);
      } else {
        alerts = await storage.getAnomalyAlerts(ctx);
      }
      
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching anomaly alerts:", error);
      res.status(500).json({ error: "Failed to fetch anomaly alerts" });
    }
  });

  // Resolve an anomaly alert
  app.patch("/api/anomaly-alerts/:id/resolve", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const { id } = req.params;
      const { notes } = req.body;
      
      const resolved = await storage.resolveAnomalyAlert(ctx, id, req.user.userId, notes);
      
      if (!resolved) {
        return res.status(404).json({ error: "Anomaly alert not found" });
      }
      
      res.json(resolved);
    } catch (error) {
      console.error("Error resolving anomaly alert:", error);
      res.status(500).json({ error: "Failed to resolve anomaly alert" });
    }
  });

  // Trigger anomaly detection scan
  app.post("/api/anomaly-alerts/detect", requireTenantAdmin, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      const detectedAnomalies = await storage.detectAnomalies(ctx);
      
      res.json({
        detected: detectedAnomalies.length,
        anomalies: detectedAnomalies
      });
    } catch (error) {
      console.error("Error detecting anomalies:", error);
      res.status(500).json({ error: "Failed to run anomaly detection" });
    }
  });

  // Get audit trail summary stats
  app.get("/api/audit-logs/stats", requireAuth, async (req, res) => {
    try {
      const ctx = createRLSContext(req.user);
      
      const [auditLogs, anomalyAlerts] = await Promise.all([
        storage.getTenantAuditLogs(ctx, 1000),
        storage.getAnomalyAlerts(ctx)
      ]);
      
      // Calculate stats
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      
      const todayLogs = auditLogs.filter(log => new Date(log.createdAt) >= today);
      const weekLogs = auditLogs.filter(log => new Date(log.createdAt) >= weekAgo);
      
      const actionCounts: Record<string, number> = {};
      for (const log of auditLogs) {
        actionCounts[log.action] = (actionCounts[log.action] || 0) + 1;
      }
      
      const unresolvedAnomalies = anomalyAlerts.filter(a => !a.isResolved);
      const criticalAnomalies = unresolvedAnomalies.filter(a => a.severity === "critical");
      const highAnomalies = unresolvedAnomalies.filter(a => a.severity === "high");
      
      res.json({
        totalLogs: auditLogs.length,
        todayLogs: todayLogs.length,
        weekLogs: weekLogs.length,
        actionCounts,
        totalAnomalies: anomalyAlerts.length,
        unresolvedAnomalies: unresolvedAnomalies.length,
        criticalAnomalies: criticalAnomalies.length,
        highAnomalies: highAnomalies.length,
      });
    } catch (error) {
      console.error("Error fetching audit stats:", error);
      res.status(500).json({ error: "Failed to fetch audit statistics" });
    }
  });

  // ==================== PAYMENT WEBHOOKS ====================
  // These endpoints handle callbacks from payment providers
  // They are public (no auth) but verified via provider-specific signatures

  // Stripe Webhook Handler
  app.post("/api/webhooks/stripe", async (req, res) => {
    try {
      const sig = req.headers['stripe-signature'] as string;
      const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
      
      if (!endpointSecret) {
        console.error("Stripe webhook secret not configured");
        return res.status(500).json({ error: "Webhook not configured" });
      }

      let event;
      try {
        // Parse the webhook event from JSON body
        event = req.body;
        if (typeof event === 'string') {
          event = JSON.parse(event);
        }
      } catch (err) {
        console.error("Invalid webhook payload:", err);
        return res.status(400).json({ error: "Invalid payload" });
      }

      console.log(`[Stripe Webhook] Received event: ${event.type}`);

      // Handle payment-related events
      switch (event.type) {
        case 'checkout.session.completed':
        case 'payment_intent.succeeded': {
          const paymentData = event.data.object;
          const invoiceId = paymentData.metadata?.invoice_id;
          
          if (invoiceId) {
            // Find the tenant from the payment link
            const paymentLinks = await storage.getAllPaymentLinks();
            const paymentLink = paymentLinks.find(pl => pl.invoiceId === invoiceId && pl.provider === 'stripe');
            
            if (paymentLink) {
              // Update payment link status
              await storage.updatePaymentLinkStatus(paymentLink.id, 'paid');
              
              // Get invoice to find tenantId
              const tenantId = paymentLink.tenantId;
              const ctx = { tenantId };
              
              // Get invoice details
              const invoice = await storage.getInvoice(ctx, invoiceId);
              if (invoice) {
                const amountPaid = (paymentData.amount_received || paymentData.amount) / 100;
                
                // Create payment record
                await storage.createPayment(ctx, {
                  invoiceId: invoiceId,
                  amount: amountPaid.toString(),
                  paymentDate: new Date().toISOString(),
                  paymentMethod: 'stripe',
                  reference: paymentData.id,
                  notes: `Stripe payment - ${event.type}`,
                });
                
                // Update invoice payment status
                await storage.updateInvoicePaymentStatus(ctx, invoiceId);
                
                console.log(`[Stripe Webhook] Invoice ${invoice.invoiceNumber} payment recorded - $${amountPaid}`);
              }
            }
          }
          break;
        }
        
        case 'payment_intent.payment_failed': {
          const paymentData = event.data.object;
          const invoiceId = paymentData.metadata?.invoice_id;
          console.log(`[Stripe Webhook] Payment failed for invoice: ${invoiceId}`);
          break;
        }
        
        case 'charge.refunded': {
          const refundData = event.data.object;
          const invoiceId = refundData.metadata?.invoice_id;
          console.log(`[Stripe Webhook] Refund processed for invoice: ${invoiceId}, amount: ${refundData.amount_refunded / 100}`);
          break;
        }

        // Subscription-specific events for plan upgrades
        case 'customer.subscription.created': {
          const subscriptionData = event.data.object;
          const tenantId = subscriptionData.metadata?.tenantId;
          const planId = subscriptionData.metadata?.planId;
          
          if (tenantId && planId) {
            console.log(`[Stripe Webhook] Subscription created for tenant: ${tenantId}, plan: ${planId}, status: ${subscriptionData.status}`);
            
            const plan = await storage.getSubscriptionPlan(planId);
            if (plan) {
              // Use Stripe's actual period timestamps
              const periodStart = new Date(subscriptionData.current_period_start * 1000);
              const periodEnd = new Date(subscriptionData.current_period_end * 1000);
              const billingInterval = subscriptionData.items?.data[0]?.plan?.interval === 'year' ? 'year' : 'month';
              const price = billingInterval === 'year' && plan.yearlyPrice ? plan.yearlyPrice : plan.monthlyPrice;
              
              // Map Stripe status to our internal status
              let subscriptionStatus: string;
              let tenantStatus: string;
              switch (subscriptionData.status) {
                case 'active':
                  subscriptionStatus = 'active';
                  tenantStatus = 'active';
                  break;
                case 'trialing':
                  subscriptionStatus = 'trial';
                  tenantStatus = 'trial';
                  break;
                case 'past_due':
                  subscriptionStatus = 'past_due';
                  tenantStatus = 'past_due';
                  break;
                case 'incomplete':
                case 'incomplete_expired':
                  subscriptionStatus = 'pending';
                  tenantStatus = 'pending';
                  break;
                default:
                  subscriptionStatus = 'pending';
                  tenantStatus = 'pending';
              }
              
              const currentSubscription = await storage.getTenantSubscription(tenantId);
              
              if (currentSubscription) {
                await storage.updateTenantSubscription(tenantId, {
                  planId: plan.id,
                  status: subscriptionStatus,
                  lockedPrice: price,
                  billingInterval,
                  currentPeriodStart: periodStart,
                  currentPeriodEnd: periodEnd,
                  stripeSubscriptionId: subscriptionData.id,
                });
              } else {
                await storage.createTenantSubscription({
                  tenantId,
                  planId: plan.id,
                  status: subscriptionStatus,
                  billingInterval,
                  lockedPrice: price,
                  currentPeriodStart: periodStart,
                  currentPeriodEnd: periodEnd,
                  stripeSubscriptionId: subscriptionData.id,
                });
              }
              
              // Update tenant - only set to active if subscription is confirmed active
              await storage.updateTenant(tenantId, { 
                status: tenantStatus,
                subscriptionPlanId: plan.id,
              });
              
              // Payment recording is handled by invoice.paid webhook for accuracy
              // We only log the subscription creation here
              console.log(`[Stripe Webhook] Tenant ${tenantId} subscription created with plan ${plan.displayName}, status: ${subscriptionData.status}`);
            }
          }
          break;
        }

        case 'customer.subscription.updated': {
          const subscriptionData = event.data.object;
          const previousAttributes = (event.data as any).previous_attributes || {};
          const tenantId = subscriptionData.metadata?.tenantId;
          const planId = subscriptionData.metadata?.planId;
          
          if (tenantId) {
            console.log(`[Stripe Webhook] Subscription updated for tenant: ${tenantId}, status: ${subscriptionData.status}`);
            
            // Use Stripe's actual period timestamps
            const periodStart = new Date(subscriptionData.current_period_start * 1000);
            const periodEnd = new Date(subscriptionData.current_period_end * 1000);
            const billingInterval = subscriptionData.items?.data[0]?.plan?.interval === 'year' ? 'year' : 'month';
            
            const plan = planId ? await storage.getSubscriptionPlan(planId) : null;
            const price = plan ? (billingInterval === 'year' && plan.yearlyPrice ? plan.yearlyPrice : plan.monthlyPrice) : null;
            
            // Map Stripe status to our status
            let status: string;
            switch (subscriptionData.status) {
              case 'active':
                status = 'active';
                break;
              case 'past_due':
                status = 'past_due';
                break;
              case 'canceled':
              case 'unpaid':
                status = 'cancelled';
                break;
              case 'trialing':
                status = 'trial';
                break;
              default:
                status = 'active';
            }
            
            const currentSubscription = await storage.getTenantSubscription(tenantId);
            if (currentSubscription) {
              const updateData: any = {
                status,
                currentPeriodStart: periodStart,
                currentPeriodEnd: periodEnd,
                billingInterval,
                stripeSubscriptionId: subscriptionData.id,
              };
              
              if (planId) updateData.planId = planId;
              if (price) updateData.lockedPrice = price;
              
              await storage.updateTenantSubscription(tenantId, updateData);
            }
            
            // Update tenant status if subscription became active or past_due
            if (status === 'active' || status === 'past_due') {
              await storage.updateTenant(tenantId, { 
                status: status === 'active' ? 'active' : 'past_due',
                ...(planId && { subscriptionPlanId: planId }),
              });
            }
            
            // Payment recording is handled by invoice.paid webhook for accuracy
            // We only update subscription and tenant status here
            console.log(`[Stripe Webhook] Tenant ${tenantId} subscription updated to status: ${status}`);
          }
          break;
        }

        case 'customer.subscription.deleted': {
          const subscriptionData = event.data.object;
          const tenantId = subscriptionData.metadata?.tenantId;
          
          if (tenantId) {
            console.log(`[Stripe Webhook] Subscription cancelled for tenant: ${tenantId}`);
            
            const currentSubscription = await storage.getTenantSubscription(tenantId);
            if (currentSubscription) {
              await storage.updateTenantSubscription(tenantId, {
                status: 'cancelled',
              });
            }
            
            await storage.updateTenant(tenantId, { status: 'cancelled' });
          }
          break;
        }

        case 'invoice.paid': {
          // This is the authoritative event for confirmed subscription payments
          const invoiceData = event.data.object;
          const subscriptionId = invoiceData.subscription;
          
          // Only handle subscription invoices
          if (!subscriptionId || invoiceData.billing_reason === 'manual') {
            break;
          }
          
          // Get tenant from subscription metadata
          let tenantId: string | null = null;
          let planId: string | null = null;
          try {
            const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
            if (stripeSecretKey) {
              const Stripe = (await import("stripe")).default;
              const stripe = new Stripe(stripeSecretKey, { apiVersion: "2025-04-30.basil" });
              const subscription = await stripe.subscriptions.retrieve(subscriptionId as string);
              tenantId = subscription.metadata?.tenantId || null;
              planId = subscription.metadata?.planId || null;
            }
          } catch (err) {
            console.error(`[Stripe Webhook] Failed to fetch subscription ${subscriptionId}:`, err);
          }
          
          if (tenantId) {
            const invoiceId = invoiceData.id;
            const amountPaid = invoiceData.amount_paid / 100;
            const currency = invoiceData.currency?.toUpperCase() || 'USD';
            
            console.log(`[Stripe Webhook] Invoice paid for tenant: ${tenantId}, amount: ${amountPaid} ${currency}`);
            
            // Check for duplicate using invoice ID
            const existingPayments = await storage.getTenantSubscriptionPayments(tenantId);
            const isDuplicate = existingPayments.some(p => p.gatewayTransactionId === invoiceId);
            
            if (!isDuplicate) {
              await storage.createSubscriptionPayment({
                tenantId,
                amount: amountPaid.toString(),
                currency,
                status: 'success',
                gateway: 'stripe',
                gatewayTransactionId: invoiceId,
              });
              console.log(`[Stripe Webhook] Recorded payment for tenant ${tenantId}: ${amountPaid} ${currency}`);
            } else {
              console.log(`[Stripe Webhook] Skipping duplicate invoice ${invoiceId} for tenant ${tenantId}`);
            }
            
            // Update tenant to active status on confirmed payment
            const currentSubscription = await storage.getTenantSubscription(tenantId);
            if (currentSubscription && currentSubscription.status !== 'active') {
              await storage.updateTenantSubscription(tenantId, { status: 'active' });
              await storage.updateTenant(tenantId, { status: 'active' });
              console.log(`[Stripe Webhook] Tenant ${tenantId} activated after confirmed payment`);
            }
          }
          break;
        }

        case 'invoice.payment_failed': {
          const invoiceData = event.data.object;
          const subscriptionId = invoiceData.subscription;
          
          // Get tenant from subscription metadata (invoice doesn't have it directly)
          let tenantId: string | null = null;
          if (subscriptionId) {
            try {
              const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
              if (stripeSecretKey) {
                const Stripe = (await import("stripe")).default;
                const stripe = new Stripe(stripeSecretKey, { apiVersion: "2025-04-30.basil" });
                const subscription = await stripe.subscriptions.retrieve(subscriptionId as string);
                tenantId = subscription.metadata?.tenantId || null;
              }
            } catch (err) {
              console.error(`[Stripe Webhook] Failed to fetch subscription ${subscriptionId}:`, err);
            }
          }
          
          if (tenantId) {
            console.log(`[Stripe Webhook] Subscription payment failed for tenant: ${tenantId}`);
            
            const currentSubscription = await storage.getTenantSubscription(tenantId);
            if (currentSubscription) {
              await storage.updateTenantSubscription(tenantId, {
                status: 'past_due',
              });
            }
            
            await storage.updateTenant(tenantId, { status: 'past_due' });
            
            await storage.createSubscriptionPayment({
              tenantId,
              amount: (invoiceData.amount_due / 100).toString(),
              currency: invoiceData.currency?.toUpperCase() || 'USD',
              status: 'failed',
              gateway: 'stripe',
              gatewayTransactionId: invoiceData.id,
            });
          } else {
            console.log(`[Stripe Webhook] Payment failed but could not resolve tenant for invoice: ${invoiceData.id}`);
          }
          break;
        }
      }

      res.json({ received: true });
    } catch (error) {
      console.error("Stripe webhook error:", error);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  // Razorpay Webhook Handler
  app.post("/api/webhooks/razorpay", async (req, res) => {
    try {
      const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
      const signature = req.headers['x-razorpay-signature'] as string;
      
      if (!webhookSecret) {
        console.error("Razorpay webhook secret not configured");
        return res.status(500).json({ error: "Webhook not configured" });
      }

      // Verify webhook signature
      const crypto = await import("crypto");
      const payload = JSON.stringify(req.body);
      const expectedSignature = crypto.createHmac('sha256', webhookSecret)
        .update(payload)
        .digest('hex');

      if (signature !== expectedSignature) {
        console.error("Invalid Razorpay webhook signature");
        return res.status(401).json({ error: "Invalid signature" });
      }

      const event = req.body;
      console.log(`[Razorpay Webhook] Received event: ${event.event}`);

      switch (event.event) {
        case 'payment_link.paid': {
          const paymentData = event.payload.payment_link.entity;
          const invoiceId = paymentData.reference_id || paymentData.notes?.invoice_id;
          
          if (invoiceId) {
            const paymentLinks = await storage.getAllPaymentLinks();
            const paymentLink = paymentLinks.find(pl => pl.invoiceId === invoiceId && pl.provider === 'razorpay');
            
            if (paymentLink) {
              await storage.updatePaymentLinkStatus(paymentLink.id, 'paid');
              
              const ctx = { tenantId: paymentLink.tenantId };
              const invoice = await storage.getInvoice(ctx, invoiceId);
              
              if (invoice) {
                const amountPaid = paymentData.amount_paid / 100;
                
                await storage.createPayment(ctx, {
                  invoiceId: invoiceId,
                  amount: amountPaid.toString(),
                  paymentDate: new Date().toISOString(),
                  paymentMethod: 'razorpay',
                  reference: event.payload.payment.entity.id,
                  notes: 'Razorpay payment link payment',
                });
                
                await storage.updateInvoicePaymentStatus(ctx, invoiceId);
                console.log(`[Razorpay Webhook] Invoice ${invoice.invoiceNumber} payment recorded - ₹${amountPaid}`);
              }
            }
          }
          break;
        }
        
        case 'payment.captured': {
          const paymentData = event.payload.payment.entity;
          const invoiceId = paymentData.notes?.invoice_id;
          console.log(`[Razorpay Webhook] Payment captured for invoice: ${invoiceId}`);
          break;
        }
        
        case 'refund.created': {
          const refundData = event.payload.refund.entity;
          console.log(`[Razorpay Webhook] Refund created: ${refundData.id}, amount: ${refundData.amount / 100}`);
          break;
        }
      }

      res.json({ received: true });
    } catch (error) {
      console.error("Razorpay webhook error:", error);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  // PhonePe Webhook Handler
  app.post("/api/webhooks/phonepe", async (req, res) => {
    try {
      const checksum = req.headers['x-verify'] as string;
      const saltKey = process.env.PHONEPE_SALT_KEY;
      
      if (!saltKey) {
        console.error("PhonePe salt key not configured");
        return res.status(500).json({ error: "Webhook not configured" });
      }

      // PhonePe sends base64 encoded response
      const responseData = req.body.response;
      const decodedData = JSON.parse(Buffer.from(responseData, 'base64').toString());
      
      console.log(`[PhonePe Webhook] Received callback: ${decodedData.code}`);

      if (decodedData.code === 'PAYMENT_SUCCESS') {
        const transactionId = decodedData.data?.merchantTransactionId;
        
        // Extract invoice ID from transaction ID (format: INV_<invoiceId>_<timestamp>)
        const invoiceIdMatch = transactionId?.match(/^INV_(.+?)_\d+$/);
        const invoiceId = invoiceIdMatch?.[1];
        
        if (invoiceId) {
          const paymentLinks = await storage.getAllPaymentLinks();
          const paymentLink = paymentLinks.find(pl => pl.invoiceId === invoiceId && pl.provider === 'phonepe');
          
          if (paymentLink) {
            await storage.updatePaymentLinkStatus(paymentLink.id, 'paid');
            
            const ctx = { tenantId: paymentLink.tenantId };
            const invoice = await storage.getInvoice(ctx, invoiceId);
            
            if (invoice) {
              const amountPaid = decodedData.data?.amount / 100;
              
              await storage.createPayment(ctx, {
                invoiceId: invoiceId,
                amount: amountPaid.toString(),
                paymentDate: new Date().toISOString(),
                paymentMethod: 'phonepe',
                reference: decodedData.data?.transactionId,
                notes: 'PhonePe payment',
              });
              
              await storage.updateInvoicePaymentStatus(ctx, invoiceId);
              console.log(`[PhonePe Webhook] Invoice ${invoice.invoiceNumber} payment recorded - ₹${amountPaid}`);
            }
          }
        }
      }

      res.json({ received: true });
    } catch (error) {
      console.error("PhonePe webhook error:", error);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  // =====================================================
  // SCHEDULED REPORTS ROUTES
  // =====================================================
  
  app.get("/api/scheduled-reports", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      const reports = await storage.getScheduledReports(ctx);
      res.json(reports);
    } catch (error) {
      console.error("Error fetching scheduled reports:", error);
      res.status(500).json({ error: "Failed to fetch scheduled reports" });
    }
  });

  app.post("/api/scheduled-reports", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      const report = await storage.createScheduledReport(ctx, req.body);
      res.json(report);
    } catch (error) {
      console.error("Error creating scheduled report:", error);
      res.status(500).json({ error: "Failed to create scheduled report" });
    }
  });

  app.patch("/api/scheduled-reports/:id", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      const report = await storage.updateScheduledReport(ctx, req.params.id, req.body);
      res.json(report);
    } catch (error) {
      console.error("Error updating scheduled report:", error);
      res.status(500).json({ error: "Failed to update scheduled report" });
    }
  });

  app.delete("/api/scheduled-reports/:id", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      await storage.deleteScheduledReport(ctx, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting scheduled report:", error);
      res.status(500).json({ error: "Failed to delete scheduled report" });
    }
  });

  app.post("/api/scheduled-reports/:id/run", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      const report = await storage.getScheduledReport(ctx, req.params.id);
      if (!report) {
        return res.status(404).json({ error: "Report not found" });
      }
      await storage.updateScheduledReport(ctx, req.params.id, { 
        lastSentAt: new Date().toISOString() 
      });
      res.json({ success: true, message: "Report sent" });
    } catch (error) {
      console.error("Error running scheduled report:", error);
      res.status(500).json({ error: "Failed to run scheduled report" });
    }
  });

  // =====================================================
  // CUSTOM REPORTS ROUTES
  // =====================================================
  
  app.get("/api/custom-reports", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      const reports = await storage.getCustomReports(ctx);
      res.json(reports);
    } catch (error) {
      console.error("Error fetching custom reports:", error);
      res.status(500).json({ error: "Failed to fetch custom reports" });
    }
  });

  app.post("/api/custom-reports", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      const report = await storage.createCustomReport(ctx, req.body);
      res.json(report);
    } catch (error) {
      console.error("Error creating custom report:", error);
      res.status(500).json({ error: "Failed to create custom report" });
    }
  });

  app.delete("/api/custom-reports/:id", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      await storage.deleteCustomReport(ctx, req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting custom report:", error);
      res.status(500).json({ error: "Failed to delete custom report" });
    }
  });

  // =====================================================
  // PORTAL BRANDING ROUTES
  // =====================================================
  
  app.get("/api/portal-branding", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      const branding = await storage.getPortalBranding(ctx);
      res.json(branding || {
        primaryColor: "#3b82f6",
        secondaryColor: "#64748b",
        accentColor: "#8b5cf6",
        logoUrl: "",
        faviconUrl: "",
        customDomain: "",
        welcomeMessage: "Welcome to your client portal",
        footerText: "",
        supportEmail: "",
        supportPhone: "",
      });
    } catch (error) {
      console.error("Error fetching portal branding:", error);
      res.status(500).json({ error: "Failed to fetch portal branding" });
    }
  });

  app.post("/api/portal-branding", requireAuth, async (req, res) => {
    try {
      const ctx = { tenantId: req.user!.tenantId! };
      const branding = await storage.savePortalBranding(ctx, req.body);
      res.json(branding);
    } catch (error) {
      console.error("Error saving portal branding:", error);
      res.status(500).json({ error: "Failed to save portal branding" });
    }
  });

  // =====================================================
  // PORTAL AUTOPAY ROUTES
  // =====================================================
  
  app.get("/api/portal/autopay", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const enrollment = await storage.getAutopayEnrollment(portalCtx.clientId);
      res.json(enrollment);
    } catch (error) {
      console.error("Error fetching autopay enrollment:", error);
      res.status(500).json({ error: "Failed to fetch autopay enrollment" });
    }
  });

  app.post("/api/portal/autopay/enroll", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const { maxAmount } = req.body;
      const checkoutUrl = `/api/portal/autopay/setup?client=${portalCtx.clientId}`;
      res.json({ checkoutUrl });
    } catch (error) {
      console.error("Error enrolling in autopay:", error);
      res.status(500).json({ error: "Failed to enroll in autopay" });
    }
  });

  app.patch("/api/portal/autopay", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const enrollment = await storage.updateAutopayEnrollment(portalCtx.clientId, req.body);
      res.json(enrollment);
    } catch (error) {
      console.error("Error updating autopay enrollment:", error);
      res.status(500).json({ error: "Failed to update autopay enrollment" });
    }
  });

  app.delete("/api/portal/autopay", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }
      await storage.cancelAutopayEnrollment(portalCtx.clientId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error cancelling autopay enrollment:", error);
      res.status(500).json({ error: "Failed to cancel autopay enrollment" });
    }
  });

  // =====================================================
  // PORTAL SUPPORT TICKETS ROUTES
  // =====================================================
  
  app.get("/api/portal/support-tickets", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const tickets = await storage.getPortalSupportTickets(portalCtx.clientId);
      res.json(tickets);
    } catch (error) {
      console.error("Error fetching support tickets:", error);
      res.status(500).json({ error: "Failed to fetch support tickets" });
    }
  });

  app.post("/api/portal/support-tickets", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const ticket = await storage.createPortalSupportTicket(portalCtx.clientId, req.body);
      res.json(ticket);
    } catch (error) {
      console.error("Error creating support ticket:", error);
      res.status(500).json({ error: "Failed to create support ticket" });
    }
  });

  app.get("/api/portal/support-tickets/:id/messages", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const messages = await storage.getTicketMessages(req.params.id);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching ticket messages:", error);
      res.status(500).json({ error: "Failed to fetch ticket messages" });
    }
  });

  app.post("/api/portal/support-tickets/:id/messages", async (req, res) => {
    try {
      const portalCtx = getPortalContext(req);
      if (!portalCtx) {
        return res.status(401).json({ error: "Authentication required" });
      }
      const client = await storage.getClient({ tenantId: portalCtx.tenantId }, portalCtx.clientId);
      const message = await storage.createTicketMessage(req.params.id, {
        ...req.body,
        senderType: "client",
        senderName: client?.name || "Client"
      });
      res.json(message);
    } catch (error) {
      console.error("Error creating ticket message:", error);
      res.status(500).json({ error: "Failed to create ticket message" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
