"use client";

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { User, Loader2, Check, CheckCheck, Edit, Trash2, X } from "lucide-react";

type SenderProfile = {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string | null;
};

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
  read_at: string | null;
  sender?: SenderProfile | null;
};

type MessageListProps = {
  conversationId: string;
  currentUserId: string;
};

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function MessageList({
  conversationId,
  currentUserId,
}: MessageListProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createClient(), []);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [readReceiptsEnabled, setReadReceiptsEnabled] = useState(true);
  const readReceiptsRef = useRef(readReceiptsEnabled);

  useEffect(() => {
    readReceiptsRef.current = readReceiptsEnabled;
  }, [readReceiptsEnabled]);
  const [editContent, setEditContent] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data: members } = await supabase
        .from("conversation_members")
        .select("user_id")
        .eq("conversation_id", conversationId)
        .neq("user_id", user.id);
      const otherId = members?.[0]?.user_id;
      const ids = [user.id, otherId].filter(Boolean) as string[];
      const { data } = await supabase
        .from("user_privacy_settings")
        .select("user_id, read_receipts")
        .in("user_id", ids);
      const hasDisabled = (data || []).some(
        (r: { read_receipts: boolean }) => r.read_receipts === false
      );
      setReadReceiptsEnabled(!hasDisabled);
    })();
  }, [conversationId, supabase]);

  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  useEffect(() => {
    let mounted = true;
    const loadMessages = async () => {
      setLoading(true);
      try {
        const { data: rows, error } = await supabase
          .from("messages")
          .select(
            "id, conversation_id, sender_id, content, created_at, edited_at, deleted_at, read_at"
          )
          .eq("conversation_id", conversationId)
          .is("deleted_at", null)
          .order("created_at", { ascending: true });

        if (error) {
          console.error("Failed to fetch messages:", error);
          return;
        }

        const rawMessages = (rows || []) as Message[];
        const senderIds = Array.from(
          new Set(rawMessages.map((m) => m.sender_id))
        );
        const profileMap: Record<string, SenderProfile> = {};

        if (senderIds.length) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("id, username, full_name, avatar_url")
            .in("id", senderIds);

          (profiles || []).forEach((p: SenderProfile) => {
            profileMap[p.id] = p;
          });
        }

        const hydrated = rawMessages.map((m) => ({
          ...m,
          sender: profileMap[m.sender_id] || null,
        }));

        if (mounted) {
          setMessages(hydrated);
          const unreadIds = hydrated
            .filter((m) => m.sender_id !== currentUserId && m.read_at === null)
            .map((m) => m.id);
          if (unreadIds.length && readReceiptsEnabled) {
            await supabase
              .from("messages")
              .update({ read_at: new Date().toISOString() })
              .in("id", unreadIds)
              .is("read_at", null);
          }
        }
      } catch (error) {
        console.error("Failed to fetch messages:", error);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };
    loadMessages();
    return () => {
      mounted = false;
    };
  }, [conversationId, currentUserId, readReceiptsEnabled, supabase]);

  useEffect(() => {
    channelRef.current = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const newMessage = payload.new as Message;
          if (newMessage.deleted_at) return;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMessage.id)) return prev;
            return [...prev, newMessage];
          });
          if (
            newMessage.sender_id !== currentUserId &&
            !newMessage.read_at &&
            readReceiptsRef.current
          ) {
            supabase
              .from("messages")
              .update({ read_at: new Date().toISOString() })
              .eq("id", newMessage.id)
              .is("read_at", null)
              .then(() => {});
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const updatedMessage = payload.new as Message;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === updatedMessage.id ? { ...m, ...updatedMessage } : m
            )
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const deletedMessage = payload.old as Message;
          setMessages((prev) => prev.filter((m) => m.id !== deletedMessage.id));
        }
      )
      .subscribe((status, err) => {
        if (err) {
          console.error("[realtime-messages]", status, err);
        }
      });

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [conversationId, currentUserId, supabase]);

  useEffect(() => {
    const handleMessageSent = (event: Event) => {
      const msg = (event as CustomEvent<Message>).detail;
      if (!msg || msg.conversation_id !== conversationId) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    };
    window.addEventListener("dostiyaari:message-sent", handleMessageSent);
    return () => {
      window.removeEventListener("dostiyaari:message-sent", handleMessageSent);
    };
  }, [conversationId]);

  const startEdit = (message: Message) => {
    setEditingId(message.id);
    setEditContent(message.content);
  };

  const saveEdit = async (messageId: string) => {
    if (!editContent.trim()) return;
    try {
      const { error } = await supabase
        .from("messages")
        .update({ content: editContent.trim() })
        .eq("id", messageId)
        .eq("sender_id", currentUserId);

      if (error) {
        console.error("Edit message error:", error);
        alert("Failed to edit message.");
      } else {
        setEditingId(null);
        setEditContent("");
      }
    } catch (error) {
      console.error("Edit message error:", error);
      alert("Failed to edit message.");
    }
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditContent("");
  };

  const deleteMessage = async (messageId: string) => {
    if (!confirm("Delete this message?")) return;
    try {
      const { error } = await supabase
        .from("messages")
        .delete()
        .eq("id", messageId)
        .eq("sender_id", currentUserId);

      if (error) {
        console.error("Delete message error:", error);
        alert("Failed to delete message.");
      }
    } catch (error) {
      console.error("Delete message error:", error);
      alert("Failed to delete message.");
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 size={24} className="text-sky-400 animate-spin" />
      </div>
    );
  }

  return (
    <div
      className="flex-1 flex flex-col overflow-y-auto px-4 lg:px-8 py-5 space-y-4"
      role="log"
      aria-live="polite"
    >
      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
          <div className="w-14 h-14 rounded-2xl bg-[#1b1f2b] border border-slate-800 flex items-center justify-center mb-4">
            <User size={26} className="text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-white mb-1">
            No messages yet
          </h3>
          <p className="text-slate-400 text-sm">
            Send the first message to start the conversation
          </p>
        </div>
      ) : (
        messages.map((message) => {
          const isOwn = message.sender_id === currentUserId;
          const isEditing = editingId === message.id;
          const senderProfile = message.sender || null;

          return (
            <div
              key={message.id}
              className={`flex ${
                isOwn ? "justify-end" : "justify-start"
              } animate-fade-in`}
            >
              <div
                className={`max-w-[82%] sm:max-w-[70%] flex items-end gap-2.5 ${
                  isOwn ? "flex-row-reverse" : "flex-row"
                }`}
              >
                {!isOwn && (
                  <div className="w-8 h-8 rounded-full bg-[#1b1f2b] border border-slate-700/80 flex items-center justify-center shrink-0 overflow-hidden mb-0.5">
                    {senderProfile?.avatar_url ? (
                      <img
                        src={senderProfile.avatar_url}
                        alt={senderProfile.username || "User"}
                        className="w-full h-full object-cover rounded-full"
                      />
                    ) : (
                      <User size={16} className="text-slate-400" />
                    )}
                  </div>
                )}

                <div className={`relative ${isOwn ? "text-right" : "text-left"}`}>
                  <div
                    className={`inline-block px-4 py-2.5 rounded-2xl shadow-md ${
                      isOwn
                        ? "bg-gradient-to-r from-[#4d8eff] to-[#3131c0] text-white rounded-br-sm"
                        : "bg-[#252a36] border border-slate-700/60 text-slate-100 rounded-bl-sm"
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          onKeyDown={(e) =>
                            e.key === "Enter" && saveEdit(message.id)
                          }
                          className="bg-[#161b27] border border-slate-600 text-white px-3 py-1 rounded-lg text-sm focus:outline-none focus:border-sky-400"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => saveEdit(message.id)}
                          aria-label="Save edit"
                          className="text-sky-300 hover:text-white p-1"
                        >
                          <Check size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          aria-label="Cancel edit"
                          className="text-slate-300 hover:text-white p-1"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">
                          {message.content}
                        </p>
                        <div
                          className={`flex items-center justify-end gap-1 mt-1 text-[11px] ${
                            isOwn ? "text-blue-100/80" : "text-slate-400"
                          }`}
                        >
                          <span>{formatTime(message.created_at)}</span>
                          {isOwn && (
                            <span className="flex items-center gap-1">
                              {message.read_at ? (
                                <CheckCheck
                                  size={13}
                                  className="text-cyan-300"
                                />
                              ) : (
                                <Check
                                  size={13}
                                  className="text-white/70"
                                />
                              )}
                              {message.edited_at && (
                                <span className="text-blue-100/75">
                                  Edited
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {isOwn && !isEditing && !message.deleted_at && (
                    <div className="flex justify-end gap-1 mt-1">
                      <button
                        type="button"
                        onClick={() => startEdit(message)}
                        className="text-slate-500 hover:text-slate-200 text-xs p-1 rounded-lg hover:bg-[#1b1f2b] transition-colors"
                        aria-label="Edit message"
                      >
                        <Edit size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMessage(message.id)}
                        className="text-slate-500 hover:text-rose-400 text-xs p-1 rounded-lg hover:bg-[#1b1f2b] transition-colors"
                        aria-label="Delete message"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}
      <div ref={messagesEndRef} />
    </div>
  );
}
