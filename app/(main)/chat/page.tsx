import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ConversationList } from "./components/ConversationList";
import { Compass, Plus } from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function getConversations(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  // 1. Get all conversation IDs for the current user
  const { data: myMemberships } = await supabase
    .from("conversation_members")
    .select("conversation_id")
    .eq("user_id", userId);

  const convIds = Array.from(new Set((myMemberships || []).map((m: { conversation_id: string }) => m.conversation_id)));
  if (!convIds.length) return [];

  // 2. Fetch conversations, all members for those conversations, and messages in parallel
  const [{ data: convs }, { data: allMembers }, { data: allMessages }] = await Promise.all([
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

  const otherUserIds = Array.from(new Set((allMembers || []).map((m: { user_id: string }) => m.user_id)));
  const profileMap: Record<string, { id: string; username: string; full_name: string; avatar_url: string | null }> = {};

  if (otherUserIds.length) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .in("id", otherUserIds);

    (profiles || []).forEach((p: { id: string; username: string; full_name: string; avatar_url: string | null }) => {
      profileMap[p.id] = p;
    });
  }

  const otherUserByConv: Record<string, string> = {};
  (allMembers || []).forEach((m: { conversation_id: string; user_id: string }) => {
    otherUserByConv[m.conversation_id] = m.user_id;
  });

  return convs
    .map((conv: { id: string; updated_at: string }) => {
      const otherUserId = otherUserByConv[conv.id] || "";
      const convMessages = (allMessages || []).filter(
        (m: { conversation_id: string }) => m.conversation_id === conv.id
      );
      const lastMessage = convMessages[0] || null;
      const unread_count = convMessages.filter(
        (m: { sender_id: string; read_at: string | null }) => m.sender_id !== userId && m.read_at === null
      ).length;

      return {
        id: conv.id,
        updated_at: conv.updated_at,
        other_user: profileMap[otherUserId] || { id: otherUserId, username: "user", full_name: "Dostiyaari User", avatar_url: null },
        last_message: lastMessage,
        unread_count,
      };
    })
    .sort((a, b) => {
      const aTime = a.last_message ? new Date(a.last_message.created_at).getTime() : 0;
      const bTime = b.last_message ? new Date(b.last_message.created_at).getTime() : 0;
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

  return (
    <div className="h-full flex flex-col bg-[#080d18]">
      {/* Chat Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-slate-950/80 sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
            Messages
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/discover"
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            <Plus size={16} />
            New Chat
          </Link>
        </div>
      </header>

      {/* Conversation List */}
      <main className="flex-1 overflow-hidden">
        <ConversationList initialConversations={conversations} currentUserId={user.id} />
      </main>

      {/* Empty State for Mobile */}
      <div className="md:hidden p-4 border-t border-slate-800 bg-slate-950/50">
        <Link
          href="/discover"
          className="flex items-center justify-center gap-2 w-full bg-blue-600 hover:bg-blue-500 text-white px-4 py-3 rounded-xl font-medium transition-colors"
        >
          <Compass size={18} />
          Discover People
        </Link>
      </div>
    </div>
  );
}