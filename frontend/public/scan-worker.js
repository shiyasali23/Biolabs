/* Biolabs food scanner worker.
   Loads the food model once (kept in the browser's Cache Storage), then finds foods in camera frames.
   Runs on WebGPU when the device has it, otherwise on WebAssembly. Nothing leaves the device. */
const ORT_BASE = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/";
// iPhone and iPad browsers (all WebKit) crash on WebGPU here, so they get the smaller WASM only build.
const APPLE_WEBKIT = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium|Edg\//.test(navigator.userAgent);
importScripts(ORT_BASE + (APPLE_WEBKIT ? "ort.wasm.min.js" : "ort.webgpu.min.js"));

const SIZE = 640, ANCHORS = 8400, MASK_DIMS = 32, PROTO = 160;
const MIN_CONF = 0.3, MAX_RESULTS = 40, MAX_MASKS = 8;
let session, backend, classes, canvas, ctx, input;

const post = (message, transfer) => self.postMessage(message, transfer || []);

async function readModel(url, cacheName) {
  const cache = await caches.open(cacheName);
  // Drop caches from older model versions so phones do not keep two copies.
  for (const key of await caches.keys()) if (key.startsWith("biolabs-scan-") && key !== cacheName) caches.delete(key);
  const cached = await cache.match(url);
  if (cached) return cached.arrayBuffer();
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error("download");
  const total = Number(response.headers.get("content-length")) || 0;
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0, lastSent = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    const now = Date.now();
    if (total && now - lastSent > 120) { lastSent = now; post({ type: "progress", value: loaded / total }); }
  }
  const blob = new Blob(chunks);
  await cache.put(url, new Response(blob, { headers: { "content-type": "application/octet-stream" } }));
  return blob.arrayBuffer();
}

async function init({ url, cacheName, classCount, backend: wanted, oneThread }) {
  classes = classCount;
  const model = await readModel(url, cacheName);
  post({ type: "progress", value: 1 });
  ort.env.wasm.wasmPaths = ORT_BASE;
  ort.env.wasm.numThreads = self.crossOriginIsolated && !oneThread ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
  const create = executionProvider => ort.InferenceSession.create(model, { executionProviders: [executionProvider], graphOptimizationLevel: "all" });
  if (self.navigator.gpu && !APPLE_WEBKIT && wanted !== "wasm") {
    try { session = await create("webgpu"); backend = "webgpu"; } catch { session = null; }
  }
  if (!session) { session = await create("wasm"); backend = "wasm"; }
  canvas = new OffscreenCanvas(SIZE, SIZE);
  ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  input = new Float32Array(3 * SIZE * SIZE);
  // One warm up pass so the first real frame is not slow.
  await session.run({ images: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]) });
  post({ type: "ready", backend, threads: backend === "wasm" ? ort.env.wasm.numThreads : 0 });
}

const iou = (a, b) => {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w <= 0 || h <= 0) return 0;
  const inter = w * h;
  return inter / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter);
};

async function detect(bitmap) {
  const width = bitmap.width, height = bitmap.height;
  const scale = SIZE / Math.max(width, height);
  const drawW = Math.round(width * scale), drawH = Math.round(height * scale);
  const padX = (SIZE - drawW) / 2, padY = (SIZE - drawH) / 2;
  ctx.fillStyle = "#727272";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(bitmap, padX, padY, drawW, drawH);
  bitmap.close();
  const pixels = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const plane = SIZE * SIZE;
  for (let i = 0, p = 0; i < plane; i++, p += 4) {
    input[i] = pixels[p] / 255;
    input[i + plane] = pixels[p + 1] / 255;
    input[i + 2 * plane] = pixels[p + 2] / 255;
  }
  const outputs = await session.run({ images: new ort.Tensor("float32", input, [1, 3, SIZE, SIZE]) });
  const raw = outputs.output0.data, protos = outputs.output1.data;

  // Best class for every anchor (rows are laid out class by class).
  const best = new Float32Array(ANCHORS), bestClass = new Uint16Array(ANCHORS);
  for (let c = 0; c < classes; c++) {
    const row = (4 + c) * ANCHORS;
    for (let a = 0; a < ANCHORS; a++) { const v = raw[row + a]; if (v > best[a]) { best[a] = v; bestClass[a] = c; } }
  }
  const candidates = [];
  for (let a = 0; a < ANCHORS; a++) {
    if (best[a] < MIN_CONF) continue;
    const cx = raw[a], cy = raw[ANCHORS + a], w = raw[2 * ANCHORS + a], h = raw[3 * ANCHORS + a];
    candidates.push({ a, cls: bestClass[a], conf: best[a], box: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2] });
  }
  candidates.sort((x, y) => y.conf - x.conf);
  // Remove duplicates: same food overlapping, or any two labels on almost the same spot.
  const kept = [];
  for (const c of candidates) {
    if (kept.some(k => { const o = iou(k.box, c.box); return (k.cls === c.cls && o > 0.5) || o > 0.8; })) continue;
    kept.push(c);
    if (kept.length >= MAX_RESULTS) break;
  }

  const results = [], transfer = [];
  kept.forEach((k, index) => {
    // Back from model space to 0..1 of the frame that was sent.
    const toX = x => Math.min(1, Math.max(0, (x - padX) / drawW)), toY = y => Math.min(1, Math.max(0, (y - padY) / drawH));
    const item = { cls: k.cls, conf: Math.round(k.conf * 1000) / 1000, box: [toX(k.box[0]), toY(k.box[1]), toX(k.box[2]), toY(k.box[3])] };
    if (index < MAX_MASKS) {
      const x1 = Math.max(0, Math.floor(k.box[0] / 4)), y1 = Math.max(0, Math.floor(k.box[1] / 4));
      const x2 = Math.min(PROTO, Math.ceil(k.box[2] / 4)), y2 = Math.min(PROTO, Math.ceil(k.box[3] / 4));
      const mw = x2 - x1, mh = y2 - y1;
      if (mw > 1 && mh > 1) {
        const coeffs = new Float32Array(MASK_DIMS);
        for (let m = 0; m < MASK_DIMS; m++) coeffs[m] = raw[(4 + classes + m) * ANCHORS + k.a];
        const alpha = new Uint8ClampedArray(mw * mh);
        for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
          const offset = (y1 + y) * PROTO + (x1 + x);
          let sum = 0;
          for (let m = 0; m < MASK_DIMS; m++) sum += coeffs[m] * protos[m * PROTO * PROTO + offset];
          alpha[y * mw + x] = 255 / (1 + Math.exp(-sum));
        }
        item.mask = { box: [toX(x1 * 4), toY(y1 * 4), toX(x2 * 4), toY(y2 * 4)], w: mw, h: mh, alpha };
        transfer.push(alpha.buffer);
      }
    }
    results.push(item);
  });
  return { results, transfer };
}

self.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") await init(data);
    else if (data.type === "frame") {
      const started = performance.now();
      const { results, transfer } = await detect(data.bitmap);
      post({ type: "result", id: data.id, results, ms: Math.round(performance.now() - started) }, transfer);
    }
  } catch (error) {
    if (data.bitmap) data.bitmap.close?.();
    post({ type: "error", stage: data.type, message: String(error?.message || error) });
  }
};
