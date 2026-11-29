import { createClient } from "@/lib/supabase/server";
import {
  User,
  Search,
  Clock,
  CheckCircle,
  Ban,
  Compass,
  UserPlus,
  Check,
  X,
  UserMinus,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { sendFriendRequestAction } from "./actions";
import {
  acceptFriendRequestAction,
  rejectFriendRequestAction,
  cancelFriendRequestAction,
} from "@/app/(main)/requests/actions";
import { PendingButton } from "@/app/_components/pending-button";
import { RealtimeRefresh } from "@/app/_components/realtime-refresh";
import { removeFriendAction } from "@/app/(main)/friends/actions";
import { OnlineDot } from "@/app/_components/online-dot";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RelationshipState =
  | "none"
  | "pending_outgoing"
  | "pending_incoming"
  | "friends"
  | "blocked";

async function getRelationshipState(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  targetId: string
): Promise<{ state: RelationshipState; requestId: string | null }> {
  const [
    { data: outgoingRequest },
    { data: incomingRequest },
    { data: friendship },
    { data: blockOutgoing },
    { data: blockIncoming },
  ] = await Promise.all([
    supabase
      .from("friend_requests")
      .select("id")
      .eq("sender_id", userId)
      .eq("receiver_id", targetId)
      .eq("status", "pending")
      .maybeSingle(),
    supabase
      .from("friend_requests")
      .select("id")
      .eq("sender_id", targetId)
      .eq("receiver_id", userId)
      .eq("status", "pending")
      .maybeSingle(),
    supabase
      .from("friendships")
      .select("user_id, friend_id")
      .or(
        `and(user_id.eq.${userId},friend_id.eq.${targetId}),and(user_id.eq.${targetId},friend_id.eq.${userId})`
      )
      .limit(1)
      .maybeSingle(),
    supabase
      .from("user_blocks")
      .select("id")
      .eq("blocker_id", userId)
      .eq("blocked_id", targetId)
      .maybeSingle(),
    supabase
      .from("user_blocks")
      .select("id")
      .eq("blocker_id", targetId)
      .eq("blocked_id", userId)
      .maybeSingle(),
  ]);

  if (blockOutgoing || blockIncoming)
    return { state: "blocked", requestId: null };
  if (friendship) return { state: "friends", requestId: null };
  if (outgoingRequest)
    return { state: "pending_outgoing", requestId: outgoingRequest.id };
  if (incomingRequest)
    return { state: "pending_incoming", requestId: incomingRequest.id };
  return { state: "none", requestId: null };
}

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const supabase = await createClient();
  const { q, filter } = await searchParams;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  let query = supabase
    .from("profiles")
    .select("id, username, full_name, avatar_url, bio")
    .neq("id", user.id)
    .order("created_at", { ascending: false });

  if (q && q.trim()) {
    const cleanQ = q.trim();
    query = query.or(
      `username.ilike.%${cleanQ}%,full_name.ilike.%${cleanQ}%`
    );
  }

  const [{ data: profiles }, { count: incomingPendingCount }] =
    await Promise.all([
      query,
      supabase
        .from("friend_requests")
        .select("id", { count: "exact", head: true })
        .eq("receiver_id", user.id)
        .eq("status", "pending"),
    ]);

  const relationshipMap = new Map<string, RelationshipState>();
  const requestIdMap = new Map<string, string | null>();
  if (profiles && profiles.length > 0) {
    await Promise.all(
      profiles.map(async (profile) => {
        const res = await getRelationshipState(supabase, user.id, profile.id);
        relationshipMap.set(profile.id, res.state);
        requestIdMap.set(profile.id, res.requestId);
      })
    );
  }

  const activeFilter = filter || "all";
  const filteredProfiles = (profiles || []).filter((profile) => {
    const state = relationshipMap.get(profile.id) || "none";
    if (activeFilter === "suggested") return state === "none";
    if (activeFilter === "friends") return state === "friends";
    if (activeFilter === "pending")
      return state === "pending_outgoing" || state === "pending_incoming";
    return true;
  });

  return (
    <>
      <RealtimeRefresh userId={user.id} />
      <div className="max-w-6xl mx-auto flex flex-col gap-6 pb-10 relative">
        {/* Ambient Glow Backdrop */}
        <div className="absolute -top-24 left-1/4 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-16 right-8 w-72 h-72 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />

        {/* Section 1: Segmented Switcher & Telemetry */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="inline-flex p-1 rounded-xl bg-[#111827] border border-slate-800/80 max-w-fit shadow-lg">
            <Link
              href="/discover"
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm flex items-center gap-2"
            >
              <Compass size={16} />
              <span>Discover People</span>
            </Link>
            <Link
              href="/requests"
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors flex items-center gap-2"
            >
              <UserPlus size={16} />
              <span>Friend Requests</span>
              {(incomingPendingCount || 0) > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-600/25 text-blue-300 border border-blue-500/30">
                  {incomingPendingCount}
                </span>
              )}
            </Link>
          </div>

          <div className="flex items-center gap-2.5 text-xs font-medium text-slate-400">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-emerald-400 font-semibold">Live Directory</span>
            <span className="text-slate-700">•</span>
            <span>{filteredProfiles.length} members</span>
          </div>
        </div>

        {/* Section 2: Master Omnibox Search & Filter Chips */}
        <section className="relative z-10 flex flex-col gap-4 bg-[#111827] border border-slate-800/80 p-5 sm:p-6 rounded-2xl shadow-xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Discover People
              </h1>
              <p className="text-slate-400 text-xs sm:text-sm mt-0.5">
                Search by name or @username to connect with people across Dostiyaari.
              </p>
            </div>
          </div>

          <form className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {activeFilter !== "all" && (
              <input type="hidden" name="filter" value={activeFilter} />
            )}
            <div className="relative flex-1 flex items-center bg-[#090e19] border border-slate-800 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500 rounded-xl px-3.5 py-2.5 transition-all">
              <Search className="text-slate-500 mr-2.5 shrink-0" size={18} />
              <input
                type="text"
                name="q"
                defaultValue={q || ""}
                placeholder="Search by full name or @username..."
                className="w-full bg-transparent border-none outline-none text-sm text-white placeholder:text-slate-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white text-sm font-semibold shadow-md transition-all"
              >
                Search
              </button>
              {q && (
                <Link
                  href={
                    activeFilter !== "all"
                      ? `/discover?filter=${activeFilter}`
                      : "/discover"
                  }
                  className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-colors"
                >
                  Clear
                </Link>
              )}
            </div>
          </form>

          {/* Filter Chips */}
          <div className="flex items-center gap-2 overflow-x-auto pt-1">
            {[
              { id: "all", label: "All Members" },
              { id: "suggested", label: "New Connections" },
              { id: "pending", label: "Pending" },
              { id: "friends", label: "Friends" },
            ].map((chip) => {
              const isSelected = activeFilter === chip.id;
              const href =
                chip.id === "all"
                  ? q
                    ? `/discover?q=${encodeURIComponent(q)}`
                    : "/discover"
                  : q
                  ? `/discover?q=${encodeURIComponent(q)}&filter=${chip.id}`
                  : `/discover?filter=${chip.id}`;
              return (
                <Link
                  key={chip.id}
                  href={href}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                    isSelected
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-[#090e19] border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                  }`}
                >
                  {chip.label}
                </Link>
              );
            })}
          </div>
        </section>

        {/* Section 3: Responsive Member Cards Grid */}
        <section className="relative z-10 flex flex-col gap-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-semibold text-white">
              {q ? `Search Results for "${q}"` : "Suggested People"}
            </h2>
            <span className="text-xs text-slate-400">
              Showing {filteredProfiles.length}
            </span>
          </div>

          {filteredProfiles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProfiles.map((profile) => {
                const state = relationshipMap.get(profile.id) || "none";
                return (
                  <div
                    key={profile.id}
                    className={`group flex flex-col justify-between bg-[#111827] hover:bg-slate-800/75 border rounded-2xl p-5 shadow-xl transition-all duration-200 ${
                      state === "pending_incoming"
                        ? "border-blue-500/40"
                        : "border-slate-800/80 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex flex-col gap-3.5">
                      <div className="flex items-start gap-3.5">
                        {/* Avatar */}
                        <Link
                          href={`/profile/${profile.username}`}
                          className="relative w-14 h-14 rounded-2xl bg-slate-800 flex items-center justify-center overflow-hidden shrink-0 border border-slate-700"
                        >
                          {profile.avatar_url ? (
                            <img
                              src={profile.avatar_url}
                              alt={profile.username}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User size={24} className="text-slate-400" />
                          )}
                        </Link>

                        {/* User Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Link
                              href={`/profile/${profile.username}`}
                              className="font-bold text-base text-white truncate group-hover:text-blue-400 transition-colors"
                            >
                              {profile.full_name || "Dostiyaari User"}
                            </Link>
                            {state === "pending_incoming" && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-500/20 text-blue-300 uppercase">
                                Invited You
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-blue-400 truncate flex items-center gap-1.5 mt-0.5">
                            <span>@{profile.username}</span>
                            <OnlineDot userId={profile.id} />
                          </p>
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-400 line-clamp-2 min-h-[2.5rem]">
                        {profile.bio ||
                          "Connected on Dostiyaari. Say hello and start a conversation!"}
                      </p>
                    </div>

                    {/* Action Area */}
                    <div className="mt-4 pt-3.5 border-t border-slate-800/70">
                      {state === "none" ? (
                        <form action={sendFriendRequestAction}>
                          <input
                            type="hidden"
                            name="receiverId"
                            value={profile.id}
                          />
                          <PendingButton
                            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white text-sm font-semibold shadow-md transition-all flex items-center justify-center gap-2"
                            pendingLabel="Sending..."
                          >
                            <UserPlus size={16} />
                            <span>Send Friend Request</span>
                          </PendingButton>
                        </form>
                      ) : state === "pending_outgoing" ? (
                        <form action={cancelFriendRequestAction}>
                          <input
                            type="hidden"
                            name="requestId"
                            value={requestIdMap.get(profile.id) || ""}
                          />
                          <PendingButton
                            className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-sm font-medium transition-colors flex items-center justify-center gap-2"
                            pendingLabel="Cancelling..."
                          >
                            <Clock size={15} className="text-amber-400" />
                            <span>Cancel Request</span>
                          </PendingButton>
                        </form>
                      ) : state === "pending_incoming" ? (
                        <div className="grid grid-cols-2 gap-2">
                          <form action={acceptFriendRequestAction}>
                            <input
                              type="hidden"
                              name="requestId"
                              value={requestIdMap.get(profile.id) || ""}
                            />
                            <PendingButton
                              className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-1.5"
                              pendingLabel="Accepting..."
                            >
                              <Check size={15} />
                              <span>Accept</span>
                            </PendingButton>
                          </form>
                          <form action={rejectFriendRequestAction}>
                            <input
                              type="hidden"
                              name="requestId"
                              value={requestIdMap.get(profile.id) || ""}
                            />
                            <PendingButton
                              className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-red-600/80 text-slate-300 hover:text-white text-sm font-medium transition-colors flex items-center justify-center gap-1.5"
                              pendingLabel="Declining..."
                            >
                              <X size={15} />
                              <span>Decline</span>
                            </PendingButton>
                          </form>
                        </div>
                      ) : state === "friends" ? (
                        <details className="group/details">
                          <summary className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-sm font-semibold text-center cursor-pointer list-none flex items-center justify-center gap-2">
                            <CheckCircle size={15} />
                            <span>Friends</span>
                          </summary>
                          <form action={removeFriendAction} className="mt-2">
                            <input
                              type="hidden"
                              name="otherId"
                              value={profile.id}
                            />
                            <PendingButton
                              className="w-full py-2 px-3 rounded-xl bg-red-600/90 hover:bg-red-600 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                              pendingLabel="Removing..."
                            >
                              <UserMinus size={14} />
                              <span>Remove Friend</span>
                            </PendingButton>
                          </form>
                        </details>
                      ) : (
                        <div className="w-full py-2.5 px-4 rounded-xl bg-red-950/40 border border-red-800/50 text-red-400 text-sm font-medium flex items-center justify-center gap-2">
                          <Ban size={15} />
                          <span>Blocked</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#111827]/70 border border-slate-800/80 border-dashed rounded-3xl p-12 text-center">
              <div className="w-16 h-16 bg-slate-800/70 rounded-full flex items-center justify-center mx-auto mb-4">
                <Search className="text-slate-500" size={28} />
              </div>
              <h3 className="text-lg font-semibold text-white mb-1">
                No users found
              </h3>
              <p className="text-slate-400 text-sm max-w-sm mx-auto">
                {q
                  ? `We couldn't find anyone matching "${q}".`
                  : "No members match the selected filter right now."}
              </p>
            </div>
          )}
        </section>
      </div>
    </>
  );
}