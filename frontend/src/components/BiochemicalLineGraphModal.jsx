"use client";

import { X } from "lucide-react";
import { useModalA11y } from "@/hooks/useModalA11y";
import BiochemicalLineGraph from "./BiochemicalLineGraph";

export default function BiochemicalLineGraphModal({ isOpen, onClose, selectedBiochemical }) {
  useModalA11y(isOpen, onClose);
  if (!isOpen || !selectedBiochemical) return null;
  return (
    <div className="bio-modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="bio-modal max-w-3xl !p-2 sm:!p-3" role="dialog" aria-modal="true" aria-label={`${selectedBiochemical.name} trend`}>
        <button type="button" className="bio-icon-button absolute right-1.5 top-1.5 z-10" onClick={onClose} aria-label="Close trend"><X aria-hidden="true" size={18} /></button>
        <div className="[&>article>div:first-child]:pr-11 [&>article]:bg-transparent"><BiochemicalLineGraph biochemical={selectedBiochemical} name={selectedBiochemical.name} /></div>
      </section>
    </div>
  );
}
