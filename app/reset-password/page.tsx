"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ChangePasswordForm } from "@/app/_components/change-password-form";
import { Lock, ArrowLeft, Loader2, AlertCircle } from "lucide-react";

export default function ResetPasswordPage() {
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);

  useEffect(() => {
    let active = true;
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setHasSession(Boolean(data.user));
      setChecking(false);
    });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#080d18] text-slate-100 flex flex-col justify-center items-center p-6 relative overflow-hidden">
      <div className="absolute top-[20%] left-[50%] -translate-x-1/2 w-[600px] h-[400px] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <Link
          href="/login"
          className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-8 transition-colors"
        >
          <ArrowLeft size={18} />
          Back to sign in
        </Link>

        <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 p-8 rounded-3xl shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-14 h-14 bg-blue-500/10 border border-blue-400/20 rounded-2xl flex items-center justify-center mx-auto mb-5">
              <Lock className="text-blue-400" size={26} />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">
              Set New Password
            </h1>
            <p className="text-slate-400">
              Choose a new password for your account.
            </p>
          </div>

          {checking ? (
            <div className="flex items-center justify-center gap-2 text-slate-400 py-6">
              <Loader2 className="animate-spin" size={20} />
              <span>Verifying reset link...</span>
            </div>
          ) : hasSession ? (
            <ChangePasswordForm redirectTo="/login" />
          ) : (
            <div
              role="alert"
              className="bg-red-500/10 border border-red-500/50 text-red-400 p-4 rounded-lg text-sm flex items-start gap-3"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <p>
                This reset link is invalid or has expired. Please request a new
                one.
              </p>
            </div>
          )}

          {!checking && !hasSession && (
            <p className="text-center text-slate-400 mt-6 text-sm">
              <Link
                href="/forgot-password"
                className="text-blue-400 hover:text-blue-300 font-medium"
              >
                Request a new reset link
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}