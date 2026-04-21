import { state, persistState } from "/app/state.js";
import { escapeHtml, confidenceBucket, severityTone } from "/app/utils.js";
import { icon } from "/app/icons.js";

export function severityChip(severity) {
  const tone = severityTone(severity);
  return `<span class="chip ${tone}">${escapeHtml(severity || "Medium")} Severity</span>`;
}

export function confidenceBadge(confidence) {
  const bucket = confidenceBucket(confidence);
  const label =
    bucket === "high" ? "High Confidence" : bucket === "medium" ? "Medium Confidence" : "Low Confidence";
  return `<span class="chip ${bucket}">${escapeHtml(label)}</span>`;
}

export function brandMark() {
  return `
    <div class="brand-mark">
      <span class="brand-mark__icon"><img src="assets/logo.jpeg" alt="AgriLens Logo"></span>
      <span class="brand-mark__text">AgriLens</span>
    </div>
  `;
}

export function topbar({ left = "menu", title = "AgriLens", right = state.lang, nav = true } = {}) {
  const leftIcon = left === "back" ? "back" : "menu";
  return `
    <header class="topbar">
      <button class="icon-btn" data-top-left="${left}" aria-label="${left === "back" ? "Back" : "Menu"}">
        ${icon(leftIcon)}
      </button>
      <div class="topbar__title">${title === "AgriLens" ? brandMark() : `<span class="topbar__label">${escapeHtml(title)}</span>`}</div>
      ${
        nav
          ? `<button class="pill lang-pill" data-lang-toggle="true" aria-label="Language toggle">${escapeHtml(right)}</button>`
          : `<div class="topbar__slot"></div>`
      }
    </header>
  `;
}

export function bindTopbar(elApp, { onLeft, onRight } = {}) {
  const leftButton = elApp.querySelector("[data-top-left]");
  const langButton = elApp.querySelector("[data-lang-toggle]");
  if (leftButton && onLeft) leftButton.addEventListener("click", onLeft);
  if (langButton && onRight) {
    langButton.addEventListener("click", () => {
      state.lang = state.lang === "HI/EN" ? "EN/HI" : "HI/EN";
      persistState();
      onRight();
    });
  }
}

export function statCard(label, value, tone = "", allowHtml = false) {
  return `
    <div class="stat-card ${tone}">
      <div class="stat-card__label">${escapeHtml(label)}</div>
      <div class="stat-card__value">${allowHtml ? value : escapeHtml(value)}</div>
    </div>
  `;
}

export function placeholderVisual(accent) {
  return `
    <div class="art art--${accent}">
      <div class="art__panel">
        <div class="art__glow"></div>
        <div class="art__leaf">${icon("leaf")}</div>
      </div>
    </div>
  `;
}
