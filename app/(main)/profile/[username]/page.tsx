import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { sendFriendRequestAction } from "@/app/(main)/discover/actions";
import { User, MessageSquare, UserPlus, Clock, CheckCircle } from "lucide-react";
import { ShareProfileButton } from "@/app/_components/share-profile-button";
import { startDirectChatAction } from "@/app/(main)/chat/actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type ProfilePageProps = { params: Promise<{ username: string }> };

export default async function PublicProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, full_name, avatar_url, bio")
    .eq("username", username)
    .maybeSingle();

  if (!profile) redirect("/discover");
  if (profile.id === user.id) redirect("/profile");

  const targetId = profile.id;

  // relationship state
  const [{ data: outgoing }, { data: incoming }, { data: friendship }] = await Promise.all([
    supabase.from("friend_requests").select("id").eq("sender_id", user.id).eq("receiver_id", targetId).eq("status", "pending").maybeSingle(),
    supabase.from("friend_requests").select("id").eq("sender_id", targetId).eq("receiver_id", user.id).eq("status", "pending").maybeSingle(),
    supabase.from("friendships").select("user_id, friend_id").or(`and(user_id.eq.${user.id},friend_id.eq.${targetId}),and(user_id.eq.${targetId},friend_id.eq.${user.id})`).limit(1).maybeSingle(),
  ]);

  // friends count
  const { count: friendsCount } = await supabase
    .from("friendships")
    .select("user_id", { count: "exact", head: true })
    .or(`user_id.eq.${targetId},friend_id.eq.${targetId}`);

  // mutual friends count
  const { data: myFriends } = await supabase.from("friendships").select("user_id, friend_id").or(`user_id.eq.${user.id},friend_id.eq.${user.id}`);
  const mySet = new Set((myFriends || []).map((f: { user_id: string; friend_id: string }) => (f.user_id === user.id ? f.friend_id : f.user_id)));
  const { data: theirFriends } = await supabase.from("friendships").select("user_id, friend_id").or(`user_id.eq.${targetId},friend_id.eq.${targetId}`);
  const theirSet = new Set((theirFriends || []).map((f: { user_id: string; friend_id: string }) => (f.user_id === targetId ? f.friend_id : f.user_id)));
  const mutualCount = [...mySet].filter((id) => theirSet.has(id)).length;

  // online status (authorized via RLS)
  const { data: onlineRow } = await supabase.from("user_online_status").select("user_id, last_heartbeat").eq("user_id", targetId).maybeSingle();
  const isOnline = !!onlineRow && new Date(onlineRow.last_heartbeat).getTime() > Date.now() - 90_000;

  // last seen
  const { data: lastSeen } = await supabase.from("user_last_seen").select("last_seen_at").eq("user_id", targetId).maybeSingle();

  return (
    <div className="max-w-3xl mx-auto mt-4">
      <div className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6 md:p-8">
        <div className="flex flex-col sm:flex-row gap-6 items-start">
          <div className="w-24 h-24 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700 shrink-0">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.username} className="w-full h-full object-cover" />
            ) : (
              <User size={40} className="text-slate-400" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold text-white truncate">{profile.full_name || "Dostiyaari User"}</h1>
            <p className="text-blue-400 truncate">@{profile.username}</p>
            {profile.bio && <p className="text-slate-300 mt-3 break-words">{profile.bio}</p>}
            <div className="flex items-center gap-4 mt-4 text-sm text-slate-400">
              <span>{friendsCount ?? 0} friends</span>
              <span>{mutualCount} mutual</span>
              <span>{isOnline ? "Online" : lastSeen ? `Last seen ${new Date(lastSeen.last_seen_at).toLocaleString()}` : "Offline"}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <ShareProfileButton username={profile.username} />
          {friendship ? (
            <form action={startDirectChatAction}>
              <input type="hidden" name="otherUserId" value={targetId} />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center gap-2"
              >
                <MessageSquare size={14} /> Message
              </button>
            </form>
          ) : outgoing ? (
            <span className="px-4 py-2 rounded-xl bg-slate-700 text-slate-300 text-sm font-medium flex items-center gap-2">
              <Clock size={14} /> Request Sent
            </span>
          ) : incoming ? (
            <span className="px-4 py-2 rounded-xl bg-green-600 text-white text-sm font-medium flex items-center gap-2">
              <CheckCircle size={14} /> Pending Request
            </span>
          ) : (
            <form action={sendFriendRequestAction}>
              <input type="hidden" name="receiverId" value={targetId} />
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center gap-2">
                <UserPlus size={14} /> Add Friend
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}