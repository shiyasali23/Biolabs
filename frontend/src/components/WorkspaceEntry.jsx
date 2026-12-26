"use client";
import { Fragment, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowRight, FileUp, ShieldCheck, X } from "lucide-react";
import { useUser } from "@/contexts/userContext";
import { useRecord } from "@/contexts/recordContext";
import { validateSamplePdf } from "@/lib/sample-pdf";
import { GoogleButton } from "./AuthComponent";
import styles from "./WorkspaceEntry.module.css";

// The one "sign in or try sample data" card. Every page uses it; only the words change.
const PLACES = {
  "/customer": { title: "Your Health", text: "See your results in one place." },
  "/scan": { title: "Scan Your Food", text: "See what is good for you.", note: "Video and PDF stay on your phone. The PDF opens sample data." },
  "/workspace/analytics": { title: "Clinical Workspace", text: "Your clinical data, connected." },
  "/workspace/vault": { title: "Vault", text: "All your medical records in one place." },
  "/workspace/food": { title: "Recommended Foods", text: "Foods ranked for your body." },
  "/profile": { title: "Your Profile", text: "Your details and measurements." },
};

export function SignInCard({ next = "/customer", heading: Heading = "h1", onClose, onReady }) {
  const { loadDummyUserData } = useUser();
  const { loadDummyRecords } = useRecord();
  const router = useRouter();
  const input = useRef(null);
  const [loading, setLoading] = useState("");
  const [error, setError] = useState("");
  const { title, text, note = "Your PDF stays on this device. It opens sample data." } = PLACES[next];

  const trySample = async file => {
    setLoading(file ? "pdf" : "sample"); setError("");
    try {
      if (file) await validateSamplePdf(file);
      const loaded = await Promise.all([loadDummyUserData(), loadDummyRecords()]);
      if (!loaded.every(Boolean)) throw new Error("The sample could not be loaded. Try again.");
      onReady?.();
      if (window.location.pathname !== next) router.push(next);
    } catch (failure) { setError(failure.message || "The sample could not be loaded. Try again."); }
    setLoading("");
  };

  return <section className={styles.card} aria-label={title}>
    {onClose && <button type="button" className={styles.close} onClick={onClose} aria-label="Close"><X size={20} /></button>}
    <Heading className={styles.title}>{title}</Heading>
    <p className={styles.text}>{text}</p>
    <div className={styles.actions}>
      <div className="bio-sign-in"><Link className={styles.primary} href={`/sign-in?next=${encodeURIComponent(next)}`}>Sign in</Link><GoogleButton next={next} onError={setError} /></div>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden aria-label="Choose a PDF" onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) trySample(file); }} />
      <button type="button" className={styles.sample} onClick={() => input.current.click()} disabled={Boolean(loading)}>{loading === "pdf" ? "Opening…" : "Upload PDF"}<span className={styles.icon} aria-hidden="true"><FileUp size={17} /></span></button>
      <button type="button" className={styles.sample} onClick={() => trySample()} disabled={Boolean(loading)}>{loading === "sample" ? "Loading sample…" : "Try sample data"}<span className={styles.icon} aria-hidden="true"><ArrowRight size={18} /></span></button>
    </div>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <p className={styles.note}><ShieldCheck size={15} aria-hidden="true" />{note.split(/(?<=\.) /).map(line => <Fragment key={line}><span>{line}</span>{" "}</Fragment>)}</p>
  </section>;
}

// The card inside a page that needs an account.
export function SignInPanel(props) {
  return <div className={styles.panel}><SignInCard {...props} /></div>;
}

// A button that opens the card. People who are already in go straight to the page.
export default function WorkspaceEntry({ children, className, next = "/customer", open, onOpenChange }) {
  const { isLogined, isSample } = useUser();
  const router = useRouter();
  const [localOpen, setLocalOpen] = useState(false);
  const setOpen = onOpenChange || setLocalOpen;
  const change = value => value && (isLogined || isSample) ? router.push(next) : setOpen(value);
  return <Dialog.Root open={open ?? localOpen} onOpenChange={change}>
    {children && <Dialog.Trigger asChild><button type="button" className={className}>{children}</button></Dialog.Trigger>}
    <Dialog.Portal>
      <Dialog.Overlay className={styles.overlay} />
      <Dialog.Content className={styles.dialog} aria-describedby={undefined}>
        <SignInCard next={next} heading={Dialog.Title} onClose={() => setOpen(false)} onReady={() => setOpen(false)} />
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
