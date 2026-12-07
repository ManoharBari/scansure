import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";

interface AppHeaderProps {
  userEmail: string;
}

export function AppHeader({ userEmail }: AppHeaderProps) {
  return (
    <header className="bg-[#5B358C] text-white shadow-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link href="/dashboard" className="flex items-center gap-3 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 border border-white/25 transition-colors group-hover:bg-white/20">
            <svg
              className="h-4 w-4 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 7V5a1 1 0 011-1h2m10 0h2a1 1 0 011 1v2m0 10v2a1 1 0 01-1 1h-2M7 20H5a1 1 0 01-1-1v-2"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8 12h8"
              />
            </svg>
          </div>
          <div>
            <span className="block text-lg font-semibold leading-tight">
              ScanSure
            </span>
            <span className="block text-xs text-white/75">
              Legal Metrology Preliminary Screening
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-4">
          <span className="hidden sm:inline text-sm text-white/85">
            {userEmail}
          </span>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
