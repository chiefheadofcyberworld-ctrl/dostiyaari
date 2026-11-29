import { createClient } from "@/lib/supabase/server";
import {
  Users,
  MessageSquare,
  Handshake,
  UserPlus,
  Compass,
  ChevronRight,
  Send,
  Check,
  CheckCheck,
  Sparkles,
  User,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

  if (diffHours < 24) {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // 1. Fetch profile, accepted friendships, pending incoming requests, and conversation memberships in parallel
  const [
    { data: profile },
    { data: acceptedFriendships },
    { count: pendingRequestsCount },
    { data: myMemberships },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, username")
      .eq("id", user.id)
      .single(),
    supabase
      .from("friendships")
      .select("requester_id, addressee_id")
      .eq("status", "accepted")
      .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`),
    supabase
      .from("friendships")
      .select("id", { count: "exact", head: true })
      .eq("addressee_id", user.id)
      .eq("status", "pending"),
    supabase
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", user.id),
  ]);

  const firstName = profile?.full_name?.split(" ")[0] || "there";

  // Extract friend IDs
  const friendIds = Array.from(
    new Set(
      (acceptedFriendships || []).map((f: { requester_id: string; addressee_id: string }) =>
        f.requester_id === user.id ? f.addressee_id : f.requester_id
      )
    )
  );

  // Exclude users who already have any friendship row (accepted/pending) for suggestions
  const { data: allFriendRelations } = await supabase
    .from("friendships")
    .select("requester_id, addressee_id")
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

  const excludedIds = new Set<string>([user.id]);
  (allFriendRelations || []).forEach((f: { requester_id: string; addressee_id: string }) => {
    excludedIds.add(f.requester_id);
    excludedIds.add(f.addressee_id);
  });

  // 2. Fetch friend profiles & suggested people
  const [{ data: friendProfiles }, { data: candidateProfiles }] = await Promise.all([
    friendIds.length
      ? supabase
          .from("profiles")
          .select("id, full_name, username, avatar_url, bio")
          .in("id", friendIds)
          .limit(10)
      : Promise.resolve({ data: [] }),
    supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url, bio")
      .neq("id", user.id)
      .limit(12),
  ]);

  const suggestedProfiles = (candidateProfiles || [])
    .filter((p: { id: string }) => !excludedIds.has(p.id))
    .slice(0, 4);

  // 3. Fetch recent conversations & unread count
  const convIds = Array.from(
    new Set((myMemberships || []).map((m: { conversation_id: string }) => m.conversation_id))
  );

  let unreadMessagesCount = 0;
  let recentConversations: Array<{
    id: string;
    otherUser: { id: string; full_name: string; username: string; avatar_url: string | null };
    lastMessage: {
      content: string;
      created_at: string;
      sender_id: string;
      read_at: string | null;
    } | null;
    unreadCount: number;
  }> = [];

  if (convIds.length) {
    const [{ data: otherMembers }, { data: allMessages }] = await Promise.all([
      supabase
        .from("conversation_members")
        .select("conversation_id, user_id")
        .in("conversation_id", convIds)
        .neq("user_id", user.id),
      supabase
        .from("messages")
        .select("id, conversation_id, content, created_at, sender_id, read_at")
        .in("conversation_id", convIds)
        .order("created_at", { ascending: false }),
    ]);

    const otherUserIds = Array.from(
      new Set((otherMembers || []).map((m: { user_id: string }) => m.user_id))
    );

    const { data: chatUserProfiles } = otherUserIds.length
      ? await supabase
          .from("profiles")
          .select("id, full_name, username, avatar_url")
          .in("id", otherUserIds)
      : { data: [] };

    const chatProfileMap: Record<
      string,
      { id: string; full_name: string; username: string; avatar_url: string | null }
    > = {};
    (chatUserProfiles || []).forEach(
      (p: { id: string; full_name: string; username: string; avatar_url: string | null }) => {
        chatProfileMap[p.id] = p;
      }
    );

    const otherUserByConv: Record<string, string> = {};
    (otherMembers || []).forEach((m: { conversation_id: string; user_id: string }) => {
      otherUserByConv[m.conversation_id] = m.user_id;
    });

    unreadMessagesCount = (allMessages || []).filter(
      (m: { sender_id: string; read_at: string | null }) =>
        m.sender_id !== user.id && m.read_at === null
    ).length;

    recentConversations = convIds
      .map((convId) => {
        const convMsgs = (allMessages || []).filter(
          (m: { conversation_id: string }) => m.conversation_id === convId
        );
        const lastMessage = convMsgs[0] || null;
        const unreadCount = convMsgs.filter(
          (m: { sender_id: string; read_at: string | null }) =>
            m.sender_id !== user.id && m.read_at === null
        ).length;
        const otherId = otherUserByConv[convId] || "";

        return {
          id: convId,
          otherUser: chatProfileMap[otherId] || {
            id: otherId,
            full_name: "Dostiyaari User",
            username: "user",
            avatar_url: null,
          },
          lastMessage,
          unreadCount,
        };
      })
      .filter((c) => c.lastMessage !== null)
      .sort((a, b) => {
        const aTime = a.lastMessage ? new Date(a.lastMessage.created_at).getTime() : 0;
        const bTime = b.lastMessage ? new Date(b.lastMessage.created_at).getTime() : 0;
        return bTime - aTime;
      })
      .slice(0, 4);
  }

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-8 pb-8">
      {/* Top Hero Header Section */}
      <section className="relative w-full rounded-2xl bg-[#111827] border border-slate-800/80 p-6 sm:p-8 overflow-hidden shadow-xl">
        {/* Ambient glow blobs */}
        <div className="absolute -top-24 -right-24 w-80 h-80 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 left-1/3 w-72 h-72 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex flex-col gap-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-slate-800/90 border border-slate-700/60 text-emerald-400 text-xs font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span>Realtime Circle Active</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              Welcome back, {firstName} 👋
            </h1>
            <p className="text-slate-400 text-sm sm:text-base">
              Here&apos;s what&apos;s happening across your circle today. Connect, chat, and catch up with friends.
            </p>
          </div>

          {/* Quick Actions Cluster */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/discover"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/20 transition-all hover:scale-[1.02]"
            >
              <UserPlus size={17} />
              <span>Discover Friends</span>
            </Link>
            <Link
              href="/chat"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700/80 border border-slate-700/70 text-slate-100 text-sm font-semibold transition-all"
            >
              <MessageSquare size={17} className="text-blue-400" />
              <span>Open Inbox</span>
            </Link>
          </div>
        </div>

        {/* Quick Metrics Ribbon */}
        <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mt-7 pt-6 border-t border-slate-800/70">
          <Link
            href="/friends"
            className="p-4 rounded-xl bg-[#090e19]/80 border border-slate-800/70 hover:border-blue-500/40 transition-all"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Friends</span>
              <Users size={16} className="text-blue-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-white">{friendIds.length}</span>
              <span className="text-xs text-emerald-400 font-medium">Connected</span>
            </div>
          </Link>

          <Link
            href="/chat"
            className="p-4 rounded-xl bg-[#090e19]/80 border border-slate-800/70 hover:border-blue-500/40 transition-all"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Messages</span>
              <MessageSquare size={16} className="text-indigo-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-blue-400">{unreadMessagesCount}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-300 font-medium">
                Unread
              </span>
            </div>
          </Link>

          <Link
            href="/requests"
            className="p-4 rounded-xl bg-[#090e19]/80 border border-slate-800/70 hover:border-blue-500/40 transition-all"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Requests</span>
              <Handshake size={16} className="text-purple-400" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-purple-300">{pendingRequestsCount || 0}</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-300 font-medium">
                Pending
              </span>
            </div>
          </Link>

          <Link
            href="/profile"
            className="p-4 rounded-xl bg-[#090e19]/80 border border-slate-800/70 hover:border-blue-500/40 transition-all"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Status</span>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-white">Available</span>
              <span className="text-xs text-emerald-400 font-medium">Online</span>
            </div>
          </Link>
        </div>
      </section>

      {/* Your Friends Strip */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-white">Your Circle</h2>
            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-xs font-medium">
              {friendIds.length} friends
            </span>
          </div>
          <Link
            href="/friends"
            className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-0.5 transition-colors"
          >
            <span>See All</span>
            <ChevronRight size={15} />
          </Link>
        </div>

        {(friendProfiles || []).length > 0 ? (
          <div className="flex items-center gap-3 overflow-x-auto pb-2">
            {(friendProfiles || []).map(
              (friend: {
                id: string;
                full_name: string | null;
                username: string | null;
                avatar_url: string | null;
              }) => (
                <Link
                  key={friend.id}
                  href={`/profile/${friend.username || friend.id}`}
                  className="group flex-shrink-0 w-36 sm:w-40 p-4 rounded-xl bg-[#111827] hover:bg-slate-800/80 border border-slate-800/70 transition-all flex flex-col items-center text-center"
                >
                  <div className="relative mb-2.5">
                    <div className="w-14 h-14 rounded-full bg-slate-800 border border-slate-700 overflow-hidden flex items-center justify-center">
                      {friend.avatar_url ? (
                        <img
                          src={friend.avatar_url}
                          alt={friend.full_name || "Friend"}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User size={22} className="text-slate-400" />
                      )}
                    </div>
                  </div>
                  <span className="text-sm font-semibold text-white truncate w-full">
                    {friend.full_name || "Dostiyaari User"}
                  </span>
                  <span className="text-xs text-slate-400 truncate w-full mt-0.5">
                    @{friend.username || "user"}
                  </span>
                  <span className="mt-3 w-full py-1.5 rounded-lg bg-blue-600/20 group-hover:bg-blue-600 text-blue-300 group-hover:text-white text-xs font-medium flex items-center justify-center gap-1 transition-colors">
                    <Send size={12} /> View Profile
                  </span>
                </Link>
              )
            )}
          </div>
        ) : (
          <div className="p-6 rounded-xl bg-[#111827]/70 border border-slate-800/70 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-400">
                <Sparkles size={20} />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Build your friend circle</p>
                <p className="text-xs text-slate-400">Find people on Discover and send your first friend request.</p>
              </div>
            </div>
            <Link
              href="/discover"
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors shrink-0"
            >
              Explore People
            </Link>
          </div>
        )}
      </section>

      {/* Main Two-Column Grid: Recent Conversations + Suggested Friends */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Recent Conversations (7 cols) */}
        <section className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-white">Recent Conversations</h2>
              <span className="text-xs text-emerald-400 font-medium">• Live</span>
            </div>
            <Link
              href="/chat"
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
            >
              View Inbox
            </Link>
          </div>

          {recentConversations.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {recentConversations.map((conv) => (
                <Link
                  key={conv.id}
                  href={`/chat/${conv.id}`}
                  className="p-4 rounded-xl bg-[#111827] hover:bg-slate-800/80 border border-slate-800/70 transition-all flex items-center gap-3.5"
                >
                  <div className="w-12 h-12 rounded-full bg-slate-800 border border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                    {conv.otherUser.avatar_url ? (
                      <img
                        src={conv.otherUser.avatar_url}
                        alt={conv.otherUser.full_name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User size={20} className="text-slate-400" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-semibold text-white truncate">
                          {conv.otherUser.full_name || "Dostiyaari User"}
                        </span>
                        <span className="text-xs text-slate-500 truncate">
                          @{conv.otherUser.username}
                        </span>
                      </div>
                      <span
                        className={`text-xs shrink-0 ${
                          conv.unreadCount > 0 ? "text-blue-400 font-semibold" : "text-slate-500"
                        }`}
                      >
                        {conv.lastMessage ? formatTime(conv.lastMessage.created_at) : ""}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-sm truncate ${
                          conv.unreadCount > 0 ? "text-white font-medium" : "text-slate-400"
                        }`}
                      >
                        {conv.lastMessage
                          ? conv.lastMessage.sender_id === user.id
                            ? `You: ${conv.lastMessage.content}`
                            : conv.lastMessage.content
                          : "No messages yet"}
                      </p>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {conv.lastMessage && conv.lastMessage.sender_id === user.id && (
                          conv.lastMessage.read_at ? (
                            <CheckCheck size={15} className="text-sky-400" />
                          ) : (
                            <Check size={15} className="text-slate-500" />
                          )
                        )}
                        {conv.unreadCount > 0 && (
                          <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-blue-600 text-white text-xs font-bold">
                            {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="bg-[#111827]/70 border border-slate-800/70 border-dashed rounded-2xl p-10 text-center">
              <div className="w-12 h-12 bg-slate-800/70 rounded-full flex items-center justify-center mx-auto mb-3">
                <MessageSquare className="text-slate-400" size={22} />
              </div>
              <h3 className="text-base font-semibold text-white mb-1">No recent chats</h3>
              <p className="text-slate-400 text-xs max-w-xs mx-auto mb-5">
                Start a conversation with your friends or discover new people to connect with.
              </p>
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-5 py-2 rounded-full text-xs font-semibold transition-all"
              >
                <Compass size={14} /> Find Friends
              </Link>
            </div>
          )}
        </section>

        {/* Right Column: Suggested People (5 cols) */}
        <section className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-semibold text-white">Suggested People</h2>
            <Link
              href="/discover"
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
            >
              Explore All
            </Link>
          </div>

          {suggestedProfiles.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {suggestedProfiles.map(
                (person: {
                  id: string;
                  full_name: string | null;
                  username: string | null;
                  avatar_url: string | null;
                  bio: string | null;
                }) => (
                  <div
                    key={person.id}
                    className="p-4 rounded-xl bg-[#111827] hover:bg-slate-800/70 border border-slate-800/70 transition-all flex items-center justify-between gap-3"
                  >
                    <Link
                      href={`/profile/${person.username || person.id}`}
                      className="flex items-center gap-3 min-w-0 flex-1"
                    >
                      <div className="w-11 h-11 rounded-full bg-slate-800 border border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
                        {person.avatar_url ? (
                          <img
                            src={person.avatar_url}
                            alt={person.full_name || "User"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User size={18} className="text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {person.full_name || "Dostiyaari User"}
                        </p>
                        <p className="text-xs text-slate-400 truncate">
                          {person.bio || `@${person.username || "user"}`}
                        </p>
                      </div>
                    </Link>

                    <Link
                      href={`/profile/${person.username || person.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white text-xs font-semibold transition-all shrink-0 shadow-sm"
                    >
                      <UserPlus size={14} />
                      <span>Connect</span>
                    </Link>
                  </div>
                )
              )}
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-[#111827]/70 border border-slate-800/70 text-center">
              <p className="text-sm font-medium text-white mb-1">You&apos;re all caught up!</p>
              <p className="text-xs text-slate-400 mb-3">
                Check the Discover page anytime for new members joining Dostiyaari.
              </p>
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300"
              >
                <Compass size={14} /> Go to Discover
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}