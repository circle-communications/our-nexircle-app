import express, { type Request, Response, NextFunction } from "express";
import cookieParser from "cookie-parser";
import session from "express-session";
import passport from "passport";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { setupPassport } from "./passport";
import { trialMonitor } from "./services/trial-monitor";
import { subscriptionMonitor } from "./services/subscription-monitor";
import { scheduledEmailProcessor } from "./services/scheduledEmailProcessor";
import { estimateExpiryMonitor } from "./services/estimate-expiry-monitor";
import { startRecurringExpenseProcessor } from "./services/recurring-expense-processor";
import { startRecurringInvoiceProcessor } from "./services/recurring-invoice-processor";

const app = express();

// Trust proxy - required for cookies to work in Replit/cloud environments
app.set('trust proxy', 1);

// Setup session for passport
app.use(session({
  secret: process.env.SESSION_SECRET || 'supersecretkey',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  },
}));

// Initialize passport
app.use(passport.initialize());
app.use(passport.session());

// Setup passport strategies
setupPassport();

declare module 'http' {
  interface IncomingMessage {
    rawBody: unknown
  }
}
app.use(express.json({
  verify: (req, _res, buf) => {
    req.rawBody = buf;
  }
}));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Start background job for trial period monitoring
  trialMonitor.start();
  log("✅ Trial monitoring service started");

  // Start subscription expiry monitoring
  subscriptionMonitor.start();
  log("✅ Subscription monitoring service started");

  // Start scheduled email processor
  scheduledEmailProcessor.start();
  log("✅ Scheduled email processor started");

  // Start estimate expiry monitor
  estimateExpiryMonitor.start();
  log("✅ Estimate expiry monitor started");

  // Start recurring expense processor
  startRecurringExpenseProcessor();
  log("✅ Recurring expense processor started");

  // Start recurring invoice processor
  startRecurringInvoiceProcessor();
  log("✅ Recurring invoice processor started");

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
