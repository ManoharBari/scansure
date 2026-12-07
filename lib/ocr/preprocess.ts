export const TARGET_LONG_SIDE = 2000;
export const MAX_LONG_SIDE = 2400;

export type VariantName =
  | "grayscale_contrast"
  | "red_channel"
  | "otsu_threshold";

export interface PreprocessVariant {
  name: VariantName;
  label: string;
  canvas: HTMLCanvasElement;
}

/**
 * Computes scaled dimensions so small images are upscaled to ~2000px on the
 * long side and oversized images are capped at 2400px.
 */
export function computeScaledDimensions(
  width: number,
  height: number,
  targetLongSide = TARGET_LONG_SIDE,
  maxLongSide = MAX_LONG_SIDE
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    throw new Error("Image has invalid dimensions.");
  }

  const longSide = Math.max(width, height);
  let scale = 1;

  if (longSide < targetLongSide) {
    scale = targetLongSide / longSide;
  } else if (longSide > maxLongSide) {
    scale = maxLongSide / longSide;
  }

  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Computes Otsu's binarization threshold (0..255) from a 256-bin grayscale histogram.
 */
export function computeOtsuThreshold(
  histogram: Uint32Array | number[],
  totalPixels: number
): number {
  if (totalPixels <= 0) return 128;

  let sum = 0;
  for (let t = 0; t < 256; t++) {
    sum += t * histogram[t];
  }

  let sumB = 0;
  let wB = 0;
  let maxVariance = -1;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += histogram[t];
    if (wB === 0) continue;

    const wF = totalPixels - wB;
    if (wF === 0) break;

    sumB += t * histogram[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const betweenVariance = wB * wF * (mB - mF) * (mB - mF);

    if (betweenVariance > maxVariance) {
      maxVariance = betweenVariance;
      threshold = t;
    }
  }

  return threshold;
}

function createCanvasCopy(source: HTMLCanvasElement): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  imageData: ImageData;
} {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Browser 2D canvas context is unavailable.");
  }

  ctx.drawImage(source, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return { canvas, ctx, imageData };
}

/**
 * Loads an image URL into a normalized canvas with EXIF orientation applied
 * and long-side scaling (~2000px target, 2400px max).
 */
export async function loadNormalizedCanvas(
  imageUrl: string
): Promise<HTMLCanvasElement> {
  const response = await fetch(imageUrl);
  if (!response.ok) {
    throw new Error(`Failed to load image (HTTP ${response.status}).`);
  }

  const blob = await response.blob();
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob, {
      imageOrientation: "from-image",
    });
  } catch {
    throw new Error("Image appears corrupt or unreadable by the browser.");
  }

  try {
    const { width, height } = computeScaledDimensions(
      bitmap.width,
      bitmap.height
    );
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Browser 2D canvas context is unavailable.");
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

/**
 * Variant (a): Grayscale with percentile contrast stretch.
 */
export function toGrayscaleContrastStretch(
  source: HTMLCanvasElement
): HTMLCanvasElement {
  const { canvas, ctx, imageData } = createCanvasCopy(source);
  const data = imageData.data;
  const pixelCount = data.length / 4;
  const grays = new Uint8Array(pixelCount);
  const histogram = new Uint32Array(256);

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const gray = Math.round(
      0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    );
    grays[p] = gray;
    histogram[gray]++;
  }

  // Use 1st and 99th percentiles to avoid outlier noise compressing contrast.
  const lowTarget = Math.floor(pixelCount * 0.01);
  const highTarget = Math.ceil(pixelCount * 0.99);

  let cumulative = 0;
  let low = 0;
  let high = 255;

  for (let v = 0; v < 256; v++) {
    cumulative += histogram[v];
    if (cumulative >= lowTarget) {
      low = v;
      break;
    }
  }

  cumulative = 0;
  for (let v = 0; v < 256; v++) {
    cumulative += histogram[v];
    if (cumulative >= highTarget) {
      high = v;
      break;
    }
  }

  const range = high - low;
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const stretched =
      range > 0
        ? Math.min(255, Math.max(0, Math.round(((grays[p] - low) * 255) / range)))
        : grays[p];
    data[i] = stretched;
    data[i + 1] = stretched;
    data[i + 2] = stretched;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Variant (b): Red channel only (helps separate red/orange print or backgrounds).
 */
export function toRedChannel(source: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, ctx, imageData } = createCanvasCopy(source);
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    data[i] = r;
    data[i + 1] = r;
    data[i + 2] = r;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Variant (c): Grayscale + Otsu global thresholding.
 */
export function toGrayscaleOtsuThreshold(
  source: HTMLCanvasElement
): HTMLCanvasElement {
  const { canvas, ctx, imageData } = createCanvasCopy(source);
  const data = imageData.data;
  const pixelCount = data.length / 4;
  const grays = new Uint8Array(pixelCount);
  const histogram = new Uint32Array(256);

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const gray = Math.round(
      0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    );
    grays[p] = gray;
    histogram[gray]++;
  }

  const threshold = computeOtsuThreshold(histogram, pixelCount);

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const bin = grays[p] >= threshold ? 255 : 0;
    data[i] = bin;
    data[i + 1] = bin;
    data[i + 2] = bin;
    data[i + 3] = 255;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Generates all 3 preprocessing variants from an image URL.
 */
export async function preprocessImageVariants(
  imageUrl: string
): Promise<PreprocessVariant[]> {
  const normalized = await loadNormalizedCanvas(imageUrl);
  return [
    {
      name: "grayscale_contrast",
      label: "Grayscale + Contrast",
      canvas: toGrayscaleContrastStretch(normalized),
    },
    {
      name: "red_channel",
      label: "Red Channel",
      canvas: toRedChannel(normalized),
    },
    {
      name: "otsu_threshold",
      label: "Grayscale + Otsu",
      canvas: toGrayscaleOtsuThreshold(normalized),
    },
  ];
}
