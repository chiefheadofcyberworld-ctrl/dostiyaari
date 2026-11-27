import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ConversationList } from "./components/ConversationList";
import { Compass, Plus } from "lucide-react";

type ConversationMember = {
  user_id: string;
  profiles: Array<{
    id: string;
    username: string;
    full_name: string;
    avatar_url: string | null;
  }>;
};

async function getConversations(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data } = await supabase
    .from("conversations")
    .select(
      `
      id,
      updated_at,
      conversation_members!inner (
        user_id,
        profiles!inner (
          id,
          username,
          full_name,
          avatar_url
        )
      ),
       messages (
         id,
         conversation_id,
         content,
         created_at,
         sender_id,
         edited_at,
         read_at
       )
    `
    )
    .eq("conversation_members.user_id", userId)
    .order("updated_at", { ascending: false });

  if (!data) return [];

  return data.map((conv) => {
    const otherMember = conv.conversation_members.find((m: ConversationMember) => m.user_id !== userId);
    const lastMessage = conv.messages[0] || null;
    const unread_count = (conv.messages as Array<{ sender_id: string; read_at: string | null }>).filter(
      (m) => m.sender_id !== userId && m.read_at === null
    ).length;
    return {
      id: conv.id,
      updated_at: conv.updated_at,
      other_user: otherMember?.profiles[0] || { id: "", username: "", full_name: "", avatar_url: null },
      last_message: lastMessage,
      unread_count,
    };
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