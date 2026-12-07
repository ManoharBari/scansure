import { describe, expect, it } from "vitest";
import {
  computeOtsuThreshold,
  computeScaledDimensions,
} from "./preprocess";
import {
  combineOcrText,
  selectBestVariant,
  type OcrImageResult,
} from "./runOcr";

describe("computeScaledDimensions", () => {
  it("upscales small images so the long side is 2000px", () => {
    expect(computeScaledDimensions(800, 600)).toEqual({
      width: 2000,
      height: 1500,
    });
    expect(computeScaledDimensions(500, 1000)).toEqual({
      width: 1000,
      height: 2000,
    });
  });

  it("caps oversized images at 2400px on the long side", () => {
    expect(computeScaledDimensions(4800, 3600)).toEqual({
      width: 2400,
      height: 1800,
    });
  });

  it("leaves images already between 2000px and 2400px unchanged", () => {
    expect(computeScaledDimensions(2200, 1600)).toEqual({
      width: 2200,
      height: 1600,
    });
  });
});

describe("computeOtsuThreshold", () => {
  it("separates a bimodal histogram between dark and light peaks", () => {
    const hist = new Uint32Array(256);
    hist[30] = 500;
    hist[220] = 500;
    const t = computeOtsuThreshold(hist, 1000);
    expect(t).toBeGreaterThanOrEqual(30);
    expect(t).toBeLessThan(220);
  });
});

describe("selectBestVariant", () => {
  it("selects the variant with the highest confidence", () => {
    const best = selectBestVariant([
      { rawText: "MRP Rs 40", confidence: 68.2, variantUsed: "red_channel" },
      { rawText: "MRP Rs 40", confidence: 84.5, variantUsed: "otsu_threshold" },
      { rawText: "MRP Rs 40", confidence: 75.0, variantUsed: "grayscale_contrast" },
    ]);
    expect(best.variantUsed).toBe("otsu_threshold");
    expect(best.confidence).toBe(84.5);
  });
});

describe("combineOcrText", () => {
  it("combines successful OCR results and skips failed or empty ones", () => {
    const results: OcrImageResult[] = [
      {
        imageId: "1",
        side: "front",
        rawText: "Masala Oats",
        confidence: 82,
        variantUsed: "grayscale_contrast",
        error: null,
      },
      {
        imageId: "2",
        side: "other",
        rawText: "",
        confidence: 0,
        variantUsed: null,
        error: "Corrupt image",
      },
      {
        imageId: "3",
        side: "back",
        rawText: "MRP Rs. 50.00",
        confidence: 78,
        variantUsed: "otsu_threshold",
        error: null,
      },
    ];

    expect(combineOcrText(results)).toBe(
      "[FRONT]\nMasala Oats\n\n[BACK]\nMRP Rs. 50.00"
    );
  });
});
