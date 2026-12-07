"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  FIELD_KEYS,
  type ExtractedDeclaration,
  type ExtractionStatus,
  type FieldKey,
  type ReviewedDeclaration,
} from "@/types";

interface ReviewPanelProps {
  inspectionId: string;
  initialExemptionNotes: string;
  extracted: ExtractedDeclaration[];
  reviewed: ReviewedDeclaration[];
  onSaved: (
    savedRows: ReviewedDeclaration[],
    exemptionNotes: string | null
  ) => void;
  onSaveAndRunScreening: (
    savedRows: ReviewedDeclaration[],
    exemptionNotes: string | null
  ) => Promise<void>;
}

const FIELD_META: Record<
  FieldKey,
  { label: string; placeholder: string; multiline?: boolean }
> = {
  generic_name: {
    label: "1. Common / Generic Name of Commodity",
    placeholder: "e.g., Masala Roasted Oats",
  },
  responsible_person: {
    label: "2. Manufacturer / Packer / Importer Name & Address",
    placeholder: "e.g., Manufactured by Sunrise Foods Pvt. Ltd., Pune 411018",
    multiline: true,
  },
  net_quantity: {
    label: "3. Net Quantity (Weight / Volume / Number)",
    placeholder: "e.g., 500 g",
  },
  date_marking: {
    label: "4. Date Marking (Mfg / Packed / Best Before / Expiry)",
    placeholder: "e.g., Mfg: 12/08/2026 | Best Before: 9 months from packing",
  },
  mrp: {
    label: "5. Maximum Retail Price (MRP)",
    placeholder: "e.g., ₹ 185.00 (Inclusive of all taxes)",
  },
  consumer_care: {
    label: "6. Consumer Care Details",
    placeholder: "e.g., Toll-free 1800-209-4567 | care@brand.in",
    multiline: true,
  },
  origin: {
    label: "7. Country of Origin",
    placeholder: "e.g., India",
  },
};

const STATUS_BADGE: Record<
  ExtractionStatus,
  { label: string; className: string }
> = {
  detected: {
    label: "Detected",
    className: "bg-[#4E8C5B]/15 text-[#2F613A] border-[#4E8C5B]/30",
  },
  unclear: {
    label: "Unclear",
    className: "bg-[#D99B26]/15 text-[#9A6B10] border-[#D99B26]/30",
  },
  not_detected: {
    label: "Not Detected",
    className: "bg-red-50 text-red-700 border-red-200",
  },
};

const PRIORITY_ORDER: Record<ExtractionStatus, number> = {
  not_detected: 0,
  unclear: 1,
  detected: 2,
};

