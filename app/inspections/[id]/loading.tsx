export default function InspectionLoading() {
  return (
    <div className="min-h-screen bg-[#F7F6FB]">
      <div className="h-[72px] bg-[#5B358C]" />
      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        <div className="h-5 w-36 animate-pulse rounded-lg bg-[#E6E1F2]" />
        <div className="h-44 animate-pulse rounded-3xl border border-[#E6E1F2] bg-white" />
        <div className="h-72 animate-pulse rounded-3xl border border-[#E6E1F2] bg-white" />
      </main>
    </div>
  );
}
