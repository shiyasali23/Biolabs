import CLASSES from "./scan-classes.json";

// Set NEXT_PUBLIC_SCAN_MODEL_URL to serve the model from a CDN (Hugging Face, jsDelivr) instead of our own server.
export const MODEL_URL = process.env.NEXT_PUBLIC_SCAN_MODEL_URL || "/models/food-scan-v1.onnx";
export const MODEL_CACHE = "biolabs-scan-v1";
export const MODEL_MB = 11;
export { CLASSES };

// Score out of 100 = where the food sits in this person's own ranking (100 = best for them, 0 = least good).
export function buildScores(foodsScore) {
  let scores = foodsScore;
  if (typeof scores === "string") { try { scores = JSON.parse(scores); } catch { return new Map(); } }
  const entries = Object.entries(scores || {}).filter(([, value]) => value !== null && value !== "" && Number.isFinite(Number(value))).sort((a, b) => Number(b[1]) - Number(a[1]));
  const last = entries.length - 1;
  return new Map(entries.map(([name], index) => [name, { score: last > 0 ? Math.round((100 * (last - index)) / last) : 100, rank: index + 1, total: entries.length }]));
}

export const verdict = score => score === null || score === undefined ? null : score >= 67 ? { word: "Eat more", tone: "good" } : score >= 34 ? { word: "Okay", tone: "fair" } : { word: "Eat less", tone: "poor" };

// Below SURE the scanner says "maybe" and hides the score until tapped; below SHOW it hides the box.
export const SURE = 0.55, SHOW = 0.35;
// Words the model often gets wrong on shop shelves (apricot, cabbage, almond, pumpkin seed, lemon, measured on test videos) must be extra sure.
const STRICT = new Set([14, 26, 61, 69, 139]);
export const isSure = (item, sure = SURE) => item.conf >= (STRICT.has(item.cls) ? 0.75 : sure);

export const TONE = { good: "#2fd3a8", fair: "#ffc34d", poor: "#ff7a85", none: "#e4e9ec" };

// What a detected class means for this person: one food with a score, a group to pick from, or a food not in their list.
export function describe(cls, scores) {
  const [label, foods] = CLASSES[cls] || ["Food", []];
  if (foods.length === 1) {
    const info = scores.get(foods[0]);
    return { label, kind: "food", foods, score: info?.score ?? null, info, tone: info ? verdict(info.score).tone : "none" };
  }
  if (foods.length > 1) return { label, kind: "group", foods, score: null, tone: "none" };
  return { label, kind: "other", foods, score: null, tone: "none" };
}

const iou = (a, b) => {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 0;
  const inter = w * h;
  return inter / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter);
};

// Keeps boxes steady between frames: a food must be seen twice before it shows, and fades after a few misses.
export function createTracker() {
  let tracks = [], nextId = 1;
  return {
    update(detections, still = false) {
      const used = new Set();
      for (const track of tracks) {
        let match = -1, bestOverlap = 0.25;
        detections.forEach((d, i) => {
          if (used.has(i) || d.cls !== track.cls) return;
          const overlap = iou(track.box, d.box);
          if (overlap > bestOverlap) { bestOverlap = overlap; match = i; }
        });
        if (match < 0) { track.miss++; continue; }
        used.add(match);
        const d = detections[match];
        track.box = track.box.map((v, k) => v + (d.box[k] - v) * 0.55);
        track.conf = track.conf * 0.4 + d.conf * 0.6;
        track.hits++; track.miss = 0;
        if (d.mask) track.mask = d.mask;
      }
      detections.forEach((d, i) => { if (!used.has(i)) tracks.push({ id: nextId++, cls: d.cls, box: d.box, conf: d.conf, mask: d.mask, hits: still ? 2 : 1, miss: 0 }); });
      tracks = tracks.filter(t => t.miss <= 3);
      return tracks;
    },
    visible() { return tracks.filter(t => t.conf >= SHOW && (t.hits >= 2 || t.conf >= 0.6)); },
    clear() { tracks = []; },
  };
}

// Many boxes of the same food side by side (a crate of oranges) become one labelled area.
export function groupCrowds(tracks) {
  const byClass = new Map();
  for (const t of tracks) byClass.set(t.cls, [...(byClass.get(t.cls) || []), t]);
  const items = [];
  for (const [cls, list] of byClass) {
    if (list.length < 3) { list.forEach(t => items.push({ ...t, count: 1 })); continue; }
    const parent = list.map((_, i) => i);
    const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const near = (a, b) => {
      const gap = 0.6 * Math.min(a[2] - a[0], a[3] - a[1], b[2] - b[0], b[3] - b[1]);
      return a[0] - gap < b[2] && b[0] - gap < a[2] && a[1] - gap < b[3] && b[1] - gap < a[3];
    };
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (near(list[i].box, list[j].box)) parent[find(i)] = find(j);
    const clusters = new Map();
    list.forEach((t, i) => clusters.set(find(i), [...(clusters.get(find(i)) || []), t]));
    for (const members of clusters.values()) {
      if (members.length < 3) { members.forEach(t => items.push({ ...t, count: 1 })); continue; }
      const box = [Math.min(...members.map(m => m.box[0])), Math.min(...members.map(m => m.box[1])), Math.max(...members.map(m => m.box[2])), Math.max(...members.map(m => m.box[3]))];
      items.push({ id: `c${cls}-${members[0].id}`, cls, box, conf: Math.max(...members.map(m => m.conf)), count: members.length, miss: Math.min(...members.map(m => m.miss)) });
    }
  }
  return items.sort((a, b) => (b.box[2] - b.box[0]) * (b.box[3] - b.box[1]) - (a.box[2] - a.box[0]) * (a.box[3] - a.box[1]));
}

// Plural names for the food list ("Oranges", "Cherries"). Foods you don't count stay as they are.
const SAME = new Set(["Spinach", "Kale", "Lettuce", "Broccoli", "Cauliflower", "Cabbage", "Garlic", "Chives", "Celery", "Asparagus", "Fennel", "Basil", "Cilantro", "Parsley", "Mint", "Thyme", "Rosemary", "Oregano", "Ginger", "Turmeric", "Horseradish", "Wheat", "Rice", "Corn", "Barley", "Oats", "Millet", "Salmon", "Mackerel", "Tuna", "Shrimp", "Chicken", "Beef", "Lamb", "Pork", "Bacon", "Ham", "Salami", "Pepperoni", "Butter", "Ghee", "Cookies", "Bread", "Ice Cream", "Cake", "Cereal", "Oatmeal", "Coca Cola", "Pepsi", "Coffee", "Tea", "Lemonade", "Beer", "Mayonnaise", "Guacamole", "Salsa", "Ketchup", "Popcorn", "Beef Jerky", "French Fries", "Pizza", "Mushrooms", "Sprouts", "White fish", "Milk", "Cheese", "Yogurt", "Dill", "Green beans", "Watermelon", "Muskmelon", "Pumpkin", "Butternut Squash", "Cassava"]);
export function plural(name) {
  if (SAME.has(name)) return name;
  if (/[^aeiou]y$/.test(name)) return name.slice(0, -1) + "ies";
  if (/(s|x|ch|sh)$/.test(name) || /(Potato|Tomato|Mango)$/.test(name)) return name + "es";
  return name + "s";
}
