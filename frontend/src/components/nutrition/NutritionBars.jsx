"use client";
import { formatNumber } from "@/lib/clinical-display";
import styles from "./nutrition.module.css";

export default function NutritionBars({ rows, unit = "", onSelect, label = "Amount", score = true }) {
  const minimum = Math.min(0, ...rows.map(row => row.value));
  const maximum = Math.max(0, ...rows.map(row => row.value));
  const range = maximum - minimum || 1;
  const zero = -minimum / range * 100;
  const compact = !onSelect && rows.length <= 4;

  return <div className={`${styles.comparison} ${compact ? styles.compactComparison : ""} ${onSelect && rows.length > 6 ? styles.rankColumns : ""}`} aria-label={label}>
    {rows.map((row, index) => {
      // Colour means good or bad for you; a plain amount stays black.
      const color = score ? `var(--${row.value < 0 ? "warn" : "good"}-mark)` : "var(--teal)";
      const amount = `${formatNumber(row.value)}${unit ? ` ${unit}` : ""}`;
      const content = <>
        <span className={styles.measureHeading}><span className={styles.measureName}>{row.name}</span><span className={styles.measureValue}>{formatNumber(row.value)}{unit && <span className={styles.measureUnit}> {unit}</span>}</span></span>
        <span className={styles.measureTrack} role="meter" aria-label={row.name} aria-valuemin={minimum} aria-valuemax={maximum || 1} aria-valuenow={row.value} aria-valuetext={amount}>
          {minimum < 0 && <span className={styles.zeroLine} style={{left:`${zero}%`}}/>}
          <span className={styles.measureFill} style={{left:`${row.value < 0 ? zero - Math.abs(row.value)/range*100 : zero}%`,width:`${Math.abs(row.value)/range*100}%`,transformOrigin:row.value < 0 ? "right center" : "left center","--bar":Math.min(index,11)}}/>
        </span>
      </>;
      return onSelect
        ? <button key={row.name} className={styles.measure} style={{"--measure-color":color}} onClick={()=>onSelect(row.name,true)} aria-label={`${row.name}, ${amount}`}>{content}</button>
        : <div key={row.name} className={styles.measure} style={{"--measure-color":color}}>{content}</div>;
    })}
  </div>;
}
