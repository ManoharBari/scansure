import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatInspectionNo } from "@/lib/inspections";
import { summarizeScreeningResults } from "@/lib/rules/rules";
import {
  FIELD_KEYS,
  type ExtractedDeclaration,
  type FieldKey,
  type Inspection,
  type LabelImage,
  type ReviewedDeclaration,
  type ScreeningResult,
} from "@/types";

export interface ReportPayload {
  inspection: Inspection;
  officerEmail: string;
  images: LabelImage[];
  extracted: ExtractedDeclaration[];
  reviewed: ReviewedDeclaration[];
  screeningResults: ScreeningResult[];
}

const FIELD_LABELS: Record<FieldKey, string> = {
  generic_name: "Generic Name",
  responsible_person: "Manufacturer / Packer / Importer",
  net_quantity: "Net Quantity",
  date_marking: "Date Marking",
  mrp: "MRP",
  consumer_care: "Consumer Care",
  origin: "Country of Origin",
};

/**
 * Standard Helvetica uses WinAnsi encoding; replace unsupported Unicode glyphs
 * such as the Rupee symbol (₹) so pdf-lib never throws an encoding error.
 */
export function sanitizePdfText(input: string): string {
  return input
    .replace(/₹/g, "Rs. ")
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = sanitizePdfText(text);
  if (!safe) return ["—"];

  const words = safe.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ["—"];
}

/**
 * Generates a preliminary screening PDF report as a Uint8Array using pdf-lib.
 */
