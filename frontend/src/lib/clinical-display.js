// Display rules only: never alters values sent to a clinical model.
export function numeric(value) {
  if (value == null || typeof value === "boolean" || String(value).trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
export function rangeStatus(item) {
  const value = numeric(item.value), min = numeric(item.healthy_min), max = numeric(item.healthy_max);
  if (value == null || min == null || max == null || min > max) return "unknown";
  return value < min ? "low" : value > max ? "high" : "normal";
}
export const statusLabels = { normal: "Within range", high: "Above range", low: "Below range", unknown: "Range unavailable" };
export const statusClasses = { normal: "bio-status-normal", high: "bio-status-danger", low: "bio-status-low", unknown: "bio-status text-[var(--ink-2)] bg-[var(--paper)]" };
// The colour of a prediction outcome: --good-mark, --warn-mark, --bad-mark or --neutral-mark.
export const outcomeTone = label => ({ Negative: "good", Healthy: "good", Hepatitis: "warn", Fibrosis: "warn", Cirrhosis: "bad", Positive: "bad" })[label] || "neutral";
export function formatNumber(value) { const number=numeric(value); return number == null ? "—" : new Intl.NumberFormat("en", { maximumFractionDigits: Math.abs(number)>0 && Math.abs(number)<.01 ? 6 : 2 }).format(number); }
// The month is written out, so 4/1 can never be read as 1 April in one country and 4 January in another.
export const formatDate = value => new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
