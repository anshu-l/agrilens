import { state, persistState, currentExpertResponse, currentAnalysisRecord, previewImageSrc } from "/app/state.js";
import { api, escapeHtml, fmtDate, fmtRelative, confidenceBucket } from "/app/utils.js";
import { icon } from "/app/icons.js";
import { topbar, bindTopbar, statCard } from "/app/ui.js";

export async function refreshHistory() {
  state.history = await api("/history");
}

export async function refreshNotifications() {
  state.notifications = await api("/notifications");
}

export function openHistoryDetail({ id, setHash }) {
  const item = state.history.find((entry) => entry.id === id);
  if (!item) return;
  state.selectedHistoryId = item.id;
  state.lastHistoryId = item.id;
  state.analysisSourceId = item.id;
  state.analysis = item.analysis;
  state.activeCrop = item.cropType || item.analysis?.cropType || state.activeCrop;
  persistState();
  if (item.expertResponse) {
    state.expert.requestId = item.expertRequestId || null;
    state.expert.response = item.expertResponse;
    persistState();
    setHash("expert-response");
    return;
  }
  if (item.expertRequestId) {
    state.expert.requestId = item.expertRequestId;
    state.expert.response = null;
    persistState();
    setHash("expert-wait");
    return;
  }
  const bucket = confidenceBucket(item.confidence);
  setHash(bucket === "high" ? "result-high" : bucket === "medium" ? "result-medium" : "result-low");
}

function openNotification({ notificationId, setHash, toast }) {
  const notification = state.notifications.find((entry) => entry.id === notificationId);
  if (!notification) {
    toast("Notification opened.");
    return;
  }
  if (notification.relatedId) {
    if (notification.type === "scan_result") {
      openHistoryDetail({ id: notification.relatedId, setHash });
      return;
    }
    if (notification.type === "expert_reply" || notification.type === "expert_request") {
      const relatedHistory = state.history.find((entry) => entry.expertRequestId === notification.relatedId);
      if (relatedHistory) {
        openHistoryDetail({ id: relatedHistory.id, setHash });
        return;
      }
    }
  }
  if (notification.type === "weekly_insight" || notification.type === "soil_map") {
    setHash("history");
    return;
  }
  toast("Notification opened.");
}

async function submitExpert({ setHash, toast }) {
  try {
    const message = document.getElementById("expertMessage")?.value?.trim() || "";
    const formData = new FormData();
    formData.append("message", message);
    formData.append("cropType", state.activeCrop);
    if (state.capture.file) formData.append("image", state.capture.file);
    if (state.lastHistoryId) formData.append("historyId", state.lastHistoryId);

    const response = await api("/expert-request", { method: "POST", body: formData });
    state.expert.requestId = response.requestId;
    state.expert.response = null;
    persistState();
    setHash("expert-wait");
  } catch (error) {
    toast(error.message || "Failed to submit expert request.");
  }
}

async function pollExpert({ setHash, toast }) {
  if (!state.expert.requestId) return setHash("expert-connect");
  try {
    const response = await api(`/expert-response/${state.expert.requestId}`);
    if (response.status === "pending") {
      const status = document.getElementById("expertStatus");
      const eta = document.getElementById("expertEta");
      if (status) status.textContent = "Pending";
      if (eta) eta.textContent = `${response.etaSeconds}s`;
      setTimeout(() => pollExpert({ setHash, toast }), 1200);
      return;
    }
    state.expert.response = response;
    persistState();
    await refreshNotifications();
    await refreshHistory();
    setHash("expert-response");
  } catch (error) {
    toast(error.message || "Failed to fetch expert response.");
  }
}

