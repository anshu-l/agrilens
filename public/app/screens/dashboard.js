import { cropLibrary } from "/data/library.js";
import { state, persistState } from "/app/state.js";
import { escapeHtml } from "/app/utils.js";
import { icon } from "/app/icons.js";
import { topbar, bindTopbar, statCard } from "/app/ui.js";

const homeShortcuts = [
  { key: "capture", label: "Upload Image", sub: "Quick scan", tone: "green", icon: "upload" },
  { key: "capture", label: "Scan Crop", sub: "Start from leaf photo", tone: "deep", icon: "scan" },
  { key: "history", label: "View History", sub: "Previous diagnoses", tone: "paper", icon: "history" },
  { key: "library", label: "Learn Diseases", sub: "Crop guides", tone: "amber", icon: "book" },
];

const howItWorks = [
  { step: "STEP 1", title: "Capture", body: "Take a clear photo of the affected area." },
  { step: "STEP 2", title: "Analyze", body: "AI reviews symptoms, pattern, and severity." },
  { step: "STEP 3", title: "Solution", body: "Receive treatment suggestions or expert escalation." },
];

const regionalAlerts = [
  {
    crop: "Wheat",
    title: "Current Wheat Rust outbreaks in Punjab region.",
    body: "Local advisories report rising incidence rates. Review prevention measures and verify your crops after any spotting.",
  },
  {
    crop: "Rice",
    title: "Leaf wetness has increased in low-lying rice plots.",
    body: "Warm, humid conditions can accelerate fungal spread. Inspect lower canopy leaves over the next 48 hours.",
  },
];

const profile = {
  name: "Agri Steward",
  badge: "PREMIUM MEMBER",
  region: "Punjab, IN",
};

export function filteredLibrary(query, crop = state.activeCrop) {
  const active = cropLibrary.find((entry) => entry.crop === crop) || cropLibrary[0];
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return active.items;
  return active.items.filter((item) => `${item.name} ${item.desc}`.toLowerCase().includes(normalizedQuery));
}

function rerenderWithSearchFocus({ inputId, value, rerender }) {
  rerender();
  requestAnimationFrame(() => {
    const input = document.getElementById(inputId);
    if (!input) return;
    input.focus();
    input.setSelectionRange(value.length, value.length);
  });
}

