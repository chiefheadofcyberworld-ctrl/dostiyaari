import Link from "next/link";
import { redirect } from "next/navigation";
import {
  User,
  Lock,
  LogOut,
  ChevronRight,
  UserX,
  Mail,
  Trash2,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import { ChangePasswordForm } from "@/app/_components/change-password-form";
import { LogoutButton } from "@/app/_components/logout-button";
import { ChangeEmailForm } from "@/app/_components/change-email-form";
import { LogoutAllButton } from "@/app/_components/logout-all-button";
import { DeleteAccountButton } from "@/app/_components/delete-account-button";
import { createClient } from "@/lib/supabase/server";
import { BlockedUsers } from "@/app/_components/blocked-users";
import { PrivacySettings } from "@/app/_components/privacy-settings";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let blocked: {
    id: string;
    full_name: string | null;
    username: string | null;
    avatar_url: string | null;
  }[] = [];

  const { data: rows } = await supabase
    .from("user_blocks")
    .select("blocked_id")
    .eq("blocker_id", user.id);

  const ids = (rows || []).map((r: { blocked_id: string }) => r.blocked_id);
  if (ids.length) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url")
      .in("id", ids);

    blocked = (profiles || []).map(
      (p: {
        id: string;
        full_name: string | null;
        username: string | null;
        avatar_url: string | null;
      }) => ({
        id: p.id,
        full_name: p.full_name,
        username: p.username,
        avatar_url: p.avatar_url,
      })
    );
  }

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-6 pb-10">
      {/* Top Stitch Settings Header Card */}
      <header className="relative rounded-2xl bg-[#111827] border border-slate-800/80 p-6 sm:p-8 overflow-hidden shadow-xl">
        <div className="absolute -top-20 -right-20 w-72 h-72 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/15 border border-blue-500/25 flex items-center justify-center text-blue-400">
              <SlidersHorizontal size={22} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Settings &amp; Safety
              </h1>
              <p className="text-slate-400 text-sm mt-0.5">
                Manage your account credentials, privacy controls, and active sessions.
              </p>
            </div>
          </div>

          <Link
            href="/profile"
            className="inline-flex items-center justify-between sm:justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700/80 border border-slate-700/70 text-white text-sm font-semibold transition-all"
          >
            <User size={16} className="text-blue-400" />
            <span>Edit Public Profile</span>
            <ChevronRight size={16} className="text-slate-400" />
          </Link>
        </div>
      </header>

      {/* Stitch Two-Column Settings Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Account, Email, Password (6 cols) */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          {/* Profile Quick Link Card */}
          <section className="bg-[#111827] border border-slate-800/80 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-blue-500/10 border border-blue-400/20 rounded-xl flex items-center justify-center">
                <User className="text-blue-400" size={20} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Profile Identity</h2>
                <p className="text-xs text-slate-400">
                  Update your display name, username, avatar, and bio.
                </p>
              </div>
            </div>

            <Link
              href="/profile"
              className="flex items-center justify-between gap-3 w-full bg-[#090e19] border border-slate-800 hover:border-blue-500/40 text-white rounded-xl px-4 py-3 text-sm transition-all"
            >
              <span className="font-medium">Manage profile details</span>
              <ChevronRight size={18} className="text-slate-500" />
            </Link>
          </section>

          {/* Email Management */}
          <section className="bg-[#111827] border border-slate-800/80 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 bg-blue-500/10 border border-blue-400/20 rounded-xl flex items-center justify-center">
                <Mail className="text-blue-400" size={20} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Email Address</h2>
                <p className="text-xs text-slate-400">
                  Current: <span className="text-slate-300">{user.email}</span>
                </p>
              </div>
            </div>
            <ChangeEmailForm />
          </section>

          {/* Password Management */}
          <section className="bg-[#111827] border border-slate-800/80 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 bg-indigo-500/10 border border-indigo-400/20 rounded-xl flex items-center justify-center">
                <Lock className="text-indigo-400" size={20} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Master Password</h2>
                <p className="text-xs text-slate-400">
                  Choose a strong password you don&apos;t use elsewhere.
                </p>
              </div>
            </div>
            <ChangePasswordForm />
          </section>
        </div>

        {/* Right Column: Privacy, Blocked Users, Sessions & Danger Zone (6 cols) */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          {/* Privacy Controls */}
          <section className="bg-[#111827] border border-slate-800/80 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-400/20 rounded-xl flex items-center justify-center">
                <Shield className="text-emerald-400" size={20} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  Privacy &amp; Visibility
                </h2>
                <p className="text-xs text-slate-400">
                  Control last seen, online status, and read receipts.
                </p>
              </div>
            </div>
            <PrivacySettings />
          </section>

          {/* Blocked Users */}
          <section className="bg-[#111827] border border-slate-800/80 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 bg-amber-500/10 border border-amber-400/20 rounded-xl flex items-center justify-center">
                <UserX className="text-amber-400" size={20} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Blocked Users</h2>
                <p className="text-xs text-slate-400">
                  Manage people you have restricted from contacting you.
                </p>
              </div>
            </div>
            <BlockedUsers initial={blocked} />
          </section>

          {/* Active Sessions */}
          <section className="bg-[#111827] border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-500/10 border border-indigo-400/20 rounded-xl flex items-center justify-center">
                <LogOut className="text-indigo-400" size={20} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">
                  Sessions &amp; Devices
                </h2>
                <p className="text-xs text-slate-400">
                  Sign out from this browser or all active devices.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <div className="flex-1">
                <LogoutButton />
              </div>
              <div className="flex-1">
                <LogoutAllButton />
              </div>
            </div>
          </section>

          {/* Danger Zone */}
          <section className="bg-[#111827] border border-red-950/60 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-500/10 border border-red-400/20 rounded-xl flex items-center justify-center">
                <Trash2 className="text-red-400" size={20} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-red-400">Danger Zone</h2>
                <p className="text-xs text-slate-400">
                  Permanently delete your Dostiyaari account and data.
                </p>
              </div>
            </div>
            <DeleteAccountButton />
          </section>
        </div>
      </div>
    </div>
  );
}