import { describe, expect, it } from "vitest";
import {
  buildStoragePath,
  formatInspectionNo,
  MAX_IMAGE_BYTES,
  validateImageFile,
} from "./inspections";

describe("formatInspectionNo", () => {
  it("formats numbers with zero-padded 4-digit INS prefix", () => {
    expect(formatInspectionNo(5)).toBe("INS-0005");
    expect(formatInspectionNo(42)).toBe("INS-0042");
    expect(formatInspectionNo(12345)).toBe("INS-12345");
  });
});

describe("validateImageFile", () => {
  it("accepts valid jpg, png, and webp files under 8 MB", () => {
    expect(
      validateImageFile({ name: "front.jpeg", type: "image/jpeg", size: 1024 })
    ).toEqual({ valid: true, ext: "jpg" });

    expect(
      validateImageFile({ name: "back.png", type: "image/png", size: 500_000 })
    ).toEqual({ valid: true, ext: "png" });

    expect(
      validateImageFile({ name: "side.webp", type: "image/webp", size: 2048 })
    ).toEqual({ valid: true, ext: "webp" });
  });

  it("rejects unsupported file types", () => {
    const res = validateImageFile({
      name: "label.pdf",
      type: "application/pdf",
      size: 1024,
    });
    expect(res.valid).toBe(false);
  });

  it("rejects files larger than 8 MB", () => {
    const res = validateImageFile({
      name: "large.jpg",
      type: "image/jpeg",
      size: MAX_IMAGE_BYTES + 1,
    });
    expect(res.valid).toBe(false);
  });
});

describe("buildStoragePath", () => {
  it("builds {user_id}/{inspection_id}/{uuid}.{ext}", () => {
    expect(buildStoragePath("user-1", "insp-2", "uuid-3", "jpg")).toBe(
      "user-1/insp-2/uuid-3.jpg"
    );
  });
});
