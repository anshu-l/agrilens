import { state, persistState } from "/app/state.js";
import { escapeHtml } from "/app/utils.js";
import { icon } from "/app/icons.js";
import { placeholderVisual } from "/app/ui.js";

export function renderSplash({ elApp, showBottomNav, clearSplashTimer, setHash }) {
  showBottomNav(false);
  clearSplashTimer();
  elApp.innerHTML = `
    <section class="screen screen--center splash-screen">
      <div class="splash-orb"></div>
      <div class="splash-card">
        <div class="splash-logo">${icon("leaf")}</div>
      </div>
      <h1 class="splash-title">AgriLens</h1>
      <p class="splash-subtitle">SMART CROP DIAGNOSIS</p>
      <div class="splash-dots" aria-hidden="true">
        <span></span><span></span><span class="is-active"></span>
      </div>
      <div class="splash-loader" aria-hidden="true"><span></span></div>
      <div class="splash-caption">Powered by organic AI</div>
    </section>
  `;
  state.splashTimer = setTimeout(() => {
    if (!state.onboardingSeen) {
      setHash("onboarding");
      return;
    }
    setHash(state.authMode && state.authMode !== "guest" ? "home" : "login");
  }, 2400);
}

export function renderOnboarding({
  elApp,
  showBottomNav,
  onboardingSlides,
  setHash,
  rerenderOnboarding,
}) {
  showBottomNav(false);
  const slide = onboardingSlides[state.onboardingIndex];
  elApp.innerHTML = `
    <section class="screen screen--soft">
      <div class="screen-shell">
        <div class="screen-actions screen-actions--end">
          <button class="text-btn" id="skipOnboarding">Skip</button>
        </div>
        <div class="onboarding-visual">
          ${placeholderVisual(slide.accent)}
        </div>
        <div class="headline-xl">${escapeHtml(slide.title)}</div>
        <p class="lead-text">${escapeHtml(slide.body)}</p>
        <div class="pager">
          ${onboardingSlides
            .map((_, index) => `<span class="pager__dot ${index === state.onboardingIndex ? "is-active" : ""}"></span>`)
            .join("")}
        </div>
        <button class="btn btn--primary btn--block" id="nextOnboarding">
          ${state.onboardingIndex === onboardingSlides.length - 1 ? "Get Started" : "Next"}
          <span class="btn__icon">${icon("arrow")}</span>
        </button>
      </div>
    </section>
  `;

  document.getElementById("skipOnboarding").addEventListener("click", () => {
    state.onboardingSeen = true;
    state.onboardingIndex = onboardingSlides.length - 1;
    persistState();
    setHash("login");
  });

  document.getElementById("nextOnboarding").addEventListener("click", () => {
    if (state.onboardingIndex < onboardingSlides.length - 1) {
      state.onboardingIndex += 1;
      persistState();
      rerenderOnboarding();
      return;
    }
    state.onboardingSeen = true;
    persistState();
    setHash("login");
  });
}

export function renderLogin({ elApp, showBottomNav, setHash }) {
  showBottomNav(false);
  elApp.innerHTML = `
    <section class="screen screen--soft login-screen">
      <div class="screen-shell">
        <div class="login-mark">
          <img src="/assets/logo.jpeg" alt="AgriLens Logo" class="logo-image">
        </div>
        <div class="brand-title">AgriLens</div>
        <div class="headline-xl headline-xl--center">Welcome back</div>
        <p class="lead-text lead-text--center">Access your dashboard to manage your harvest.</p>

        <div class="stack-md">
          <button class="btn btn--muted btn--block" id="googleBtn">
            <span class="btn__badge btn__badge--google">G</span>
            Continue with Google
          </button>

          <div class="or-divider"><span>OR</span></div>

          <label class="field-label">EMAIL ADDRESS</label>
          <input class="text-input" placeholder="steward@agrilens.com" />

          <div class="field-row">
            <label class="field-label">PASSWORD</label>
            <button class="text-btn text-btn--small">FORGOT?</button>
          </div>
          <input class="text-input" type="password" value="password" />

          <button class="btn btn--primary btn--block" id="loginBtn">Login</button>
          <button class="btn btn--ghost btn--block" id="guestBtn">Continue as Guest</button>
        </div>

        <div class="feature-grid">
          <div class="feature-card">
            <div class="feature-card__icon">${icon("spark")}</div>
            <div class="feature-card__title">Smart Soil Insights</div>
          </div>
          <div class="feature-card">
            <div class="feature-card__icon">${icon("leaf")}</div>
            <div class="feature-card__title">Area Calibration</div>
          </div>
        </div>

        <div class="fine-print">BY CONTINUING, YOU AGREE TO OUR TERMS OF STEWARDSHIP & PRIVACY</div>
      </div>
    </section>
  `;

  document.getElementById("googleBtn").addEventListener("click", () => {
    state.authMode = "google";
    persistState();
    setHash("home");
  });
  document.getElementById("loginBtn").addEventListener("click", () => {
    state.authMode = "email";
    persistState();
    setHash("home");
  });
  document.getElementById("guestBtn").addEventListener("click", () => {
    state.authMode = "guest";
    persistState();
    setHash("home");
  });
}