export async function generateScreeningReportPdf(
  payload: ReportPayload
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4 portrait
  const pageHeight = 841.89;
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;

  const purple = rgb(0.357, 0.208, 0.549); // #5B358C
  const dark = rgb(0.118, 0.106, 0.18);
  const muted = rgb(0.431, 0.416, 0.486);
  const border = rgb(0.88, 0.86, 0.93);

  let page: PDFPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  function ensureSpace(neededHeight: number) {
    if (y - neededHeight < margin + 28) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
    }
  }

  function drawSectionTitle(title: string) {
    ensureSpace(32);
    y -= 10;
    page.drawText(sanitizePdfText(title), {
      x: margin,
      y,
      size: 12,
      font: fontBold,
      color: purple,
    });
    y -= 6;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 1,
      color: border,
    });
    y -= 14;
  }

  function drawWrapped(
    text: string,
    opts: { x?: number; size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; maxWidth?: number } = {}
  ) {
    const x = opts.x ?? margin;
    const size = opts.size ?? 9.5;
    const font = opts.bold ? fontBold : fontRegular;
    const color = opts.color ?? dark;
    const maxW = opts.maxWidth ?? contentWidth - (x - margin);

    const lines = wrapText(text, font, size, maxW);
    for (const line of lines) {
      ensureSpace(size + 5);
      page.drawText(line, { x, y, size, font, color });
      y -= size + 4;
    }
  }

  // Header Banner
  page.drawRectangle({
    x: margin,
    y: y - 54,
    width: contentWidth,
    height: 60,
    color: purple,
  });
  page.drawText("ScanSure - Preliminary Label Screening Report", {
    x: margin + 14,
    y: y - 22,
    size: 14,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(
    "Legal Metrology Act, 2009 & Packaged Commodities Rules, 2011 (Assistance Only)",
    {
      x: margin + 14,
      y: y - 40,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.92, 0.9, 0.98),
    }
  );
  y -= 74;

  // Inspection Metadata
  const inspectionCode = formatInspectionNo(payload.inspection.inspection_no);
  const formattedDate = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(payload.inspection.created_at));

  drawWrapped(`Inspection ID: ${inspectionCode}   |   Status: ${payload.inspection.status.toUpperCase()}`, {
    bold: true,
    size: 10,
  });
  drawWrapped(
    `Product: ${payload.inspection.product_name || "Untitled Package"}   |   Imported: ${
      payload.inspection.is_imported ? "Yes" : "No"
    }`,
    { size: 9.5 }
  );
  drawWrapped(`Officer: ${payload.officerEmail}   |   Created: ${formattedDate}`, {
    size: 9.5,
    color: muted,
  });
  if (payload.inspection.exemption_notes) {
    drawWrapped(`Exemption Notes: ${payload.inspection.exemption_notes}`, {
      size: 9,
      color: muted,
    });
  }

  // Image References
  drawSectionTitle("1. Uploaded Package Photos");
  if (payload.images.length === 0) {
    drawWrapped("No package images recorded.", { color: muted });
  } else {
    payload.images.forEach((img, idx) => {
      const fileName = img.storage_path.split("/").pop() ?? img.storage_path;
      drawWrapped(`${idx + 1}. [${img.side.toUpperCase()}] ${fileName}`, {
        size: 9,
      });
    });
  }

  // Extracted vs Reviewed Values
  drawSectionTitle("2. Declarations: Extracted (OCR) vs Reviewed");
  for (const key of FIELD_KEYS) {
    const ext = payload.extracted.find((e) => e.field_key === key);
    const rev = payload.reviewed.find((r) => r.field_key === key);
    const extText = ext?.value ? ext.value : "(not detected)";
    const revText = rev?.value ? rev.value : "(empty)";

    ensureSpace(32);
    drawWrapped(`${FIELD_LABELS[key]}`, { bold: true, size: 9.5 });
    drawWrapped(`OCR Extracted: ${extText}`, {
      x: margin + 10,
      size: 8.5,
      color: muted,
    });
    drawWrapped(`Officer Reviewed: ${revText}`, {
      x: margin + 10,
      size: 9,
      color: dark,
    });
    y -= 3;
  }

  // Rule-wise Results
  drawSectionTitle("3. Rule-Wise Screening Results");
  if (payload.screeningResults.length === 0) {
    drawWrapped("Screening rules have not been run yet.", { color: muted });
  } else {
    for (const rule of payload.screeningResults) {
      ensureSpace(30);
      const statusLabel = rule.result.replace("_", " ").toUpperCase();
      drawWrapped(`[${statusLabel}] ${rule.rule_title}`, {
        bold: true,
        size: 9,
      });
      if (rule.message) {
        drawWrapped(rule.message, {
          x: margin + 10,
          size: 8.5,
          color: muted,
        });
      }
      y -= 2;
    }
  }

  // Missing / Unclear List & Overall Summary
  const flagged = payload.screeningResults.filter(
    (r) => r.result === "missing" || r.result === "unclear" || r.result === "manual_review"
  );
  const summary = summarizeScreeningResults(payload.screeningResults);

  drawSectionTitle("4. Missing / Unclear Items & Overall Summary");
  if (flagged.length === 0 && payload.screeningResults.length > 0) {
    drawWrapped("No missing, unclear, or manual-review items flagged.", {
      size: 9.5,
    });
  } else {
    for (const item of flagged) {
      drawWrapped(
        `- ${item.result.toUpperCase()}: ${item.rule_title} - ${item.message ?? ""}`,
        { size: 8.5 }
      );
    }
  }
  y -= 4;
  drawWrapped(`Overall Summary: ${summary.overallText}`, {
    bold: true,
    size: 9.5,
  });

  // Disclaimer Box
  ensureSpace(44);
  y -= 10;
  page.drawRectangle({
    x: margin,
    y: y - 28,
    width: contentWidth,
    height: 30,
    color: rgb(0.97, 0.95, 0.99),
    borderColor: purple,
    borderWidth: 0.75,
  });
  page.drawText(
    "DISCLAIMER: Preliminary screening only. Not an official legal certification.",
    {
      x: margin + 10,
      y: y - 17,
      size: 9,
      font: fontBold,
      color: purple,
    }
  );

  return await pdfDoc.save();
}
