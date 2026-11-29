import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ConversationList } from "./components/ConversationList";
import { Compass, Plus, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function getConversations(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  const { data: myMemberships } = await supabase
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", userId);

  const convIds = Array.from(
    new Set(
      (myMemberships || []).map((m: { conversation_id: string }) => m.conversation_id)
    )
  );
  if (!convIds.length) return [];

  const [{ data: convs }, { data: allMembers }, { data: allMessages }] =
    await Promise.all([
      supabase
        .from("conversations")
        .select("id, updated_at")
        .in("id", convIds)
        .order("updated_at", { ascending: false }),
      supabase
        .from("conversation_members")
        .select("conversation_id, user_id")
        .in("conversation_id", convIds)
        .neq("user_id", userId),
      supabase
        .from("messages")
        .select("id, conversation_id, content, created_at, sender_id, edited_at, read_at")
        .in("conversation_id", convIds)
        .order("created_at", { ascending: false }),
    ]);

  if (!convs || !convs.length) return [];

  const otherUserIds = Array.from(
    new Set((allMembers || []).map((m: { user_id: string }) => m.user_id))
  );
  const profileMap: Record<
    string,
    { id: string; username: string; full_name: string; avatar_url: string | null }
  > = {};

  if (otherUserIds.length) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .in("id", otherUserIds);

    (profiles || []).forEach(
      (p: { id: string; username: string; full_name: string; avatar_url: string | null }) => {
        profileMap[p.id] = p;
      }
    );
  }

  const otherUserByConv: Record<string, string> = {};
  (allMembers || []).forEach(
    (m: { conversation_id: string; user_id: string }) => {
      otherUserByConv[m.conversation_id] = m.user_id;
    }
  );

  return convs
    .map((conv: { id: string; updated_at: string }) => {
      const otherUserId = otherUserByConv[conv.id] || "";
      const convMessages = (allMessages || []).filter(
        (m: { conversation_id: string }) => m.conversation_id === conv.id
      );
      const lastMessage = convMessages[0] || null;
      const unread_count = convMessages.filter(
        (m: { sender_id: string; read_at: string | null }) =>
          m.sender_id !== userId && m.read_at === null
      ).length;

      return {
        id: conv.id,
        updated_at: conv.updated_at,
        other_user: profileMap[otherUserId] || {
          id: otherUserId,
          username: "user",
          full_name: "Dostiyaari User",
          avatar_url: null,
        },
        last_message: lastMessage,
        unread_count,
      };
    })
    .sort((a, b) => {
      const aTime = a.last_message
        ? new Date(a.last_message.created_at).getTime()
        : 0;
      const bTime = b.last_message
        ? new Date(b.last_message.created_at).getTime()
        : 0;
      return bTime - aTime;
    });
}

export default async function ChatPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const conversations = await getConversations(supabase, user.id);
  const totalUnread = conversations.reduce((sum, c) => sum + c.unread_count, 0);

  return (
    <div className="h-full flex flex-col bg-[#080d18] text-slate-100">
      {/* Stitch-inspired Top Inbox Header */}
      <header className="shrink-0 flex items-center justify-between px-4 lg:px-6 py-3.5 border-b border-slate-800/80 bg-[#090e19]/90 backdrop-blur-xl sticky top-0 z-20">
        <div className="flex items-center gap-2.5">
          <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-[#adc6ff] via-blue-400 to-[#c0c1ff] bg-clip-text text-transparent">
            Messages
          </h1>
          {totalUnread > 0 && (
            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-sky-300 text-xs font-semibold">
              {totalUnread} unread
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/discover"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-sm font-medium rounded-xl shadow-md shadow-blue-950/50 transition-all"
          >
            <Plus size={16} />
            <span>New Chat</span>
          </Link>
        </div>
      </header>

      {/* Conversation List */}
      <main className="flex-1 min-h-0 overflow-hidden flex flex-col bg-[#0e131e]/60">
        <ConversationList
          initialConversations={conversations}
          currentUserId={user.id}
        />
      </main>

      {/* Subtle Realtime Status Footer */}
      <div className="shrink-0 px-4 py-2.5 border-t border-slate-800/60 bg-[#090e19]/80 flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-cyan-400" />
          </span>
          <span>Live inbox synced via Supabase Realtime</span>
        </div>
        <Link
          href="/discover"
          className="md:hidden inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-medium"
        >
          <Compass size={14} />
          <span>Discover</span>
          <Sparkles size={12} />
        </Link>
      </div>
    </div>
  );
}