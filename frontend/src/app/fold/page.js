"use client";
import { useEffect, useState } from "react";
import { Brain, Database, Zap, FlaskConical, Target, RefreshCw, Activity, Atom, Dna, Beaker, CheckCircle, Clock, Play, Settings } from "lucide-react";

// Static demonstration content for the Bio Fold research preview.
const stages = [
  { title: "Literature Mining", icon: Database, status: "completed", description: "PubMed & PMC Analysis" },
  { title: "Hypothesis Generation", icon: Brain, status: "active", description: "LLaMA 3 + ChromaDB" },
  { title: "Symbolic Validation", icon: Zap, status: "pending", description: "PyDatalog + Z3 Logic" },
  { title: "Multi-Modal Analysis", icon: Atom, status: "pending", description: "Molecular & Protein Modeling" },
  { title: "RL Experiment Planning", icon: Target, status: "pending", description: "PPO/DQN Optimization" },
  { title: "Wet Lab Integration", icon: FlaskConical, status: "pending", description: "Human-in-the-loop" },
];
const hypotheses = [
  { id: 1, text: "BRCA1 mutations enhance p53-mediated apoptosis in triple-negative breast cancer", confidence: 0.92, sources: 1247, status: "validated" },
  { id: 2, text: "mTOR inhibition synergizes with autophagy induction in glioblastoma treatment", confidence: 0.87, sources: 892, status: "validating" },
  { id: 3, text: "CRISPR-Cas9 targeting of IDH1 mutations reverses glioma progression", confidence: 0.94, sources: 1556, status: "pending" },
];
// Colour marks a state only: green is done, orange is running.
const good = "text-[var(--good)]", warn = "text-[var(--warn-mark)]";
const statusIcon = {
  completed: [CheckCircle, good],
  validated: [CheckCircle, good],
  active: [Activity, "motion-safe:animate-pulse"],
  validating: [RefreshCw, `${warn} motion-safe:animate-spin`],
  pending: [Clock, "text-[var(--ink-3)]"],
};
function StatusIcon({ status }) {
  const [Icon, tone] = statusIcon[status];
  return <span className="shrink-0"><Icon className={`h-[18px] w-[18px] ${tone}`} aria-hidden="true" /><span className="sr-only">{status}</span></span>;
}

// [label, value, value tone]
const analyses = [
  { title: "Molecular", icon: Beaker, rows: [["Compound A-1247", 0.85], ["Inhibitor B-892", 0.72], ["Activator C-556", 0.91]] },
  { title: "Protein", icon: Dna, rows: [["AlphaFold Model", "Ready", good], ["3D Structure", "Loaded", good], ["Domains", "7 Active"]] },
  { title: "Docking", icon: Target, rows: [["AutoDock", "-8.2 kcal/mol"], ["GNINA Score", "0.87"], ["Binding Affinity", "High", good]] },
];
const systemStatus = [
  ["GPU Clusters", "8/8 Active", good],
  ["Memory Usage", "67%", warn],
  ["Processing Queue", "12 Jobs"],
  ["Model Accuracy", "94.2%", good],
];
const activity = [
  ["bg-[var(--good-mark)]", "Hypothesis validated", "2 minutes ago"],
  ["bg-[var(--good-mark)]", "Docking simulation completed", "5 minutes ago"],
  ["bg-[var(--warn-mark)]", "RL agent training started", "8 minutes ago"],
];
const wetLab = [
  ["Cell Viability Assay", "Compound A-1247 • Priority: High"],
  ["Protein Expression", "BRCA1 variant • Priority: Medium"],
  ["Western Blot", "p53 pathway • Priority: Low"],
];

function Rows({ items }) {
  return <dl className="divide-y text-sm">{items.map(([label, value, tone = ""]) => (
    <div key={label} className="flex justify-between gap-3 py-2.5">
      <dt className="text-[var(--ink-2)]">{label}</dt>
      <dd className={`whitespace-nowrap font-medium tabular-nums ${tone}`}>{value}</dd>
    </div>
  ))}</dl>;
}
function PanelTitle({ icon: Icon, children }) {
  return <h3 className="flex items-center gap-2.5 text-lg font-semibold">{Icon && <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />}<span>{children}</span></h3>;
}

// Owns the per-frame progress state so a run re-renders only this bar, and stops if the page unmounts.
function ProcessingProgress({ onDone }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame, start;
    const tick = (now) => {
      start ??= now;
      const value = Math.min((now - start) / 30, 100); // 3 s
      setProgress(value);
      if (value < 100) frame = requestAnimationFrame(tick);
      else onDone(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [onDone]);
  return (
    <div className="mb-4">
      <div className="mb-2 flex items-center justify-between text-sm text-[var(--ink-2)]">
        <span>Processing Literature...</span>
        <span className="tabular-nums">{Math.round(progress)}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-2)]">
        <div className="h-full rounded-full bg-[var(--teal)]" style={{ width: `${progress}%` }}></div>
      </div>
    </div>
  );
}

