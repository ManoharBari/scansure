import {
  preprocessImageVariants,
  type VariantName,
} from "@/lib/ocr/preprocess";
import type { ImageSide } from "@/types";

export interface OcrInputImage {
  id: string;
  side: ImageSide;
  imageUrl: string | null;
}

export interface OcrImageResult {
  imageId: string;
  side: ImageSide;
  rawText: string;
  confidence: number;
  variantUsed: VariantName | null;
  error: string | null;
}

export interface OcrProgress {
  imageIndex: number;
  totalImages: number;
  imageId: string;
  side: ImageSide;
  stage: string;
}

/**
 * Picks the highest-confidence OCR candidate from a list of variant results.
 */
export function selectBestVariant<
  T extends { rawText: string; confidence: number; variantUsed: VariantName },
>(candidates: T[]): T {
  if (candidates.length === 0) {
    throw new Error("No OCR variants were produced.");
  }

  return candidates.reduce((best, current) => {
    if (current.confidence > best.confidence) return current;
    if (
      current.confidence === best.confidence &&
      current.rawText.trim().length > best.rawText.trim().length
    ) {
      return current;
    }
    return best;
  });
}

/**
 * Combines raw OCR text across all successful images for downstream extraction (Module 4).
 */
export function combineOcrText(results: OcrImageResult[]): string {
  return results
    .filter((r) => !r.error && r.rawText.trim().length > 0)
    .map((r) => `[${r.side.toUpperCase()}]\n${r.rawText.trim()}`)
    .join("\n\n");
}

/**
 * Runs browser-side OCR across all provided images using a single reused
 * tesseract.js worker (dynamically imported) and 3 Canvas preprocessing variants.
 * Each image is isolated in try/catch so a corrupt image never aborts the batch.
 */
export async function runOcrBatch(
  images: OcrInputImage[],
  onProgress?: (progress: OcrProgress) => void
): Promise<OcrImageResult[]> {
  if (images.length === 0) return [];

  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  const results: OcrImageResult[] = [];

  try {
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      try {
        if (!img.imageUrl) {
          throw new Error("Image URL is unavailable.");
        }

        onProgress?.({
          imageIndex: i,
          totalImages: images.length,
          imageId: img.id,
          side: img.side,
          stage: "Preprocessing image...",
        });

        const variants = await preprocessImageVariants(img.imageUrl);
        const candidates: {
          rawText: string;
          confidence: number;
          variantUsed: VariantName;
        }[] = [];

        for (const variant of variants) {
          onProgress?.({
            imageIndex: i,
            totalImages: images.length,
            imageId: img.id,
            side: img.side,
            stage: `Reading text (${variant.label})...`,
          });

          const { data } = await worker.recognize(variant.canvas);
          candidates.push({
            rawText: data.text ?? "",
            confidence: Number.isFinite(data.confidence)
              ? Math.round(data.confidence * 10) / 10
              : 0,
            variantUsed: variant.name,
          });
        }

        const best = selectBestVariant(candidates);
        results.push({
          imageId: img.id,
          side: img.side,
          rawText: best.rawText.trim(),
          confidence: best.confidence,
          variantUsed: best.variantUsed,
          error: null,
        });
      } catch (err) {
        results.push({
          imageId: img.id,
          side: img.side,
          rawText: "",
          confidence: 0,
          variantUsed: null,
          error:
            err instanceof Error
              ? err.message
              : "Failed to run OCR on this image.",
        });
      }
    }
  } finally {
    await worker.terminate();
  }

  return results;
}
