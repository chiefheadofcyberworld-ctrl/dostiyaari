"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function ConversationList({
  initialConversations,
  currentUserId,
}: ConversationListProps) {
  const [conversations, setConversations] =
    useState<Conversation[]>(initialConversations);
  const router = useRouter();
  const { isOnline } = usePresence();

  const processedIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    setConversations(initialConversations);
  }, [initialConversations]);

  const handleNewMessage = useCallback(
    (message: LastMessage) => {
      if (processedIds.current.has(message.id)) return;
      processedIds.current.add(message.id);

      setConversations((prev) => {
        const existingIndex = prev.findIndex(
          (c) => c.id === message.conversation_id
        );

        if (existingIndex < 0) {
          router.refresh();
          return prev;
        }

        const updated = [...prev];
        const conv = updated[existingIndex];
        const isUnreadIncoming =
          message.sender_id !== currentUserId && !message.read_at;

        updated[existingIndex] = {
          ...conv,
          last_message: message,
          updated_at: message.created_at,
          unread_count: isUnreadIncoming
            ? conv.unread_count + 1
            : conv.unread_count,
        };

        updated.sort((a, b) => {
          const aTime = a.last_message
            ? new Date(a.last_message.created_at).getTime()
            : new Date(a.updated_at).getTime();
          const bTime = b.last_message
            ? new Date(b.last_message.created_at).getTime()
            : new Date(b.updated_at).getTime();
          return bTime - aTime;
        });

        return updated;
      });
    },
    [currentUserId, router]
  );

  const handleMessageUpdate = useCallback(
    (message: LastMessage) => {
      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === message.conversation_id);
        if (idx < 0) return prev;

        const updated = [...prev];
        const conv = updated[idx];

        const updatedLastMessage =
          conv.last_message?.id === message.id
            ? { ...conv.last_message, ...message }
            : conv.last_message;

        const shouldDecrement =
          Boolean(message.read_at) && message.sender_id !== currentUserId;

        updated[idx] = {
          ...conv,
          last_message: updatedLastMessage,
          unread_count: shouldDecrement
            ? Math.max(0, conv.unread_count - 1)
            : conv.unread_count,
        };

        return updated;
      });
    },
    [currentUserId]
  );

  useEffect(() => {
    const onMessageInsert = (e: Event) => {
      const customEvent = e as CustomEvent<LastMessage>;
      if (customEvent.detail) {
        handleNewMessage(customEvent.detail);
      }
    };

    const onMessageUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<LastMessage>;
      if (customEvent.detail) {
        handleMessageUpdate(customEvent.detail);
      }
    };

    window.addEventListener("dostiyaari:message-insert", onMessageInsert);
    window.addEventListener("dostiyaari:message-update", onMessageUpdate);

    return () => {
      window.removeEventListener("dostiyaari:message-insert", onMessageInsert);
      window.removeEventListener("dostiyaari:message-update", onMessageUpdate);
    };
  }, [handleNewMessage, handleMessageUpdate]);

  useEffect(() => {
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [router]);

  if (conversations.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <MessageSquare size={48} className="text-slate-600 mb-4" />
        <h3 className="text-lg font-semibold text-white mb-1">
          No conversations yet
        </h3>
        <p className="text-slate-500 text-sm">
          Start a conversation from the Discover page
        </p>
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
                <img
                  src={conv.other_user.avatar_url}
                  alt={conv.other_user.username}
                  className="w-full h-full object-cover"
                />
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
              <span
                className={`truncate pr-2 ${
                  conv.unread_count > 0
                    ? "font-semibold text-white"
                    : "font-medium text-white"
                }`}
              >
                {conv.other_user.full_name || "Dostiyaari User"}
              </span>
              <span className="text-xs text-slate-500 shrink-0">
                {conv.last_message
                  ? formatTime(conv.last_message.created_at)
                  : ""}
              </span>
            </div>
            <div className="flex items-center justify-between mt-1">
              <p
                className={`text-sm truncate pr-2 ${
                  conv.unread_count > 0
                    ? "font-semibold text-white"
                    : "text-slate-400"
                }`}
              >
                {conv.last_message
                  ? conv.last_message.sender_id === currentUserId
                    ? `You: ${conv.last_message.content}`
                    : conv.last_message.content
                  : "No messages yet"}
              </p>
              {conv.last_message &&
                conv.last_message.sender_id === currentUserId && (
                  <span
                    className={`shrink-0 ml-2 text-xs ${
                      conv.last_message.read_at
                        ? "text-sky-400"
                        : "text-slate-500"
                    }`}
                  >
                    {conv.last_message.read_at ? "✓✓" : "✓"}
                  </span>
                )}
              {conv.unread_count > 0 && (
                <span className="bg-blue-600 text-white text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ml-2">
                  {conv.unread_count > 99 ? "99+" : conv.unread_count}
                </span>
              )}
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}