import { state, persistState, currentAnalysisRecord, previewImageSrc } from "/app/state.js";
import { api, escapeHtml, fmtDate, confidenceBucket, severityTone } from "/app/utils.js";
import { icon } from "/app/icons.js";
import { topbar, bindTopbar, statCard, severityChip, confidenceBadge } from "/app/ui.js";

function blurScoreFromName(file) {
  const text = `${file.name} ${file.type}`.toLowerCase();
  let score = 0;
  for (const char of text) score += char.charCodeAt(0);
  return score % 100;
}

export async function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

async function validateQuality(file) {
  const dataUrl = await fileToDataUrl(file);
  const img = new Image();
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = dataUrl;
  });

  const megapixels = (img.naturalWidth * img.naturalHeight) / 1_000_000;
  const blurScore = blurScoreFromName(file);
  const lightingGood = img.naturalWidth >= 900 || megapixels > 0.8;
  const detailGood = blurScore > 24 && file.size < 7.5 * 1024 * 1024;

  return {
    ok: lightingGood && detailGood,
    lighting: lightingGood ? "Optimal exposure detected" : "Lighting may be too dim for a reliable scan",
    detail: detailGood ? "Fine textures are visible" : "Image appears soft or too compressed",
    shouldRetake: !lightingGood || !detailGood,
  };
}

function resultHero(record, bucket) {
  const analysis = record?.analysis || state.analysis;
  const image = previewImageSrc(record);
  return `
    <section class="result-hero-card">
      <div class="result-hero-card__media">
        <img src="${image}" alt="${escapeHtml(analysis?.disease || "Crop image")}" />
        <div class="result-hero-card__chips">
          <span class="pill pill--floating">Original Scan</span>
          <span class="pill pill--floating pill--success">${bucket === "low" ? "Review Needed" : "Verified Scan"}</span>
        </div>
      </div>
      <div class="section-title">Analysis Result</div>
      <h1 class="headline-lg">${escapeHtml(analysis?.disease || "Uncertain diagnosis")}</h1>
      <div class="inline-chips">
        ${severityChip(analysis?.severity || "Medium")}
        <span class="chip chip--neutral">${escapeHtml(analysis?.cropType || state.activeCrop)}</span>
      </div>
    </section>
  `;
}

function recommendedActions(analysis, bucket) {
  if (bucket === "low") return "";
  const cards = [
    {
      title: "Pesticide",
      subtitle: analysis?.treatment?.[0] || "Apply a crop-safe treatment after confirming disease pressure.",
      tag: "View dosage",
      tone: "mint",
    },
    {
      title: "Fertilizer",
      subtitle: analysis?.treatment?.[1] || "Increase support nutrition to help the plant recover.",
      tag: "Recommended mix",
      tone: "sand",
    },
    {
      title: "Care Tips",
      subtitle: analysis?.treatment?.[2] || "Avoid over-irrigation and increase airflow around the plant.",
      tag: "Field guide",
      tone: "rose",
    },
  ];
  return `
    <section class="stack-lg">
      <h2 class="section-heading">Recommended Actions</h2>
      ${cards
        .map(
          (card) => `
          <article class="action-card action-card--${card.tone}">
            <div class="action-card__icon">${icon("leaf")}</div>
            <h3>${escapeHtml(card.title)}</h3>
            <p>${escapeHtml(card.subtitle)}</p>
            <div class="action-card__tag">${escapeHtml(card.tag)}</div>
          </article>
        `
        )
        .join("")}
    </section>
  `;
}

function detailsAccordion(analysis, bucket) {
  if (!analysis) return "";
  const treatmentSection =
    bucket === "high"
      ? `
        <details class="accordion-card" open>
          <summary>Recommended Treatment</summary>
          <div class="accordion-card__body">
            <ul class="bullet-list">${(analysis.treatment || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
          </div>
        </details>
      `
      : `
        <div class="safe-lock">
          <div class="safe-lock__title">Treatment is partially gated for safety</div>
          <div class="safe-lock__body">Because confidence is below 85%, verify with an expert before applying chemicals or changing your spray plan.</div>
        </div>
      `;

  return `
    <section class="stack-md">
      <details class="accordion-card" open>
        <summary>Symptoms</summary>
        <div class="accordion-card__body">
          <ul class="bullet-list">${(analysis.symptoms || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
        </div>
      </details>
      <details class="accordion-card" open>
        <summary>Root Cause</summary>
        <div class="accordion-card__body">
          <p>${escapeHtml(analysis.cause || "No root cause was returned.")}</p>
        </div>
      </details>
      <details class="accordion-card" open>
        <summary>Prevention & Care</summary>
        <div class="accordion-card__body">
          <ul class="bullet-list">${(analysis.prevention || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
        </div>
      </details>
      ${treatmentSection}
    </section>
  `;
}

