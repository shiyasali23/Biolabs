import { headingCase } from "@/lib/heading-case";
import { formatNumber } from "@/lib/clinical-display";
export default function ConditionsTree({biochemicalsArray=[]}) {
 return <div className="bio-panel divide-y px-4 sm:px-5">{biochemicalsArray.map((item,index)=><section key={item.id??index} className="py-5"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><h3 className="font-[family-name:var(--font-text)] font-medium">{headingCase(item.name)}</h3><span className="text-sm tabular-nums">{formatNumber(item.value)} {item.unit}</span></div>{item.conditions?.length?<ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6 marker:text-[var(--ink-3)] text-[var(--ink-2)]">{[...new Set(item.conditions)].map(condition=><li key={condition}>{condition}</li>)}</ul>:<p className="bio-caption mt-3">No condition associations were returned for this marker.</p>}</section>)}</div>;
}
