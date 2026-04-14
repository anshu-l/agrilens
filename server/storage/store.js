import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, "data");
const historyPath = path.join(dataDir, "history.json");
const expertPath = path.join(dataDir, "expert.json");
const notificationsPath = path.join(dataDir, "notifications.json");

function nowIso() {
  return new Date().toISOString();
}

function id(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`;
}

async function readJson(file, fallback) {
  try {
    const raw = await fs.readFile(file, "utf8");
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function writeJson(file, data) {
  await fs.writeFile(file, JSON.stringify(data, null, 2), "utf8");
}

function seedNotifications() {
  return [
    {
      id: id("notif"),
      type: "weekly_insight",
      title: "Weekly crop health report",
      body: "Your weekly summary is now available. Soil moisture levels are optimal.",
      createdAt: nowIso(),
      read: false,
    },
    {
      id: id("notif"),
      type: "soil_map",
      title: "Soil Map Updated",
      body: "Nitrogen levels detected as slightly low in the East sector. View recommended fertilizers.",
      createdAt: nowIso(),
      read: true,
    },
  ];
}

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function seedHistory() {
  return [
    {
      id: "seed_scan_rice_blast",
      createdAt: daysAgo(1),
      imageBase64: null,
      imageMime: null,
      disease: "Rice Blast",
      confidence: 94,
      severity: "High",
      cropType: "Rice",
      status: "AI",
      analysis: {
        cropType: "Rice",
        disease: "Rice Blast",
        confidence: 94,
        severity: "High",
        symptoms: [
          "Diamond-shaped lesions with gray centers",
          "Leaf tips drying after lesions widen",
          "Newer leaves showing rapid spot spread",
        ],
        cause: "Fungal pressure rising under high humidity, dense canopy coverage, and prolonged leaf wetness.",
        treatment: [
          "Apply a locally recommended blast fungicide at the advised crop stage.",
          "Remove badly infected outer leaves from hotspot areas where practical.",
          "Reduce standing moisture when field conditions allow.",
        ],
        prevention: [
          "Use resistant rice varieties in blast-prone plots.",
          "Avoid excessive nitrogen during vulnerable growth stages.",
          "Monitor fields closely after humid or rainy spells.",
        ],
      },
      expertRequestId: null,
    },
    {
      id: "seed_scan_bacterial_blight",
      createdAt: daysAgo(3),
      imageBase64: null,
      imageMime: null,
      disease: "Bacterial Blight",
      confidence: 88,
      severity: "Medium",
      cropType: "Rice",
      status: "Expert",
      analysis: {
        cropType: "Rice",
        disease: "Bacterial Blight",
        confidence: 88,
        severity: "Medium",
        symptoms: [
          "Water-soaked streaks along leaf margins",
          "Yellowing progressing downward from leaf tips",
          "Dry burn developing on infected edges",
        ],
        cause: "Likely bacterial spread after wind-driven rain and field splash under warm weather.",
        treatment: [
          "Reduce splash-related irrigation where possible.",
          "Follow local guidance before applying copper-based support treatment.",
          "Remove heavily damaged leaves around outbreak pockets.",
        ],
        prevention: [
          "Start with clean seed and resistant cultivars when available.",
          "Improve drainage and sanitation around affected blocks.",
          "Avoid excessive nitrogen during active disease pressure.",
        ],
      },
      expertRequestId: "seed_exp_bacterial_blight",
      expertResponse: {
        id: "seed_exp_bacterial_blight",
        status: "ready",
        expert: {
          name: "Dr. Arpit Sharma",
          title: "Plant Pathologist • 12 years",
          region: "Punjab, IN",
        },
        diagnosisTitle: "Bacterial Blight Review",
        summary: "The streaking and tip-burn pattern is consistent with bacterial blight. This case looks manageable if water splash is reduced and stressed foliage is cleaned up early.",
        confidence: 92,
        actionPlan: [
          {
            title: "Reduce Leaf Wetness",
            body: "Shift irrigation earlier and avoid long periods of splash remaining on the foliage.",
          },
          {
            title: "Hotspot Sanitation",
            body: "Prune the worst affected tissue around outbreak clusters to lower inoculum pressure.",
          },
        ],
        prescribedTreatment: [
          {
            title: "Copper-based support spray",
            body: "Use only according to local label guidance and crop-stage suitability.",
          },
          {
            title: "Balanced recovery nutrition",
            body: "Use a measured potassium-forward correction plan to support stressed plants.",
          },
        ],
        followupPrompt: "Are new streaks appearing after each rainfall event, or is spread continuing during dry periods as well?",
        createdAt: daysAgo(2),
      },
    },
    {
      id: "seed_scan_sheath_blight",
      createdAt: daysAgo(6),
      imageBase64: null,
      imageMime: null,
      disease: "Sheath Blight",
      confidence: 67,
      severity: "Medium",
      cropType: "Rice",
      status: "AI",
      analysis: {
        cropType: "Rice",
        disease: "Sheath Blight",
        confidence: 67,
        severity: "Medium",
        symptoms: [
          "Oval lesions near the lower sheath",
          "Gray-green blotches expanding upward",
          "Denser canopy patches showing faster spread",
        ],
        cause: "Likely fungal pressure increasing in a crowded, humid canopy with reduced airflow.",
        treatment: [
          "Inspect lower canopy sections across nearby plants.",
          "Verify with an expert before chemical control.",
          "Reduce excess moisture and improve airflow where possible.",
        ],
        prevention: [
          "Avoid overly dense planting in high-risk fields.",
          "Manage nitrogen to limit excessive lush growth.",
          "Monitor lower canopy humidity during warm weeks.",
        ],
      },
      expertRequestId: null,
    },
  ];
}

export async function ensureStorage() {
  await fs.mkdir(dataDir, { recursive: true });
  const [h, e, n] = await Promise.all([
    readJson(historyPath, null),
    readJson(expertPath, null),
    readJson(notificationsPath, null),
  ]);

  const seededHistory = seedHistory();
  if (!Array.isArray(h)) {
    await writeJson(historyPath, seededHistory);
  } else {
    const mergedHistory = [...h];
    for (const item of seededHistory) {
      if (!mergedHistory.some((entry) => entry.id === item.id)) mergedHistory.push(item);
    }
    await writeJson(historyPath, mergedHistory);
  }

  if (!e) await writeJson(expertPath, { requests: [] });
  if (!n) await writeJson(notificationsPath, seedNotifications());
}

export async function getHistory() {
  const list = await readJson(historyPath, []);
  return list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function addHistoryItem(input) {
  const list = await readJson(historyPath, []);
  const item = {
    id: id("scan"),
    createdAt: nowIso(),
    imageBase64: input?.imageBase64 || null,
    imageMime: input?.imageMime || null,
    disease: input?.disease || "Unknown",
    confidence: Number.isFinite(Number(input?.confidence)) ? Number(input?.confidence) : null,
    severity: input?.severity || null,
    cropType: input?.cropType || input?.analysis?.cropType || "Unknown Crop",
    status: input?.status || "AI",
    analysis: input?.analysis || null,
    expertRequestId: input?.expertRequestId || null,
  };
  list.push(item);
  await writeJson(historyPath, list);
  return item;
}

export async function linkExpertRequestToHistory(historyId, expertRequestId) {
  if (!historyId || !expertRequestId) return null;
  const list = await readJson(historyPath, []);
  const item = list.find((entry) => entry.id === historyId);
  if (!item) return null;
  item.expertRequestId = expertRequestId;
  item.status = item.status || "AI";
  await writeJson(historyPath, list);
  return item;
}

export async function markHistoryExpertResolved(historyId, expertResponse) {
  if (!historyId) return null;
  const list = await readJson(historyPath, []);
  const item = list.find((entry) => entry.id === historyId);
  if (!item) return null;
  item.status = "Expert";
  item.expertResponse = expertResponse;
  await writeJson(historyPath, list);
  return item;
}

export async function addExpertRequest({ message, imageBase64, imageMime, historyId, cropType, analysisSnapshot }) {
  const db = await readJson(expertPath, { requests: [] });
  const req = {
    id: id("exp"),
    createdAt: nowIso(),
    message: message || "",
    imageBase64: imageBase64 || null,
    imageMime: imageMime || null,
    historyId: historyId || null,
    cropType: cropType || analysisSnapshot?.cropType || "Unknown Crop",
    analysisSnapshot: analysisSnapshot || null,
    status: "pending",
    readyAt: Date.now() + 2_500 + Math.floor(Math.random() * 2_500),
    response: null,
  };
  db.requests.push(req);
  await writeJson(expertPath, db);
  return req;
}

function buildExpertResponse(request) {
  const expert = {
    name: "Dr. Arpit Sharma",
    title: "Plant Pathologist • 12 years",
    region: "Punjab, IN",
  };

  const disease = request.analysisSnapshot?.disease || "Probable Leaf Blight";
  const cropType = request.cropType || request.analysisSnapshot?.cropType || "crop";
  const severe = request.analysisSnapshot?.severity || "Medium";
  const summary =
    request.message
      ? `Your ${cropType.toLowerCase()} sample and note suggest ${disease.toLowerCase()}. The visual pattern and field description indicate a ${severe.toLowerCase()} risk case that should be treated quickly.`
      : `Your ${cropType.toLowerCase()} plants show a visual pattern consistent with ${disease.toLowerCase()}. The lesion spread and surface texture suggest a ${severe.toLowerCase()} risk outbreak.`;

  return {
    id: request.id,
    status: "ready",
    expert,
    diagnosisTitle: `${disease} Review`,
    summary,
    confidence: Math.max(82, Math.min(97, Number(request.analysisSnapshot?.confidence || 88) + 6)),
    actionPlan: [
      {
        title: "Immediate Pruning",
        body: "Remove the most affected leaves first during dry weather so the infection pressure drops before your next irrigation cycle.",
      },
      {
        title: "Field Moisture Control",
        body: "Reduce leaf wetness where possible. Shift irrigation earlier in the day and improve airflow around the affected plants.",
      },
    ],
    prescribedTreatment: [
      { title: "Copper fungicide (liquid)", body: "Apply in accordance with your local label guidance until new growth appears clean." },
      { title: "Bacillus subtilis", body: "Use as a biological support treatment to strengthen field-level disease management." },
    ],
    followupPrompt: "Is the disease staying on lower leaves, or has it started moving upward into newer growth?",
    createdAt: nowIso(),
  };
}

export async function getExpertResponse(id) {
  const db = await readJson(expertPath, { requests: [] });
  const req = db.requests.find((r) => r.id === id);
  if (!req) return null;

  if (req.status === "ready") return req.response;

  if (Date.now() >= req.readyAt) {
    req.status = "ready";
    req.response = buildExpertResponse(req);
    await writeJson(expertPath, db);
    await markHistoryExpertResolved(req.historyId, req.response);
    await addNotification({
      type: "expert_reply",
      title: "Expert replied to your request",
      body: "Tap to view your treatment plan.",
      relatedId: req.id,
    });
    return req.response;
  }

  return { id: req.id, status: "pending", etaSeconds: Math.max(1, Math.ceil((req.readyAt - Date.now()) / 1000)) };
}

export async function getNotifications() {
  const list = await readJson(notificationsPath, seedNotifications());
  return list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function addNotification(input) {
  const list = await readJson(notificationsPath, seedNotifications());
  const n = {
    id: id("notif"),
    type: input?.type || "info",
    title: input?.title || "Update",
    body: input?.body || "",
    relatedId: input?.relatedId || null,
    createdAt: nowIso(),
    read: Boolean(input?.read || false),
  };
  list.push(n);
  await writeJson(notificationsPath, list);
  return n;
}
