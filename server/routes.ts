import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertClientSchema, insertItemSchema, insertInvoiceSchema, insertEstimateSchema, insertPaymentSchema, insertExpenseSchema, insertDeliveryNoteSchema, insertDeliveryNoteItemSchema } from "@shared/schema";
import { z } from "zod";
import { createEmailProvider, generateInvoiceEmailTemplate, generateEstimateEmailTemplate } from "./services/email";

async function getEnabledEmailIntegrations() {
  const providers = ["sendgrid", "resend"];
  const integrations = [];
  for (const provider of providers) {
    const integration = await storage.getIntegrationByProvider(provider);
    if (integration && integration.isEnabled && integration.config) {
      integrations.push(integration);
    }
  }
  return integrations;
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  app.get("/api/users", async (req, res) => {
    try {
      const users = await storage.getAllUsers();
      // Don't send password hashes to frontend
      const sanitizedUsers = users.map(({ password, ...user }) => user);
      res.json(sanitizedUsers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.get("/api/clients", async (req, res) => {
    try {
      const clients = await storage.getAllClients();
      res.json(clients);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  app.get("/api/clients/:id", async (req, res) => {
    try {
      const client = await storage.getClient(req.params.id);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch client" });
    }
  });

  app.post("/api/clients", async (req, res) => {
    try {
      const validatedData = insertClientSchema.parse(req.body);
      const client = await storage.createClient(validatedData);
      res.status(201).json(client);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create client" });
    }
  });

  app.put("/api/clients/:id", async (req, res) => {
    try {
      const validatedData = insertClientSchema.partial().parse(req.body);
      const client = await storage.updateClient(req.params.id, validatedData);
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

  app.delete("/api/clients/:id", async (req, res) => {
    try {
      const success = await storage.deleteClient(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete client" });
    }
  });

  app.get("/api/items", async (req, res) => {
    try {
      const items = await storage.getAllItems();
      res.json(items);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch items" });
    }
  });

  app.get("/api/items/:id", async (req, res) => {
    try {
      const item = await storage.getItem(req.params.id);
      if (!item) {
        return res.status(404).json({ error: "Item not found" });
      }
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch item" });
    }
  });

  app.post("/api/items", async (req, res) => {
    try {
      const validatedData = insertItemSchema.parse(req.body);
      const item = await storage.createItem(validatedData);
      res.status(201).json(item);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create item" });
    }
  });

  app.put("/api/items/:id", async (req, res) => {
    try {
      const validatedData = insertItemSchema.partial().parse(req.body);
      const item = await storage.updateItem(req.params.id, validatedData);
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

  app.delete("/api/items/:id", async (req, res) => {
    try {
      const success = await storage.deleteItem(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Item not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete item" });
    }
  });

  app.get("/api/invoices", async (req, res) => {
    try {
      const invoices = await storage.getAllInvoices();
      res.json(invoices);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoices" });
    }
  });

  app.get("/api/invoices/stats", async (req, res) => {
    try {
      const stats = await storage.getInvoiceStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoice stats" });
    }
  });

  app.get("/api/invoices/:id", async (req, res) => {
    try {
      const invoiceWithItems = await storage.getInvoiceWithItems(req.params.id);
      if (!invoiceWithItems) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      res.json(invoiceWithItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoice" });
    }
  });

  app.post("/api/invoices", async (req, res) => {
    try {
      const { items, ...invoiceData } = req.body;
      const validatedInvoice = insertInvoiceSchema.parse(invoiceData);
      
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Invoice must have at least one item" });
      }

      const invoice = await storage.createInvoice(validatedInvoice, items);
      
      // Send automated email if email integration is enabled
      try {
        const client = await storage.getClient(invoice.clientId);
        if (client && client.email) {
          const emailIntegrations = await getEnabledEmailIntegrations();
          const enrichedInvoice = { ...invoice, clientName: client.name };
          const template = generateInvoiceEmailTemplate(enrichedInvoice, client, "created");
          
          let emailSent = false;
          for (const emailIntegration of emailIntegrations) {
            try {
              const emailProvider = createEmailProvider(emailIntegration.provider, emailIntegration.config);
              const result = await emailProvider.sendTemplate(client.email, template);
              
              await storage.logIntegrationEvent({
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
              await storage.logIntegrationEvent({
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

  app.put("/api/invoices/:id", async (req, res) => {
    try {
      const validatedData = insertInvoiceSchema.partial().parse(req.body);
      const invoice = await storage.updateInvoice(req.params.id, validatedData);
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

  app.delete("/api/invoices/:id", async (req, res) => {
    try {
      const success = await storage.deleteInvoice(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete invoice" });
    }
  });

  app.get("/api/estimates", async (req, res) => {
    try {
      const estimates = await storage.getAllEstimates();
      res.json(estimates);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch estimates" });
    }
  });

  app.get("/api/estimates/:id", async (req, res) => {
    try {
      const estimateWithItems = await storage.getEstimateWithItems(req.params.id);
      if (!estimateWithItems) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      res.json(estimateWithItems);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch estimate" });
    }
  });

  app.post("/api/estimates", async (req, res) => {
    try {
      const { items, ...estimateData } = req.body;
      const validatedEstimate = insertEstimateSchema.parse(estimateData);
      
      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "Estimate must have at least one item" });
      }

      const estimate = await storage.createEstimate(validatedEstimate, items);
      
      // Send automated email if email integration is enabled
      try {
        const client = await storage.getClient(estimate.clientId);
        if (client && client.email) {
          const emailIntegrations = await getEnabledEmailIntegrations();
          const enrichedEstimate = { ...estimate, clientName: client.name };
          const template = generateEstimateEmailTemplate(enrichedEstimate, client);
          
          let emailSent = false;
          for (const emailIntegration of emailIntegrations) {
            try {
              const emailProvider = createEmailProvider(emailIntegration.provider, emailIntegration.config);
              const result = await emailProvider.sendTemplate(client.email, template);
              
              await storage.logIntegrationEvent({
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
              await storage.logIntegrationEvent({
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

  app.put("/api/estimates/:id", async (req, res) => {
    try {
      const validatedData = insertEstimateSchema.partial().parse(req.body);
      const estimate = await storage.updateEstimate(req.params.id, validatedData);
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

  app.delete("/api/estimates/:id", async (req, res) => {
    try {
      const success = await storage.deleteEstimate(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Estimate not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete estimate" });
    }
  });

  app.post("/api/estimates/:id/convert", async (req, res) => {
    try {
      const { invoiceData, invoiceItems } = req.body;
      const validatedInvoice = insertInvoiceSchema.parse(invoiceData);
      
      if (!invoiceItems || !Array.isArray(invoiceItems) || invoiceItems.length === 0) {
        return res.status(400).json({ error: "Invoice must have at least one item" });
      }

      const invoice = await storage.convertEstimateToInvoice(req.params.id, validatedInvoice, invoiceItems);
      res.status(201).json(invoice);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to convert estimate to invoice" });
    }
  });

  app.get("/api/payments", async (req, res) => {
    try {
      const payments = await storage.getAllPayments();
      res.json(payments);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  app.get("/api/invoices/:id/payments", async (req, res) => {
    try {
      const payments = await storage.getPaymentsByInvoice(req.params.id);
      res.json(payments);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  app.post("/api/payments", async (req, res) => {
    try {
      const validatedData = insertPaymentSchema.parse(req.body);
      const payment = await storage.createPayment(validatedData);
      res.status(201).json(payment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create payment" });
    }
  });

  app.delete("/api/payments/:id", async (req, res) => {
    try {
      const success = await storage.deletePayment(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Payment not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete payment" });
    }
  });

  app.get("/api/expenses", async (req, res) => {
    try {
      const expenses = await storage.getAllExpenses();
      res.json(expenses);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expenses" });
    }
  });

  app.get("/api/expenses/stats", async (req, res) => {
    try {
      const stats = await storage.getExpenseStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expense stats" });
    }
  });

  app.get("/api/expenses/:id", async (req, res) => {
    try {
      const expense = await storage.getExpense(req.params.id);
      if (!expense) {
        return res.status(404).json({ error: "Expense not found" });
      }
      res.json(expense);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch expense" });
    }
  });

  app.post("/api/expenses", async (req, res) => {
    try {
      const validatedData = insertExpenseSchema.parse(req.body);
      const expense = await storage.createExpense(validatedData);
      res.status(201).json(expense);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create expense" });
    }
  });

  app.put("/api/expenses/:id", async (req, res) => {
    try {
      const validatedData = insertExpenseSchema.partial().parse(req.body);
      const expense = await storage.updateExpense(req.params.id, validatedData);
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

  app.delete("/api/expenses/:id", async (req, res) => {
    try {
      const success = await storage.deleteExpense(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Expense not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete expense" });
    }
  });

  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const [invoiceStats, expenseStats] = await Promise.all([
        storage.getInvoiceStats(),
        storage.getExpenseStats()
      ]);

      res.json({
        invoices: invoiceStats,
        expenses: expenseStats
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/reports/analytics", async (req, res) => {
    try {
      const [invoiceStats, expenseStats, revenueByClient, expensesByCategory] = await Promise.all([
        storage.getInvoiceStats(),
        storage.getExpenseStats(),
        storage.getRevenueByClient(),
        storage.getExpensesByCategory()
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

  app.get("/api/recurring-invoices", async (req, res) => {
    try {
      const recurringInvoices = await storage.getAllRecurringInvoices();
      res.json(recurringInvoices);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recurring invoices" });
    }
  });

  app.get("/api/recurring-invoices/:id", async (req, res) => {
    try {
      const recurringInvoice = await storage.getRecurringInvoice(req.params.id);
      if (!recurringInvoice) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      res.json(recurringInvoice);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recurring invoice" });
    }
  });

  app.get("/api/delivery-notes", async (req, res) => {
    try {
      const deliveryNotes = await storage.getAllDeliveryNotes();
      res.json(deliveryNotes);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery notes" });
    }
  });

  app.get("/api/delivery-notes/:id", async (req, res) => {
    try {
      const result = await storage.getDeliveryNoteWithItems(req.params.id);
      if (!result) {
        return res.status(404).json({ error: "Delivery note not found" });
      }
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery note" });
    }
  });

  app.post("/api/delivery-notes", async (req, res) => {
    try {
      const { items, ...deliveryNoteData } = req.body;
      
      if (!items || items.length === 0) {
        return res.status(400).json({ error: "At least one item is required" });
      }

      const validatedDeliveryNote = insertDeliveryNoteSchema.parse(deliveryNoteData);
      const validatedItems = items.map((item: any) => 
        insertDeliveryNoteItemSchema.parse(item)
      );

      const deliveryNote = await storage.createDeliveryNote(validatedDeliveryNote, validatedItems);
      res.status(201).json(deliveryNote);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create delivery note" });
    }
  });

  app.put("/api/delivery-notes/:id", async (req, res) => {
    try {
      const validatedData = insertDeliveryNoteSchema.partial().parse(req.body);
      const deliveryNote = await storage.updateDeliveryNote(req.params.id, validatedData);
      if (!deliveryNote) {
        return res.status(404).json({ error: "Delivery note not found" });
      }
      res.json(deliveryNote);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update delivery note" });
    }
  });

  app.delete("/api/delivery-notes/:id", async (req, res) => {
    try {
      const success = await storage.deleteDeliveryNote(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Delivery note not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete delivery note" });
    }
  });

  // Delivery Proofs
  app.post("/api/delivery-notes/:id/proof", async (req, res) => {
    try {
      const { insertDeliveryProofSchema } = await import("@shared/schema");
      const proofData = {
        ...req.body,
        deliveryNoteId: req.params.id
      };
      const validatedProof = insertDeliveryProofSchema.parse(proofData);
      const proof = await storage.createDeliveryProof(validatedProof);
      res.status(201).json(proof);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create delivery proof" });
    }
  });

  app.get("/api/delivery-notes/:id/proofs", async (req, res) => {
    try {
      const proofs = await storage.getDeliveryProofs(req.params.id);
      res.json(proofs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery proofs" });
    }
  });

  app.post("/api/delivery-notes/:id/proof", async (req, res) => {
    try {
      const { proofType, signature, photoData, remarks, gpsLat, gpsLng } = req.body;
      
      let fileUrl = null;
      
      // Handle signature (base64 data URL)
      if (proofType === "signature" && signature) {
        fileUrl = signature; // Store base64 signature data
      }
      
      // Handle photo (base64 data URL)
      // In production, you'd upload to cloud storage (S3, Cloudinary, etc.) and store the URL
      // For now, we store the base64 data URL directly
      if (proofType === "photo" && photoData) {
        fileUrl = photoData; // Store base64 photo data
      }

      const proof = await storage.createDeliveryProof({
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
  app.post("/api/delivery-notes/:id/event", async (req, res) => {
    try {
      const { insertDeliveryEventSchema } = await import("@shared/schema");
      const eventData = {
        ...req.body,
        deliveryNoteId: req.params.id
      };
      const validatedEvent = insertDeliveryEventSchema.parse(eventData);
      const event = await storage.createDeliveryEvent(validatedEvent);
      res.status(201).json(event);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Validation failed", details: error.errors });
      }
      res.status(500).json({ error: "Failed to create delivery event" });
    }
  });

  app.get("/api/delivery-notes/:id/events", async (req, res) => {
    try {
      const events = await storage.getDeliveryEventTimeline(req.params.id);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch delivery events" });
    }
  });

  // Delivery QR Codes
  app.post("/api/delivery-notes/:id/qr", async (req, res) => {
    try {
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

      const qrCode = await storage.createDeliveryQrCode({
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

  app.get("/api/delivery-notes/:id/qr", async (req, res) => {
    try {
      const qrCode = await storage.getDeliveryQrCode(req.params.id);
      if (!qrCode) {
        return res.status(404).json({ error: "QR code not found" });
      }
      res.json(qrCode);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch QR code" });
    }
  });

  // Public tracking endpoint (no auth required)
  app.get("/api/track/:token", async (req, res) => {
    try {
      const deliveryNote = await storage.getDeliveryNoteByQrToken(req.params.token);
      if (!deliveryNote) {
        return res.status(404).json({ error: "Delivery not found or tracking link expired" });
      }

      const events = await storage.getDeliveryEventTimeline(deliveryNote.id);
      
      res.json({
        deliveryNote,
        events
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tracking information" });
    }
  });

  app.get("/api/integrations", async (req, res) => {
    try {
      const integrations = await storage.getAllIntegrations();
      res.json(integrations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch integrations" });
    }
  });

  app.get("/api/integrations/:id", async (req, res) => {
    try {
      const integration = await storage.getIntegration(req.params.id);
      if (!integration) {
        return res.status(404).json({ error: "Integration not found" });
      }
      res.json(integration);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch integration" });
    }
  });

  app.post("/api/integrations", async (req, res) => {
    try {
      const integration = await storage.createIntegration(req.body);
      res.status(201).json(integration);
    } catch (error) {
      res.status(500).json({ error: "Failed to create integration" });
    }
  });

  app.put("/api/integrations/:id", async (req, res) => {
    try {
      const integration = await storage.updateIntegration(req.params.id, req.body);
      if (!integration) {
        return res.status(404).json({ error: "Integration not found" });
      }
      res.json(integration);
    } catch (error) {
      res.status(500).json({ error: "Failed to update integration" });
    }
  });

  app.delete("/api/integrations/:id", async (req, res) => {
    try {
      const success = await storage.deleteIntegration(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Integration not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete integration" });
    }
  });

  app.get("/api/integrations/:id/events", async (req, res) => {
    try {
      const events = await storage.getIntegrationEvents(req.params.id);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch integration events" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
