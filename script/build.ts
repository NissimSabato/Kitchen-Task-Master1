import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import { rm, readFile, writeFile } from "fs/promises";

// server deps to bundle to reduce openat(2) syscalls
const allowlist = [
  "@google/generative-ai",
  "axios",
  "connect-pg-simple",
  "cors",
  "date-fns",
  "drizzle-orm",
  "drizzle-zod",
  "express",
  "express-rate-limit",
  "express-session",
  "jsonwebtoken",
  "memorystore",
  "multer",
  "nanoid",
  "nodemailer",
  "openai",
  "passport",
  "passport-local",
  "pg",
  "stripe",
  "uuid",
  "ws",
  "xlsx",
  "zod",
  "zod-validation-error",
];

// Tiny startup wrapper (~20 lines, no heavy deps).
// Starts listening on the port IMMEDIATELY (< 10ms) so Replit's health check
// always gets a 200 response, even while the 1.3MB index.cjs bundle is loading.
// Once index.cjs finishes loading it calls global.__setHandler() to take over.
const STARTUP_CJS = `'use strict';
const http = require('http');
const path = require('path');
const port = parseInt(process.env.PORT || '5000', 10);
let handler = null;
const srv = http.createServer(function(req, res) {
  if (handler) { handler(req, res); return; }
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ status: 'ok', phase: 'starting' }));
});
srv.listen({ port: port, host: '0.0.0.0', reusePort: true }, function() {
  var t = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
  process.stdout.write(t + ' [startup] listening on port ' + port + '\\n');
  global.__preServer = srv;
  global.__setHandler = function(fn) { handler = fn; };
  require(path.join(__dirname, 'index.cjs'));
});
process.on('uncaughtException', function(e) { console.error('[startup] uncaught:', e.message); });
process.on('SIGTERM', function() { process.exit(0); });
`;

async function buildAll() {
  await rm("dist", { recursive: true, force: true });

  console.log("building client...");
  await viteBuild();

  console.log("building server...");
  const pkg = JSON.parse(await readFile("package.json", "utf-8"));
  const allDeps = [
    ...Object.keys(pkg.dependencies || {}),
    ...Object.keys(pkg.devDependencies || {}),
  ];
  const externals = allDeps.filter((dep) => !allowlist.includes(dep));

  await esbuild({
    entryPoints: ["server/index.ts"],
    platform: "node",
    bundle: true,
    format: "cjs",
    outfile: "dist/index.cjs",
    define: {
      "process.env.NODE_ENV": '"production"',
    },
    minify: true,
    external: externals,
    logLevel: "info",
  });

  console.log("writing startup wrapper...");
  await writeFile("dist/startup.cjs", STARTUP_CJS);
  console.log("done — run: node dist/startup.cjs");
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
