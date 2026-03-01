import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { setupAuth } from "./replit_integrations/auth/replitAuth";
import path from "path";
import fs from "fs";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    limit: "10mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const p = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (p.startsWith("/api")) {
      let logLine = `${req.method} ${p} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }
      log(logLine);
    }
  });

  next();
});

// ─── Pre-load index.html into memory synchronously ───────────────────────────
// This guarantees GET / responds instantly with no async I/O, passing
// health checks even before the async setup (auth, routes) completes.
let indexHtml = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Luciana Kitchen</title></head><body><div id="root"></div></body></html>`;

if (process.env.NODE_ENV === "production") {
  const distPath = path.resolve(__dirname, "public");
  const indexPath = path.resolve(distPath, "index.html");
  try {
    indexHtml = fs.readFileSync(indexPath, "utf-8");
    log(`index.html loaded (${indexHtml.length} bytes)`);
  } catch (err) {
    log(`Warning: index.html not found at ${indexPath}, using fallback`);
  }
}

// ─── Health & root routes — registered before listen so they're first in stack ─
app.get("/health", (_req, res) => res.status(200).json({ status: "ok", ts: Date.now() }));

// Serve index.html from memory — no disk I/O, no middleware delay
app.get("/", (_req, res) => {
  res.status(200).type("text/html").send(indexHtml);
});

// ─── Start listening immediately ──────────────────────────────────────────────
const port = parseInt(process.env.PORT || "5000", 10);
httpServer.listen({ port, host: "0.0.0.0", reusePort: true }, () => {
  log(`serving on port ${port}`);
});

// ─── Crash diagnostics ────────────────────────────────────────────────────────
process.on("uncaughtException", (err) => {
  console.error("[FATAL] Uncaught exception:", err);
});
process.on("unhandledRejection", (reason) => {
  console.error("[FATAL] Unhandled rejection:", reason);
});
process.on("SIGTERM", () => {
  log("SIGTERM received — shutting down");
  process.exit(0);
});

// ─── Async setup (no process.exit — server stays alive even on errors) ────────
(async () => {
  try {
    await setupAuth(app);
    log("Auth setup complete");
  } catch (err) {
    console.error("Auth setup error (continuing):", err);
  }

  try {
    await registerRoutes(httpServer, app);
    log("Routes registered");
  } catch (err) {
    console.error("Route setup error:", err);
  }

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    console.error("Internal Server Error:", err);
    if (res.headersSent) return next(err);
    return res.status(status).json({ message });
  });

  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
    // Refresh index.html from disk after static is set up (same file, ensures consistency)
    try {
      const distPath = path.resolve(__dirname, "public");
      indexHtml = fs.readFileSync(path.resolve(distPath, "index.html"), "utf-8");
    } catch (_) {}
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  log("Application fully initialized");
})();