export function renderHome({ elApp, showBottomNav, setActiveNav, setHash, render, rerenderHome }) {
  showBottomNav(true);
  setActiveNav("home");
  const alert = regionalAlerts.find((item) => item.crop === state.activeCrop) || regionalAlerts[0];
  const topDiseases = filteredLibrary(state.searchQuery, state.activeCrop).slice(0, 3);

  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "menu", title: "AgriLens" })}

      <section class="hero-block">
        <div class="eyebrow">AI crop assistant</div>
        <h1 class="headline-lg">Detect Crop Diseases Instantly</h1>
        <p class="lead-text">Professional AI diagnostics in the palm of your hand. Protect your yield with proof-based next steps.</p>
      </section>

      <div class="shortcut-grid">
        ${homeShortcuts
          .map(
            (item) => `
            <button class="shortcut-card shortcut-card--${item.tone}" data-shortcut="${item.key}">
              <div class="shortcut-card__icon">${icon(item.icon)}</div>
              <div class="shortcut-card__title">${escapeHtml(item.label)}</div>
              <div class="shortcut-card__sub">${escapeHtml(item.sub)}</div>
            </button>
          `
          )
          .join("")}
      </div>

      <section class="panel panel--soft">
        <div class="section-title">How It Works</div>
        <div class="timeline">
          ${howItWorks
            .map(
              (step) => `
              <div class="timeline-step">
                <div class="timeline-step__bullet">${icon("check")}</div>
                <div>
                  <div class="timeline-step__eyebrow">${escapeHtml(step.step)}</div>
                  <div class="timeline-step__title">${escapeHtml(step.title)}</div>
                  <div class="timeline-step__body">${escapeHtml(step.body)}</div>
                </div>
              </div>
            `
            )
            .join("")}
        </div>
      </section>

      <div class="section-head">
        <div class="section-title">Category</div>
        <h2 class="section-heading">Select Your Crop</h2>
      </div>

      <div class="crop-chip-grid">
        ${cropLibrary
          .map(
            (entry) => `
            <button class="crop-chip ${entry.crop === state.activeCrop ? "is-active" : ""}" data-crop="${entry.crop}">
              <span class="crop-chip__img"><img src="${entry.cropImage}" alt="${escapeHtml(entry.crop)}" class="crop-chip__img"></span>
              <span class="crop-chip__label">${escapeHtml(entry.crop)}</span>
            </button>
          `
          )
          .join("")}
      </div>

      <div class="searchbar">
        <span class="searchbar__icon">${icon("book")}</span>
        <input id="homeSearch" value="${escapeHtml(state.searchQuery)}" placeholder="Search for crops or diseases..." />
      </div>

      <div class="section-head section-head--compact">
        <h2 class="section-heading">Common ${escapeHtml(state.activeCrop)} Diseases</h2>
      </div>

      <div class="disease-stack">
        ${topDiseases
          .map(
            (item, index) => `
            <article class="disease-card disease-card--${index === 0 ? "hero" : "list"}">
              <div class="disease-card__media">
                <img src="${item.image}" alt="${escapeHtml(item.name)}" />
                <span class="pill pill--floating ${index === 0 ? "pill--danger" : "pill--warn"}">
                  ${index === 0 ? "High Risk" : "Seasonal"}
                </span>
              </div>
              <div class="disease-card__body">
                <h3>${escapeHtml(item.name)}</h3>
                <p>${escapeHtml(item.desc)}</p>
                <button class="link-btn" data-open-library="${escapeHtml(item.name)}">Learn More <span>${icon("arrow")}</span></button>
              </div>
            </article>
          `
          )
          .join("")}
      </div>

      <section class="alert-banner">
        <div class="alert-banner__eyebrow">Regional Alert</div>
        <h3>${escapeHtml(alert.title)}</h3>
        <p>${escapeHtml(alert.body)}</p>
        <button class="btn btn--muted btn--inline" id="openAlertLibrary">View Mitigation Steps</button>
      </section>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("notifications"),
    onRight: () => render(),
  });

  elApp.querySelectorAll("[data-shortcut]").forEach((button) => {
    button.addEventListener("click", () => setHash(button.dataset.shortcut));
  });
  elApp.querySelectorAll("[data-crop]").forEach((button) => {
    button.addEventListener("click", () => {
      state.activeCrop = button.dataset.crop;
      persistState();
      rerenderHome();
    });
  });
  document.getElementById("homeSearch").addEventListener("input", (event) => {
    state.searchQuery = event.target.value;
    persistState();
    rerenderWithSearchFocus({
      inputId: "homeSearch",
      value: state.searchQuery,
      rerender: rerenderHome,
    });
  });
  elApp.querySelectorAll("[data-open-library]").forEach((button) => {
    button.addEventListener("click", () => {
      state.libraryQuery = button.dataset.openLibrary;
      persistState();
      setHash("library");
    });
  });
  document.getElementById("openAlertLibrary").addEventListener("click", () => setHash("library"));
}

