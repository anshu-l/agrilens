import "dotenv/config";
import express from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

import { analyzeImage } from "./services/gemini.js";
import {
  addHistoryItem,
  getHistory,
  addExpertRequest,
  getExpertResponse,
  getNotifications,
  addNotification,
  ensureStorage,
  linkExpertRequestToHistory,
} from "./storage/store.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

const publicDir = path.join(__dirname, "..", "public");
app.use(express.static(publicDir));

function registerGet(paths, handler) {
  const list = Array.isArray(paths) ? paths : [paths];
  list.forEach((pathName) => app.get(pathName, handler));
}

function registerPost(paths, ...handlers) {
  const list = Array.isArray(paths) ? paths : [paths];
  list.forEach((pathName) => app.post(pathName, ...handlers));
}

registerGet(["/health", "/api/health"], (_req, res) => res.json({ ok: true }));

registerPost(["/analyze", "/api/analyze"], upload.single("image"), async (req, res) => {
  try {
    if (!req.file?.buffer) return res.status(400).json({ error: "Missing image file" });
    const cropType = String(req.body?.cropType || "Unknown Crop");

    const analysis = await analyzeImage({
      imageBuffer: req.file.buffer,
      mimeType: req.file.mimetype || "image/jpeg",
      cropType,
    });

    const historyItem = await addHistoryItem({
      imageBase64: req.file.buffer.toString("base64"),
      imageMime: req.file.mimetype || "image/jpeg",
      disease: analysis.disease,
      confidence: analysis.confidence,
      severity: analysis.severity,
      cropType: analysis.cropType || cropType,
      status: "AI",
      analysis,
    });

    await addNotification({
      type: "scan_result",
      title: "Your scan result is ready",
      body: `${analysis.disease || "Scan"} • Confidence ${analysis.confidence}%`,
      relatedId: historyItem.id,
    });

    res.json({ ...analysis, historyId: historyItem.id });
  } catch (err) {
    res.status(500).json({ error: "Analyze failed", details: String(err?.message || err) });
  }
});

registerGet(["/history", "/api/history"], async (_req, res) => {
  res.json(await getHistory());
});

registerPost(["/history", "/api/history"], async (req, res) => {
  try {
    const item = await addHistoryItem(req.body || {});
    res.json(item);
  } catch (err) {
    res.status(400).json({ error: "Invalid history item", details: String(err?.message || err) });
  }
});

registerPost(["/expert-request", "/api/expert-request"], upload.single("image"), async (req, res) => {
  try {
    const message = String(req.body?.message || "");
    const historyId = String(req.body?.historyId || "");
    const cropType = String(req.body?.cropType || "Unknown Crop");
    const history = await getHistory();
    const linkedItem = history.find((item) => item.id === historyId) || null;
    const request = await addExpertRequest({
      message,
      imageBase64: req.file?.buffer ? req.file.buffer.toString("base64") : null,
      imageMime: req.file?.mimetype || null,
      historyId: historyId || null,
      cropType,
      analysisSnapshot: linkedItem?.analysis || null,
    });

    await linkExpertRequestToHistory(historyId, request.id);

    await addNotification({
      type: "expert_request",
      title: "Expert request submitted",
      body: "We’ll notify you when an expert replies.",
      relatedId: request.id,
    });

    res.json({ ok: true, requestId: request.id });
  } catch (err) {
    res.status(500).json({ error: "Expert request failed", details: String(err?.message || err) });
  }
});

registerGet(["/expert-response/:id", "/api/expert-response/:id"], async (req, res) => {
  const id = req.params.id;
  const response = await getExpertResponse(id);
  if (!response) return res.status(404).json({ error: "Not found" });
  res.json(response);
});

registerGet(["/notifications", "/api/notifications"], async (_req, res) => {
  res.json(await getNotifications());
});

registerPost(["/notifications", "/api/notifications"], async (req, res) => {
  try {
    const n = await addNotification(req.body || {});
    res.json(n);
  } catch (err) {
    res.status(400).json({ error: "Invalid notification", details: String(err?.message || err) });
  }
});

// SPA fallback
app.get("*", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

const PORT = Number(process.env.PORT || 3000);
await ensureStorage();
app.listen(PORT, () => {
  console.log(`AgriLens running on http://localhost:${PORT}`);
});
