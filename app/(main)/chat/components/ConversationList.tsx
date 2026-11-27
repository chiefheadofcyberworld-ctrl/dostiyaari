"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { User, MessageSquare } from "lucide-react";
import { usePresence } from "@/app/_components/presence-provider";

type LastMessage = {
  id: string;
  conversation_id: string;
  content: string;
  created_at: string;
  sender_id: string;
  edited_at: string | null;
  read_at: string | null;
};

type Conversation = {
  id: string;
  updated_at: string;
  other_user: {
    id: string;
    username: string;
    full_name: string;
    avatar_url: string | null;
  };
  last_message: LastMessage | null;
  unread_count: number;
};

type ConversationListProps = {
  initialConversations: Conversation[];
  currentUserId: string;
};

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const hours = diff / (1000 * 60 * 60);

  if (hours < 24) {
    return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function ConversationList({ initialConversations, currentUserId }: ConversationListProps) {
  const [conversations, setConversations] = useState<Conversation[]>(initialConversations);
  const [loading, setLoading] = useState(false);
  const supabase = createClient();
  const { isOnline } = usePresence();

  const processedIds = useRef<Set<string>>(new Set());

  const handleNewMessage = useCallback((message: LastMessage) => {
    if (processedIds.current.has(message.id)) return;
    processedIds.current.add(message.id);
    setConversations((prev) => {
      const existingIndex = prev.findIndex((c) => c.id === message.conversation_id);
      if (existingIndex >= 0) {
        const updated = [...prev];
        const conv = updated[existingIndex];
        updated[existingIndex] = {
          ...conv,
          last_message: message,
          updated_at: message.created_at,
          unread_count:
            message.sender_id !== currentUserId
              ? conv.unread_count + 1
              : conv.unread_count,
        };
        updated.sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());
        return updated;
      }
      return prev;
    });
  }, [currentUserId]);

  const refreshConversations = useCallback(async () => {
    setLoading(true);
    try {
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
        .eq("conversation_members.user_id", currentUserId)
        .order("updated_at", { ascending: false });

      if (data) {
        const formatted = data.map((conv) => {
          const otherMember = conv.conversation_members.find((m: { user_id: string }) => m.user_id !== currentUserId);
            const lastMessage = conv.messages[0] || null;
            const unread_count = (conv.messages as Array<{ sender_id: string; read_at: string | null }>).filter(
              (m) => m.sender_id !== currentUserId && m.read_at === null
            ).length;
            return {
              id: conv.id,
              updated_at: conv.updated_at,
              other_user: otherMember?.profiles[0] || { id: "", username: "", full_name: "", avatar_url: null },
              last_message: lastMessage,
              unread_count,
            };
        });
        setConversations(formatted);
      }
    } catch (error) {
      console.error("Failed to refresh conversations:", error);
    } finally {
      setLoading(false);
    }
  }, [currentUserId, supabase]);

  useEffect(() => {
    const channel = supabase
      .channel("conversation-list-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "conversations",
        },
        () => {
          refreshConversations();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "conversation_members",
        },
        (payload) => {
          if (payload.new.user_id === currentUserId) {
            refreshConversations();
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        (payload) => {
          handleNewMessage(payload.new as LastMessage);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, handleNewMessage, refreshConversations, supabase]);

  if (conversations.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <MessageSquare size={48} className="text-slate-600 mb-4" />
        <h3 className="text-lg font-semibold text-white mb-1">No conversations yet</h3>
        <p className="text-slate-500 text-sm">Start a conversation from the Discover page</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto space-y-1 pr-1">
      {conversations.map((conv) => (
        <Link
          key={conv.id}
          href={`/chat/${conv.id}`}
          className="flex items-center gap-3 px-3 py-3 rounded-xl hover:bg-slate-800/50 transition-colors group"
        >
          <div className="relative flex-shrink-0">
             <div className="w-12 h-12 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700">
               {conv.other_user.avatar_url ? (
                 <img src={conv.other_user.avatar_url} alt={conv.other_user.username} className="w-full h-full object-cover" />
               ) : (
                 <User size={20} className="text-slate-400" />
               )}
             </div>
             {isOnline(conv.other_user.id) && (
               <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-slate-950 rounded-full" />
             )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
               <Link href={`/profile/${conv.other_user.username}`} className="font-medium text-white truncate pr-2 hover:underline">{conv.other_user.full_name || "Dostiyaari User"}</Link>
              <span className="text-xs text-slate-500 shrink-0">{conv.last_message ? formatTime(conv.last_message.created_at) : ""}</span>
            </div>
            <div className="flex items-center justify-between mt-1">
              <p className="text-sm text-slate-400 truncate pr-2">
                {conv.last_message
                  ? conv.last_message.sender_id === currentUserId
                    ? `You: ${conv.last_message.content}`
                    : conv.last_message.content
                  : "No messages yet"}
              </p>
              {conv.last_message && conv.last_message.sender_id === currentUserId && (
                <span className="text-slate-500 shrink-0 ml-2">
                  {conv.last_message.edited_at ? "✓✓" : "✓"}
                </span>
              )}
              {conv.unread_count > 0 && (
                <span className="bg-blue-600 text-white text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ml-2">
                  {conv.unread_count > 9 ? "9+" : conv.unread_count}
                </span>
              )}
            </div>
          </div>
        </Link>
      ))}
      {loading && <div className="px-3 py-2 text-center text-slate-500 text-sm">Loading...</div>}
    </div>
  );
}