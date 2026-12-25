"use client";

import { CheckCircle2, Lock, Mail, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Logo from "@/components/ui/Logo";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);

    try {
      const supabase = createClient();
      if (mode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
            data: {
              name: name.trim() || email.split("@")[0],
              org_name: orgName.trim() || undefined,
            },
          },
        });
        if (signUpErr) {
          setError(signUpErr.message);
        } else if (data.session) {
          router.push("/onboarding");
          router.refresh();
        } else {
          setNotice(
            "Check your email inbox and click the verification link to activate your SiteTrack account.",
          );
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) {
          setError(signInErr.message);
        } else {
          router.push("/");
          router.refresh();
        }
      }
    } catch {
      setError("Could not connect to SiteTrack authentication. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-[400px] py-4">
      <div className="mb-6 flex justify-center">
        <Logo />
      </div>

      <Card className="p-6">
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-full bg-grey-soft p-1">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setError("");
              setNotice("");
            }}
            className={`min-h-11 rounded-full text-[14px] font-extrabold ${
              mode === "signin" ? "bg-ink text-white" : "text-muted"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError("");
              setNotice("");
            }}
            className={`min-h-11 rounded-full text-[14px] font-extrabold ${
              mode === "signup" ? "bg-ink text-white" : "text-muted"
            }`}
          >
            Create account
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className="mb-4 flex items-start gap-2 rounded-2xl bg-st-completed p-3.5 text-[13px] font-bold text-ink"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-2xl bg-st-critical p-3.5 text-[13px] font-bold text-ink"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "signup" && (
            <>
              <label className="block">
                <span className="mb-1 block text-[13px] font-bold text-muted">Your full name</span>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Engr. Shoaib Khan"
                    className="min-h-12 w-full rounded-2xl bg-grey-soft/80 pl-10 pr-4 text-[14px] font-bold text-ink"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1 block text-[13px] font-bold text-muted">
                  Organisation name (leave blank if invited)
                </span>
                <input
                  type="text"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="National Engineering Corp."
                  className="min-h-12 w-full rounded-2xl bg-grey-soft/80 px-4 text-[14px] font-bold text-ink"
                />
              </label>
            </>
          )}

          <label className="block">
            <span className="mb-1 block text-[13px] font-bold text-muted">Email address</span>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="min-h-12 w-full rounded-2xl bg-grey-soft/80 pl-10 pr-4 text-[14px] font-bold text-ink"
              />
            </div>
          </label>

          <label className="block">
            <span className="mb-1 block text-[13px] font-bold text-muted">Password</span>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="min-h-12 w-full rounded-2xl bg-grey-soft/80 pl-10 pr-4 text-[14px] font-bold text-ink"
              />
            </div>
          </label>

          <Button type="submit" disabled={loading} className="mt-2 w-full">
            {loading
              ? "Please wait…"
              : mode === "signup"
                ? "Create account & verify email"
                : "Sign in to SiteTrack"}
          </Button>
        </form>

        <p className="mt-4 text-center text-[12px] text-muted">
          Or{" "}
          <Link href="/" className="font-bold text-amber-dark underline">
            continue in demo preview
          </Link>
        </p>
      </Card>
    </div>
  );
}
