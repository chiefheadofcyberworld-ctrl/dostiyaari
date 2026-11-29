import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { sendFriendRequestAction } from "@/app/(main)/discover/actions";
import {
  User,
  MessageSquare,
  UserPlus,
  Clock,
  CheckCircle,
  ShieldCheck,
  Users,
  Sparkles,
  Lock,
} from "lucide-react";
import { ShareProfileButton } from "@/app/_components/share-profile-button";
import { startDirectChatAction } from "@/app/(main)/chat/actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type ProfilePageProps = { params: Promise<{ username: string }> };

export default async function PublicProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, full_name, avatar_url, bio")
    .eq("username", username)
    .maybeSingle();

  if (!profile) redirect("/discover");
  if (profile.id === user.id) redirect("/profile");

  const targetId = profile.id;

  const [{ data: outgoing }, { data: incoming }, { data: friendship }] =
    await Promise.all([
      supabase
        .from("friend_requests")
        .select("id")
        .eq("sender_id", user.id)
        .eq("receiver_id", targetId)
        .eq("status", "pending")
        .maybeSingle(),
      supabase
        .from("friend_requests")
        .select("id")
        .eq("sender_id", targetId)
        .eq("receiver_id", user.id)
        .eq("status", "pending")
        .maybeSingle(),
      supabase
        .from("friendships")
        .select("user_id, friend_id")
        .or(
          `and(user_id.eq.${user.id},friend_id.eq.${targetId}),and(user_id.eq.${targetId},friend_id.eq.${user.id})`
        )
        .limit(1)
        .maybeSingle(),
    ]);

  const { count: friendsCount } = await supabase
    .from("friendships")
    .select("user_id", { count: "exact", head: true })
    .or(`user_id.eq.${targetId},friend_id.eq.${targetId}`);

  const { data: myFriends } = await supabase
    .from("friendships")
    .select("user_id, friend_id")
    .or(`user_id.eq.${user.id},friend_id.eq.${user.id}`);
  const mySet = new Set(
    (myFriends || []).map((f: { user_id: string; friend_id: string }) =>
      f.user_id === user.id ? f.friend_id : f.user_id
    )
  );

  const { data: theirFriends } = await supabase
    .from("friendships")
    .select("user_id, friend_id")
    .or(`user_id.eq.${targetId},friend_id.eq.${targetId}`);
  const theirSet = new Set(
    (theirFriends || []).map((f: { user_id: string; friend_id: string }) =>
      f.user_id === targetId ? f.friend_id : f.user_id
    )
  );

  const mutualCount = [...mySet].filter((id) => theirSet.has(id)).length;

  const { data: onlineRow } = await supabase
    .from("user_online_status")
    .select("user_id, last_heartbeat")
    .eq("user_id", targetId)
    .maybeSingle();
  const isOnline =
    !!onlineRow &&
    new Date(onlineRow.last_heartbeat).getTime() > Date.now() - 90_000;

  const { data: lastSeen } = await supabase
    .from("user_last_seen")
    .select("last_seen_at")
    .eq("user_id", targetId)
    .maybeSingle();

  const presenceLabel = isOnline
    ? "Online"
    : lastSeen
      ? `Last seen ${new Date(lastSeen.last_seen_at).toLocaleString()}`
      : "Offline";

  const displayName = profile.full_name || "Dostiyaari User";

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 text-slate-100">
      {/* Hero Profile Card */}
      <section className="rounded-3xl overflow-hidden bg-[#0e1424]/85 backdrop-blur-xl border border-white/[0.08] shadow-2xl">
        {/* Ambient Cover Banner */}
        <div className="h-40 sm:h-52 w-full relative bg-gradient-to-r from-blue-950 via-[#0d172e] to-indigo-950 overflow-hidden">
          <div className="absolute -top-20 -left-16 w-72 h-72 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />
          <div className="absolute -top-10 right-8 w-80 h-56 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

          <div className="absolute top-4 right-4 sm:top-5 sm:right-6 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/10 text-xs font-medium text-slate-200">
            <span
              className={`w-2 h-2 rounded-full ${
                isOnline ? "bg-emerald-400 animate-pulse" : "bg-slate-400"
              }`}
            />
            <span>{isOnline ? "Online now" : presenceLabel}</span>
          </div>
        </div>

        {/* Identity & Action Controls */}
        <div className="px-5 sm:px-8 pb-7 pt-0">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 -mt-14 sm:-mt-16 mb-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-end gap-4">
              <div className="relative shrink-0">
                <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-slate-900 border-4 border-[#0e1424] ring-2 ring-blue-500/35 shadow-xl flex items-center justify-center">
                  {profile.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt={profile.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User size={40} className="text-slate-400" />
                  )}
                </div>
                <span
                  title={presenceLabel}
                  className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-[#0e1424] ${
                    isOnline ? "bg-emerald-400" : "bg-slate-600"
                  }`}
                />
              </div>

              <div className="space-y-1.5 pb-0.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    {displayName}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-300 border border-blue-500/25">
                    <ShieldCheck size={13} />
                    <span>Member</span>
                  </span>
                </div>
                <p className="text-sm font-medium text-blue-400">
                  @{profile.username}
                </p>
              </div>
            </div>

            {/* Action Buttons: Share + Relationship / Message */}
            <div className="flex flex-wrap items-center gap-2.5">
              <ShareProfileButton username={profile.username} />

              {friendship ? (
                <form action={startDirectChatAction}>
                  <input type="hidden" name="otherUserId" value={targetId} />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold flex items-center gap-2 shadow-lg shadow-blue-950/50 transition-all"
                  >
                    <MessageSquare size={15} />
                    <span>Message</span>
                  </button>
                </form>
              ) : outgoing ? (
                <span className="px-4 py-2.5 rounded-xl bg-slate-800/90 border border-slate-700 text-slate-300 text-sm font-medium flex items-center gap-2">
                  <Clock size={15} className="text-amber-400" />
                  <span>Request Sent</span>
                </span>
              ) : incoming ? (
                <span className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-medium flex items-center gap-2">
                  <CheckCircle size={15} />
                  <span>Pending Request</span>
                </span>
              ) : (
                <form action={sendFriendRequestAction}>
                  <input type="hidden" name="receiverId" value={targetId} />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 via-blue-500 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold flex items-center gap-2 shadow-lg shadow-blue-950/50 transition-all"
                  >
                    <UserPlus size={15} />
                    <span>Add Friend</span>
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Metrics Strip */}
          <div className="pt-4 border-t border-white/[0.06] flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-300">
            <div className="flex items-center gap-1.5">
              <Users size={15} className="text-blue-400" />
              <span className="font-bold text-white">{friendsCount ?? 0}</span>
              <span className="text-slate-400">friends</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Sparkles size={15} className="text-indigo-400" />
              <span className="font-bold text-white">{mutualCount}</span>
              <span className="text-slate-400">mutual</span>
            </div>
            <div className="text-xs sm:text-sm text-slate-400">
              {presenceLabel}
            </div>
          </div>
        </div>
      </section>

      {/* Details & Connection Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <article className="md:col-span-2 rounded-2xl bg-[#0e1424]/80 border border-white/[0.07] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              About {displayName}
            </h2>
            <span className="text-xs font-mono text-blue-400">
              @{profile.username}
            </span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
            {profile.bio || "No bio added yet."}
          </p>
        </article>

        <aside className="rounded-2xl bg-[#0e1424]/80 border border-white/[0.07] p-6 space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Connection &amp; Circle
          </h2>

          <div className="rounded-xl bg-white/[0.02] border border-white/[0.05] p-4 space-y-2">
            <p className="text-sm font-semibold text-white">
              {mutualCount > 0
                ? `${mutualCount} mutual connection${mutualCount === 1 ? "" : "s"}`
                : "No mutual friends yet"}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              {friendship
                ? `You are connected with @${profile.username}. Start a direct chat anytime.`
                : `Connect with @${profile.username} to collaborate and message directly.`}
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400 pt-1">
            <Lock size={13} className="text-blue-400 shrink-0" />
            <span>Protected by Dostiyaari privacy &amp; access rules</span>
          </div>

          <div className="pt-2">
            <Link
              href="/discover"
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
            >
              ← Back to Discover
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}