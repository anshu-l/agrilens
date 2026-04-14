import {
  state,
  persistState,
  hydrateState,
} from "/app/state.js";
import {
  renderSplash as renderSplashScreen,
  renderOnboarding as renderOnboardingScreen,
  renderLogin as renderLoginScreen,
} from "/app/screens/landing.js";
import {
  renderHome as renderHomeScreen,
  renderLibrary as renderLibraryScreen,
  renderHelp as renderHelpScreen,
  renderProfile as renderProfileScreen,
} from "/app/screens/dashboard.js";
import {
  renderCapture as renderCaptureScreen,
  renderConfirm as renderConfirmScreen,
  renderProcessing as renderProcessingScreen,
  renderResult as renderResultScreen,
  renderDetailed as renderDetailedScreen,
} from "/app/screens/scan-flow.js";
import {
  refreshHistory as refreshHistoryData,
  renderHistory as renderHistoryScreen,
  refreshNotifications as refreshNotificationsData,
  renderNotifications as renderNotificationsScreen,
  renderExpertConnect as renderExpertConnectScreen,
  renderExpertWait as renderExpertWaitScreen,
  renderExpertResponse as renderExpertResponseScreen,
} from "/app/screens/activity.js";
import { setupShell, updateBottomNavCaptureState } from "/app/app-shell.js";
import { createRenderer } from "/app/router.js";

const elApp = document.getElementById("app");
const bottomNav = document.getElementById("bottomNav");
const fileInput = document.getElementById("fileInput");

const onboardingSlides = [
  {
    title: "Capture crop images easily",
    body: "Simply aim your camera at any plant leaf to begin the instant health check.",
    accent: "capture",
  },
  {
    title: "Analyze with Agri-AI",
    body: "Gemini Vision reviews disease patterns, severity, and symptoms in a few seconds.",
    accent: "analyze",
  },
  {
    title: "Get a safer next step",
    body: "Use confidence-aware recommendations or escalate uncertain cases to an expert.",
    accent: "solution",
  },
];

function setHash(route, params = "") {
  location.hash = params ? `#/${route}?${params}` : `#/${route}`;
}

function getRoute() {
  const raw = location.hash || "#/splash";
  const [, routePart = "splash"] = raw.split("#/");
  const [route = "splash"] = routePart.split("?");
  return route.trim() || "splash";
}

function showBottomNav(show) {
  bottomNav.classList.toggle("is-hidden", !show);
}

function setActiveNav(route) {
  [...bottomNav.querySelectorAll(".bn-item")].forEach((button) => {
    button.classList.toggle("is-active", button.dataset.route === route);
  });
}

function toast(message) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add("on");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.classList.remove("on"), 2400);
}

function renderSplash() {
  renderSplashScreen({
    elApp,
    showBottomNav,
    clearSplashTimer: () => clearTimeout(state.splashTimer),
    setHash,
  });
}

function renderOnboarding() {
  renderOnboardingScreen({
    elApp,
    showBottomNav,
    onboardingSlides,
    setHash,
    rerenderOnboarding: renderOnboarding,
  });
}

function renderLogin() {
  renderLoginScreen({ elApp, showBottomNav, setHash });
}

function renderHome() {
  renderHomeScreen({ elApp, showBottomNav, setActiveNav, setHash, render, rerenderHome: renderHome });
}

function renderCapture() {
  renderCaptureScreen({ elApp, showBottomNav, setActiveNav, setHash, render, toast, fileInput });
}

function renderConfirm() {
  renderConfirmScreen({ elApp, showBottomNav, setActiveNav, setHash, render });
}

function renderProcessing() {
  renderProcessingScreen({
    elApp,
    showBottomNav,
    setHash,
    render,
    refreshHistory,
    refreshNotifications,
    toast,
  });
}

function renderResult(mode) {
  renderResultScreen({ elApp, showBottomNav, setActiveNav, setHash, render, toast, mode });
}

function renderDetailed() {
  renderDetailedScreen({ elApp, showBottomNav, setActiveNav, setHash, render });
}

async function refreshHistory() {
  return refreshHistoryData();
}

async function renderHistory() {
  return renderHistoryScreen({
    elApp,
    showBottomNav,
    setActiveNav,
    setHash,
    render,
    toast,
    rerenderHistory: renderHistory,
  });
}

function renderLibrary() {
  renderLibraryScreen({ elApp, showBottomNav, setActiveNav, setHash, render, toast, rerenderLibrary: renderLibrary });
}

function renderHelp() {
  renderHelpScreen({ elApp, showBottomNav, setActiveNav, setHash, render, toast });
}

function renderProfile() {
  renderProfileScreen({ elApp, showBottomNav, setActiveNav, setHash, render, toast, rerenderProfile: renderProfile });
}

async function refreshNotifications() {
  return refreshNotificationsData();
}

async function renderNotifications() {
  return renderNotificationsScreen({ elApp, showBottomNav, setActiveNav, setHash, render, toast });
}

function renderExpertConnect() {
  renderExpertConnectScreen({ elApp, showBottomNav, setActiveNav, setHash, render, toast });
}

function renderExpertWait() {
  renderExpertWaitScreen({ elApp, showBottomNav, setHash, toast });
}

function renderExpertResponse() {
  renderExpertResponseScreen({ elApp, showBottomNav, setActiveNav, setHash, render, toast });
}

const render = createRenderer({
  getRoute,
  setHash,
  beforeRender: () => updateBottomNavCaptureState(bottomNav),
  routes: {
    splash: renderSplash,
    onboarding: renderOnboarding,
    login: renderLogin,
    home: renderHome,
    capture: renderCapture,
    confirm: renderConfirm,
    processing: renderProcessing,
    "result-high": () => renderResult("high"),
    "result-medium": () => renderResult("medium"),
    "result-low": () => renderResult("low"),
    detailed: renderDetailed,
    history: renderHistory,
    library: renderLibrary,
    profile: renderProfile,
    help: renderHelp,
    notifications: renderNotifications,
    "expert-connect": renderExpertConnect,
    "expert-wait": renderExpertWait,
    "expert-response": renderExpertResponse,
  },
});

setupShell({ bottomNav, fileInput, setHash, renderCapture, render });

hydrateState();
window.addEventListener("hashchange", render);
refreshHistory().catch(() => {
  state.history = [];
});
refreshNotifications().catch(() => {
  state.notifications = [];
});
render();