export default function BioAIResearchPlatform() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  return (
    <div className="fold-page">
      <header className="border-b">
        <div className="mx-auto flex h-[var(--bar)] max-w-[1280px] items-center justify-between px-4 sm:px-6">
          <h1 className="flex items-center gap-3 text-lg font-semibold"><Dna className="h-6 w-6" aria-hidden="true" />Bio Fold</h1>
          <div className="flex items-center gap-2">
            <span className="bio-status-normal">System Active</span>
            <button type="button" aria-label="Settings" className="-mr-3 grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-[var(--paper)]"><Settings className="h-5 w-5" aria-hidden="true" /></button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
        <h2 className="bio-subtitle mb-4">Research Pipeline Status</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-6">
          {stages.map((stage) => (
            <div key={stage.title} className={`bio-panel flex flex-col !p-4 ${stage.status === "active" ? "is-chosen" : ""}`}>
              <div className="flex items-center justify-between">
                <stage.icon className="h-5 w-5" aria-hidden="true" />
                <StatusIcon status={stage.status} />
              </div>
              <h3 className="mt-6 font-[family-name:var(--font-text)] text-sm font-medium leading-snug">{stage.title}</h3>
              <p className="mt-1 text-xs leading-normal text-[var(--ink-2)]">{stage.description}</p>
            </div>
          ))}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <section className="bio-panel">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <PanelTitle icon={Brain}>Generated Hypotheses</PanelTitle>
                <button type="button" onClick={() => setIsProcessing(true)} disabled={isProcessing} className="bio-button-primary">
                  {isProcessing ? <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                  {isProcessing ? "Processing..." : "Generate New"}
                </button>
              </div>

              {isProcessing && <ProcessingProgress onDone={setIsProcessing} />}

              <div className="space-y-2">
                {hypotheses.map((hypothesis) => (
                  <button
                    key={hypothesis.id}
                    type="button"
                    aria-pressed={selectedId === hypothesis.id}
                    onClick={() => setSelectedId(hypothesis.id)}
                    className={`block w-full rounded-[var(--r-s)] p-4 text-left transition-colors ${selectedId === hypothesis.id ? "is-chosen" : "bg-[var(--white)] hover:bg-[var(--paper-2)]"}`}
                  >
                    <span className="flex items-start justify-between gap-4 text-base leading-normal">{hypothesis.text}<span className="mt-0.5"><StatusIcon status={hypothesis.status} /></span></span>
                    <span className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[var(--ink-2)]">
                      <span>Confidence: <strong className="font-medium text-[color:inherit]">{(hypothesis.confidence * 100).toFixed(0)}%</strong></span>
                      <span className="flex items-center gap-1.5"><Database className="h-3.5 w-3.5" aria-hidden="true" />{hypothesis.sources} sources</span>
                      <span className="ml-auto h-1.5 w-20 overflow-hidden max-sm:w-full rounded-full bg-[var(--track,var(--paper-2))]" aria-hidden="true"><span className="block h-full rounded-full bg-[var(--good-mark)]" style={{ width: `${hypothesis.confidence * 100}%` }} /></span>
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section className="bio-panel">
              <PanelTitle icon={Atom}>Multi-Modal Analysis</PanelTitle>
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {analyses.map(({ title, icon: Icon, rows }) => (
                  <div key={title} className="rounded-[var(--r-s)] bg-[var(--white)] px-4 pb-1.5 pt-4">
                    <h4 className="mb-1 flex items-center gap-2 font-[family-name:var(--font-text)] text-sm font-medium"><Icon className="h-4 w-4" aria-hidden="true" />{title}</h4>
                    <Rows items={rows} />
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="space-y-3">
            <section className="bio-panel !pb-2.5">
              <PanelTitle>System Status</PanelTitle>
              <div className="mt-2"><Rows items={systemStatus} /></div>
            </section>

            <section className="bio-panel">
              <PanelTitle>Recent Activity</PanelTitle>
              <ul className="mt-4 space-y-4">
                {activity.map(([dot, text, time]) => (
                  <li key={text} className="flex gap-3">
                    <span className={`mt-[7px] h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
                    <div className="text-sm leading-normal"><p>{text}</p><p className="text-xs text-[var(--ink-2)]">{time}</p></div>
                  </li>
                ))}
              </ul>
            </section>

            <section className="bio-panel">
              <PanelTitle icon={FlaskConical}>Wet Lab Queue</PanelTitle>
              <ul className="mt-4 space-y-2">
                {wetLab.map(([title, detail]) => (
                  <li key={title} className="rounded-[var(--r-s)] bg-[var(--white)] px-4 py-3">
                    <p className="text-sm font-medium">{title}</p>
                    <p className="mt-0.5 text-xs leading-normal text-[var(--ink-2)]">{detail}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
