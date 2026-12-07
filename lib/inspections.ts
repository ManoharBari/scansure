export const LABEL_IMAGES_BUCKET = "label-images";
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024; // 8 MB

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);

/**
 * Formats a numeric inspection_no into a human-readable code like "INS-0005".
 */
export function formatInspectionNo(inspectionNo: number): string {
  const safeNum = Number.isFinite(inspectionNo) && inspectionNo > 0 ? Math.floor(inspectionNo) : 0;
  return `INS-${String(safeNum).padStart(4, "0")}`;
}

export type ImageValidationResult =
  | { valid: true; ext: string }
  | { valid: false; error: string };

/**
 * Validates that a selected image file is jpg/png/webp and at most 8 MB.
 */
export function validateImageFile(file: {
  name: string;
  type: string;
  size: number;
}): ImageValidationResult {
  const rawExt = file.name.split(".").pop()?.toLowerCase() ?? "";
  const hasValidType = ALLOWED_MIME_TYPES.has(file.type.toLowerCase());
  const hasValidExt = ALLOWED_EXTENSIONS.has(rawExt);

  if (!hasValidType || !hasValidExt) {
    return {
      valid: false,
      error: `"${file.name}" is not a supported image. Please upload JPG, PNG, or WEBP files only.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: `"${file.name}" appears to be empty.`,
    };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `"${file.name}" is ${mb} MB, which exceeds the 8 MB limit.`,
    };
  }

  const normalizedExt = rawExt === "jpeg" ? "jpg" : rawExt;
  return { valid: true, ext: normalizedExt };
}

/**
 * Builds the RLS-scoped storage path: {user_id}/{inspection_id}/{uuid}.{ext}
 */
export function buildStoragePath(
  userId: string,
  inspectionId: string,
  uuid: string,
  ext: string
): string {
  return `${userId}/${inspectionId}/${uuid}.${ext}`;
}