export function ReviewPanel({
  inspectionId,
  initialExemptionNotes,
  extracted,
  reviewed,
  onSaved,
  onSaveAndRunScreening,
}: ReviewPanelProps) {
  const initialValues = useMemo(() => {
    const map: Record<FieldKey, string> = {
      generic_name: "",
      responsible_person: "",
      net_quantity: "",
      date_marking: "",
      mrp: "",
      consumer_care: "",
      origin: "",
    };

    for (const key of FIELD_KEYS) {
      const rev = reviewed.find((r) => r.field_key === key);
      const ext = extracted.find((e) => e.field_key === key);
      // Load reviewed value if reviewed data exists, otherwise OCR extracted value.
      map[key] = rev ? (rev.value ?? "") : (ext?.value ?? "");
    }
    return map;
  }, [extracted, reviewed]);

  const [values, setValues] = useState<Record<FieldKey, string>>(initialValues);
  const [exemptionNotes, setExemptionNotes] = useState(initialExemptionNotes);
  const [saving, setSaving] = useState(false);
  const [runningScreening, setRunningScreening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Sort fields so unclear and missing (not_detected) appear at the top.
  const orderedFields = useMemo(() => {
    return [...FIELD_KEYS].sort((a, b) => {
      const statusA: ExtractionStatus =
        extracted.find((e) => e.field_key === a)?.status ?? "not_detected";
      const statusB: ExtractionStatus =
        extracted.find((e) => e.field_key === b)?.status ?? "not_detected";
      return PRIORITY_ORDER[statusA] - PRIORITY_ORDER[statusB];
    });
  }, [extracted]);

  async function persistReviewedDetails(): Promise<ReviewedDeclaration[] | null> {
    const supabase = createClient();
    const now = new Date().toISOString();

    const payload = FIELD_KEYS.map((key) => ({
      inspection_id: inspectionId,
      field_key: key,
      value: values[key].trim() || null,
      reviewed_at: now,
    }));

    const { data: upserted, error: upsertError } = await supabase
      .from("reviewed_declarations")
      .upsert(payload, { onConflict: "inspection_id,field_key" })
      .select("*");

    if (upsertError) {
      setError(`Failed to save reviewed details: ${upsertError.message}`);
      return null;
    }

    const trimmedExemption = exemptionNotes.trim() || null;
    const { error: statusError } = await supabase
      .from("inspections")
      .update({
        status: "reviewed",
        exemption_notes: trimmedExemption,
      })
      .eq("id", inspectionId);

    if (statusError) {
      setError(
        `Saved declarations, but failed to update inspection status: ${statusError.message}`
      );
      return null;
    }

    const savedRows = (upserted ?? []) as ReviewedDeclaration[];
    onSaved(savedRows, trimmedExemption);
    return savedRows;
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSavedNotice(null);

    try {
      const savedRows = await persistReviewedDetails();
      if (savedRows) {
        setSavedNotice("Reviewed declarations saved.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save reviewed details."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRunScreeningClick() {
    setRunningScreening(true);
    setError(null);
    setSavedNotice(null);

    try {
      const savedRows = await persistReviewedDetails();
      if (savedRows) {
        await onSaveAndRunScreening(savedRows, exemptionNotes.trim() || null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to run screening."
      );
    } finally {
      setRunningScreening(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-[#E6E1F2] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#1E1B2E]">
              Review &amp; Correct 7 Declarations
            </h2>
            <p className="mt-1 text-sm text-[#6E6A7C]">
              Unclear and missing fields are listed first for quick verification.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || runningScreening}
              className="inline-flex shrink-0 items-center justify-center rounded-full border border-[#5B358C] bg-white px-6 py-2.5 text-sm font-semibold text-[#5B358C] transition-colors hover:bg-[#F5F3FA] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save reviewed details"}
            </button>
            <button
              type="button"
              onClick={handleRunScreeningClick}
              disabled={saving || runningScreening}
              className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#5B358C] px-7 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#492873] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {runningScreening ? "Running screening..." : "Run screening"}
            </button>
          </div>
        </div>

        {/* Required OCR disclaimer note */}
        <div className="mt-4 rounded-2xl border border-[#D99B26]/35 bg-[#D99B26]/10 px-4 py-3 text-sm font-medium text-[#7C540B]">
          OCR results are suggestions. Please verify against the package.
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {savedNotice && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-[#4E8C5B]/30 bg-[#4E8C5B]/10 px-4 py-3 text-sm font-medium text-[#2F613A]"
          >
            {savedNotice}
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-4">
          {orderedFields.map((key) => {
            const meta = FIELD_META[key];
            const ext = extracted.find((e) => e.field_key === key);
            const status: ExtractionStatus = ext?.status ?? "not_detected";
            const badge = STATUS_BADGE[status];
            const confidence =
              ext?.confidence !== null && ext?.confidence !== undefined
                ? `${Math.round(Number(ext.confidence))}% OCR confidence`
                : "No OCR match";

            return (
              <div
                key={key}
                className="rounded-2xl border border-[#E6E1F2] bg-[#F7F6FB] p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={`field-${key}`}
                    className="text-sm font-semibold text-[#1E1B2E]"
                  >
                    {meta.label}
                  </label>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#6E6A7C]">{confidence}</span>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                </div>

                {meta.multiline ? (
                  <textarea
                    id={`field-${key}`}
                    rows={2}
                    value={values[key]}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder={meta.placeholder}
                    className="mt-2.5 w-full rounded-xl border border-[#E6E1F2] bg-white px-3.5 py-2.5 text-sm text-[#1E1B2E] placeholder:text-[#6E6A7C]/50 focus:border-[#5B358C] focus:outline-none focus:ring-2 focus:ring-[#5B358C]/20"
                  />
                ) : (
                  <input
                    id={`field-${key}`}
                    type="text"
                    value={values[key]}
                    onChange={(e) =>
                      setValues((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder={meta.placeholder}
                    className="mt-2.5 w-full rounded-xl border border-[#E6E1F2] bg-white px-3.5 py-2.5 text-sm text-[#1E1B2E] placeholder:text-[#6E6A7C]/50 focus:border-[#5B358C] focus:outline-none focus:ring-2 focus:ring-[#5B358C]/20"
                  />
                )}
              </div>
            );
          })}

          <div className="rounded-2xl border border-[#E6E1F2] bg-[#F7F6FB] p-4 sm:p-5">
            <label
              htmlFor="exemption-notes"
              className="text-sm font-semibold text-[#1E1B2E]"
            >
              Exemption Notes{" "}
              <span className="font-normal text-[#6E6A7C]">(optional)</span>
            </label>
            <p className="mt-0.5 text-xs text-[#6E6A7C]">
              Note any statutory exemption (e.g., small package threshold or
              wholesale pack) to flag missing fields for manual review.
            </p>
            <textarea
              id="exemption-notes"
              rows={2}
              value={exemptionNotes}
              onChange={(e) => setExemptionNotes(e.target.value)}
              placeholder="Optional exemption notes under Packaged Commodities Rules..."
              className="mt-2.5 w-full rounded-xl border border-[#E6E1F2] bg-white px-3.5 py-2.5 text-sm text-[#1E1B2E] placeholder:text-[#6E6A7C]/50 focus:border-[#5B358C] focus:outline-none focus:ring-2 focus:ring-[#5B358C]/20"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