export function renderLibrary({ elApp, showBottomNav, setActiveNav, setHash, render, toast, rerenderLibrary }) {
  showBottomNav(true);
  setActiveNav("library");

  const activeEntry = cropLibrary.find((entry) => entry.crop === state.activeCrop) || cropLibrary[0];
  const items = filteredLibrary(state.libraryQuery, activeEntry.crop);
  const libraryContent = items.length
    ? `
      <div class="disease-stack">
        ${items
          .map(
            (item, index) => `
            <article class="disease-card disease-card--${index === 0 ? "hero" : "list"}">
              <div class="disease-card__media">
                <img src="${item.image}" alt="${escapeHtml(item.name)}" />
                <span class="pill pill--floating ${index === 0 ? "pill--danger" : "pill--warn"}">
                  ${index === 0 ? "High Risk" : "Seasonal"}
                </span>
              </div>
              <div class="disease-card__body">
                <h3>${escapeHtml(item.name)}</h3>
                <p>${escapeHtml(item.desc)}</p>
                <button class="link-btn" data-library-detail="${escapeHtml(item.name)}">Field Guide <span>${icon("arrow")}</span></button>
              </div>
            </article>
          `
          )
          .join("")}
      </div>
    `
    : `
      <section class="empty-state">
        <div class="empty-state__icon">${icon("book")}</div>
        <h3>No guides match this search</h3>
        <p>Try a broader disease name, or switch crops to explore the available library entries.</p>
        <button class="btn btn--muted btn--inline" id="clearLibrarySearch">Clear Search</button>
      </section>
    `;

  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "menu", title: "AgriLens" })}
      <div class="hero-block hero-block--compact">
        <div class="eyebrow">Knowledge is power</div>
        <h1 class="headline-lg">Crop Library</h1>
      </div>
      <div class="searchbar">
        <span class="searchbar__icon">${icon("book")}</span>
        <input id="librarySearch" value="${escapeHtml(state.libraryQuery)}" placeholder="Search for crops or diseases..." />
      </div>

      <div class="section-title">Category</div>
      <h2 class="section-heading">Select Your Crop</h2>
      <div class="crop-chip-grid">
        ${cropLibrary
          .map(
            (entry) => `
            <button class="crop-chip ${entry.crop === activeEntry.crop ? "is-active" : ""}" data-lib-crop="${entry.crop}">
              <span class="crop-chip__icon">${icon("leaf")}</span>
              <span class="crop-chip__label">${escapeHtml(entry.crop)}</span>
            </button>
          `
          )
          .join("")}
      </div>

      <div class="section-head section-head--compact">
        <h2 class="section-heading">Common ${escapeHtml(activeEntry.crop)} Diseases</h2>
      </div>
      ${libraryContent}
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("help"),
    onRight: () => render(),
  });

  document.getElementById("librarySearch").addEventListener("input", (event) => {
    state.libraryQuery = event.target.value;
    persistState();
    rerenderWithSearchFocus({
      inputId: "librarySearch",
      value: state.libraryQuery,
      rerender: rerenderLibrary,
    });
  });
  elApp.querySelectorAll("[data-lib-crop]").forEach((button) => {
    button.addEventListener("click", () => {
      state.activeCrop = button.dataset.libCrop;
      persistState();
      rerenderLibrary();
    });
  });
  elApp.querySelectorAll("[data-library-detail]").forEach((button) => {
    button.addEventListener("click", () => {
      toast(`${button.dataset.libraryDetail} guide opened.`);
    });
  });
  document.getElementById("clearLibrarySearch")?.addEventListener("click", () => {
    state.libraryQuery = "";
    persistState();
    rerenderLibrary();
  });
}

