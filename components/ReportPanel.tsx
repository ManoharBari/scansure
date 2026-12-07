"use client";

import { useState } from "react";
import { formatInspectionNo } from "@/lib/inspections";
import { generateScreeningReportPdf } from "@/lib/pdf/generateReport";
import { summarizeScreeningResults } from "@/lib/rules/rules";
import type {
  ExtractedDeclaration,
  Inspection,
  LabelImage,
  ReviewedDeclaration,
  ScreeningResult,
} from "@/types";

interface ReportPanelProps {
  inspection: Inspection;
  officerEmail: string;
  images: LabelImage[];
  extracted: ExtractedDeclaration[];
  reviewed: ReviewedDeclaration[];
  screeningResults: ScreeningResult[];
}

export function ReportPanel({
  inspection,
  officerEmail,
  images,
  extracted,
  reviewed,
  screeningResults,
}: ReportPanelProps) {
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inspectionCode = formatInspectionNo(inspection.inspection_no);
  const summary = summarizeScreeningResults(screeningResults);

  async function handleDownload() {
    setDownloading(true);
    setError(null);

    try {
      const pdfBytes = await generateScreeningReportPdf({
        inspection,
        officerEmail,
        images,
        extracted,
        reviewed,
        screeningResults,
      });

      const blob = new Blob([pdfBytes as unknown as BlobPart], {
        type: "application/pdf",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `ScanSure-${inspectionCode}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate PDF report. Please try again."
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="rounded-3xl border border-[#E6E1F2] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#1E1B2E]">
            Preliminary Screening PDF Report
          </h2>
          <p className="mt-1 text-sm text-[#6E6A7C]">
            Download a structured PDF containing package photo references,
            OCR vs. reviewed declarations, rule findings, and disclaimer.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#5B358C] px-7 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#492873] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {downloading ? "Generating PDF..." : "Download report"}
        </button>
      </div>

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

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E6E1F2] bg-[#F7F6FB] p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6A7C]">
            Report Details
          </p>
          <dl className="mt-2 space-y-1.5 text-[#1E1B2E]">
            <div className="flex justify-between gap-2">
              <dt className="text-[#6E6A7C]">Inspection No</dt>
              <dd className="font-mono font-semibold">{inspectionCode}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#6E6A7C]">Officer</dt>
              <dd className="truncate">{officerEmail}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#6E6A7C]">Package Photos</dt>
              <dd>{images.length}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#6E6A7C]">Reviewed Fields</dt>
              <dd>{reviewed.length} / 7</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-[#E6E1F2] bg-[#F7F6FB] p-4 text-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6A7C]">
            Screening Summary
          </p>
          {screeningResults.length === 0 ? (
            <p className="mt-2 text-sm text-[#6E6A7C]">
              Screening has not been run yet. You can still download a draft
              report or run screening from the Results step first.
            </p>
          ) : (
            <p className="mt-2 text-sm text-[#1E1B2E]">{summary.overallText}</p>
          )}
        </div>
      </div>
    </div>
  );
}
