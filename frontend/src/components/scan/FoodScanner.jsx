"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X, SwitchCamera, Pause, Play, ImagePlus, Camera, ScanLine, ShieldCheck } from "lucide-react";
import { useUser } from "@/contexts/userContext";
import { CLASSES, MODEL_CACHE, MODEL_MB, MODEL_URL, buildScores, isSure, createTracker, describe, groupCrowds, verdict, plural, TONE } from "./scan-utils";
import { drawScene, hitTest } from "./scan-draw";
import styles from "./FoodScanner.module.css";

const cameraError = error => {
  if (!navigator.mediaDevices?.getUserMedia) return "This browser cannot open the camera here. Open the page in Chrome or Safari, or scan a photo instead.";
  if (error?.name === "NotAllowedError") return "Camera access is blocked. Allow the camera for this site in your browser settings, then try again.";
  if (error?.name === "NotFoundError" || error?.name === "OverconstrainedError") return "No camera was found on this device. You can scan a photo instead.";
  return "The camera could not start. Close other apps using it, then try again.";
};

function Ring({ score, tone, size = 44 }) {
  const r = size / 2 - 4, c = 2 * Math.PI * r;
  return <svg className={styles.ring} width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
    <circle cx={size / 2} cy={size / 2} r={r} className={styles.ringTrack} />
    <circle cx={size / 2} cy={size / 2} r={r - 2} className={styles.ringFill} />
    {score !== null && <circle cx={size / 2} cy={size / 2} r={r} stroke={TONE[tone]} strokeDasharray={`${c * Math.max(0.02, score / 100)} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} className={styles.ringArc} />}
    <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" style={{ fontSize: size * 0.3 }}>{score ?? (tone === "none" ? "?" : "")}</text>
  </svg>;
}

export default function FoodScanner() {
  const router = useRouter();
  const { isLogined, isSample, loadDummyUserData, userDataLoading, foodsScore } = useUser();
  const allowed = isLogined || isSample;
  const scores = useMemo(() => buildScores(foodsScore), [foodsScore]);
  const [sampleState, setSampleState] = useState("");
  const [model, setModel] = useState({ status: "idle", progress: 0, backend: "" });
  const [camera, setCamera] = useState({ status: "idle", message: "", facing: "environment", count: 0 });
  const [mode, setMode] = useState("camera");
  const [paused, setPaused] = useState(false);
  const [tray, setTray] = useState([]);
  const [selected, setSelected] = useState(null);
  const [stats, setStats] = useState({ fps: 0, ms: 0 });
  const [debug, setDebug] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const stageRef = useRef(null), videoRef = useRef(null), canvasRef = useRef(null), photoRef = useRef(null), fileRef = useRef(null);
  const live = useRef({ worker: null, busy: false, frameId: 0, view: null, crop: null, items: [], tracker: createTracker(), times: [], photoBitmap: null });
  const scoresRef = useRef(scores);
  const selectedRef = useRef(null);
  scoresRef.current = scores;
  live.current.mode = mode;
  selectedRef.current = selected?.id ?? null;

  useEffect(() => { setDebug(new URLSearchParams(location.search).has("debug")); }, []);

  // Worker and model: start loading as soon as the person may scan.
  useEffect(() => {
    if (!allowed) return;
    const state = live.current;
    const worker = new Worker("/scan-worker.js");
    state.worker = worker;
    setModel({ status: "loading", progress: 0, backend: "" });
    worker.onmessage = ({ data }) => {
      if (data.type === "progress") setModel(m => ({ ...m, progress: data.value }));
      else if (data.type === "ready") setModel({ status: "ready", progress: 1, backend: data.backend });
      else if (data.type === "error") { state.busy = false; if (data.stage === "init") setModel({ status: "error", progress: 0, backend: "" }); }
      else if (data.type === "result") {
        state.busy = false;
        const still = data.id < 0;
        if (still !== (state.mode === "photo")) return;
        if (still) state.tracker.clear();
        state.tracker.update(data.results, still);
        const now = performance.now();
        state.times = [...state.times.filter(t => now - t < 1000), now];
        state.lastMs = data.ms;
      }
    };
    worker.postMessage({ type: "init", url: MODEL_URL, cacheName: MODEL_CACHE, classCount: CLASSES.length });
    return () => { worker.terminate(); state.worker = null; state.busy = false; };
  }, [allowed, attempt]);

  const stopCamera = useCallback(() => {
    const video = videoRef.current;
    video?.srcObject?.getTracks?.().forEach(track => track.stop());
    if (video) video.srcObject = null;
  }, []);

  const startCamera = useCallback(async (facing = camera.facing) => {
    stopCamera();
    setCamera(c => ({ ...c, status: "starting", message: "" }));
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } } });
      const video = videoRef.current;
      if (!video) { stream.getTracks().forEach(t => t.stop()); return; }
      video.removeAttribute("src");
      video.srcObject = stream;
      await video.play().catch(() => {});
      const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
      setCamera({ status: "on", message: "", facing, count: devices.filter(d => d.kind === "videoinput").length });
      setMode("camera"); setPaused(false); live.current.tracker.clear();
    } catch (error) {
      setCamera(c => ({ ...c, status: "error", message: cameraError(error) }));
    }
  }, [camera.facing, stopCamera]);

  useEffect(() => { if (allowed) startCamera(); return stopCamera; }, [allowed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stop the camera while the tab is hidden, restart when it comes back.
  useEffect(() => {
    if (!allowed) return;
    const onVisible = () => { if (document.hidden) stopCamera(); else if (mode === "camera" && camera.status === "on") startCamera(camera.facing); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [allowed, mode, camera.status, camera.facing, startCamera, stopCamera]);

  // Where the picture sits on screen. Camera fills the screen (cover); a photo is shown whole (contain).
  const measure = useCallback(() => {
    const stage = stageRef.current, canvas = canvasRef.current, state = live.current;
    if (!stage || !canvas) return null;
    const W = stage.clientWidth, H = stage.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    if (mode === "photo" && state.photoBitmap) {
      const { width: iw, height: ih } = state.photoBitmap, s = Math.min(W / iw, H / ih);
      return { x: (W - iw * s) / 2, y: (H - ih * s) / 2, w: iw * s, h: ih * s, dpr, canvas };
    }
    const video = videoRef.current, vw = video?.videoWidth, vh = video?.videoHeight;
    if (!vw || !vh) return null;
    const s = Math.max(W / vw, H / vh);
    state.crop = { sx: (vw - W / s) / 2, sy: (vh - H / s) / 2, sw: W / s, sh: H / s };
    return { x: 0, y: 0, w: W, h: H, dpr, canvas };
  }, [mode]);

  // One loop: send a frame when the worker is free, draw every screen refresh.
  useEffect(() => {
    if (!allowed) return;
    const state = live.current;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.fontFamily = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
    let raf = 0, lastTray = 0;
    const loop = async now => {
      raf = requestAnimationFrame(loop);
      const view = measure();
      if (!view) return;
      state.view = view;
      const video = videoRef.current;
      if (mode === "camera" && !paused && model.status === "ready" && !state.busy && state.worker && video?.readyState >= 2 && state.crop) {
        state.busy = true;
        const { sx, sy, sw, sh } = state.crop;
        const k = Math.min(1, 640 / Math.max(sw, sh));
        try {
          const bitmap = await createImageBitmap(video, sx, sy, sw, sh, { resizeWidth: Math.round(sw * k), resizeHeight: Math.round(sh * k), resizeQuality: "high" }).catch(() => createImageBitmap(video, sx, sy, sw, sh));
          state.worker.postMessage({ type: "frame", id: ++state.frameId, bitmap }, [bitmap]);
        } catch { state.busy = false; }
      }
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      state.items = groupCrowds(state.tracker.visible()).sort((a, b) => isSure(b) - isSure(a)).slice(0, 14);
      drawScene(ctx, state.items, view, scoresRef.current, selectedRef.current);
      if (now - lastTray > 300) {
        lastTray = now;
        const seen = new Map();
        for (const item of state.items) {
          const info = describe(item.cls, scoresRef.current);
          const sure = isSure(item), prev = seen.get(info.label);
          if (item.miss === 0 && (!prev || (sure && !prev.sure))) seen.set(info.label, { ...info, id: item.id, cls: item.cls, conf: item.conf, count: item.count, sure });
        }
        setTray([...seen.values()].sort((a, b) => (b.sure - a.sure) || ((b.score ?? -1) - (a.score ?? -1))));
        if (debug) setStats({ fps: state.times.length, ms: state.lastMs || 0 });
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [allowed, mode, paused, model.status, measure, debug]);

  const scanPhoto = async file => {
    if (!file || !live.current.worker) return;
    try {
      const bitmap = await createImageBitmap(file);
      const state = live.current;
      state.photoBitmap?.close?.();
      state.photoBitmap = bitmap;
      if (photoRef.current) { URL.revokeObjectURL(photoRef.current.src); photoRef.current.src = URL.createObjectURL(file); }
      stopCamera(); setMode("photo"); setSelected(null); state.tracker.clear();
      const copy = await createImageBitmap(bitmap);
      const send = () => { state.busy = true; state.worker.postMessage({ type: "frame", id: -1, bitmap: copy }, [copy]); };
      if (model.status === "ready") send(); else state.pendingPhoto = send;
    } catch { setCamera(c => ({ ...c, message: "That photo could not be opened. Try a JPG or PNG." })); }
  };
  useEffect(() => { if (model.status === "ready" && live.current.pendingPhoto) { live.current.pendingPhoto(); live.current.pendingPhoto = null; } }, [model.status]);

  // Development only: play a test video through the scanner (window.__scanVideo(url)).
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    window.__scan = live.current;
    window.__scanVideo = url => { stopCamera(); const v = videoRef.current; v.crossOrigin = "anonymous"; v.src = url; v.loop = true; v.muted = true; v.play(); setMode("camera"); setPaused(false); setCamera(c => ({ ...c, status: "on" })); live.current.tracker.clear(); };
    return () => { delete window.__scanVideo; delete window.__scan; };
  }, [stopCamera]);

  // Details sheet: focus it when it opens, close it with Escape.
  const sheetCloseRef = useRef(null);
  useEffect(() => {
    if (!selected) return;
    sheetCloseRef.current?.focus();
    const onKey = event => { if (event.key === "Escape") setSelected(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const onTap = event => {
    const state = live.current;
    if (!state.view) return;
    const rect = stageRef.current.getBoundingClientRect();
    const item = hitTest(state.items, state.view, event.clientX - rect.left, event.clientY - rect.top);
    if (item) setSelected({ id: item.id, ...describe(item.cls, scores), conf: item.conf, count: item.count, sure: isSure(item) });
    else setSelected(null);
  };

  const togglePause = () => { const video = videoRef.current; if (paused) { video?.play(); setPaused(false); } else { video?.pause(); setPaused(true); } };
  const close = () => { stopCamera(); if (window.history.length > 1) router.back(); else router.push("/"); };
  const trySample = async () => { setSampleState("loading"); try { if (!await loadDummyUserData()) throw new Error(); setSampleState(""); } catch { setSampleState("error"); } };

  if (userDataLoading) return <main className={styles.page} aria-busy="true" />;

  if (!allowed) return <main className={`${styles.page} ${styles.gatePage}`}>
    <section className={styles.gate} aria-labelledby="scan-gate-title">
      <button className={styles.gateClose} onClick={close} aria-label="Close scanner"><X size={20} /></button>
      <span className={styles.gateIcon} aria-hidden="true"><ScanLine size={26} /></span>
      <h1 id="scan-gate-title">Scan food with your camera</h1>
      <p>Point your phone at food. Each one gets a score out of 100, based on your own health results.</p>
      <div className={styles.gateActions}>
        <Link className={styles.primary} href="/sign-in?next=%2Fscan">Sign in</Link>
        <button className={styles.secondary} onClick={trySample} disabled={sampleState === "loading"}>{sampleState === "loading" ? "Loading sample…" : "Try with sample data"}</button>
      </div>
      {sampleState === "error" && <p className={styles.gateError} role="alert">The sample could not be loaded. Try again.</p>}
      <p className={styles.gateNote}><ShieldCheck size={15} aria-hidden="true" />Runs on your phone. Your camera video is never uploaded.</p>
    </section>
  </main>;

  const loading = model.status === "loading" || model.status === "idle";
  const hint = model.status === "error" ? null
    : loading ? (model.progress > 0 && model.progress < 1 ? `Getting the scanner ready, ${Math.round(model.progress * 100)}%` : "Getting the scanner ready")
    : mode === "photo" ? (live.current.busy ? "Looking at your photo" : tray.length ? `${tray.length} ${tray.length === 1 ? "food" : "foods"} found` : "No food found in this photo")
    : paused ? "Paused"
    : tray.length ? `${tray.length} ${tray.length === 1 ? "food" : "foods"} found` : "Point the camera at food";
  const open = tray.length > 0;
  const action = size => mode === "photo"
    ? <button className={size === "big" ? styles.uploadBig : styles.uploadSmall} onClick={() => { setSelected(null); startCamera(); }}><Camera size={size === "big" ? 20 : 17} />Use camera</button>
    : <button className={size === "big" ? styles.uploadBig : styles.uploadSmall} onClick={() => fileRef.current?.click()}><ImagePlus size={size === "big" ? 20 : 17} />Upload</button>;
  const sheetFood = selected?.kind === "food" ? selected : null;

  return <main className={styles.page}>
    <div ref={stageRef} className={styles.stage} onClick={onTap}>
      <video ref={videoRef} className={styles.video} hidden={mode === "photo"} playsInline muted autoPlay aria-hidden="true" />
      <img ref={photoRef} className={styles.photo} hidden={mode !== "photo"} alt="Your photo being scanned" />
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />
      {camera.status === "starting" && mode === "camera" && <div className={styles.center}><Camera size={22} aria-hidden="true" /><span>Opening the camera</span></div>}
      {camera.status === "error" && mode === "camera" && <div className={styles.center} role="alert" onClick={e => e.stopPropagation()}>
        <Camera size={24} aria-hidden="true" /><p>{camera.message}</p>
        <div className={styles.btnRow}><button className={styles.primary} onClick={() => startCamera()}>Try again</button><button className={styles.secondary} onClick={() => fileRef.current?.click()}>Upload</button></div>
      </div>}
      {model.status === "error" && <div className={styles.center} role="alert" onClick={e => e.stopPropagation()}>
        <p>The scanner could not load. Check your connection and try again.</p>
        <button className={styles.primary} onClick={() => setAttempt(a => a + 1)}>Try again</button>
      </div>}
    </div>

    <header className={styles.top}>
      <button className={styles.iconButton} onClick={close} aria-label="Close scanner"><X size={24} strokeWidth={2.2} /></button>
      <div className={styles.topActions}>
        {mode === "camera" && camera.count > 1 && <button className={styles.iconButton} onClick={() => startCamera(camera.facing === "environment" ? "user" : "environment")} aria-label="Switch camera"><SwitchCamera size={24} strokeWidth={2.2} /></button>}
        {mode === "camera" && camera.status === "on" && <button className={styles.iconButton} onClick={togglePause} aria-label={paused ? "Resume scanning" : "Pause scanning"}>{paused ? <Play size={24} strokeWidth={2.2} fill="currentColor" /> : <Pause size={24} strokeWidth={2.2} fill="currentColor" />}</button>}
      </div>
    </header>
    {debug && <p className={styles.debug}>{model.backend || "loading"} · {stats.fps} fps · {stats.ms} ms</p>}

    <div className={`${styles.dock} ${open ? styles.dockHidden : ""}`}>
      <p className={styles.hint} aria-live="polite">{loading && <span className={styles.progress} style={{ "--p": model.progress }} aria-hidden="true" />}{hint}</p>
      {loading && model.progress < 1 && <p className={styles.subhint}>First time only, about {MODEL_MB} MB. Next time it opens at once.</p>}
      {action("big")}
    </div>

    <section className={`${styles.panel} ${open ? styles.panelOpen : ""}`} aria-label="Foods found" aria-hidden={!open} inert={!open}>
      <div className={styles.panelHead}>
        <p className={styles.hint}>{hint}</p>
        {action("small")}
      </div>
      <ul className={styles.list}>
        {tray.map(item => <li key={item.label}><button className={styles.row} onClick={() => setSelected({ ...item })} aria-label={item.sure && item.score !== null ? `${item.label}, ${item.score} out of 100, ${verdict(item.score).word}` : `Maybe ${item.label}, details`}>
          <span className={styles.rowName}>{plural(item.label)}{item.sure ? "" : "?"}</span>
          <span className={styles.rowVerdict} style={{ color: item.sure && item.score !== null ? TONE[item.tone] : undefined }}>{item.sure && item.score !== null ? verdict(item.score).word : item.kind === "group" ? "Pick one" : "Not sure"}</span>
          <Ring score={item.sure ? item.score : null} tone={item.sure ? item.tone : "none"} size={40} />
        </button></li>)}
      </ul>
    </section>
    <input ref={fileRef} type="file" accept="image/*" hidden onChange={e => { scanPhoto(e.target.files?.[0]); e.target.value = ""; }} />

    {selected && <div className={styles.sheetWrap} onClick={() => setSelected(null)}>
      <section className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="scan-sheet-title" onClick={e => e.stopPropagation()}>
        <button ref={sheetCloseRef} className={styles.sheetClose} onClick={() => setSelected(null)} aria-label="Close details"><X size={18} /></button>
        {sheetFood && <>
          <div className={styles.sheetHead}><Ring score={sheetFood.score} tone={sheetFood.tone} size={64} /><div><h2 id="scan-sheet-title">{sheetFood.label}</h2>
            {sheetFood.score !== null ? <p className={styles.verdict} data-tone={sheetFood.tone}>{verdict(sheetFood.score).word}</p> : <p className={styles.verdict}>No score yet</p>}</div></div>
          {sheetFood.info && <p>{sheetFood.score} out of 100. {sheetFood.label} is better for you than {sheetFood.info.total - sheetFood.info.rank} of your {sheetFood.info.total} foods.</p>}
        </>}
        {selected.kind === "group" && <>
          <h2 id="scan-sheet-title">{selected.label}</h2>
          <p>These look the same on camera. Which one is it?</p>
          <ul className={styles.options}>{selected.foods.map(name => { const info = scores.get(name); const tone = info ? verdict(info.score).tone : "none"; return <li key={name}>
            <button onClick={() => setSelected({ id: selected.id, label: name, kind: "food", foods: [name], score: info?.score ?? null, info, tone, conf: selected.conf, sure: selected.sure })}>
              <Ring score={info?.score ?? null} tone={tone} size={36} /><span>{name}</span>{info && <em data-tone={tone}>{verdict(info.score).word}</em>}
            </button></li>; })}</ul>
        </>}
        {selected.kind === "other" && <><h2 id="scan-sheet-title">{selected.label}</h2><p>This food is not in your food list yet, so it has no score.</p></>}
        {!selected.sure && <p className={styles.unsure}>Not fully sure this is {selected.label.toLowerCase()}. Check the shelf label to be safe.</p>}
      </section>
    </div>}
  </main>;
}
