import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { PresenceProvider } from "@/app/_components/presence-provider";
import { AppShell } from "@/app/_components/app-shell";
import { LogoutButton } from "@/app/_components/logout-button";
import { Ban } from "lucide-react";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("username, full_name, avatar_url, role, is_suspended, suspended_reason, restricted_until, restriction_reason")
    .eq("id", user.id)
    .single();

  // Lock out suspended accounts immediately
  if (profile?.is_suspended) {
    return (
      <div className="min-h-screen bg-[#080d18] text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-red-500/30 rounded-2xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center mx-auto">
            <Ban className="text-red-400" size={24} />
          </div>
          <h1 className="text-xl font-bold">Account Suspended</h1>
          <p className="text-sm text-slate-400">
            {profile.suspended_reason || "Your account has been suspended by an administrator."}
          </p>
          <div className="pt-2">
            <LogoutButton />
          </div>
        </div>
      </div>
    );
  }

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  return (
    <PresenceProvider userId={user.id}>
      <AppShell userId={user.id} profile={profile} isAdmin={isAdmin}>
        {children}
      </AppShell>
    </PresenceProvider>
  );
}