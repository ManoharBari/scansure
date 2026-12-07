import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/AppHeader";
import { type LabelImageWithUrl } from "@/components/ImageUploadPanel";
import { InspectionWorkspace } from "@/components/InspectionWorkspace";
import { formatInspectionNo, LABEL_IMAGES_BUCKET } from "@/lib/inspections";
import type {
  ExtractedDeclaration,
  Inspection,
  LabelImage,
  ReviewedDeclaration,
  ScreeningResult,
} from "@/types";

interface InspectionPageProps {
  params: Promise<{ id: string }>;
}

export default async function InspectionDetailPage({
  params,
}: InspectionPageProps) {
  const { id } = await params;

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: inspectionData, error: inspectionError } = await supabase
    .from("inspections")
    .select("*")
    .eq("id", id)
    .single();

  if (inspectionError || !inspectionData) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F6FB]">
        <AppHeader userEmail={user.email ?? ""} />
        <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-12">
          <div className="rounded-3xl border border-[#E6E1F2] bg-white p-8 text-center shadow-sm">
            <h1 className="text-xl font-semibold text-[#1E1B2E]">
              Inspection not found
            </h1>
            <p className="mt-2 text-sm text-[#6E6A7C]">
              This inspection does not exist or you do not have permission to
              view it.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 inline-flex rounded-full bg-[#5B358C] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#492873]"
            >
              Back to Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const inspection = inspectionData as Inspection;

  const [
    { data: imagesData },
    { data: extractedData },
    { data: reviewedData },
    { data: screeningData },
  ] = await Promise.all([
    supabase
      .from("label_images")
      .select("*")
      .eq("inspection_id", inspection.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("extracted_declarations")
      .select("*")
      .eq("inspection_id", inspection.id),
    supabase
      .from("reviewed_declarations")
      .select("*")
      .eq("inspection_id", inspection.id),
    supabase
      .from("screening_results")
      .select("*")
      .eq("inspection_id", inspection.id)
      .order("created_at", { ascending: true }),
  ]);

  const rawImages = (imagesData ?? []) as LabelImage[];

  const initialImages: LabelImageWithUrl[] = await Promise.all(
    rawImages.map(async (img) => {
      const { data: signed } = await supabase.storage
        .from(LABEL_IMAGES_BUCKET)
        .createSignedUrl(img.storage_path, 3600);
      return {
        ...img,
        signedUrl: signed?.signedUrl ?? null,
      };
    })
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6FB]">
      <AppHeader userEmail={user.email ?? ""} />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-8">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B358C] hover:underline"
          >
            &larr; Back to Dashboard
          </Link>
        </div>

        {/* Inspection Summary Card */}
        <section className="rounded-3xl border border-[#E6E1F2] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-[#F5F3FA] px-3 py-1 font-mono text-xs font-semibold text-[#5B358C]">
                  {formatInspectionNo(inspection.inspection_no)}
                </span>
                <span className="rounded-full border border-[#E6E1F2] px-3 py-1 text-xs font-medium capitalize text-[#6E6A7C]">
                  {inspection.status}
                </span>
                {inspection.is_imported && (
                  <span className="rounded-full bg-[#5B358C]/10 px-3 py-1 text-xs font-medium text-[#5B358C]">
                    Imported Product
                  </span>
                )}
              </div>

              <h1 className="mt-3 text-2xl font-semibold text-[#1E1B2E]">
                {inspection.product_name || "Untitled Package"}
              </h1>
              {inspection.notes && (
                <p className="mt-1.5 text-sm text-[#6E6A7C]">
                  {inspection.notes}
                </p>
              )}
            </div>

            <div className="text-xs text-[#6E6A7C]">
              Created{" "}
              {new Intl.DateTimeFormat("en-IN", {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(inspection.created_at))}
            </div>
          </div>
        </section>

        {/* Stepper + Upload/OCR + Review + Results + Report */}
        <InspectionWorkspace
          initialInspection={inspection}
          officerEmail={user.email ?? ""}
          userId={user.id}
          initialImages={initialImages}
          initialExtracted={(extractedData ?? []) as ExtractedDeclaration[]}
          initialReviewed={(reviewedData ?? []) as ReviewedDeclaration[]}
          initialScreeningResults={(screeningData ?? []) as ScreeningResult[]}
        />
      </main>
    </div>
  );
}
