"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function NewInspectionForm() {
  const router = useRouter();
  const [productName, setProductName] = useState("");
  const [notes, setNotes] = useState("");
  const [isImported, setIsImported] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setError("Your session expired. Please sign in again.");
        return;
      }

      const { data, error: insertError } = await supabase
        .from("inspections")
        .insert({
          user_id: user.id,
          product_name: productName.trim() || null,
          notes: notes.trim() || null,
          is_imported: isImported,
        })
        .select("id")
        .single();

      if (insertError || !data) {
        setError(
          insertError?.message ||
            "Could not create inspection. Please try again."
        );
        return;
      }

      router.push(`/inspections/${data.id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="product_name"
          className="block text-sm font-medium text-[#1E1B2E]"
        >
          Product Name{" "}
          <span className="font-normal text-[#6E6A7C]">(optional)</span>
        </label>
        <input
          id="product_name"
          type="text"
          value={productName}
          onChange={(e) => setProductName(e.target.value)}
          placeholder="e.g., Masala Oats 500g"
          className="mt-1.5 w-full rounded-xl border border-[#E6E1F2] bg-[#F7F6FB] px-4 py-2.5 text-sm text-[#1E1B2E] placeholder:text-[#6E6A7C]/60 focus:border-[#5B358C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5B358C]/20"
        />
      </div>

      <div>
        <label
          htmlFor="notes"
          className="block text-sm font-medium text-[#1E1B2E]"
        >
          Officer Notes{" "}
          <span className="font-normal text-[#6E6A7C]">(optional)</span>
        </label>
        <textarea
          id="notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Store location, batch context, or initial observations..."
          className="mt-1.5 w-full rounded-xl border border-[#E6E1F2] bg-[#F7F6FB] px-4 py-2.5 text-sm text-[#1E1B2E] placeholder:text-[#6E6A7C]/60 focus:border-[#5B358C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5B358C]/20"
        />
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#E6E1F2] bg-[#F5F3FA] p-4">
        <input
          type="checkbox"
          checked={isImported}
          onChange={(e) => setIsImported(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-[#E6E1F2] text-[#5B358C] focus:ring-[#5B358C]"
        />
        <div>
          <span className="block text-sm font-medium text-[#1E1B2E]">
            Imported Product
          </span>
          <span className="block text-xs text-[#6E6A7C]">
            Check if this package is imported into India (requires country of
            origin and importer details).
          </span>
        </div>
      </label>

      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-full border border-[#E6E1F2] bg-white px-6 py-2.5 text-sm font-medium text-[#6E6A7C] transition-colors hover:bg-[#F5F3FA] hover:text-[#1E1B2E]"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center rounded-full bg-[#5B358C] px-7 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#492873] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Creating Inspection..." : "Create & Upload Photos"}
        </button>
      </div>
    </form>
  );
}
