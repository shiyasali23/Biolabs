import { CLASSES, MODEL_CACHE, MODEL_URL, isSure } from "@/components/scan/scan-utils";

// Finds foods in one photo with the scanner's model, on the visitor's own device.
// The worker stays ready for a minute so a second photo is quick, then its memory is released.
const IDLE_MS = 60000;
// One still photo scores lower than live video, where a food is seen many times.
const PHOTO_SURE = 0.4;
let worker = null, ready = null, idle = 0, nextId = 1;
const waiting = new Map();

function stop(error) {
  worker?.terminate();
  worker = null; ready = null;
  for (const { reject } of waiting.values()) reject(error);
  waiting.clear();
}

function start() {
  if (ready) return ready;
  ready = new Promise((resolve, reject) => {
    worker = new Worker("/scan-worker.js?v=2");
    const fail = message => { const error = new Error(message || "The food model could not run"); reject(error); stop(error); };
    worker.onmessage = ({ data }) => {
      if (data.type === "ready") resolve();
      else if (data.type === "result") { waiting.get(data.id)?.resolve(data.results); waiting.delete(data.id); }
      else if (data.type === "error") fail(data.message);
    };
    worker.onerror = event => fail(event.message);
    worker.postMessage({ type: "init", url: MODEL_URL, cacheName: MODEL_CACHE, classCount: CLASSES.length });
  });
  return ready;
}

// Food names as they are in the database. A word that covers several foods ("Milk") lists its options,
// but only when nothing more exact was found.
export function toFoodNames(results) {
  const found = results.filter(item => isSure(item, PHOTO_SURE)).map(({ cls }) => CLASSES[cls]?.[1] ?? []);
  const exact = found.filter(foods => foods.length === 1);
  return [...new Set((exact.length ? exact : found).flat())];
}

export async function findFoods(file) {
  clearTimeout(idle);
  const bitmap = await createImageBitmap(file);
  try {
    await start();
    const results = await new Promise((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ type: "frame", id, bitmap }, [bitmap]);
    });
    return toFoodNames(results);
  } finally {
    clearTimeout(idle);
    idle = setTimeout(() => { if (!waiting.size) stop(new Error("idle")); }, IDLE_MS);
  }
}
