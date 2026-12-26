"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Apple,
  ArrowUpRight,
  BrainCircuit,
  ChartNoAxesCombined,
  Database,
  Microscope,
  Stethoscope,
} from "lucide-react";
import { useUser } from "@/contexts/userContext";
import { useIntelligence } from "@/contexts/intelligenceContext";
import WorkspaceEntry from "./WorkspaceEntry";
import { openClinicalTool } from "./clinical-tools/navigation";

const icons = [Microscope, Stethoscope, Apple, ChartNoAxesCombined, BrainCircuit, Database];
const services = [
  ["Disease Detection", "Check your diabetes and liver risk."],
  ["Diagnostics Center", "See what your symptoms may point to."],
  ["Nutrition", "Foods ranked for your body."],
  ["Analytics Platform", "Follow your health over time."],
  ["Intelligence", "Ask AI about your health records."],
  ["Vault", "All your medical records in one place."],
];

export default function ServicesComponent() {
  const { isLogined, isSample } = useUser();
  const { openIntelligence } = useIntelligence();
  const router = useRouter();
  const [entry, setEntry] = useState({ open: false, next: "/workspace/analytics" });
  const enter = next => isLogined || isSample ? router.push(next) : setEntry({ open: true, next });

  const onServiceClick = (index, event) => {
    if (index === 0) openClinicalTool(router, "detection", event.currentTarget);
    else if (index === 1) openClinicalTool(router, "diagnosis", event.currentTarget);
    else if (index === 2) router.push("/workspace/food");
    else if (index === 3) enter("/workspace/analytics");
    else if (index === 4) openIntelligence();
    else if (index === 5) enter("/workspace/vault");
  };

  return (
    <section className="home-services restored-services" id="solutions" aria-label="Biolabs services">
      <div className="bio-container">
        <header className="services-heading" data-reveal>
          <div><p className="services-eyebrow">Inside The Platform</p><h2>From Records<br />To Understanding.</h2></div>
        </header>
        <div className="service-grid">
          {services.map(([title, description], index) => {
            const Icon = icons[index];
            return (
              <button
                type="button"
                onClick={event => onServiceClick(index, event)}
                className={`service-card service-card-${index}`}
                data-reveal
                style={{ "--reveal-index": index % 2 + Math.floor(index / 2) }}
                aria-label={`Open ${title}`}
                key={title}
              >
                <span className="service-card-top">
                  <span className="service-icon"><Icon size={25} strokeWidth={1.7} aria-hidden="true" /></span>
                </span>
                <span className="service-card-body">
                  <strong>{title}</strong>
                  <span className="service-description">{description}</span>
                </span>
                <span className="service-card-footer">
                  <span>Explore {title === "Analytics Platform" ? "analytics" : title === "Diagnostics Center" ? "diagnostics" : title.toLowerCase()}</span>
                  <span className="service-arrow" aria-hidden="true"><ArrowUpRight size={20} /></span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <WorkspaceEntry {...entry} onOpenChange={open => setEntry(current => ({ ...current, open }))} />
    </section>
  );
}
