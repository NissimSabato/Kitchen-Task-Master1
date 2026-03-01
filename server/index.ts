import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import path from "path";
import fs from "fs";

const distPublic = path.join(process.cwd(), "dist", "public");
const isProduction = process.env.NODE_ENV === "production";

let indexHtml = `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Luciana Kitchen</title></head><body><div id="root"></div></body></html>`;
try {
  const p = path.join(distPublic, "index.html");
  if (fs.existsSync(p)) indexHtml = fs.readFileSync(p, "utf-8");
} catch (_) {}

const app = express();

export function log(message: string, source = "express") {
  const t = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
  console.log(`${t} [${source}] ${message}`);
}

// ─── Health check routes FIRST — before any middleware or auth ────────────────
// Must be registered before setupAuth() which may add session/passport
// middleware that could intercept these routes.
app.get("/health", (_req, res) => res.status(200).json({ status: "ok", ts: Date.now() }));
app.get("/ping",   (_req, res) => res.status(200).json({ status: "ok", ts: Date.now() }));
// In production: serve built index.html immediately for fast health check
// In development: let Vite middleware handle "/" so it serves the live dev HTML
if (isProduction) {
  app.get("/", (_req, res) => res.status(200).send(indexHtml));
}

// ─── HTTP Server ──────────────────────────────────────────────────────────────
// startup.cjs pre-starts the server (< 100ms) so health checks always pass.
// Once this bundle loads it registers itself as the request handler.
const preServer = (global as any).__preServer as ReturnType<typeof createServer> | undefined;
const setHandler = (global as any).__setHandler as ((fn: (req: any, res: any) => void) => void) | undefined;

let httpServer: ReturnType<typeof createServer>;

if (preServer && setHandler) {
  httpServer = preServer;
  setHandler((req: any, res: any) => (app as any)(req, res));
  log("connected to pre-started server");
} else {
  httpServer = createServer((req, res) => (app as any)(req, res));
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen({ port, host: "0.0.0.0", reusePort: true }, () => {
    log(`serving on port ${port}`);
  });
}

// ─── Express middleware (after health routes) ─────────────────────────────────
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
    const isApi = p.startsWith("/api");
    const isHealth = p === "/" || p === "/health" || p === "/ping";
    if (isApi || isHealth) {
      let line = `${req.method} ${p} ${res.statusCode} in ${Date.now() - start}ms`;
      if (cap && isApi) line += ` :: ${JSON.stringify(cap)}`;
      log(line);
    }
  });
  next();
});

// ─── Process stability ────────────────────────────────────────────────────────
process.on("uncaughtException", (err) => console.error("[FATAL] Uncaught exception:", err));
process.on("unhandledRejection", (r) => console.error("[FATAL] Unhandled rejection:", r));
process.on("SIGTERM", () => { log("SIGTERM received"); process.exit(0); });

// ─── Async setup — parallel to minimise startup time ─────────────────────────
(async () => {
  try {
    // Load auth and routes modules in parallel (cuts startup time ~50%)
    const [{ setupAuth }, { registerRoutes }] = await Promise.all([
      import("./replit_integrations/auth/replitAuth"),
      import("./routes"),
    ]);
    await Promise.all([
      setupAuth(app).then(() => log("Auth setup complete")).catch((e: any) => console.error("Auth error:", e)),
      registerRoutes(httpServer, app).then(() => log("Routes registered")).catch((e: any) => console.error("Routes error:", e)),
    ]);
  } catch (err) {
    console.error("Setup error (continuing):", err);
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
