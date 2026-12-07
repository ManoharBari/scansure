"use client";

import { useState } from "react";
import {
  combineOcrText,
  runOcrBatch,
  type OcrImageResult,
  type OcrProgress,
} from "@/lib/ocr/runOcr";
import type { LabelImageWithUrl } from "@/components/ImageUploadPanel";

interface OcrPanelProps {
  images: LabelImageWithUrl[];
  results: OcrImageResult[];
  onResultsChange: (results: OcrImageResult[]) => void;
  onOcrComplete?: (combinedText: string) => Promise<void>;
}

function ConfidenceBadge({ confidence }: { confidence: number }) {
  const colorClass =
    confidence >= 70
      ? "bg-[#4E8C5B]/15 text-[#2F613A] border-[#4E8C5B]/30"
      : confidence >= 40
        ? "bg-[#D99B26]/15 text-[#9A6B10] border-[#D99B26]/30"
        : "bg-red-50 text-red-700 border-red-200";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colorClass}`}
    >
      {confidence.toFixed(1)}% confidence
    </span>
  );
}

const VARIANT_LABELS: Record<string, string> = {
  grayscale_contrast: "Grayscale + Contrast",
  red_channel: "Red Channel",
  otsu_threshold: "Grayscale + Otsu",
};

export function OcrPanel({
  images,
  results,
  onResultsChange,
  onOcrComplete,
}: OcrPanelProps) {
  const [running, setRunning] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRunOcr() {
    if (images.length === 0) return;

    setRunning(true);
    setError(null);
    setProgress(null);

    try {
      const batchResults = await runOcrBatch(
        images.map((img) => ({
          id: img.id,
          side: img.side,
          imageUrl: img.signedUrl,
        })),
        (p) => setProgress(p)
      );
      onResultsChange(batchResults);
      if (onOcrComplete) {
        await onOcrComplete(combineOcrText(batchResults));
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "OCR engine failed to start. Please try again."
      );
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }

  async function handleRetryImage(imageId: string) {
    const target = images.find((img) => img.id === imageId);
    if (!target) return;

    setRetryingId(imageId);
    setError(null);

    try {
      const [retried] = await runOcrBatch(
        [
          {
            id: target.id,
            side: target.side,
            imageUrl: target.signedUrl,
          },
        ],
        (p) => setProgress(p)
      );

      if (retried) {
        const updated = results.some((r) => r.imageId === imageId)
          ? results.map((r) => (r.imageId === imageId ? retried : r))
          : [...results, retried];
        onResultsChange(updated);
        if (onOcrComplete) {
          await onOcrComplete(combineOcrText(updated));
        }
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Retry failed for this image."
      );
    } finally {
      setRetryingId(null);
      setProgress(null);
    }
  }

  const combinedText = combineOcrText(results);

  return (
    <div className="rounded-3xl border border-[#E6E1F2] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#1E1B2E]">
            Extract Label Text (OCR)
          </h2>
          <p className="mt-0.5 text-sm text-[#6E6A7C]">
            Runs entirely in your browser across 3 image preprocessing variants
            and selects the highest-confidence result per photo.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunOcr}
          disabled={images.length === 0 || running || retryingId !== null}
          className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#5B358C] px-7 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#492873] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {running
            ? "Running OCR..."
            : results.length > 0
              ? "Re-run OCR"
              : "Run OCR"}
        </button>
      </div>

      {progress && (
        <div className="mt-5 rounded-2xl border border-[#E6E1F2] bg-[#F5F3FA] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-[#5B358C]">
            <span>
              Image {progress.imageIndex + 1} of {progress.totalImages} (
              <span className="capitalize">{progress.side}</span>)
            </span>
            <span>{progress.stage}</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E6E1F2]">
            <div
              className="h-full rounded-full bg-[#5B358C] transition-all"
              style={{
                width: `${Math.round(
                  ((progress.imageIndex + 0.5) /
                    Math.max(progress.totalImages, 1)) *
                    100
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {results.length === 0 && !running ? (
        <p className="mt-5 rounded-2xl bg-[#F7F6FB] px-4 py-6 text-center text-sm text-[#6E6A7C]">
          {images.length === 0
            ? "Upload at least one package photo above to enable OCR."
            : 'Click "Run OCR" to extract text from your uploaded package photos.'}
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {results.map((res, idx) => (
            <div
              key={res.imageId}
              className="rounded-2xl border border-[#E6E1F2] bg-[#F7F6FB] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#5B358C] px-2.5 py-0.5 text-[11px] font-semibold capitalize text-white">
                    {res.side}
                  </span>
                  <span className="text-xs font-medium text-[#6E6A7C]">
                    Photo #{idx + 1}
                  </span>
                  {res.variantUsed && (
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] text-[#6E6A7C] border border-[#E6E1F2]">
                      Best: {VARIANT_LABELS[res.variantUsed] ?? res.variantUsed}
                    </span>
                  )}
                </div>

                {res.error ? (
                  <button
                    type="button"
                    onClick={() => handleRetryImage(res.imageId)}
                    disabled={running || retryingId === res.imageId}
                    className="rounded-full border border-red-300 bg-white px-3.5 py-1 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:opacity-50"
                  >
                    {retryingId === res.imageId ? "Retrying..." : "Retry"}
                  </button>
                ) : (
                  <ConfidenceBadge confidence={res.confidence} />
                )}
              </div>

              {res.error ? (
                <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {res.error}
                </p>
              ) : (
                <pre className="mt-3 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-[#E6E1F2] bg-white p-3 font-mono text-xs text-[#1E1B2E]">
                  {res.rawText || "(No text detected in this image)"}
                </pre>
              )}
            </div>
          ))}

          {combinedText && (
            <div className="rounded-2xl border border-[#E6E1F2] bg-[#F5F3FA] px-4 py-3 text-xs text-[#5B358C]">
              Combined raw text ready ({combinedText.length} characters across{" "}
              {results.filter((r) => !r.error).length} photo(s)).
            </div>
          )}
        </div>
      )}
    </div>
  );
}
