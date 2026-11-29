"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { User, MessageSquare, Search, X } from "lucide-react";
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

type FilterTab = "all" | "unread";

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
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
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

  const unreadConversationsCount = useMemo(
    () => conversations.filter((c) => c.unread_count > 0).length,
    [conversations]
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (activeFilter === "unread" && conv.unread_count <= 0) {
        return false;
      }
      if (!q) return true;
      const nameMatch = (conv.other_user.full_name || "")
        .toLowerCase()
        .includes(q);
      const userMatch = (conv.other_user.username || "")
        .toLowerCase()
        .includes(q);
      const msgMatch = (conv.last_message?.content || "")
        .toLowerCase()
        .includes(q);
      return nameMatch || userMatch || msgMatch;
    });
  }, [conversations, activeFilter, searchQuery]);

  if (conversations.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#1b1f2b] border border-slate-800 flex items-center justify-center mb-4">
          <MessageSquare size={26} className="text-slate-400" />
        </div>
        <h3 className="text-lg font-semibold text-white mb-1">
          No conversations yet
        </h3>
        <p className="text-slate-400 text-sm max-w-xs">
          Start a conversation from the Discover page
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Stitch Search & Filter Pills Bar */}
      <div className="px-3.5 pt-3 pb-2 space-y-2.5 bg-[#161b27]/70 border-b border-slate-800/60">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations or friends..."
            aria-label="Search conversations"
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#1b1f2b] border border-slate-800/80 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500/70 focus:bg-[#252a36] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-0.5 rounded"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeFilter === "all"}
            onClick={() => setActiveFilter("all")}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeFilter === "all"
                ? "bg-[#adc6ff] text-[#001a42] shadow-sm"
                : "bg-[#1b1f2b] text-slate-300 hover:bg-[#252a36] hover:text-white"
            }`}
          >
            <span>All</span>
            <span className="opacity-80">{conversations.length}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeFilter === "unread"}
            onClick={() => setActiveFilter("unread")}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeFilter === "unread"
                ? "bg-[#adc6ff] text-[#001a42] shadow-sm"
                : "bg-[#1b1f2b] text-slate-300 hover:bg-[#252a36] hover:text-white"
            }`}
          >
            <span>Unread</span>
            {unreadConversationsCount > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[11px] ${
                  activeFilter === "unread"
                    ? "bg-[#001a42]/15 text-[#001a42]"
                    : "bg-blue-500/20 text-sky-300"
                }`}
              >
                {unreadConversationsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Scrollable Conversation Rows */}
      {filteredConversations.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <p className="text-sm font-medium text-slate-300">
            No matching conversations found
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Try clearing your search or switching filter tabs
          </p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
          {filteredConversations.map((conv) => {
            const hasUnread = conv.unread_count > 0;
            return (
              <Link
                key={conv.id}
                href={`/chat/${conv.id}`}
                className={`flex items-center gap-3 px-3 py-3 rounded-2xl transition-all group ${
                  hasUnread
                    ? "bg-[#252a36]/75 hover:bg-[#252a36] border border-blue-500/20"
                    : "hover:bg-[#1b1f2b]/90 border border-transparent"
                }`}
              >
                <div className="relative flex-shrink-0">
                  <div
                    className={`w-12 h-12 rounded-full bg-[#1b1f2b] flex items-center justify-center overflow-hidden border ${
                      hasUnread ? "border-sky-400/50" : "border-slate-700/80"
                    }`}
                  >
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
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-cyan-400 border-2 border-[#0e131e] rounded-full" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`truncate ${
                        hasUnread
                          ? "font-semibold text-white"
                          : "font-medium text-slate-100 group-hover:text-white"
                      }`}
                    >
                      {conv.other_user.full_name || "Dostiyaari User"}
                    </span>
                    <span
                      className={`text-xs shrink-0 ${
                        hasUnread ? "text-sky-300 font-medium" : "text-slate-500"
                      }`}
                    >
                      {conv.last_message
                        ? formatTime(conv.last_message.created_at)
                        : ""}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mt-1 gap-2">
                    <p
                      className={`text-sm truncate flex-1 ${
                        hasUnread
                          ? "font-semibold text-slate-100"
                          : "text-slate-400"
                      }`}
                    >
                      {conv.last_message
                        ? conv.last_message.sender_id === currentUserId
                          ? `You: ${conv.last_message.content}`
                          : conv.last_message.content
                        : "No messages yet"}
                    </p>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {conv.last_message &&
                        conv.last_message.sender_id === currentUserId && (
                          <span
                            className={`text-xs font-medium ${
                              conv.last_message.read_at
                                ? "text-sky-400"
                                : "text-slate-500"
                            }`}
                          >
                            {conv.last_message.read_at ? "✓✓" : "✓"}
                          </span>
                        )}

                      {hasUnread && (
                        <span className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white text-xs font-semibold px-2 py-0.5 rounded-full shadow-sm">
                          {conv.unread_count > 99 ? "99+" : conv.unread_count}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}