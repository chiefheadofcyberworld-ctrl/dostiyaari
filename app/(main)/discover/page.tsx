import { createClient } from "@/lib/supabase/server";
import { User, Search, Clock, CheckCircle, Ban } from "lucide-react";
import Link from "next/link";
import { sendFriendRequestAction } from "./actions";
import { OnlineDot } from "@/app/_components/online-dot";

type RelationshipState = "none" | "pending_outgoing" | "pending_incoming" | "friends" | "blocked";

async function getRelationshipState(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  targetId: string
): Promise<RelationshipState> {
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
      .select("id")
      .or(`and(user_id.eq.${userId},friend_id.eq.${targetId}),and(user_id.eq.${targetId},friend_id.eq.${userId})`)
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

  if (blockOutgoing || blockIncoming) return "blocked";
  if (friendship) return "friends";
  if (outgoingRequest) return "pending_outgoing";
  if (incomingRequest) return "pending_incoming";
  return "none";
}

function getButtonContent(state: RelationshipState, isSubmitting: boolean) {
  switch (state) {
    case "none":
      return (
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 disabled:cursor-not-allowed text-white text-sm font-medium py-2 rounded-lg transition-colors"
        >
          {isSubmitting ? "Sending..." : "Send Friend Request"}
        </button>
      );
    case "pending_outgoing":
      return (
        <div className="w-full bg-slate-700 text-slate-300 text-sm font-medium py-2 rounded-lg flex items-center justify-center gap-2">
          <Clock size={14} />
          Request Sent
        </div>
      );
    case "pending_incoming":
      return (
        <a
          href="/requests"
          className="w-full bg-green-600 hover:bg-green-500 text-white text-sm font-medium py-2 rounded-lg text-center transition-colors"
        >
          Pending Request
        </a>
      );
    case "friends":
      return (
        <div className="w-full bg-slate-700 text-slate-300 text-sm font-medium py-2 rounded-lg flex items-center justify-center gap-2">
          <CheckCircle size={14} />
          Friends
        </div>
      );
    case "blocked":
      return (
        <div className="w-full bg-red-900/30 border border-red-700/50 text-red-400 text-sm font-medium py-2 rounded-lg flex items-center justify-center gap-2">
          <Ban size={14} />
          Blocked
        </div>
      );
  }
}

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const supabase = await createClient();
  const { q } = await searchParams;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  let query = supabase
    .from("profiles")
    .select("id, username, full_name, avatar_url, bio")
    .neq("id", user.id)
    .order("created_at", { ascending: false });

  if (q) {
    query = query.ilike("username", `%${q}%`);
  }

  const { data: profiles } = await query;

  const relationshipMap = new Map<string, RelationshipState>();
  if (profiles && profiles.length > 0) {
    await Promise.all(
      profiles.map(async (profile) => {
        const state = await getRelationshipState(supabase, user.id, profile.id);
        relationshipMap.set(profile.id, state);
      })
    );
  }

   return (
    <div className="max-w-4xl mx-auto mt-4 space-y-8">
      {/* Header & Search Bar */}
      <div className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-8">
        <div className="max-w-xl">
          <h1 className="text-3xl font-bold text-white mb-2">Discover People</h1>
          <p className="text-slate-400 mb-6">Search by username to find your friends.</p>

          {/* Search Form */}
          <form className="relative">
            <Search className="absolute left-4 top-3.5 text-slate-500" size={20} />
            <input
              type="text"
              name="q"
              defaultValue={q || ""}
              placeholder="Search username..."
              className="w-full bg-slate-950 border border-slate-800 text-white rounded-full py-3 pl-12 pr-4 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
            />
            <button
              type="submit"
              className="absolute right-2 top-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-1.5 rounded-full text-sm font-medium transition-all"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* User List */}
      <div>
        <h2 className="text-xl font-semibold text-white mb-4">
          {q ? `Search Results for "${q}"` : "Suggested People"}
        </h2>

        {profiles && profiles.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profiles.map((profile) => {
              const state = relationshipMap.get(profile.id) || "none";
              return (
                <div
                  key={profile.id}
                  className="bg-slate-900/60 border border-slate-800/60 p-5 rounded-2xl flex items-start gap-4 hover:border-slate-700 transition-colors"
                >
                  {/* Avatar */}
                  <div className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden shrink-0 border border-slate-700">
                    {profile.avatar_url ? (
                      <img src={profile.avatar_url} alt={profile.username} className="w-full h-full object-cover" />
                    ) : (
                      <User size={24} className="text-slate-400" />
                    )}
                  </div>

                  {/* User Info */}
                  <div className="flex-1 min-w-0">
                    <Link href={`/profile/${profile.username}`} className="font-semibold text-white truncate hover:underline">{profile.full_name || "Dostiyaari User"}</Link>
                    <p className="text-sm text-blue-400 truncate">@{profile.username} <OnlineDot userId={profile.id} /></p>
                    {profile.bio && (
                      <p className="text-xs text-slate-400 mt-2 line-clamp-2">{profile.bio}</p>
                    )}

                    {/* Action Button */}
                    {state === "none" ? (
                      <form action={sendFriendRequestAction} className="mt-3">
                        <input type="hidden" name="receiverId" value={profile.id} />
                        {getButtonContent(state, false)}
                      </form>
                    ) : (
                      <div className="mt-3">{getButtonContent(state, false)}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Empty State */
          <div className="bg-slate-900/40 border border-slate-800/60 border-dashed rounded-3xl p-12 text-center">
            <div className="w-16 h-16 bg-slate-800/50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Search className="text-slate-500" size={32} />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">No users found</h3>
            <p className="text-slate-400">
              {q ? `We couldn't find anyone with username "${q}".` : "No other users are registered yet."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}