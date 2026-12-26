// The same values as the colours in globals.css (a canvas cannot read CSS variables).
export const CHART_COLORS = Object.freeze({
  white: "#fff",
  line: "#066561",
  ink: "#10241b",
  slate: "#36463c",
  muted: "#52625a",
  cloud: "#dce4d6",
  success: "#22a06b",
  successWash: "rgb(34 160 107 / .16)",
  low: "#4a86c8",
  danger: "#dc5046",
  dangerWash: "rgb(220 80 70 / .15)",
});

// Charts are drawn on a canvas, so they need the page font and text size set by hand.
export function setChartText(Chart) {
  if (typeof window === "undefined") return;
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.size = 13.5;
  Chart.defaults.color = CHART_COLORS.slate;
}
