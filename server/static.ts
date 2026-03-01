import express, { type Express } from "express";
import fs from "fs";
import path from "path";

export function serveStatic(app: Express) {
  // Frontend assets are in dist/client (not dist/public — publicDir in .replit
  // points to the empty dist/public so Replit uses VM mode, not CDN/Autoscale)
  const distPath = path.join(process.cwd(), "dist", "client");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath));

  app.use("/{*path}", (_req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
}
