import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppHeader } from "@/components/AppHeader";
import { formatInspectionNo } from "@/lib/inspections";
import type { Inspection } from "@/types";

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    draft: "bg-[#F5F3FA] text-[#5B358C] border-[#E6E1F2]",
    reviewed: "bg-[#D99B26]/15 text-[#9A6B10] border-[#D99B26]/30",
    screened: "bg-[#4E8C5B]/15 text-[#2F613A] border-[#4E8C5B]/30",
  };
  const cls =
    styles[status.toLowerCase()] ??
    "bg-gray-100 text-gray-700 border-gray-200";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${cls}`}
    >
      {status}
    </span>
  );
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data, error: queryError } = await supabase
    .from("inspections")
    .select("*")
    .order("created_at", { ascending: false });

  const inspections = (data ?? []) as Inspection[];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F6FB]">
      <AppHeader userEmail={user.email ?? ""} />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-[#1E1B2E]">
              Inspections
            </h1>
            <p className="mt-1 text-sm text-[#6E6A7C]">
              Preliminary screening records under Legal Metrology (Packaged
              Commodities) Rules, 2011.
            </p>
          </div>
          <Link
            href="/inspections/new"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#5B358C] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#492873]"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4v16m8-8H4"
              />
            </svg>
            New Inspection
          </Link>
        </div>

        {queryError ? (
          <div
            role="alert"
            className="rounded-3xl border border-red-200 bg-white p-8 text-center shadow-sm"
          >
            <h2 className="text-lg font-semibold text-red-700">
              Unable to load inspections
            </h2>
            <p className="mt-1 text-sm text-[#6E6A7C]">
              {queryError.message || "Please refresh the page to try again."}
            </p>
          </div>
        ) : inspections.length === 0 ? (
          <div className="rounded-3xl border border-[#E6E1F2] bg-white p-10 text-center shadow-sm">
            <div className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-2xl bg-[#F5F3FA]">
              <span className="absolute top-2 left-2 h-4 w-4 rounded-tl-md border-t-2 border-l-2 border-[#5B358C]" />
              <span className="absolute top-2 right-2 h-4 w-4 rounded-tr-md border-t-2 border-r-2 border-[#5B358C]" />
              <span className="absolute bottom-2 left-2 h-4 w-4 rounded-bl-md border-b-2 border-l-2 border-[#5B358C]" />
              <span className="absolute bottom-2 right-2 h-4 w-4 rounded-br-md border-b-2 border-r-2 border-[#5B358C]" />
              <svg
                className="h-9 w-9 text-[#5B358C]"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.75}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
            </div>

            <h2 className="mt-6 text-xl font-semibold text-[#1E1B2E]">
              No inspections yet
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#6E6A7C]">
              Start a new inspection to upload front and back photos of a
              pre-packaged food label.
            </p>
            <div className="mt-6">
              <Link
                href="/inspections/new"
                className="inline-flex items-center justify-center rounded-full bg-[#5B358C] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#492873]"
              >
                Create First Inspection
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl border border-[#E6E1F2] bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E6E1F2] bg-[#F5F3FA] text-xs font-semibold uppercase tracking-wider text-[#6E6A7C]">
                    <th className="px-6 py-3.5">Inspection ID</th>
                    <th className="px-6 py-3.5">Product Name</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Created</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E1F2]">
                  {inspections.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-[#F7F6FB]"
                    >
                      <td className="px-6 py-4 font-mono font-semibold text-[#5B358C]">
                        <Link
                          href={`/inspections/${item.id}`}
                          className="hover:underline"
                        >
                          {formatInspectionNo(item.inspection_no)}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-[#1E1B2E]">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">
                            {item.product_name || "Untitled Package"}
                          </span>
                          {item.is_imported && (
                            <span className="rounded-full bg-[#5B358C]/10 px-2 py-0.5 text-[11px] font-medium text-[#5B358C]">
                              Imported
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={item.status} />
                      </td>
                      <td className="px-6 py-4 text-[#6E6A7C]">
                        {formatDate(item.created_at)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Link
                          href={`/inspections/${item.id}`}
                          className="inline-flex items-center rounded-full border border-[#E6E1F2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#5B358C] transition-colors hover:border-[#5B358C] hover:bg-[#F5F3FA]"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
