
"use client";

import { useActionState } from "react";
import { createProfile } from "./actions";
import {
  User,
  AtSign,
  Calendar,
  Loader2,
  AlertCircle,
  ArrowRight,
} from "lucide-react";

const initialState = {
  error: null,
};

export default function OnboardingPage() {
  const [state, formAction, isPending] = useActionState(
    createProfile,
    initialState
  );

  return (
    <div className="min-h-screen bg-[#080d18] text-slate-100 flex flex-col justify-center items-center p-6 relative overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-[20%] left-[50%] -translate-x-1/2 w-[600px] h-[400px] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 p-8 rounded-3xl shadow-2xl">

          {/* Heading */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">
              Complete Your Profile
            </h1>

            <p className="text-slate-400">
              Tell us a bit about yourself to get started.
            </p>
          </div>

          {/* Error Message */}
          {state?.error && (
            <div
              role="alert"
              className="bg-red-500/10 border border-red-500/50 text-red-400 p-3 rounded-lg text-sm mb-6 flex items-start gap-3"
            >
              <AlertCircle
                size={18}
                className="mt-0.5 shrink-0"
              />

              <p>{state.error}</p>
            </div>
          )}

          <form action={formAction} className="space-y-5">

            {/* Full Name */}
            <div>
              <label
                htmlFor="fullName"
                className="block text-sm font-medium text-slate-300 mb-2"
              >
                Full Name
              </label>

              <div className="relative">
                <User
                  className="absolute left-3 top-3 text-slate-500"
                  size={20}
                />

                <input
                  id="fullName"
                  type="text"
                  name="fullName"
                  autoComplete="name"
                  minLength={2}
                  maxLength={80}
                  required
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-3 pl-10 pr-4 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                  placeholder="John Doe"
                />
              </div>
            </div>

            {/* Username */}
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium text-slate-300 mb-2"
              >
                Username
              </label>

              <div className="relative">
                <AtSign
                  className="absolute left-3 top-3 text-slate-500"
                  size={20}
                />

                <input
                  id="username"
                  type="text"
                  name="username"
                  autoComplete="username"
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  required
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-3 pl-10 pr-4 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                  placeholder="johndoe_99"
                />
              </div>

              <p className="text-xs text-slate-500 mt-2 ml-1">
                3–20 characters. Letters, numbers and underscores only.
              </p>
            </div>

            {/* Date of Birth */}
            <div>
              <label
                htmlFor="dob"
                className="block text-sm font-medium text-slate-300 mb-2"
              >
                Date of Birth
              </label>

              <div className="relative">
                <Calendar
                  className="absolute left-3 top-3 text-slate-500"
                  size={20}
                />

                <input
                  id="dob"
                  type="date"
                  name="dob"
                  required
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-3 pl-10 pr-4 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all [color-scheme:dark]"
                />
              </div>

              <p className="text-xs text-slate-500 mt-2 ml-1">
                You must be at least 18 years old.
              </p>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isPending}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2 mt-4 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {isPending ? (
                <Loader2 className="animate-spin" size={20} />
              ) : (
                <ArrowRight size={20} />
              )}

              {isPending
                ? "Saving Details..."
                : "Complete Profile"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
