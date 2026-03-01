import { build as esbuild } from "esbuild";
import { build as viteBuild } from "vite";
import { rm, readFile, writeFile } from "fs/promises";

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

// CJS startup — loads index.cjs via require()
const STARTUP_CJS = `'use strict';
const http = require('http');
const path = require('path');
const fs = require('fs');
const port = parseInt(process.env.PORT || '5000', 10);
let handler = null;
// Pre-read index.html so / health checks always get a real HTML response
var indexHtml = '<!doctype html><html><head><title>Starting...</title></head><body></body></html>';
try {
  var p = path.join(__dirname, 'public', 'index.html');
  if (fs.existsSync(p)) indexHtml = fs.readFileSync(p, 'utf-8');
} catch (_) {}
const srv = http.createServer(function(req, res) {
  if (handler) { handler(req, res); return; }
  var url = (req.url || '/').split('?')[0];
  if (url === '/health' || url === '/ping') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', phase: 'starting' }));
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(indexHtml);
  }
});
srv.listen({ port: port, host: '0.0.0.0', reusePort: true }, function() {
  var t = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
  process.stdout.write(t + ' [startup] listening on port ' + port + '\\n');
  global.__preServer = srv;
  global.__setHandler = function(fn) { handler = fn; };
  // setImmediate lets the event loop process any queued health check requests
  // before the blocking require() call starts.
  setImmediate(function() { require(path.join(__dirname, 'index.cjs')); });
});
process.on('uncaughtException', function(e) { console.error('[startup] uncaught:', e.message); });
process.on('SIGTERM', function() { process.exit(0); });
`;

// ESM startup — loads index.mjs via dynamic import()
const STARTUP_MJS = `import http from 'http';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const port = parseInt(process.env.PORT || '5000', 10);
let handler = null;
// Pre-read index.html so / health checks always get a real HTML response
let indexHtml = '<!doctype html><html><head><title>Starting...</title></head><body></body></html>';
try {
  const p = path.join(__dirname, 'public', 'index.html');
  if (fs.existsSync(p)) indexHtml = fs.readFileSync(p, 'utf-8');
} catch (_) {}
const srv = http.createServer(function(req, res) {
  if (handler) { handler(req, res); return; }
  const url = (req.url || '/').split('?')[0];
  if (url === '/health' || url === '/ping') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', phase: 'starting' }));
  } else {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(indexHtml);
  }
});
srv.listen({ port: port, host: '0.0.0.0', reusePort: true }, function() {
  const t = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });
  process.stdout.write(t + ' [startup] listening on port ' + port + '\\n');
  global.__preServer = srv;
  global.__setHandler = function(fn) { handler = fn; };
  import(path.join(__dirname, 'index.mjs'));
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

  const base = {
    entryPoints: ["server/index.ts"],
    platform: "node" as const,
    bundle: true,
    define: { "process.env.NODE_ENV": '"production"' },
    minify: true,
    external: externals,
    logLevel: "info" as const,
  };

  await Promise.all([
    esbuild({ ...base, format: "cjs", outfile: "dist/index.cjs" }),
    esbuild({ ...base, format: "esm", outfile: "dist/index.mjs" }),
  ]);

  console.log("writing startup wrappers...");
  await Promise.all([
    writeFile("dist/startup.cjs", STARTUP_CJS),
    writeFile("dist/startup.mjs", STARTUP_MJS),
  ]);

  console.log("done — run: node dist/startup.cjs  OR  node dist/startup.mjs");
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
