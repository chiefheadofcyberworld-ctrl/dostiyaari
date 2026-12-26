import { createClient } from "@/lib/supabase/server";
import { RealtimeRefresh } from "@/app/_components/realtime-refresh";
import Link from "next/link";
import { PendingButton } from "@/app/_components/pending-button";
import { removeFriendAction } from "./actions";
import { Users, Compass, User } from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function FriendsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: rows, error: friendshipsError } = await supabase
    .from("friendships")
    .select("user_id, friend_id")
    .or(`user_id.eq.${user.id},friend_id.eq.${user.id}`);

  if (friendshipsError) {
    console.error("[friends-diag] friendships query error:", friendshipsError);
  }

  const friendIds = Array.from(
    new Set(
      (rows || []).map((r: { user_id: string; friend_id: string }) =>
        r.user_id === user.id ? r.friend_id : r.user_id
      )
    )
  );

  let profiles: { id: string; username: string; full_name: string; avatar_url: string | null }[] = [];
  if (friendIds.length) {
    const { data, error: profilesError } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .in("id", friendIds);

    if (profilesError) {
      console.error("[friends-diag] profiles query error:", profilesError);
    }
    profiles = data || [];
  }

  return (
    <>
      <RealtimeRefresh userId={user.id} />
      <div className="max-w-4xl mx-auto mt-4 space-y-6">
        <div className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3 min-w-0">
              <Users size={22} className="text-blue-400 shrink-0" />
              <h1 className="text-2xl font-bold text-white truncate">Your Friends</h1>
              <span className="text-xs font-medium text-slate-300 bg-slate-800 border border-slate-700/80 px-2.5 py-0.5 rounded-full shrink-0">
                {profiles.length} {profiles.length === 1 ? "friend" : "friends"}
              </span>
            </div>
            {profiles.length > 0 && (
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-400 hover:text-blue-300 transition-colors shrink-0"
              >
                <Compass size={16} />
                Discover People
              </Link>
            )}
          </div>
          {profiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center py-12 px-4">
              <div className="w-16 h-16 rounded-full bg-slate-800/80 border border-slate-700/60 flex items-center justify-center mb-4">
                <Users size={28} className="text-slate-400" />
              </div>
              <h2 className="text-lg font-semibold text-white mb-1.5">No friends yet</h2>
              <p className="text-sm text-slate-400 max-w-sm mb-6">
                Find people on Dostiyaari and connect to start building your circle.
              </p>
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-blue-500/20"
              >
                <Compass size={16} />
                Discover People
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {profiles.map((p) => (
                <div key={p.id} className="flex items-center gap-4 bg-slate-900/40 border border-slate-800/60 p-4 rounded-2xl">
                  <div className="w-12 h-12 rounded-full bg-slate-800 overflow-hidden border border-slate-700 flex items-center justify-center shrink-0">
                    {p.avatar_url ? <img src={p.avatar_url} alt={p.username} className="w-full h-full object-cover" /> : <User size={20} className="text-slate-400" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link href={`/profile/${p.username}`} className="font-semibold text-white hover:underline block truncate">{p.full_name || "Dostiyaari User"}</Link>
                    <p className="text-sm text-blue-400 truncate">@{p.username}</p>
                  </div>
                  <form action={removeFriendAction}>
                    <input type="hidden" name="otherId" value={p.id} />
                    <PendingButton className="text-xs font-medium text-red-400 hover:text-red-300 border border-red-500/20 hover:border-red-500/40 bg-red-500/5 hover:bg-red-500/10 px-3 py-1.5 rounded-lg transition-all" pendingLabel="Removing...">
                      Remove Friend
                    </PendingButton>
                  </form>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
