import { describe, expect, it } from "vitest";
import { generateScreeningReportPdf, sanitizePdfText } from "./generateReport";

describe("sanitizePdfText", () => {
  it("replaces Rupee symbol and unsupported Unicode with WinAnsi-safe text", () => {
    expect(sanitizePdfText("MRP ₹ 185.00 — Incl.")).toBe("MRP Rs. 185.00 - Incl.");
  });
});

describe("generateScreeningReportPdf", () => {
  it("generates a valid PDF byte array", async () => {
    const bytes = await generateScreeningReportPdf({
      inspection: {
        id: "insp-1",
        user_id: "user-1",
        inspection_no: 5,
        product_name: "Masala Oats",
        notes: "Batch check",
        is_imported: false,
        exemption_notes: null,
        status: "screened",
        created_at: "2026-12-07T09:00:00.000Z",
      },
      officerEmail: "officer@department.gov.in",
      images: [
        {
          id: "img-1",
          inspection_id: "insp-1",
          storage_path: "user-1/insp-1/photo.jpg",
          side: "front",
          created_at: "2026-12-07T09:01:00.000Z",
        },
      ],
      extracted: [
        {
          id: "ext-1",
          inspection_id: "insp-1",
          field_key: "mrp",
          value: "₹ 185.00",
          status: "detected",
          confidence: 90,
          created_at: "2026-12-07T09:02:00.000Z",
        },
      ],
      reviewed: [
        {
          id: "rev-1",
          inspection_id: "insp-1",
          field_key: "mrp",
          value: "₹ 185.00 (Inclusive of all taxes)",
          reviewed_at: "2026-12-07T09:03:00.000Z",
        },
      ],
      screeningResults: [
        {
          id: "scr-1",
          inspection_id: "insp-1",
          rule_id: "RULE_MRP",
          rule_title: 'MRP declared with "inclusive of all taxes" (Rule 6(1)(e))',
          result: "compliant",
          message: 'MRP with "inclusive of all taxes" is declared.',
          created_at: "2026-12-07T09:04:00.000Z",
        },
      ],
    });

    expect(bytes.length).toBeGreaterThan(500);
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    expect(header).toBe("%PDF-");
  });
});