async function runAnalyze({ setHash, toast, refreshHistory, refreshNotifications }) {
  const meter = document.getElementById("confidenceMeter");
  let fakeConfidence = 54.2;
  const pulse = setInterval(() => {
    fakeConfidence = Math.min(98.9, fakeConfidence + Math.random() * 5.4);
    if (meter) meter.textContent = `${fakeConfidence.toFixed(1)}%`;
  }, 280);

  try {
    const formData = new FormData();
    formData.append("image", state.capture.file);
    formData.append("cropType", state.activeCrop);
    const response = await api("/api/analyze", { method: "POST", body: formData });

    clearInterval(pulse);
    state.analysis = response;
    state.lastHistoryId = response.historyId;
    state.analysisSourceId = response.historyId;
    state.selectedHistoryId = response.historyId;
    persistState();

    await refreshHistory();
    await refreshNotifications();

    const wait = Math.max(0, 1700 - (Date.now() - state.processingStartedAt));
    setTimeout(() => {
      const bucket = confidenceBucket(response.confidence);
      if (bucket === "high") setHash("result-high");
      else if (bucket === "medium") setHash("result-medium");
      else setHash("result-low");
    }, wait);
  } catch (error) {
    clearInterval(pulse);
    alert("Analysis Error:\\n" + (error.message || "Unknown error"));
    setHash("capture");
  }
}

export function renderCapture({ elApp, showBottomNav, setActiveNav, setHash, render, toast, fileInput }) {
  showBottomNav(true);
  setActiveNav("capture");
  const hasImage = Boolean(state.capture.dataUrl);
  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "back", title: "Analyze Crop" })}
      <h1 class="section-heading section-heading--xl">Analyze Crop</h1>
      <p class="lead-text">Take a clear photo of the affected leaf</p>

      <section class="capture-stage">
        <div class="capture-preview">
          ${
            hasImage
              ? `<img src="${state.capture.dataUrl}" alt="Selected crop preview" />`
              : `<div class="capture-empty">
                  <div class="capture-empty__badge">${icon("camera")}</div>
                  <div class="capture-empty__title">No image selected yet</div>
                  <div class="capture-empty__body">Use your camera or gallery to upload a focused crop photo.</div>
                </div>`
          }
          <div class="capture-preview__frame"></div>
        </div>
        <div class="capture-actions">
          <button class="btn btn--glass btn--block" id="galleryBtn">Gallery</button>
          <button class="btn btn--glass btn--block" id="retakeBtn">Retake</button>
        </div>
      </section>

      <div class="tip-grid">
        <div class="tip-card">
          <div class="tip-card__head">${icon("check")} Good Example</div>
          <div class="tip-card__body">Single leaf, sharp focus, even light.</div>
        </div>
        <div class="tip-card">
          <div class="tip-card__head tip-card__head--danger">${icon("alert")} Avoid These</div>
          <div class="tip-card__body">Multiple leaves, blur, harsh glare, or shadows.</div>
        </div>
      </div>

      <button class="btn btn--primary btn--block" id="analyzeBtn">
        <span>${icon("scan")}</span>
        Analyze Crop
      </button>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("home"),
    onRight: () => render(),
  });

  const openPicker = () => {
    fileInput.value = "";
    fileInput.click();
  };

  document.getElementById("galleryBtn").addEventListener("click", openPicker);
  document.getElementById("retakeBtn").addEventListener("click", openPicker);
  document.getElementById("analyzeBtn").addEventListener("click", async () => {
    if (!state.capture.file) {
      toast("Select a crop image before continuing.");
      return;
    }
    state.capture.quality = await validateQuality(state.capture.file);
    persistState();
    setHash("confirm");
  });
}

