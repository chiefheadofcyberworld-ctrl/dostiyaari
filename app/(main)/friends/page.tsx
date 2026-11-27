import { createClient } from "@/lib/supabase/server";
import { RealtimeRefresh } from "@/app/_components/realtime-refresh";
import Link from "next/link";
import { PendingButton } from "@/app/_components/pending-button";
import { removeFriendAction } from "./actions";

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
          <h1 className="text-2xl font-bold text-white mb-4">Your Friends</h1>
          {profiles.length === 0 ? (
            <p className="text-slate-400">No friends yet.</p>
          ) : (
            <div className="space-y-3">
              {profiles.map((p) => (
                <div key={p.id} className="flex items-center gap-4 bg-slate-900/40 border border-slate-800/60 p-4 rounded-2xl">
                  <div className="w-12 h-12 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
                    {p.avatar_url ? <img src={p.avatar_url} alt={p.username} className="w-full h-full object-cover" /> : null}
                  </div>
                  <div className="flex-1">
                    <Link href={`/profile/${p.username}`} className="font-semibold text-white hover:underline">{p.full_name || "Dostiyaari User"}</Link>
                    <p className="text-sm text-blue-400">@{p.username}</p>
                  </div>
                  <form action={removeFriendAction}>
                    <input type="hidden" name="otherId" value={p.id} />
                    <PendingButton className="text-sm text-red-400 hover:text-red-300" pendingLabel="Removing...">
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