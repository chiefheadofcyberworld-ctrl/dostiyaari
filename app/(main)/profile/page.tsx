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
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 flex flex-col gap-6 pb-12 text-slate-100">
      {/* Profile Hero Card */}
      <section className="w-full rounded-3xl bg-[#0e1424]/85 backdrop-blur-xl border border-white/[0.08] overflow-hidden shadow-2xl">
        <div className="relative w-full h-40 sm:h-52 overflow-hidden bg-gradient-to-r from-blue-950 via-[#0d172e] to-indigo-950">
          <div className="absolute -top-20 -left-16 w-72 h-72 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />
          <div className="absolute -top-10 right-8 w-80 h-56 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

          <div className="absolute top-4 right-4 z-10">
            <Link
              href="/settings"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-950/75 hover:bg-slate-900 backdrop-blur-md border border-white/10 text-slate-200 text-xs font-semibold transition-all"
            >
              <Settings size={15} className="text-blue-400" />
              <span>Account Settings</span>
            </Link>
          </div>
        </div>

        <div className="relative px-5 sm:px-8 pb-7 pt-2">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4 -mt-14 sm:-mt-16 z-10">
              <div className="relative shrink-0">
                <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-slate-900 border-4 border-[#0e1424] ring-2 ring-blue-500/35 shadow-xl flex items-center justify-center">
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
                <span className="absolute -bottom-1 -right-1 flex h-4 w-4">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-4 w-4 bg-emerald-500 ring-2 ring-[#0e1424]" />
                </span>
              </div>

              <div className="flex flex-col pb-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    {data.fullName || "Dostiyaari User"}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-500/15 border border-blue-400/25 text-blue-300 text-xs font-semibold">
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

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/friends"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#090e19] hover:bg-slate-800/80 border border-white/[0.08] text-sm transition-colors"
              >
                <Users size={15} className="text-blue-400" />
                <span className="font-bold text-white">{friendsCount || 0}</span>
                <span className="text-slate-400 text-xs font-medium">
                  Friends
                </span>
              </Link>

              {data.username && (
                <Link
                  href={`/profile/${data.username}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#090e19] hover:bg-slate-800/80 border border-white/[0.08] text-xs font-semibold text-slate-300 hover:text-white transition-colors"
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

      {/* Profile Editor Card */}
      <ProfileEditor profile={data} />
    </div>
  );
}