export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function fmtDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function fmtRelative(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.max(1, Math.round(diff / 60000));
  if (min < 60) return `${min}m ago`;
  const hrs = Math.round(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

export function confidenceBucket(confidence) {
  const value = Number(confidence || 0);
  if (value >= 85) return "high";
  if (value >= 60) return "medium";
  return "low";
}

export function severityTone(severity) {
  const value = String(severity || "").toLowerCase();
  if (value.includes("high")) return "danger";
  if (value.includes("low")) return "success";
  return "warn";
}

export async function api(path, options = {}) {
  const response = await fetch(path, options);
  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await response.json() : await response.text();
  if (!response.ok) {
    const msg = [data?.error, data?.details].filter(Boolean).join(" - ");
    throw new Error(msg || "Request failed");
  }
  return data;
}
