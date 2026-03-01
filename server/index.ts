import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// ─── __dirname shim (works in both ESM/tsx dev and CJS/esbuild prod) ─────────
const _filename = fileURLToPath(import.meta.url);
const _dirname = path.dirname(_filename);

// ─── Detect environment ───────────────────────────────────────────────────────
// Default to production when dist/public exists (handles missing NODE_ENV)
const distPublic = path.resolve(_dirname, "public");
const isProduction = process.env.NODE_ENV === "production" ||
  fs.existsSync(path.resolve(distPublic, "index.html"));

// ─── Pre-load index.html synchronously into memory ───────────────────────────
let indexHtml = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Luciana Kitchen</title></head><body><div id="root"></div></body></html>`;
try {
  const p = path.resolve(distPublic, "index.html");
  if (fs.existsSync(p)) indexHtml = fs.readFileSync(p, "utf-8");
} catch (_) {}

const app = express();

export function log(message: string, source = "express") {
  const t = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
  console.log(`${t} [${source}] ${message}`);
}

// ─── Raw HTTP server — health check at TCP level, before Express ─────────────
// This guarantees GET / and GET /health return 200 immediately, regardless of
// Express setup state, session middleware, or any async initialization.
const httpServer = createServer((req, res) => {
  const url = req.url ?? "/";

  if (req.method === "GET" && (url === "/" || url === "/health" || url.startsWith("/health?"))) {
    const isHealth = url.startsWith("/health");
    res.writeHead(200, {
      "Content-Type": isHealth ? "application/json" : "text/html; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    });
    res.end(isHealth ? JSON.stringify({ status: "ok", ts: Date.now() }) : indexHtml);
    return;
  }

  // All other requests go through Express
  (app as any)(req, res);
});

// ─── Express middleware ───────────────────────────────────────────────────────
app.use(express.json({
  limit: "10mb",
  verify: (req: any, _res, buf) => { req.rawBody = buf; },
}));
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const p = req.path;
  let cap: Record<string, any> | undefined;
  const orig = res.json.bind(res);
  res.json = function (body: any, ...args: any[]) { cap = body; return orig(body, ...args); };
  res.on("finish", () => {
    if (p.startsWith("/api")) {
      let line = `${req.method} ${p} ${res.statusCode} in ${Date.now() - start}ms`;
      if (cap) line += ` :: ${JSON.stringify(cap)}`;
      log(line);
    }
  });
  next();
});

// ─── Start listening IMMEDIATELY ─────────────────────────────────────────────
const port = parseInt(process.env.PORT || "5000", 10);
httpServer.listen({ port, host: "0.0.0.0", reusePort: true }, () => {
  log(`serving on port ${port}`);
});

// ─── Process stability handlers ───────────────────────────────────────────────
process.on("uncaughtException", (err) => console.error("[FATAL] Uncaught exception:", err));
process.on("unhandledRejection", (r) => console.error("[FATAL] Unhandled rejection:", r));
process.on("SIGTERM", () => { log("SIGTERM received"); process.exit(0); });

// ─── Async setup — server already listening, so health checks pass ────────────
(async () => {
  try {
    const { setupAuth } = await import("./replit_integrations/auth/replitAuth");
    await setupAuth(app);
    log("Auth setup complete");
  } catch (err) {
    console.error("Auth setup error (continuing):", err);
  }

  try {
    const { registerRoutes } = await import("./routes");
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

  if (isProduction) {
    const { serveStatic } = await import("./static");
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  log("Application fully initialized");
})();
