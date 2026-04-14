import { state, persistState } from "/app/state.js";
import { fileToDataUrl } from "/app/screens/scan-flow.js";

export function updateBottomNavCaptureState(bottomNav) {
  const captureButton = bottomNav.querySelector('[data-route="capture"]');
  captureButton?.classList.toggle("has-image", Boolean(state.capture.dataUrl));
}

export function setupShell({ bottomNav, fileInput, setHash, renderCapture, render }) {
  bottomNav.addEventListener("click", (event) => {
    const button = event.target.closest("[data-route]");
    if (!button) return;
    const route = button.dataset.route;
    if (button.dataset.route === "history") {
      state.historyFilter = "all";
      persistState();
    }
    const nextHash = `#/${route}`;
    if ((location.hash || "#/splash").split("?")[0] === nextHash) {
      render();
      return;
    }
    setHash(route);
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    state.capture.file = file;
    state.capture.dataUrl = await fileToDataUrl(file);
    state.capture.quality = null;
    persistState();
    renderCapture();
  });
}
