export type InspectionStep = "upload" | "review" | "results" | "report";

const STEPS: { key: InspectionStep; label: string }[] = [
  { key: "upload", label: "Upload" },
  { key: "review", label: "Review" },
  { key: "results", label: "Results" },
  { key: "report", label: "Report" },
];

interface InspectionStepperProps {
  activeStep: InspectionStep;
  onSelectStep?: (step: InspectionStep) => void;
}

export function InspectionStepper({
  activeStep,
  onSelectStep,
}: InspectionStepperProps) {
  return (
    <nav aria-label="Inspection workflow steps" className="w-full">
      <ol className="flex flex-wrap items-center gap-2 sm:gap-3">
        {STEPS.map((step, index) => {
          const isActive = step.key === activeStep;
          const isClickable = Boolean(onSelectStep);

          return (
            <li key={step.key} className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => isClickable && onSelectStep?.(step.key)}
                aria-current={isActive ? "step" : undefined}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-[#5B358C] text-white shadow-sm ring-2 ring-[#F5B841]/70"
                    : "bg-[#F5F3FA] text-[#5B358C] hover:bg-[#EAE4F7]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-white text-[#5B358C]"
                  }`}
                >
                  {index + 1}
                </span>
                <span>{step.label}</span>
              </button>

              {index < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className="text-xs font-semibold text-[#6E6A7C]/50"
                >
                  &rsaquo;
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
