import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Settings,
  Users,
  Calendar,
  ShieldCheck,
  User,
  Sparkles,
} from "lucide-react";
import {
  ProfileEditor,
  type ProfileData,
} from "@/app/_components/profile-editor";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ProfilePage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profile }, { count: friendsCount }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, username, bio, dob, avatar_url, created_at")
      .eq("id", user.id)
      .single(),
    supabase
      .from("friendships")
      .select("id", { count: "exact", head: true })
      .eq("status", "accepted")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
  ]);

  const data: ProfileData = {
    fullName: profile?.full_name ?? "",
    username: profile?.username ?? "",
    bio: profile?.bio ?? null,
    dob: profile?.dob ?? null,
    avatarUrl: profile?.avatar_url ?? null,
  };

  const joinedDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-6 pb-10">
      {/* Stitch-Style Profile Hero Card */}
      <section className="w-full rounded-2xl bg-[#111827] border border-slate-800/80 overflow-hidden shadow-2xl">
        {/* Ambient Gradient Banner */}
        <div className="relative w-full h-44 sm:h-56 overflow-hidden bg-slate-900">
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-900/80 via-blue-600/35 to-[#090e19]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_35%,rgba(59,130,246,0.35),transparent_55%),radial-gradient(circle_at_85%_20%,rgba(129,140,248,0.25),transparent_45%)]" />

          <div className="absolute top-4 right-4 z-10">
            <Link
              href="/settings"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-950/70 hover:bg-slate-900 backdrop-blur-md border border-slate-700/60 text-slate-200 text-xs font-semibold transition-all"
            >
              <Settings size={15} className="text-blue-400" />
              <span>Account Settings</span>
            </Link>
          </div>
        </div>

        {/* Identity & Stats Dock */}
        <div className="relative px-5 sm:px-8 pb-7 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 -mt-16 sm:-mt-20 z-10">
              {/* Large Avatar Frame */}
              <div className="relative">
                <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full overflow-hidden bg-slate-800 border-4 border-[#111827] shadow-xl flex items-center justify-center">
                  {data.avatarUrl ? (
                    <img
                      src={data.avatarUrl}
                      alt={data.fullName || "Profile"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={40} className="text-slate-400" />
                  )}
                </div>
                <span className="absolute bottom-1.5 right-1.5 flex h-4 w-4">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 ring-2 ring-[#111827]" />
                </span>
              </div>

              {/* Display Name & Metadata */}
              <div className="flex flex-col pb-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    {data.fullName || "Dostiyaari User"}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-400/25 text-blue-300 text-xs font-semibold">
                    <ShieldCheck size={13} /> Member
                  </span>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap text-slate-400 text-xs sm:text-sm mt-1">
                  <span className="text-blue-400 font-medium">
                    @{data.username || "username"}
                  </span>
                  {joinedDate && (
                    <>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={14} className="text-slate-500" />
                        Joined {joinedDate}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Stats Pills */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/friends"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#090e19] hover:bg-slate-800/80 border border-slate-800 text-sm transition-colors"
              >
                <Users size={15} className="text-blue-400" />
                <span className="font-bold text-white">{friendsCount || 0}</span>
                <span className="text-slate-400 text-xs font-medium">Friends</span>
              </Link>

              {data.username && (
                <Link
                  href={`/profile/${data.username}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#090e19] hover:bg-slate-800/80 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
                >
                  <Sparkles size={14} className="text-indigo-400" />
                  <span>Public View</span>
                </Link>
              )}
            </div>
          </div>

          {data.bio && (
            <p className="mt-4 text-slate-300 text-sm sm:text-base max-w-3xl leading-relaxed">
              {data.bio}
            </p>
          )}
        </div>
      </section>

      {/* Existing Live Profile Editor Card */}
      <section className="rounded-2xl bg-[#111827] border border-slate-800/80 p-5 sm:p-8 shadow-xl">
        <ProfileEditor profile={data} />
      </section>
    </div>
  );
}