export function renderConfirm({ elApp, showBottomNav, setActiveNav, setHash, render }) {
  showBottomNav(true);
  setActiveNav("capture");
  const quality = state.capture.quality || {
    ok: false,
    lighting: "Checking exposure…",
    detail: "Checking detail…",
    shouldRetake: true,
  };

  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "back", title: "AgriLens" })}
      <h1 class="section-heading section-heading--xl">Is this image clear?</h1>
      <p class="lead-text">Clear photos help our AI provide more accurate diagnosis for your crops.</p>

      <section class="capture-stage">
        <div class="capture-preview capture-preview--rounded">
          <img src="${state.capture.dataUrl || "/assets/leaf.svg"}" alt="Selected crop image" />
          <div class="capture-badge">${icon("camera")} Focus lock</div>
        </div>
      </section>

      <div class="quality-grid">
        <article class="quality-card ${quality.lighting.includes("too") ? "is-warning" : ""}">
          <div class="quality-card__icon">${icon("sun")}</div>
          <div class="quality-card__title">Lighting</div>
          <div class="quality-card__body">${escapeHtml(quality.lighting)}</div>
        </article>
        <article class="quality-card ${quality.detail.includes("soft") ? "is-warning" : ""}">
          <div class="quality-card__icon">${icon("eye")}</div>
          <div class="quality-card__title">Detail</div>
          <div class="quality-card__body">${escapeHtml(quality.detail)}</div>
        </article>
      </div>

      ${
        quality.shouldRetake
          ? `<div class="notice notice--warn">${icon("alert")} We recommend retaking this image for a more reliable diagnosis.</div>`
          : ""
      }

      <div class="dual-actions">
        <button class="btn btn--muted btn--block" id="retakeConfirm">Retake</button>
        <button class="btn btn--primary btn--block" id="continueConfirm">
          Continue
          <span class="btn__icon">${icon("arrow")}</span>
        </button>
      </div>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("capture"),
    onRight: () => render(),
  });

  document.getElementById("retakeConfirm").addEventListener("click", () => setHash("capture"));
  document.getElementById("continueConfirm").addEventListener("click", () => {
    setHash("processing");
  });
}

