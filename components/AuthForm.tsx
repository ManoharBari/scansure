"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface AuthFormProps {
  mode: "login" | "signup";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isLogin = mode === "login";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }

    if (!isLogin && password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();

      if (isLogin) {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.push("/dashboard");
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        if (data.session) {
          router.push("/dashboard");
          router.refresh();
        } else {
          setNotice(
            "Account created. Please check your email to confirm your address before signing in."
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "An unexpected error occurred."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F6FB] px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-lg border border-[#E6E1F2]">
        {/* Purple Header */}
        <div className="bg-[#5B358C] px-8 pt-8 pb-6 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 border border-white/25">
              <svg
                className="h-5 w-5 text-white"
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
              <h1 className="text-xl font-semibold tracking-tight">ScanSure</h1>
              <p className="text-xs text-white/80">
                Preliminary Label Screening Assistant
              </p>
            </div>
          </div>

          <div className="mt-6 flex gap-6 border-b border-white/15 text-sm font-medium">
            <Link
              href="/login"
              className={`pb-2.5 transition-colors ${
                isLogin
                  ? "border-b-2 border-[#F5B841] text-white"
                  : "text-white/70 hover:text-white"
              }`}
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className={`pb-2.5 transition-colors ${
                !isLogin
                  ? "border-b-2 border-[#F5B841] text-white"
                  : "text-white/70 hover:text-white"
              }`}
            >
              Create Account
            </Link>
          </div>
        </div>

        {/* Form Body */}
        <div className="px-8 py-7">
          <h2 className="text-lg font-semibold text-[#1E1B2E]">
            {isLogin ? "Officer Sign In" : "Register Officer Account"}
          </h2>
          <p className="mt-1 text-sm text-[#6E6A7C]">
            {isLogin
              ? "Sign in to access your label screening inspections."
              : "Create an account to start screening pre-packaged food labels."}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-[#4E8C5B]/30 bg-[#4E8C5B]/10 px-4 py-3 text-sm text-[#2F613A]"
            >
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-[#1E1B2E]"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="officer@department.gov.in"
                className="mt-1.5 w-full rounded-xl border border-[#E6E1F2] bg-[#F7F6FB] px-4 py-2.5 text-sm text-[#1E1B2E] placeholder:text-[#6E6A7C]/60 focus:border-[#5B358C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5B358C]/20"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-[#1E1B2E]"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-[#E6E1F2] bg-[#F7F6FB] px-4 py-2.5 text-sm text-[#1E1B2E] placeholder:text-[#6E6A7C]/60 focus:border-[#5B358C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5B358C]/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-full bg-[#5B358C] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#492873] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? isLogin
                  ? "Signing in..."
                  : "Creating account..."
                : isLogin
                  ? "Sign In"
                  : "Create Account"}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-[#6E6A7C]">
            Assistance tool only under Legal Metrology (Packaged Commodities)
            Rules, 2011. Does not provide legal certification.
          </p>
        </div>
      </div>
    </div>
  );
}
