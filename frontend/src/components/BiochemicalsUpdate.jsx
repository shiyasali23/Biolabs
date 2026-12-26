"use client";

import { useEffect, useMemo, useState } from "react";
import { FlaskConical, Loader2 } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useBiochemical } from "@/contexts/biochemicalContext";
import { useUser } from "@/contexts/userContext";
import { updateBiometrics } from "@/lib/user-api";
import ErrorComponent from "./ErrorComponent";
import LoadingComponent from "./LoadingComponent";
import { formatDate } from "@/lib/clinical-display";

const formatCategory = (value) => value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function BiochemicalsUpdate() {
  const { biochemicalData, biochemicalDataLoading, setBiochemicalDataLoading, fetchBiochemicals } = useBiochemical();
  const { latestBiometrics, handleAuthResponse } = useUser();
  const [openCategory, setOpenCategory] = useState("");
  const [changes, setChanges] = useState({});
  const [message, setMessage] = useState({ type: "", text: "" });
  const latestById = useMemo(() => new Map((latestBiometrics ?? []).map((item) => [item.id, item])), [latestBiometrics]);

  useEffect(() => {
    if (!biochemicalData) fetchBiochemicals();
  }, [biochemicalData, fetchBiochemicals]);

  const handleInputChange = (id, rawValue) => {
    setMessage({ type: "", text: "" });
    setChanges((current) => {
      const next = { ...current };
      const currentValue = latestById.get(id)?.value;
      const numericValue = rawValue === "" ? "" : Number(rawValue);
      if (rawValue !== "" && Number.isFinite(numericValue) && Number(currentValue) === numericValue) delete next[id];
      else next[id] = { id, value: rawValue };
      return next;
    });
  };

  const handleSave = async () => {
    if (!Object.keys(changes).length) return;
    if(Object.values(changes).some(item=>item.value === "" || !Number.isFinite(Number(item.value)))) { setMessage({type:"error",text:"Enter a numeric value for each changed measurement, or restore its previous value."}); return; }
    setMessage({ type: "", text: "" });
    setBiochemicalDataLoading(true);
    const currentDate = new Date().toISOString();
    const unexpiredBiometrics = latestBiometrics
      ?.filter(({ expiryDate }) => !expiryDate || expiryDate >= currentDate)
      .map(({ id, scaledValue }) => ({ id, value: scaledValue })) ?? null;
    try {
      const response = await updateBiometrics(Object.values(changes).map(item=>({...item,value:Number(item.value)})), unexpiredBiometrics);
      if (!response) throw new Error("Biometrics update failed");
      await handleAuthResponse(response);
      setChanges({});
      setMessage({ type: "success", text: "Biometrics updated successfully." });
    } catch {
      setMessage({ type: "error", text: "The measurements could not be saved. Your previous values are unchanged." });
    } finally {
      setBiochemicalDataLoading(false);
    }
  };

  if (biochemicalDataLoading && !biochemicalData) return <LoadingComponent text="Loading biochemical reference data" />;
  if (!biochemicalData) return <ErrorComponent heading="Reference Data Is Unavailable" buttonText="Try again" handleTryAgain={fetchBiochemicals} />;

  return (
    <div className="bio-panel">
      <div className="flex items-center justify-between gap-4 px-4 pb-2 pt-4 sm:px-6 sm:pt-6">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--aqua)] text-[var(--teal)]"><FlaskConical aria-hidden="true" size={18} /></span>
          <div><h3 className="text-lg font-semibold">Add Measurements</h3></div>
        </div>
        <span className="whitespace-nowrap text-xs text-[var(--ink-3)]">{Object.keys(changes).length} unsaved {Object.keys(changes).length === 1 ? "change" : "changes"}</span>
      </div>

      {message.text && <p role={message.type === "error" ? "alert" : "status"} className={`bio-message mx-4 my-3 sm:mx-6 ${message.type === "success" ? "is-good" : "is-bad"}`}>{message.text}</p>}

      <Accordion type="single" collapsible value={openCategory} onValueChange={setOpenCategory} className="w-full px-4 pb-2 sm:px-6 [&>*:last-child]:border-0">
        {Object.entries(biochemicalData).map(([category, items]) => (
          <AccordionItem key={category} value={category}>
            <AccordionTrigger className="min-h-[56px] py-0 text-left font-[family-name:var(--font-text)] text-base font-medium hover:no-underline"><span className="flex items-center gap-3">{formatCategory(category)}<span className="text-sm font-normal text-[var(--ink-3)]">{items.length}</span></span></AccordionTrigger>
            <AccordionContent className="pb-5">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {items.map((item) => {
                  const current = latestById.get(item.id);
                  const expiryDate = current?.expiryDate ? new Date(current.expiryDate) : null;
                  const expired = expiryDate && expiryDate < new Date();
                  const outsideRange = current?.isHyper === true || current?.isHyper === false;
                  const status = expired
                    ? { label: "Expired", className: "bio-status-warning" }
                    : outsideRange
                      ? { label: "Outside range", className: "bio-status-danger" }
                      : current
                        ? { label: "In range", className: "bio-status-normal" }
                        : null;
                  return (
                    <article key={item.id} className="rounded-[var(--r-s)] bg-white p-4 [--field:var(--paper)]">
                      <div className="mb-4 flex min-h-10 items-start justify-between gap-3">
                        <label htmlFor={`biochemical-${item.id}`} className="text-sm font-medium leading-5">{item.name}</label>
                        {status && <span className={status.className}>{status.label}</span>}
                      </div>
                      <div className="flex items-center gap-3">
                        <input id={`biochemical-${item.id}`} type="number" step="any" inputMode="decimal" className="bio-input min-w-0" value={changes[item.id]?.value ?? current?.value ?? ""} placeholder="Enter value" onChange={(event) => handleInputChange(item.id, event.target.value)} />
                        <span className="max-w-[7rem] shrink-0 text-xs text-[var(--ink-3)]">{item.unit}</span>
                      </div>
                      {(current?.healthy_min != null || current?.healthy_max != null) && <p className="mt-3 text-xs text-[var(--ink-3)]">Reference range: {current?.healthy_min ?? "—"}–{current?.healthy_max ?? "—"} {item.unit}</p>}
                      {expired && <p className="mt-2 text-xs font-medium text-[var(--warn)]">Expired {formatDate(expiryDate)}</p>}
                    </article>
                  );
                })}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      {Object.keys(changes).length > 0 && <div className="result-savebar mx-3 mb-3"><p>{Object.keys(changes).length} unsaved</p><button type="button" className="bio-button-primary shrink-0" disabled={biochemicalDataLoading} onClick={handleSave}>{biochemicalDataLoading ? <><Loader2 aria-hidden="true" className="animate-spin" size={17} />Saving</> : "Save measurements"}</button></div>}
    </div>
  );
}