export function renderHelp({ elApp, showBottomNav, setActiveNav, setHash, render, toast }) {
  showBottomNav(true);
  setActiveNav("home");
  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "back", title: "AgriLens" })}
      <h1 class="headline-lg">How can we help?</h1>
      <p class="lead-text">Find quick answers about crop diagnostics, soil mapping, and account settings below.</p>

      <div class="support-grid">
        <article class="support-card">
          <div class="support-card__icon">${icon("camera")}</div>
          <h3>How to take good photos?</h3>
          <p>Ensure natural lighting and clear focus on a single leaf for the best accuracy.</p>
          <button class="link-btn">Read Guide <span>${icon("arrow")}</span></button>
        </article>
        <article class="support-card support-card--tint">
          <div class="support-card__icon">${icon("spark")}</div>
          <h3>How does the AI work?</h3>
          <p>AgriLens uses deep learning to scan thousands of plant patterns to identify diseases instantly.</p>
        </article>
      </div>

      <div class="section-title">Frequently Asked Questions</div>
      <div class="stack-md">
        <details class="accordion-card">
          <summary>Can I use AgriLens offline?</summary>
          <div class="accordion-card__body">Some local diagnostic guidance can remain available, but live AI analysis and expert workflows need connectivity.</div>
        </details>
        <details class="accordion-card">
          <summary>Is my farm data private?</summary>
          <div class="accordion-card__body">This prototype stores data locally in JSON. In production, all personal and farm data should be protected and access-controlled.</div>
        </details>
        <details class="accordion-card">
          <summary>How to connect with an expert?</summary>
          <div class="accordion-card__body">Open the Expert Connect flow after a scan, add a short description, and wait for a certified plant pathologist response.</div>
        </details>
      </div>

      <section class="support-banner">
        <h3>Still need help?</h3>
        <p>Our agricultural specialists are available 24/7 to assist with your farm management questions.</p>
        <button class="btn btn--muted btn--inline" id="supportCall">Call/Message Support</button>
      </section>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("profile"),
    onRight: () => render(),
  });

  document.getElementById("supportCall").addEventListener("click", () => toast("Support is a UI preview in this build."));
}

export function renderProfile({ elApp, showBottomNav, setActiveNav, setHash, render, toast, rerenderProfile }) {
  showBottomNav(true);
  setActiveNav("profile");
  elApp.innerHTML = `
    <section class="screen">
      ${topbar({ left: "menu", title: "AgriLens" })}
      <section class="profile-hero">
        <div class="profile-avatar">${icon("leaf")}</div>
        <h1 class="headline-lg headline-lg--center">${escapeHtml(profile.name)}</h1>
        <div class="profile-badge">${escapeHtml(profile.badge)}</div>
        <div class="profile-region">${escapeHtml(profile.region)}</div>
      </section>

      <div class="stats-row">
        ${statCard("Confidence", "98%", "success")}
        ${statCard("Crop Scans", String(state.history.length || 42), "warn")}
      </div>

      <div class="settings-stack">
        <button class="setting-row" id="langToggle">
          <span class="setting-row__icon">${icon("book")}</span>
          <span class="setting-row__content">
            <strong>Language</strong>
            <span>English (Hindi Available)</span>
          </span>
          <span class="setting-row__trail">›</span>
        </button>
        <button class="setting-row">
          <span class="setting-row__icon">${icon("leaf")}</span>
          <span class="setting-row__content">
            <strong>Region/Location</strong>
            <span>Punjab, Northern India</span>
          </span>
          <span class="setting-row__trail">›</span>
        </button>
        <button class="setting-row">
          <span class="setting-row__icon">${icon("profile")}</span>
          <span class="setting-row__content">
            <strong>Account Info</strong>
            <span>Edit profile & password</span>
          </span>
          <span class="setting-row__trail">›</span>
        </button>
        <button class="setting-row" id="helpProfile">
          <span class="setting-row__icon">${icon("chat")}</span>
          <span class="setting-row__content">
            <strong>Help & Support</strong>
            <span>Guides & contact</span>
          </span>
          <span class="setting-row__trail">›</span>
        </button>
      </div>

      <button class="btn btn--ghost btn--block btn--danger" id="logoutBtn">
        <span>${icon("logout")}</span>
        Logout
      </button>

      <div class="fine-print">VERSION 2.4.0 [STEWARD GOLD]</div>
    </section>
  `;

  bindTopbar(elApp, {
    onLeft: () => setHash("notifications"),
    onRight: () => render(),
  });

  document.getElementById("langToggle").addEventListener("click", () => {
    state.lang = state.lang === "HI/EN" ? "EN/HI" : "HI/EN";
    persistState();
    rerenderProfile();
  });
  document.getElementById("helpProfile").addEventListener("click", () => setHash("help"));
  document.getElementById("logoutBtn").addEventListener("click", () => {
    state.authMode = "guest";
    persistState();
    toast("Logged out");
    setHash("login");
  });
}
