"use client";
import { headingCase } from "@/lib/heading-case";
import React, { useMemo } from "react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

const FoodNutrientList = ({ itemsArray, selectedItem, handleSelectedItem, isFood, groupByCategory = false }) => {
  // Group items by category (or subCategory if available)
  const categorizedItems = useMemo(() => {
    return itemsArray.reduce((acc, { category, subCategory, name }) => {
      const categoryKey = groupByCategory ? category : subCategory || category;
      if (!acc[categoryKey]) {
        acc[categoryKey] = [];
      }
      acc[categoryKey].push(name);
      return acc;
    }, {});
  }, [itemsArray, groupByCategory]);

  // Compute the default open accordion based on selectedItem
  const defaultAccordionValue = useMemo(() => {
    if (groupByCategory || !selectedItem) return undefined;
    for (const [category, items] of Object.entries(categorizedItems)) {
      if (items.includes(selectedItem)) return category;
    }
    return undefined;
  }, [categorizedItems, selectedItem, groupByCategory]);

  return (
    <div className="w-full">
      <Accordion 
        type="single" 
        defaultValue={defaultAccordionValue} 
        collapsible
        // Using a key ensures the Accordion re-mounts when defaultAccordionValue changes.
        key={defaultAccordionValue || "none"}
      >
        {Object.entries(categorizedItems).map(([category, items]) => (
          <AccordionItem key={category} value={category}>
            <AccordionTrigger className="min-h-[52px] w-full px-0 py-3 text-left font-[family-name:var(--font-text)] text-base font-medium hover:no-underline">
              {headingCase(category)}
            </AccordionTrigger>
            <AccordionContent className={isFood ? "grid grid-cols-1 gap-1 px-0 sm:grid-cols-2" : "flex flex-col gap-1 px-0"}>
              {items.map((item) => (
                <button
                  type="button"
                  onClick={() => handleSelectedItem(item, isFood)}
                  key={item}
                  className={`min-h-11 w-full rounded-[var(--r-s)] px-3 py-2 text-left text-sm transition-colors ${
                    item === selectedItem ? "bg-[var(--teal)] text-white" : "hover:bg-[var(--paper-2)]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
};

export default FoodNutrientList;
