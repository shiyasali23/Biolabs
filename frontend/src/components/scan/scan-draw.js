import { TONE, describe, isSure } from "./scan-utils";

const INK = "rgba(8,26,21,0.82)", BLOAT_RED = "#ff8b94";
const maskCanvases = new WeakMap();

// Turns a soft 0..255 mask into a small tinted image once, then reuses it every frame.
function maskImage(mask, color) {
  let entry = maskCanvases.get(mask);
  if (entry?.color === color) return entry.canvas;
  const canvas = document.createElement("canvas");
  canvas.width = mask.w; canvas.height = mask.h;
  const context = canvas.getContext("2d");
  const image = context.createImageData(mask.w, mask.h);
  const [r, g, b] = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  for (let i = 0; i < mask.alpha.length; i++) {
    const a = mask.alpha[i];
    image.data[i * 4] = r; image.data[i * 4 + 1] = g; image.data[i * 4 + 2] = b;
    image.data[i * 4 + 3] = a > 128 ? 92 : a > 90 ? 40 : 0;
  }
  context.putImageData(image, 0, 0);
  entry = { canvas, color };
  maskCanvases.set(mask, entry);
  return canvas;
}

export const toScreen = (box, view) => [view.x + box[0] * view.w, view.y + box[1] * view.h, view.x + box[2] * view.w, view.y + box[3] * view.h];

function ring(ctx, x, y, radius, score, color, text) {
  ctx.beginPath(); ctx.arc(x, y, radius + 3, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
  ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.strokeStyle = "rgba(255,255,255,0.2)"; ctx.stroke();
  if (score !== null) {
    ctx.beginPath(); ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, score / 100)); ctx.strokeStyle = color; ctx.stroke();
  }
  ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = `700 ${radius > 14 ? 13 : 12}px ${ctx.fontFamily}`;
  ctx.fillText(text, x, y + 0.5);
}

function brackets(ctx, x1, y1, x2, y2, color) {
  const len = Math.max(8, Math.min(22, (x2 - x1) / 4, (y2 - y1) / 4)), r = 6;
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1 + len); ctx.arcTo(x1, y1, x1 + len, y1, r); ctx.lineTo(x1 + len, y1);
  ctx.moveTo(x2 - len, y1); ctx.arcTo(x2, y1, x2, y1 + len, r); ctx.lineTo(x2, y1 + len);
  ctx.moveTo(x2, y2 - len); ctx.arcTo(x2, y2, x2 - len, y2, r); ctx.lineTo(x2 - len, y2);
  ctx.moveTo(x1 + len, y2); ctx.arcTo(x1, y2, x1, y2 - len, r); ctx.lineTo(x1, y2 - len);
  ctx.stroke();
}

// The name tag, beside the ring, or under it when the screen ends there. A note ("Bloating") goes on a second line under the name;
// if there is no room for both, the name stays.
function pill(ctx, cx, cy, radius, text, maxRight, taken, note) {
  const nameFont = `600 14px ${ctx.fontFamily}`, noteFont = `600 13px ${ctx.fontFamily}`;
  ctx.font = noteFont;
  const noteWidth = note ? ctx.measureText(note).width : 0;
  ctx.font = nameFont;
  const w = Math.max(ctx.measureText(text).width, noteWidth) + 20, h = note ? 44 : 26;
  const beside = cx + radius + 8, fits = beside + w <= maxRight - 4;
  const left = fits ? beside : Math.min(cx - radius - 3, maxRight - w - 4), y = fits ? cy : cy + radius + 7 + h / 2;
  const rect = [left, y - h / 2, left + w, y + h / 2];
  if (taken.some(r => rect[0] < r[2] && r[0] < rect[2] && rect[1] < r[3] && r[1] < rect[3])) { if (note) pill(ctx, cx, cy, radius, text, maxRight, taken); return; }
  taken.push(rect);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(left, y - h / 2, w, h, 13); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(text, left + 10, y + (note ? -8.5 : 0.5));
  if (note) { ctx.font = noteFont; ctx.fillStyle = BLOAT_RED; ctx.fillText(note, left + 10, y + 10); }
}

// Draws every visible food: soft outline fill, corner brackets, a score ring and the name.
export function drawScene(ctx, items, view, scores, selectedId) {
  const { width, height } = view.canvas;
  ctx.clearRect(0, 0, width, height);
  const taken = [];
  items.forEach((item, index) => {
    const info = describe(item.cls, scores);
    const sure = isSure(item);
    const color = sure ? TONE[info.tone] : TONE.none;
    const fade = item.miss ? Math.max(0.15, 1 - item.miss * 0.28) : 1;
    const dim = selectedId && selectedId !== item.id ? 0.35 : 1;
    ctx.globalAlpha = fade * dim;
    const [x1, y1, x2, y2] = toScreen(item.box, view);
    if (sure && item.mask && item.count === 1) {
      const [mx1, my1, mx2, my2] = toScreen(item.mask.box, view);
      ctx.save(); ctx.beginPath(); ctx.rect(x1, y1, x2 - x1, y2 - y1); ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(maskImage(item.mask, color), mx1, my1, mx2 - mx1, my2 - my1);
      ctx.restore();
    }
    ctx.lineWidth = 1.5; ctx.strokeStyle = color.length === 7 ? `${color}66` : color;
    ctx.setLineDash(sure ? [] : [5, 5]);
    ctx.beginPath(); ctx.roundRect(x1, y1, x2 - x1, y2 - y1, 8); ctx.stroke();
    ctx.setLineDash([]);
    if (sure) brackets(ctx, x1, y1, x2, y2, color);
    const small = x2 - x1 < 70 || y2 - y1 < 70;
    const radius = small ? 13 : 16;
    const cx = small ? x1 + radius : x1 + radius + 8, cy = small ? Math.max(radius + 4, y1 - radius - 6) : y1 + radius + 8;
    if (!sure && small) return;
    const score = sure ? info.score : null;
    const spot = [cx - radius - 3, cy - radius - 3, cx + radius + 3, cy + radius + 3];
    if (!sure && taken.some(r => spot[0] < r[2] && r[0] < spot[2] && spot[1] < r[3] && r[1] < spot[3])) return;
    taken.push(spot);
    ring(ctx, cx, cy, radius, score, color, score !== null ? String(score) : info.kind === "other" && sure ? "·" : "?");
    const name = `${info.label}${sure ? "" : "?"}`;
    if (index < 6 && !small) pill(ctx, cx, cy, radius, name, width / view.dpr, taken, sure && info.bloating > 0.66 ? "Bloating" : "");
  });
  ctx.globalAlpha = 1;
}

export function hitTest(items, view, x, y) {
  let hit = null, area = Infinity;
  for (const item of items) {
    const [x1, y1, x2, y2] = toScreen(item.box, view);
    const pad = 12;
    if (x >= x1 - pad && x <= x2 + pad && y >= y1 - pad && y <= y2 + pad) {
      const a = (x2 - x1) * (y2 - y1);
      if (a < area) { area = a; hit = item; }
    }
  }
  return hit;
}
