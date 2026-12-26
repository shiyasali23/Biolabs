"use client";

export default function CustomSlider({ input, selectedValue, setSelectedValue, onInteractionEnd }) {
  if (Array.isArray(input)) {
    return (
      <div className={`grid gap-2 ${input.length > 3 ? "sm:grid-cols-2" : "sm:grid-cols-3"}`} role="group" aria-label="Response options">
        {input.map((option) => {
          const selected = selectedValue === option;
          return (
            <button
              key={option}
              type="button"
              className="bio-option"
              aria-pressed={selected}
              onClick={() => {
                setSelectedValue?.(option);
                onInteractionEnd?.(option);
              }}
            >
              {option}
            </button>
          );
        })}
      </div>
    );
  }

  const maximum = typeof input === "number" ? input : 10;
  const numericOptions = Array.from({ length: maximum + 1 }, (_, index) => index);
  return (
    <div>
      <p className="mb-3 text-sm font-medium">Approximate hours per day</p>
      <div className="grid grid-cols-4 gap-2" role="group" aria-label="Approximate hours per day">
        {numericOptions.map((option) => {
          const selected = selectedValue === option;
          return <button key={option} type="button" className="bio-option" aria-pressed={selected} onClick={() => { setSelectedValue?.(option); onInteractionEnd?.(option); }}>{option === maximum ? `${option}+` : option}</button>;
        })}
      </div>
    </div>
  );
}
