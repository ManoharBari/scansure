"use client";

import { summarizeScreeningResults } from "@/lib/rules/rules";
import type { RuleResultStatus, ScreeningResult } from "@/types";

interface ResultsPanelProps {
  results: ScreeningResult[];
  running: boolean;
  error: string | null;
  hasReviewedData: boolean;
  onRunScreening: () => Promise<void>;
  onGoToReport: () => void;
}

const RESULT_BADGE: Record<
  RuleResultStatus,
  { label: string; className: string }
> = {
  compliant: {
    label: "Compliant",
    className: "bg-[#4E8C5B]/15 text-[#2F613A] border-[#4E8C5B]/30",
  },
  missing: {
    label: "Missing",
    className: "bg-red-50 text-red-700 border-red-200",
  },
  unclear: {
    label: "Unclear",
    className: "bg-[#D99B26]/15 text-[#9A6B10] border-[#D99B26]/30",
  },
  manual_review: {
    label: "Manual Review",
    className: "bg-[#5B358C]/10 text-[#5B358C] border-[#5B358C]/25",
  },
};

export function ResultsPanel({
  results,
  running,
  error,
  hasReviewedData,
  onRunScreening,
  onGoToReport,
}: ResultsPanelProps) {
  const summary = summarizeScreeningResults(results);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[#E6E1F2] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#1E1B2E]">
              Preliminary Screening Results
            </h2>
            <p className="mt-1 text-sm text-[#6E6A7C]">
              Evaluated against your reviewed declarations and package flags.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onRunScreening}
              disabled={running || !hasReviewedData}
              className="inline-flex items-center justify-center rounded-full bg-[#5B358C] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#492873] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {running
                ? "Running Screening..."
                : results.length > 0
                  ? "Re-run screening"
                  : "Run screening"}
            </button>

            {results.length > 0 && (
              <button
                type="button"
                onClick={onGoToReport}
                className="inline-flex items-center justify-center rounded-full border border-[#5B358C] bg-white px-6 py-2.5 text-sm font-semibold text-[#5B358C] transition-colors hover:bg-[#F5F3FA]"
              >
                Next: Report &rsaquo;
              </button>
            )}
          </div>
        </div>

        {/* Always show required disclaimer */}
        <div className="mt-4 rounded-2xl border border-[#5B358C]/25 bg-[#F5F3FA] px-4 py-3 text-sm font-medium text-[#5B358C]">
          Preliminary screening only. Not an official legal certification.
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {results.length === 0 ? (
          <div className="mt-6 rounded-2xl bg-[#F7F6FB] px-6 py-8 text-center text-sm text-[#6E6A7C]">
            {hasReviewedData
              ? 'Click "Run screening" above to evaluate the 7 Legal Metrology rules.'
              : "Save your reviewed declarations in the Review step first, then run screening."}
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {/* Summary Count Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-[#4E8C5B]/25 bg-[#4E8C5B]/10 p-4">
                <p className="text-xs font-medium text-[#2F613A]">Compliant</p>
                <p className="mt-1 text-2xl font-bold text-[#2F613A]">
                  {summary.counts.compliant}
                </p>
              </div>
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
                <p className="text-xs font-medium text-red-700">Missing</p>
                <p className="mt-1 text-2xl font-bold text-red-700">
                  {summary.counts.missing}
                </p>
              </div>
              <div className="rounded-2xl border border-[#D99B26]/30 bg-[#D99B26]/10 p-4">
                <p className="text-xs font-medium text-[#9A6B10]">Unclear</p>
                <p className="mt-1 text-2xl font-bold text-[#9A6B10]">
                  {summary.counts.unclear}
                </p>
              </div>
              <div className="rounded-2xl border border-[#5B358C]/25 bg-[#F5F3FA] p-4">
                <p className="text-xs font-medium text-[#5B358C]">
                  Manual Review
                </p>
                <p className="mt-1 text-2xl font-bold text-[#5B358C]">
                  {summary.counts.manual_review}
                </p>
              </div>
            </div>

            {/* Overall Preliminary Summary */}
            <div className="rounded-2xl border border-[#E6E1F2] bg-[#F7F6FB] px-4 py-3.5 text-sm text-[#1E1B2E]">
              <span className="font-semibold">Overall Summary: </span>
              {summary.overallText}
            </div>

            {/* Rule-wise Results Table */}
            <div className="overflow-hidden rounded-2xl border border-[#E6E1F2]">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E6E1F2] bg-[#F5F3FA] text-xs font-semibold uppercase tracking-wider text-[#6E6A7C]">
                      <th className="px-4 py-3">Rule</th>
                      <th className="px-4 py-3">Result</th>
                      <th className="px-4 py-3">Finding / Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E1F2] bg-white">
                    {results.map((row) => {
                      const badge = RESULT_BADGE[row.result];
                      return (
                        <tr key={row.id}>
                          <td className="px-4 py-3.5 font-medium text-[#1E1B2E]">
                            {row.rule_title}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-[#6E6A7C]">
                            {row.message || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
