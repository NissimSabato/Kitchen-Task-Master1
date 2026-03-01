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

// ─── Raw request handler (health checks + Express delegation) ─────────────────
function rawHandler(req: any, res: any) {
  const url = (req.url ?? "/") as string;
  if (req.method === "GET" && (url === "/" || url === "/health" || url.startsWith("/health?") || url === "/ping")) {
    const isJson = url.startsWith("/health") || url === "/ping";
    res.writeHead(200, {
      "Content-Type": isJson ? "application/json" : "text/html; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
    });
    res.end(isJson ? JSON.stringify({ status: "ok", ts: Date.now() }) : indexHtml);
    return;
  }
  (app as any)(req, res);
}

// ─── HTTP Server ──────────────────────────────────────────────────────────────
// In production, startup.cjs pre-starts the server and responds 200 to health
// checks IMMEDIATELY (before this heavy bundle finishes loading). Once loaded,
// we register our handler with that pre-started server.
// In development (tsx), we create the server ourselves.

const preServer = (global as any).__preServer as ReturnType<typeof createServer> | undefined;
const setHandler = (global as any).__setHandler as ((fn: typeof rawHandler) => void) | undefined;

let httpServer: ReturnType<typeof createServer>;

if (preServer && setHandler) {
  httpServer = preServer;
  setHandler(rawHandler);
  log("connected to pre-started server");
} else {
  httpServer = createServer(rawHandler);
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen({ port, host: "0.0.0.0", reusePort: true }, () => {
    log(`serving on port ${port}`);
  });
}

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

// ─── Health check routes (registered immediately, before async setup) ─────────
app.get("/health", (_req, res) => {
  res.status(200).json({ status: "ok", ts: Date.now() });
});

app.get("/ping", (_req, res) => {
  res.status(200).json({ status: "ok", ts: Date.now() });
});

app.get("/", (_req, res) => {
  res.status(200).send(indexHtml);
});

// ─── Process stability ────────────────────────────────────────────────────────
process.on("uncaughtException", (err) => console.error("[FATAL] Uncaught exception:", err));
process.on("unhandledRejection", (r) => console.error("[FATAL] Unhandled rejection:", r));
process.on("SIGTERM", () => { log("SIGTERM received"); process.exit(0); });

// ─── Async setup ─────────────────────────────────────────────────────────────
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
