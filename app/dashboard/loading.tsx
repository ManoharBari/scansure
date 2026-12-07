export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#F7F6FB]">
      <div className="h-[72px] bg-[#5B358C]" />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div className="h-8 w-44 animate-pulse rounded-xl bg-[#E6E1F2]" />
          <div className="h-10 w-36 animate-pulse rounded-full bg-[#E6E1F2]" />
        </div>
        <div className="h-64 animate-pulse rounded-3xl border border-[#E6E1F2] bg-white" />
      </main>
    </div>
  );
}
