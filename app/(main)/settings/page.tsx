import Link from "next/link";
import { User, Lock, LogOut, ChevronRight, UserX, Mail, Trash2 } from "lucide-react";
import { ChangePasswordForm } from "@/app/_components/change-password-form";
import { LogoutButton } from "@/app/_components/logout-button";
import { ChangeEmailForm } from "@/app/_components/change-email-form";
import { LogoutAllButton } from "@/app/_components/logout-all-button";
import { DeleteAccountButton } from "@/app/_components/delete-account-button";

import { createClient } from "@/lib/supabase/server";
import { BlockedUsers } from "@/app/_components/blocked-users";
import { PrivacySettings } from "@/app/_components/privacy-settings";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  let blocked: { id: string; full_name: string | null; username: string | null; avatar_url: string | null }[] = [];
  if (user) {
    const { data: rows } = await supabase.from("user_blocks").select("blocked_id").eq("blocker_id", user.id);
    const ids = (rows || []).map((r: { blocked_id: string }) => r.blocked_id);
    if (ids.length) {
      const { data: profiles } = await supabase.from("profiles").select("id, full_name, username, avatar_url").in("id", ids);
      blocked = (profiles || []).map((p: { id: string; full_name: string | null; username: string | null; avatar_url: string | null }) => ({
        id: p.id,
        full_name: p.full_name,
        username: p.username,
        avatar_url: p.avatar_url,
      }));
    }
  }
  return (
    <div className="max-w-3xl mx-auto mt-4 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white mb-1">Settings</h1>
        <p className="text-slate-400">
          Manage your profile, password and account.
        </p>
      </div>

      {/* Profile management */}
      <section className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 bg-blue-500/10 border border-blue-400/20 rounded-xl flex items-center justify-center">
            <User className="text-blue-400" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Profile</h2>
            <p className="text-sm text-slate-400">
              Update your name, username and bio.
            </p>
          </div>
        </div>

        <Link
          href="/profile"
          className="flex items-center justify-between gap-3 w-full bg-slate-950 border border-slate-800 hover:border-slate-700 text-white rounded-xl px-5 py-3.5 transition-all"
        >
          <span className="font-medium">Manage profile</span>
          <ChevronRight size={20} className="text-slate-500" />
        </Link>
      </section>

      {/* Email change */}
      <section className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 bg-blue-500/10 border border-blue-400/20 rounded-xl flex items-center justify-center">
            <Mail className="text-blue-400" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Email</h2>
            <p className="text-sm text-slate-400">Change your account email address.</p>
          </div>
        </div>
        <ChangeEmailForm />
      </section>

      {/* Password management */}
      <section className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 bg-indigo-500/10 border border-indigo-400/20 rounded-xl flex items-center justify-center">
            <Lock className="text-indigo-400" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Password</h2>
            <p className="text-sm text-slate-400">
              Choose a strong password you don&apos;t use elsewhere.
            </p>
          </div>
        </div>

        <ChangePasswordForm />
      </section>

      {/* Privacy */}
      <section className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 bg-purple-500/10 border border-purple-400/20 rounded-xl flex items-center justify-center">
            <Lock className="text-purple-400" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Privacy</h2>
            <p className="text-sm text-slate-400">Control last seen, online status and read receipts.</p>
          </div>
        </div>
        <PrivacySettings />
      </section>

      {/* Blocked Users */}
      <section className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 bg-red-500/10 border border-red-400/20 rounded-xl flex items-center justify-center">
            <UserX className="text-red-400" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Blocked Users</h2>
            <p className="text-sm text-slate-400">Manage users you have blocked.</p>
          </div>
        </div>
        <BlockedUsers initial={blocked} />
      </section>

      {/* Logout all devices */}
      <section className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 bg-indigo-500/10 border border-indigo-400/20 rounded-xl flex items-center justify-center">
            <LogOut className="text-indigo-400" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Sessions</h2>
            <p className="text-sm text-slate-400">Sign out from all devices.</p>
          </div>
        </div>
        <LogoutAllButton />
      </section>

      {/* Delete account */}
      <section className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 bg-red-500/10 border border-red-400/20 rounded-xl flex items-center justify-center">
            <Trash2 className="text-red-400" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Danger Zone</h2>
            <p className="text-sm text-slate-400">Permanently delete your account.</p>
          </div>
        </div>
        <DeleteAccountButton />
      </section>

      {/* Logout */}
      <section className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-11 h-11 bg-red-500/10 border border-red-400/20 rounded-xl flex items-center justify-center">
            <LogOut className="text-red-400" size={22} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Session</h2>
            <p className="text-sm text-slate-400">
              Sign out of your account on this device.
            </p>
          </div>
        </div>

        <div className="max-w-xs">
          <LogoutButton />
        </div>
      </section>
    </div>
  );
}