import express, { Request, Response } from "express";
import fs from "fs";
import path from "path";

const app = express();
const PORT = process.env.PORT || 3000;
const LOG_FILE = path.join(__dirname, "..", "webhook-log.json");

// Ensure log file exists
if (!fs.existsSync(LOG_FILE)) {
  fs.writeFileSync(LOG_FILE, "[]", "utf-8");
}

function appendLog(entry: object) {
  let existing: object[] = [];
  try {
    const raw = fs.readFileSync(LOG_FILE, "utf-8").trim();
    if (raw) existing = JSON.parse(raw) as object[];
  } catch {
    // file was empty or corrupted — start fresh
    existing = [];
  }
  existing.push(entry);
  fs.writeFileSync(LOG_FILE, JSON.stringify(existing, null, 2), "utf-8");
}

// Accept ANY body — raw buffer, plain text, JSON, form data, anything
app.use((req, _res, next) => {
  let data = "";
  req.setEncoding("utf8");
  req.on("data", (chunk) => {
    data += chunk;
  });
  req.on("end", () => {
    // Try to parse as JSON, otherwise keep as raw string
    try {
      (req as any).rawBody = data;
      req.body = data.length ? JSON.parse(data) : {};
    } catch {
      req.body = data; // plain string, form data, whatever
    }
    next();
  });
});

// Health endpoint
app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Webhook endpoint — prints and saves everything the sender hit
app.all("/webhook", (req: Request, res: Response) => {
  const entry = {
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.originalUrl,
    headers: req.headers,
    query: req.query,
    body: req.body,
  };

  console.log("=".repeat(60));
  console.log(JSON.stringify(entry, null, 2));
  console.log("=".repeat(60));

  appendLog(entry);
  console.log(`[saved] webhook-log.json`);

  res.json({ received: true, ...entry });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`  GET  /health`);
  console.log(`  ALL  /webhook`);
});