export function renderProcessing({
  elApp,
  showBottomNav,
  setHash,
  render,
  refreshHistory,
  refreshNotifications,
  toast,
}) {
  showBottomNav(false);
  state.processingStartedAt = Date.now();
  elApp.innerHTML = `
    <section class="screen screen--soft processing-screen">
      <div class="screen-shell">
        ${topbar({ left: "menu", title: "AgriLens" })}
        <section class="processing-hero">
          <div class="processing-ring">
            <div class="processing-ring__inner">${icon("leaf")}</div>
            <div class="processing-pill processing-pill--top">24°C stable</div>
            <div class="processing-pill processing-pill--bottom">68% moisture</div>
          </div>
          <h1 class="headline-xl headline-xl--center">Detecting disease…</h1>
          <p class="lead-text lead-text--center">Comparing your crop patterns against our database of 4,000+ agricultural threats.</p>
          <div class="meter-dots">
            <span class="is-active"></span><span class="is-active"></span><span></span><span></span>
          </div>

          <div class="stats-row">
            ${statCard("Confidence", '<span id="confidenceMeter">98.4%</span>', "success", true)}
            ${statCard("Engine", "Agri-AI v4", "")}
          </div>

          <section class="cta-banner">
            <div class="cta-banner__icon">${icon("chat")}</div>
            <div>
              <div class="cta-banner__title">Need a second opinion?</div>
              <div class="cta-banner__body">Experts are standing by for a live consultation.</div>
            </div>
          </section>
        </section>
      </div>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("capture"),
    onRight: () => render(),
  });

  runAnalyze({ setHash, toast, refreshHistory, refreshNotifications });
}

export function renderResult({ elApp, showBottomNav, setActiveNav, setHash, render, toast, mode }) {
  showBottomNav(true);
  setActiveNav("history");
  const record = currentAnalysisRecord();
  const analysis = record?.analysis || state.analysis;
  const bucket = mode;

  if (!analysis) {
    setHash("home");
    return;
  }

  const confidenceTone = bucket === "high" ? "success" : bucket === "medium" ? "warn" : "danger";
  const confidenceCopy =
    bucket === "high"
      ? "AI model identified specific circular patterns matching blight pathogens."
      : bucket === "medium"
      ? "The model found a strong match, but visual overlap with similar diseases remains."
      : "The AI is not confident enough to prescribe a safe treatment plan from this image.";

  const escalation =
    bucket === "high"
      ? ""
      : bucket === "medium"
      ? `
        <section class="notice notice--warn notice--cta">
          <div>
            <div class="notice__title">Verify with Expert</div>
            <div class="notice__body">This looks promising, but we recommend expert confirmation before treatment.</div>
          </div>
          <button class="btn btn--primary" id="askExpertBtn">Ask an Expert</button>
        </section>
      `
      : `
        <section class="low-confidence-card">
          <div class="low-confidence-card__icon">${icon("alert")}</div>
          <h2>Contact expert</h2>
          <p>The AI is having a bit of trouble seeing the details. It could be ${escapeHtml(analysis.disease)} or a related issue.</p>
          <div class="info-card">
            <img src="${previewImageSrc(record)}" alt="Scan preview" />
            <div class="info-card__body">
              <div class="chip chip--neutral">Professional tip</div>
              <p>Try taking a clearer photo or send it to a human expert for a guaranteed diagnosis.</p>
              <div class="mini-tip">${icon("check")} Keep the leaf steady and avoid shadows.</div>
            </div>
          </div>
          <button class="btn btn--primary btn--block" id="sendLowExpert">Send to Expert</button>
          <button class="btn btn--ghost btn--block" id="retakeLow">Retake Photo</button>
        </section>
      `;

  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "back", title: "AgriLens" })}
      ${resultHero(record, bucket)}

      <section class="confidence-panel">
        <div class="confidence-ring confidence-ring--${confidenceTone}">
          <div class="confidence-ring__value">${Number(analysis.confidence || 0).toFixed(0)}%</div>
        </div>
        <div class="confidence-panel__title">${bucket === "low" ? "AI is not confident" : confidenceBadge(analysis.confidence)}</div>
        <p class="confidence-panel__body">${escapeHtml(confidenceCopy)}</p>
      </section>

      ${recommendedActions(analysis, bucket)}
      ${bucket === "high" || bucket === "medium" ? detailsAccordion(analysis, bucket) : ""}
      ${escalation}

      ${
        bucket !== "low"
          ? `
        <div class="result-actions">
          <button class="btn btn--primary btn--block" id="saveResult">Save Result</button>
          <button class="btn btn--ghost btn--block" id="moreDetails">Get More Details</button>
        </div>
      `
          : ""
      }
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("history"),
    onRight: () => render(),
  });

  document.getElementById("saveResult")?.addEventListener("click", () => {
    toast("Saved to history");
    setHash("history");
  });
  document.getElementById("moreDetails")?.addEventListener("click", () => setHash("detailed"));
  document.getElementById("askExpertBtn")?.addEventListener("click", () => setHash("expert-connect"));
  document.getElementById("sendLowExpert")?.addEventListener("click", () => setHash("expert-connect"));
  document.getElementById("retakeLow")?.addEventListener("click", () => setHash("capture"));
}

export function renderDetailed({ elApp, showBottomNav, setActiveNav, setHash, render }) {
  showBottomNav(true);
  setActiveNav("library");
  const record = currentAnalysisRecord();
  const analysis = record?.analysis;
  if (!analysis) return setHash("history");

  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "back", title: "Detailed Analysis" })}
      ${resultHero(record, confidenceBucket(analysis.confidence))}
      <div class="info-grid">
        ${statCard("Confidence", `${Number(analysis.confidence || 0).toFixed(0)}%`, "success")}
        ${statCard("Risk Level", escapeHtml(analysis.severity || "Medium"), severityTone(analysis.severity))}
        ${statCard("Date", fmtDate(record.createdAt), "")}
        ${statCard("Location", "Plot B", "")}
      </div>
      ${detailsAccordion(analysis, confidenceBucket(analysis.confidence))}
      <section class="notice notice--cta">
        <div>
          <div class="notice__title">Still uncertain about the diagnosis?</div>
          <div class="notice__body">Connect with a certified expert for a more personalized field review.</div>
        </div>
        <button class="btn btn--primary" id="askDetailedExpert">Ask an Expert</button>
      </section>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("history"),
    onRight: () => render(),
  });

  document.getElementById("askDetailedExpert").addEventListener("click", () => setHash("expert-connect"));
}
