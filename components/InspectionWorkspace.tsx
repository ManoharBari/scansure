"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { extractDeclarations } from "@/lib/extraction/extractDeclarations";
import { evaluateScreeningRules } from "@/lib/rules/rules";
import {
  InspectionStepper,
  type InspectionStep,
} from "@/components/InspectionStepper";
import {
  ImageUploadPanel,
  type LabelImageWithUrl,
} from "@/components/ImageUploadPanel";
import { OcrPanel } from "@/components/OcrPanel";
import { ReviewPanel } from "@/components/ReviewPanel";
import { ResultsPanel } from "@/components/ResultsPanel";
import { ReportPanel } from "@/components/ReportPanel";
import type { OcrImageResult } from "@/lib/ocr/runOcr";
import type {
  ExtractedDeclaration,
  FieldKey,
  Inspection,
  ReviewedDeclaration,
  ScreeningResult,
} from "@/types";

interface InspectionWorkspaceProps {
  initialInspection: Inspection;
  officerEmail: string;
  userId: string;
  initialImages: LabelImageWithUrl[];
  initialExtracted: ExtractedDeclaration[];
  initialReviewed: ReviewedDeclaration[];
  initialScreeningResults: ScreeningResult[];
}

export function InspectionWorkspace({
  initialInspection,
  officerEmail,
  userId,
  initialImages,
  initialExtracted,
  initialReviewed,
  initialScreeningResults,
}: InspectionWorkspaceProps) {
  const defaultStep: InspectionStep =
    initialInspection.status === "screened" ||
    initialScreeningResults.length > 0
      ? "results"
      : initialInspection.status === "extracted" ||
          initialInspection.status === "reviewed" ||
          initialExtracted.length > 0 ||
          initialReviewed.length > 0
        ? "review"
        : "upload";

  const [inspection, setInspection] = useState<Inspection>(initialInspection);
  const [activeStep, setActiveStep] = useState<InspectionStep>(defaultStep);
  const [images, setImages] = useState<LabelImageWithUrl[]>(initialImages);
  const [ocrResults, setOcrResults] = useState<OcrImageResult[]>([]);
  const [extracted, setExtracted] =
    useState<ExtractedDeclaration[]>(initialExtracted);
  const [reviewed, setReviewed] =
    useState<ReviewedDeclaration[]>(initialReviewed);
  const [screeningResults, setScreeningResults] = useState<ScreeningResult[]>(
    initialScreeningResults
  );
  const [extractionError, setExtractionError] = useState<string | null>(null);
  const [screeningRunning, setScreeningRunning] = useState(false);
  const [screeningError, setScreeningError] = useState<string | null>(null);

  async function handleOcrComplete(combinedText: string) {
    setExtractionError(null);
    const parsed = extractDeclarations(combinedText);

    try {
      const supabase = createClient();

      const { error: deleteError } = await supabase
        .from("extracted_declarations")
        .delete()
        .eq("inspection_id", inspection.id);

      if (deleteError) {
        setExtractionError(
          `Could not clear previous extraction: ${deleteError.message}`
        );
        return;
      }

      const rowsToInsert = parsed.map((item) => ({
        inspection_id: inspection.id,
        field_key: item.field_key,
        value: item.value || null,
        status: item.status,
        confidence: item.confidence,
      }));

      const { data: insertedRows, error: insertError } = await supabase
        .from("extracted_declarations")
        .insert(rowsToInsert)
        .select("*");

      if (insertError) {
        setExtractionError(
          `Failed to save extracted declarations: ${insertError.message}`
        );
        return;
      }

      await supabase
        .from("inspections")
        .update({ status: "extracted" })
        .eq("id", inspection.id);

      setInspection((prev) => ({ ...prev, status: "extracted" }));
      setExtracted((insertedRows ?? []) as ExtractedDeclaration[]);
      setActiveStep("review");
    } catch (err) {
      setExtractionError(
        err instanceof Error
          ? err.message
          : "Failed to run 7-field extraction."
      );
    }
  }

  async function executeScreening(
    reviewedRows: ReviewedDeclaration[],
    exemptionNotes: string | null
  ) {
    setScreeningRunning(true);
    setScreeningError(null);

    try {
      const reviewedMap: Partial<Record<FieldKey, string | null>> = {};
      for (const row of reviewedRows) {
        reviewedMap[row.field_key] = row.value;
      }

      const evaluated = evaluateScreeningRules(reviewedMap, {
        isImported: inspection.is_imported,
        exemptionNotes,
      });

      const supabase = createClient();

      const { error: deleteError } = await supabase
        .from("screening_results")
        .delete()
        .eq("inspection_id", inspection.id);

      if (deleteError) {
        setScreeningError(
          `Could not clear previous screening results: ${deleteError.message}`
        );
        return;
      }

      const rowsToInsert = evaluated.map((r) => ({
        inspection_id: inspection.id,
        rule_id: r.rule_id,
        rule_title: r.rule_title,
        result: r.result,
        message: r.message,
      }));

      const { data: insertedRows, error: insertError } = await supabase
        .from("screening_results")
        .insert(rowsToInsert)
        .select("*");

      if (insertError) {
        setScreeningError(
          `Failed to save screening results: ${insertError.message}`
        );
        return;
      }

      const { error: statusError } = await supabase
        .from("inspections")
        .update({ status: "screened" })
        .eq("id", inspection.id);

      if (statusError) {
        setScreeningError(
          `Saved results, but failed to update status: ${statusError.message}`
        );
      }

      setInspection((prev) => ({
        ...prev,
        status: "screened",
        exemption_notes: exemptionNotes,
      }));
      setScreeningResults((insertedRows ?? []) as ScreeningResult[]);
      setActiveStep("results");
    } catch (err) {
      setScreeningError(
        err instanceof Error ? err.message : "Failed to run screening rules."
      );
    } finally {
      setScreeningRunning(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[#E6E1F2] bg-white px-6 py-4 shadow-sm sm:px-8">
        <InspectionStepper
          activeStep={activeStep}
          onSelectStep={setActiveStep}
        />
      </div>

      {extractionError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-700"
        >
          {extractionError}
        </div>
      )}

      {activeStep === "upload" && (
        <div className="space-y-6">
          <ImageUploadPanel
            inspectionId={inspection.id}
            userId={userId}
            images={images}
            onImagesChange={setImages}
          />

          <OcrPanel
            images={images}
            results={ocrResults}
            onResultsChange={setOcrResults}
            onOcrComplete={handleOcrComplete}
          />
        </div>
      )}

      {activeStep === "review" && (
        <ReviewPanel
          inspectionId={inspection.id}
          initialExemptionNotes={inspection.exemption_notes ?? ""}
          extracted={extracted}
          reviewed={reviewed}
          onSaved={(savedRows, exemptionNotes) => {
            setReviewed(savedRows);
            setInspection((prev) => ({
              ...prev,
              status: "reviewed",
              exemption_notes: exemptionNotes,
            }));
          }}
          onSaveAndRunScreening={async (savedRows, exemptionNotes) => {
            setReviewed(savedRows);
            await executeScreening(savedRows, exemptionNotes);
          }}
        />
      )}

      {activeStep === "results" && (
        <ResultsPanel
          results={screeningResults}
          running={screeningRunning}
          error={screeningError}
          hasReviewedData={reviewed.length > 0}
          onRunScreening={() =>
            executeScreening(reviewed, inspection.exemption_notes)
          }
          onGoToReport={() => setActiveStep("report")}
        />
      )}

      {activeStep === "report" && (
        <ReportPanel
          inspection={inspection}
          officerEmail={officerEmail}
          images={images}
          extracted={extracted}
          reviewed={reviewed}
          screeningResults={screeningResults}
        />
      )}
    </div>
  );
}