export async function renderHistory({ elApp, showBottomNav, setActiveNav, setHash, render, toast, rerenderHistory }) {
  await refreshHistory();
  showBottomNav(true);
  setActiveNav("history");

  const history = state.history.filter((item) => {
    if (state.historyFilter === "all") return true;
    if (state.historyFilter === "expert") return item.status === "Expert" || item.expertRequestId;
    return (item.cropType || item.analysis?.cropType || state.activeCrop).toLowerCase() === state.historyFilter.toLowerCase();
  });
  const historyContent = history.length
    ? `
      <div class="history-stack">
        ${history
          .map((item) => {
            const bucket = confidenceBucket(item.confidence);
            const image = previewImageSrc(item);
            const label =
              item.status === "Expert"
                ? { text: "Resolved", tone: "success" }
                : bucket === "high"
                  ? { text: "AI Diagnosed", tone: "danger" }
                  : bucket === "medium"
                    ? { text: "Expert Pending", tone: "warn" }
                    : { text: "Action Plan", tone: "neutral" };

            return `
              <article class="history-card" data-history-id="${item.id}">
                <img class="history-card__media" src="${image}" alt="${escapeHtml(item.disease)}" />
                <div class="history-card__body">
                  <div class="history-card__top">
                    <span class="chip chip--${label.tone}">${escapeHtml(label.text)}</span>
                    <span class="history-card__date">${fmtDate(item.createdAt)}</span>
                  </div>
                  <h3>${escapeHtml(item.disease)}</h3>
                  <p>${escapeHtml(item.cropType || item.analysis?.cropType || state.activeCrop)} • ${Number(item.confidence || 0).toFixed(0)}% confidence</p>
                  <button class="link-btn">Open diagnosis <span>${icon("arrow")}</span></button>
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `
    : `
      <section class="empty-state empty-state--soft">
        <div class="empty-state__icon">${icon("history")}</div>
        <h3>${state.historyFilter === "all" ? "No scans yet" : "No scans match this filter"}</h3>
        <p>${
          state.historyFilter === "all"
            ? "Your completed AI and expert reviews will appear here after your first crop scan."
            : "Try switching filters or run a new diagnosis to build more scan history."
        }</p>
        <div class="empty-state__actions">
          <button class="btn btn--primary btn--inline" id="emptyHistoryScan">Start New Scan</button>
          ${state.historyFilter !== "all" ? '<button class="btn btn--ghost btn--inline" id="resetHistoryFilter">Show All</button>' : ""}
        </div>
      </section>
    `;

  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "menu", title: "AgriLens" })}
      <h1 class="headline-lg">Scan History</h1>
      <p class="lead-text">Tracking ${history.length} recent crop diagnoses across your fields.</p>

      <div class="filter-row">
        <button class="filter-pill ${state.historyFilter === "all" ? "is-active" : ""}" data-filter="all">All Scans</button>
        <button class="filter-pill ${state.historyFilter === "Corn" ? "is-active" : ""}" data-filter="Corn">Corn</button>
        <button class="filter-pill ${state.historyFilter === "Rice" ? "is-active" : ""}" data-filter="Rice">Rice</button>
        <button class="filter-pill ${state.historyFilter === "expert" ? "is-active" : ""}" data-filter="expert">Expert</button>
      </div>

      ${historyContent}

      <section class="soil-banner">
        <h3>Soil Health Insights for Punjab Region</h3>
        <p>Your historical scan data suggests a 15% increase in moisture retention. Check the updated soil map for localized fertilizer recommendations.</p>
        <button class="btn btn--muted btn--inline" id="soilMapBtn">View Soil Map</button>
      </section>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("notifications"),
    onRight: () => render(),
  });

  elApp.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      state.historyFilter = button.dataset.filter;
      persistState();
      rerenderHistory();
    });
  });
  elApp.querySelectorAll("[data-history-id]").forEach((card) => {
    card.addEventListener("click", () => openHistoryDetail({ id: card.dataset.historyId, setHash }));
  });
  document.getElementById("emptyHistoryScan")?.addEventListener("click", () => setHash("capture"));
  document.getElementById("resetHistoryFilter")?.addEventListener("click", () => {
    state.historyFilter = "all";
    persistState();
    rerenderHistory();
  });
  document.getElementById("soilMapBtn").addEventListener("click", () => {
    toast("Soil map is a preview in this build.");
  });
}

export async function renderNotifications({ elApp, showBottomNav, setActiveNav, setHash, render, toast }) {
  await refreshHistory();
  await refreshNotifications();
  showBottomNav(true);
  setActiveNav("home");

  const [recent, earlier] = state.notifications.reduce(
    (acc, item, index) => {
      if (index < 3) acc[0].push(item);
      else acc[1].push(item);
      return acc;
    },
    [[], []]
  );
  const hasNotifications = recent.length > 0 || earlier.length > 0;

  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "back", title: "AgriLens" })}
      <h1 class="headline-lg">Notifications</h1>
      <p class="lead-text">Stay updated with your crop health and expert advice.</p>

      ${
        recent.length
          ? `
          <div class="notification-stack">
            ${recent
              .map(
                (item) => `
                <article class="notification-card" data-notification-id="${item.id}">
                  <div class="notification-card__icon ${item.type === "expert_reply" ? "is-amber" : "is-green"}">${icon(item.type === "expert_reply" ? "chat" : "leaf")}</div>
                  <div class="notification-card__body">
                    <div class="notification-card__top">
                      <h3>${escapeHtml(item.title)}</h3>
                      <span>${fmtRelative(item.createdAt)}</span>
                    </div>
                    <p>${escapeHtml(item.body)}</p>
                  </div>
                </article>
              `
              )
              .join("")}
          </div>
        `
          : ""
      }

      ${
        earlier.length
          ? `
          <div class="section-title">Earlier This Week</div>
          <div class="notification-stack">
            ${earlier
              .map(
                (item) => `
                <article class="notification-card" data-notification-id="${item.id}">
                  <div class="notification-card__icon is-muted">${icon("bell")}</div>
                  <div class="notification-card__body">
                    <div class="notification-card__top">
                      <h3>${escapeHtml(item.title)}</h3>
                      <span>${fmtRelative(item.createdAt)}</span>
                    </div>
                    <p>${escapeHtml(item.body)}</p>
                  </div>
                </article>
              `
              )
              .join("")}
          </div>
        `
          : ""
      }

      ${
        hasNotifications
          ? `
          <div class="empty-bell">
            <div class="empty-bell__icon">${icon("bell")}</div>
            <p>You’re all caught up for today.</p>
          </div>
        `
          : `
          <section class="empty-state empty-state--soft">
            <div class="empty-state__icon">${icon("bell")}</div>
            <h3>No notifications yet</h3>
            <p>Scan updates, expert replies, and weekly crop insights will appear here as your activity grows.</p>
            <button class="btn btn--primary btn--inline" id="emptyNotificationScan">Start New Scan</button>
          </section>
        `
      }
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("home"),
    onRight: () => render(),
  });

  elApp.querySelectorAll("[data-notification-id]").forEach((item) => {
    item.addEventListener("click", () => openNotification({ notificationId: item.dataset.notificationId, setHash, toast }));
  });
  document.getElementById("emptyNotificationScan")?.addEventListener("click", () => setHash("capture"));
}

export function renderExpertConnect({ elApp, showBottomNav, setActiveNav, setHash, render, toast }) {
  showBottomNav(true);
  setActiveNav("capture");
  const record = currentAnalysisRecord();
  const image = previewImageSrc(record);
  const hasContext = Boolean(record || state.capture.dataUrl);

  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "back", title: "Expert Connect" })}
      ${
        hasContext
          ? `
          <section class="capture-stage">
            <div class="capture-preview capture-preview--rounded">
              <img src="${image}" alt="Expert request preview" />
              <div class="capture-badge">${icon("camera")} Captured review</div>
            </div>
          </section>
        `
          : `
          <section class="empty-state empty-state--soft">
            <div class="empty-state__icon">${icon("chat")}</div>
            <h3>No scan attached yet</h3>
            <p>Start with a crop scan so your expert receives the image and AI context together.</p>
            <button class="btn btn--primary btn--inline" id="expertNeedsScan">Scan Crop First</button>
          </section>
        `
      }

      <div class="section-head section-head--compact">
        <h2 class="section-heading">Describe the issue</h2>
        <span class="section-tag">Optional</span>
      </div>
      <textarea class="text-area" id="expertMessage" placeholder="E.g. The yellow spots started appearing 3 days ago on the bottom leaves..."></textarea>

      <section class="panel panel--soft panel--with-icon">
        <div class="panel__icon">${icon("shield")}</div>
        <div>
          <h3>Verified Pathologists</h3>
          <p>Your request will be sent to our top 3 certified plant pathologists in Punjab. Expect a response within a few hours.</p>
        </div>
      </section>

      <button class="btn btn--primary btn--block" id="submitExpert">
        Submit to Expert
        <span class="btn__icon">${icon("arrow")}</span>
      </button>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("history"),
    onRight: () => render(),
  });

  document.getElementById("submitExpert").addEventListener("click", () => submitExpert({ setHash, toast }));
  document.getElementById("expertNeedsScan")?.addEventListener("click", () => setHash("capture"));
}

export function renderExpertWait({ elApp, showBottomNav, setHash, toast }) {
  showBottomNav(false);
  elApp.innerHTML = `
    <section class="screen screen--soft processing-screen">
      <div class="screen-shell">
        <section class="processing-hero">
          <div class="processing-ring processing-ring--expert">
            <div class="processing-ring__inner">${icon("chat")}</div>
          </div>
          <h1 class="headline-xl headline-xl--center">Connecting expert…</h1>
          <p class="lead-text lead-text--center">We’re matching you to a certified plant pathologist. This usually takes a few seconds in the demo.</p>
          <div class="stats-row">
            ${statCard("Status", '<span id="expertStatus">Pending</span>', "", true)}
            ${statCard("ETA", '<span id="expertEta">—</span>', "", true)}
          </div>
          <button class="btn btn--ghost btn--block" id="expertBackHome">Back to Home</button>
        </section>
      </div>
    </section>
  `;

  document.getElementById("expertBackHome").addEventListener("click", () => setHash("home"));
  pollExpert({ setHash, toast });
}

export function renderExpertResponse({ elApp, showBottomNav, setActiveNav, setHash, render, toast }) {
  showBottomNav(true);
  setActiveNav("history");
  const response = currentExpertResponse();
  if (!response) return setHash("history");

  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "back", title: "Expert Response Received" })}

      <section class="expert-header">
        <div class="expert-avatar">${icon("profile")}</div>
        <div class="expert-header__body">
          <h2>${escapeHtml(response.expert.name)}</h2>
          <div class="inline-chips">
            <span class="chip chip--success">Available now</span>
            <span class="chip chip--neutral">Responded in 4 min</span>
          </div>
          <p>${escapeHtml(response.expert.title)} • ${escapeHtml(response.expert.region)}</p>
        </div>
      </section>

      <section class="expert-diagnosis">
        <div class="expert-diagnosis__title">${escapeHtml(response.diagnosisTitle)}</div>
        <p>${escapeHtml(response.summary)}</p>
      </section>

      <section class="expert-preview">
        <img src="${previewImageSrc(currentAnalysisRecord())}" alt="Expert reviewed crop" />
        <div class="expert-preview__footer">
          <span class="chip chip--neutral">Confidence</span>
          <strong>${Number(response.confidence || 0).toFixed(0)}%</strong>
        </div>
      </section>

      <div class="section-title">Recommended Action Plan</div>
      <div class="stack-md">
        ${response.actionPlan
          .map(
            (step) => `
            <article class="plan-card">
              <div class="plan-card__icon">${icon("check")}</div>
              <div>
                <h3>${escapeHtml(step.title)}</h3>
                <p>${escapeHtml(step.body)}</p>
              </div>
            </article>
          `
          )
          .join("")}
      </div>

      <div class="section-title">Prescribed Treatment</div>
      <div class="stack-md">
        ${response.prescribedTreatment
          .map(
            (step) => `
            <article class="action-card action-card--paper">
              <div class="action-card__tag">Apply care</div>
              <h3>${escapeHtml(step.title)}</h3>
              <p>${escapeHtml(step.body)}</p>
            </article>
          `
          )
          .join("")}
      </div>

      <section class="followup-card">
        <div class="followup-card__title">${icon("chat")} Follow-up Questions</div>
        <div class="followup-bubble">${escapeHtml(response.followupPrompt)}</div>
        <div class="followup-input">
          <input id="followupInput" placeholder="Type your question here..." />
          <button class="icon-btn icon-btn--solid" id="followupSend" aria-label="Send">${icon("arrow")}</button>
        </div>
      </section>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("history"),
    onRight: () => render(),
  });

  document.getElementById("followupSend").addEventListener("click", () => {
    const value = document.getElementById("followupInput").value.trim();
    if (!value) return toast("Type a question first.");
    toast("Follow-up sent to expert inbox.");
    document.getElementById("followupInput").value = "";
  });
}
