import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/AppHeader";
import { NewInspectionForm } from "@/components/NewInspectionForm";

export default async function NewInspectionPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6FB]">
      <AppHeader userEmail={user.email ?? ""} />

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-8">
        <div className="mb-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5B358C] hover:underline"
          >
            &larr; Back to Dashboard
          </Link>
        </div>

        <div className="rounded-3xl border border-[#E6E1F2] bg-white p-8 shadow-sm">
          <h1 className="text-xl font-semibold text-[#1E1B2E]">
            New Inspection
          </h1>
          <p className="mt-1 text-sm text-[#6E6A7C]">
            Create a screening record to start uploading package label photos.
          </p>

          <div className="mt-6">
            <NewInspectionForm />
          </div>
        </div>
      </main>
    </div>
  );
}
