"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  buildStoragePath,
  LABEL_IMAGES_BUCKET,
  validateImageFile,
} from "@/lib/inspections";
import type { ImageSide, LabelImage } from "@/types";

export interface LabelImageWithUrl extends LabelImage {
  signedUrl: string | null;
}

interface ImageUploadPanelProps {
  inspectionId: string;
  userId: string;
  images: LabelImageWithUrl[];
  onImagesChange: React.Dispatch<React.SetStateAction<LabelImageWithUrl[]>>;
}

const SIDE_OPTIONS: { value: ImageSide; label: string }[] = [
  { value: "front", label: "Front" },
  { value: "back", label: "Back" },
  { value: "other", label: "Other" },
];

export function ImageUploadPanel({
  inspectionId,
  userId,
  images,
  onImagesChange: setImages,
}: ImageUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedSide, setSelectedSide] = useState<ImageSide>("front");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{
    completed: number;
    total: number;
    currentName: string;
  } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    // Reset input so selecting the same file again triggers onChange.
    event.target.value = "";
    setError(null);

    // Validate all files up front before uploading.
    const validated: { file: File; ext: string }[] = [];
    for (const file of files) {
      const check = validateImageFile(file);
      if (!check.valid) {
        setError(check.error);
        return;
      }
      validated.push({ file, ext: check.ext });
    }

    setUploading(true);
    setProgress({
      completed: 0,
      total: validated.length,
      currentName: validated[0].file.name,
    });

    const supabase = createClient();
    const errors: string[] = [];

    for (let i = 0; i < validated.length; i++) {
      const { file, ext } = validated[i];
      setProgress({
        completed: i,
        total: validated.length,
        currentName: file.name,
      });

      const storagePath = buildStoragePath(
        userId,
        inspectionId,
        crypto.randomUUID(),
        ext
      );

      const { error: uploadError } = await supabase.storage
        .from(LABEL_IMAGES_BUCKET)
        .upload(storagePath, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        errors.push(`Failed to upload "${file.name}": ${uploadError.message}`);
        continue;
      }

      const { data: insertedRow, error: dbError } = await supabase
        .from("label_images")
        .insert({
          inspection_id: inspectionId,
          storage_path: storagePath,
          side: selectedSide,
        })
        .select("*")
        .single();

      if (dbError || !insertedRow) {
        // Clean up orphaned file in storage if DB insert fails.
        await supabase.storage.from(LABEL_IMAGES_BUCKET).remove([storagePath]);
        errors.push(
          `Saved "${file.name}" to storage, but failed to record it: ${
            dbError?.message ?? "Unknown database error"
          }`
        );
        continue;
      }

      const { data: signedData } = await supabase.storage
        .from(LABEL_IMAGES_BUCKET)
        .createSignedUrl(storagePath, 3600);

      setImages((prev) => [
        ...prev,
        {
          ...(insertedRow as LabelImage),
          signedUrl: signedData?.signedUrl ?? null,
        },
      ]);
    }

    setProgress({
      completed: validated.length,
      total: validated.length,
      currentName: "",
    });
    setUploading(false);

    if (errors.length > 0) {
      setError(errors.join(" "));
    }
  }

  async function handleDelete(image: LabelImageWithUrl) {
    setError(null);
    setDeletingId(image.id);

    try {
      const supabase = createClient();

      const { error: dbError } = await supabase
        .from("label_images")
        .delete()
        .eq("id", image.id);

      if (dbError) {
        setError(`Could not delete image record: ${dbError.message}`);
        return;
      }

      const { error: storageError } = await supabase.storage
        .from(LABEL_IMAGES_BUCKET)
        .remove([image.storage_path]);

      if (storageError) {
        setError(
          `Image record removed, but storage cleanup failed: ${storageError.message}`
        );
      }

      setImages((prev) => prev.filter((item) => item.id !== image.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete image."
      );
    } finally {
      setDeletingId(null);
    }
  }

  const progressPercent = progress
    ? Math.round((progress.completed / Math.max(progress.total, 1)) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Side selector + Viewfinder upload zone */}
      <div className="rounded-3xl border border-[#E6E1F2] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#1E1B2E]">
              Upload Package Photos
            </h2>
            <p className="mt-0.5 text-sm text-[#6E6A7C]">
              Select the package side, then choose one or more JPG, PNG, or WEBP
              images (max 8 MB each).
            </p>
          </div>

          <div
            role="group"
            aria-label="Package side"
            className="inline-flex rounded-full bg-[#F5F3FA] p-1"
          >
            {SIDE_OPTIONS.map((option) => {
              const active = selectedSide === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setSelectedSide(option.value)}
                  disabled={uploading}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#5B358C] text-white shadow-sm"
                      : "text-[#6E6A7C] hover:text-[#1E1B2E]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Viewfinder corner bracket drop/select area */}
        <div className="relative mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#5B358C]/35 bg-[#F7F6FB] px-6 py-10 text-center">
          <span className="pointer-events-none absolute top-3 left-3 h-5 w-5 rounded-tl-md border-t-2 border-l-2 border-[#5B358C]" />
          <span className="pointer-events-none absolute top-3 right-3 h-5 w-5 rounded-tr-md border-t-2 border-r-2 border-[#5B358C]" />
          <span className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 rounded-bl-md border-b-2 border-l-2 border-[#5B358C]" />
          <span className="pointer-events-none absolute bottom-3 right-3 h-5 w-5 rounded-br-md border-b-2 border-r-2 border-[#5B358C]" />

          <svg
            className="h-10 w-10 text-[#5B358C]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.75}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>

          <p className="mt-3 text-sm font-medium text-[#1E1B2E]">
            Adding photos for{" "}
            <span className="font-semibold capitalize text-[#5B358C]">
              {selectedSide}
            </span>{" "}
            side
          </p>
          <p className="mt-1 text-xs text-[#6E6A7C]">
            JPG, PNG, or WEBP up to 8 MB per photo
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            multiple
            onChange={handleFileChange}
            disabled={uploading}
            className="sr-only"
            aria-label="Select package label photos"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="mt-5 rounded-full bg-[#5B358C] px-7 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#492873] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {uploading ? "Uploading..." : "Select Photos"}
          </button>

          {uploading && progress && (
            <div className="mt-5 w-full max-w-sm">
              <div className="flex justify-between text-xs text-[#6E6A7C]">
                <span className="truncate pr-2">
                  Uploading {progress.currentName}
                </span>
                <span>
                  {progress.completed}/{progress.total}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#E6E1F2]">
                <div
                  className="h-full rounded-full bg-[#5B358C] transition-all"
                  style={{ width: `${Math.max(progressPercent, 8)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}
      </div>

      {/* Uploaded thumbnails */}
      <div className="rounded-3xl border border-[#E6E1F2] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#1E1B2E]">
            Uploaded Photos ({images.length})
          </h3>
        </div>

        {images.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-[#F7F6FB] px-4 py-6 text-center text-sm text-[#6E6A7C]">
            No photos uploaded yet. Upload front and back label images above.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {images.map((img) => (
              <div
                key={img.id}
                className="overflow-hidden rounded-2xl border border-[#E6E1F2] bg-[#F7F6FB]"
              >
                <div className="relative aspect-[4/3] w-full bg-[#EAE6F5]">
                  {img.signedUrl ? (
                    // Using standard img for dynamic Supabase signed URLs
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img.signedUrl}
                      alt={`${img.side} package label`}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-[#6E6A7C]">
                      Preview unavailable
                    </div>
                  )}
                  <span className="absolute top-2.5 left-2.5 rounded-full bg-[#5B358C]/90 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-white">
                    {img.side}
                  </span>
                </div>

                <div className="flex items-center justify-between px-3.5 py-2.5">
                  <span className="text-xs text-[#6E6A7C]">
                    {new Intl.DateTimeFormat("en-IN", {
                      dateStyle: "medium",
                    }).format(new Date(img.created_at))}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(img)}
                    disabled={deletingId === img.id}
                    className="rounded-full px-3 py-1 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deletingId === img.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
