const STORAGE_KEY = "agrilens-app-state-v1";

export const state = {
  lang: "HI/EN",
  authMode: "guest",
  onboardingIndex: 0,
  onboardingSeen: false,
  splashTimer: null,
  activeCrop: "Rice",
  searchQuery: "",
  libraryQuery: "",
  historyFilter: "all",
  notifications: [],
  history: [],
  capture: {
    file: null,
    dataUrl: "",
    quality: null,
  },
  analysis: null,
  analysisSourceId: null,
  lastHistoryId: null,
  selectedHistoryId: null,
  expert: {
    requestId: null,
    response: null,
  },
  toastTimer: null,
  processingStartedAt: 0,
};

function readPersistedState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

export function persistState() {
  const payload = {
    lang: state.lang,
    authMode: state.authMode,
    onboardingIndex: state.onboardingIndex,
    onboardingSeen: state.onboardingSeen,
    activeCrop: state.activeCrop,
    searchQuery: state.searchQuery,
    libraryQuery: state.libraryQuery,
    lastHistoryId: state.lastHistoryId,
    selectedHistoryId: state.selectedHistoryId,
    analysisSourceId: state.analysisSourceId,
    expert: {
      requestId: state.expert.requestId,
    },
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export function hydrateState() {
  const persisted = readPersistedState();
  state.lang = persisted.lang || state.lang;
  state.authMode = persisted.authMode || state.authMode;
  state.onboardingIndex = Number.isInteger(persisted.onboardingIndex) ? persisted.onboardingIndex : state.onboardingIndex;
  state.onboardingSeen = Boolean(persisted.onboardingSeen);
  state.activeCrop = persisted.activeCrop || state.activeCrop;
  state.searchQuery = persisted.searchQuery || "";
  state.libraryQuery = persisted.libraryQuery || "";
  state.historyFilter = "all";
  state.lastHistoryId = persisted.lastHistoryId || null;
  state.selectedHistoryId = persisted.selectedHistoryId || null;
  state.analysisSourceId = persisted.analysisSourceId || null;
  state.expert.requestId = persisted.expert?.requestId || null;
}

export function getSelectedHistory() {
  if (!state.selectedHistoryId) return null;
  return state.history.find((item) => item.id === state.selectedHistoryId) || null;
}

export function getCurrentHistoryMatch() {
  if (state.analysisSourceId) {
    const item = state.history.find((entry) => entry.id === state.analysisSourceId);
    if (item) return item;
  }
  if (state.lastHistoryId) {
    const item = state.history.find((entry) => entry.id === state.lastHistoryId);
    if (item) return item;
  }
  return null;
}

export function currentExpertResponse() {
  return state.expert.response || getSelectedHistory()?.expertResponse || getCurrentHistoryMatch()?.expertResponse || null;
}

export function currentAnalysisRecord() {
  const selected = getSelectedHistory();
  if (selected?.analysis) return selected;
  const matched = getCurrentHistoryMatch();
  if (matched?.analysis) return matched;
  if (!state.analysis) return null;
  return {
    id: state.lastHistoryId,
    disease: state.analysis.disease,
    confidence: state.analysis.confidence,
    severity: state.analysis.severity,
    cropType: state.analysis.cropType || state.activeCrop,
    imageBase64: state.capture.dataUrl ? state.capture.dataUrl.split(",")[1] : null,
    imageMime: state.capture.file?.type || "image/jpeg",
    createdAt: new Date().toISOString(),
    analysis: state.analysis,
    status: "AI",
  };
}

export function previewImageSrc(record) {
  if (record?.imageBase64 && record?.imageMime) return `data:${record.imageMime};base64,${record.imageBase64}`;
  if (state.capture.dataUrl) return state.capture.dataUrl;
  return "/assets/leaf.svg";
}
