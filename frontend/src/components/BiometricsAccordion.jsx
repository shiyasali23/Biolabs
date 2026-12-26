import { headingCase } from "@/lib/heading-case";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import dynamic from "next/dynamic";
// Charts mount only inside an opened category, so chart.js loads on first open.
const BiochemicalLineGraph = dynamic(() => import("./BiochemicalLineGraph"), { ssr: false, loading: () => <div className="bio-panel min-h-64" aria-hidden="true" /> });

export default function BiometricsAccordion({ biometrics }) {
  const categories = biometrics ? Object.keys(biometrics) : [];
  return <Accordion type="single" collapsible className="border-t">{categories.map((category) => <AccordionItem key={category} value={category}><AccordionTrigger className="min-h-[56px] py-0 font-[family-name:var(--font-text)] text-base font-medium hover:no-underline">{headingCase(category)}<span className="ml-auto mr-4 text-sm font-normal text-[var(--ink-3)]">{Object.keys(biometrics[category]).length} markers</span></AccordionTrigger><AccordionContent className="grid gap-2 pb-5 sm:grid-cols-2 sm:gap-3"><>{Object.entries(biometrics[category]).map(([name, biochemical]) => <BiochemicalLineGraph key={name} name={name} biochemical={biochemical}/>)}</></AccordionContent></AccordionItem>)}</Accordion>;
}
