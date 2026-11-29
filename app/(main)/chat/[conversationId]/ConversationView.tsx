"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { MessageList } from "../components/MessageList";
import { MessageInput } from "../components/MessageInput";
import { User, ArrowLeft, MoreVertical, ShieldBan, Flag } from "lucide-react";
import { usePresence } from "@/app/_components/presence-provider";
import { blockUser, reportUser } from "@/app/(main)/chat/actions";
import Link from "next/link";

type ConversationViewProps = {
  conversationId: string;
  currentUserId: string;
  otherUser: {
    id: string;
    username: string;
    full_name: string;
    avatar_url: string | null;
  };
};

export function ConversationView({ conversationId, currentUserId, otherUser }: ConversationViewProps) {
  const supabase = createClient();
  const { isOnline } = usePresence();
  const online = isOnline(otherUser.id);

  const markRead = useCallback(async () => {
    await supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", conversationId)
      .neq("sender_id", currentUserId)
      .is("read_at", null);
  }, [conversationId, currentUserId, supabase]);

  useEffect(() => {
    markRead();
    const channel = supabase
      .channel(`read-${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` },
        (payload) => {
          const msg = payload.new as { sender_id: string };
          if (msg.sender_id !== currentUserId) markRead();
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, currentUserId, markRead, supabase]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [isTypingOther, setIsTypingOther] = useState(false);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const channel = supabase.channel(`typing:${conversationId}`);
    channel.on("broadcast", { event: "typing" }, (payload) => {
      const p = payload.payload as { userId: string; isTyping: boolean };
      if (p.userId === currentUserId) return;
      if (p.isTyping) {
        setIsTypingOther(true);
        if (typingTimeout.current) clearTimeout(typingTimeout.current);
        typingTimeout.current = setTimeout(() => setIsTypingOther(false), 3000);
      } else {
        setIsTypingOther(false);
        if (typingTimeout.current) clearTimeout(typingTimeout.current);
      }
    });
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
    };
  }, [conversationId, currentUserId, supabase]);

  const handleBlock = async () => {
    setBusy(true);
    await blockUser(otherUser.id);
    setBusy(false);
    setConfirmBlock(false);
    setMenuOpen(false);
  };

  const handleReport = async () => {
    setBusy(true);
    await reportUser(otherUser.id, reason, details);
    setBusy(false);
    setReportOpen(false);
    setMenuOpen(false);
    setDetails("");
  };

  const handleSend = useCallback(
    async (content: string) => {
      if (!content.trim()) return;

      const { error } = await supabase.from("messages").insert({
        conversation_id: conversationId,
        sender_id: currentUserId,
        content: content.trim(),
      });

      if (error) {
        console.error("Send message error:", error);
        alert("Failed to send message. Please try again.");
      }
    },
    [conversationId, currentUserId, supabase]
  );

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 overflow-hidden bg-[#080d18]">
      {/* Fixed Pinned Chat Header (Telegram / WhatsApp style) */}
      <header className="shrink-0 flex items-center gap-3 px-4 py-3 border-b border-slate-800/80 bg-slate-900/95 backdrop-blur z-20">
        <Link href="/chat" className="p-2 rounded-full hover:bg-slate-800 transition-colors">
          <ArrowLeft size={20} className="text-white" />
        </Link>
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <Link
            href={`/profile/${otherUser.username}`}
            className="relative w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700 shrink-0"
          >
            {otherUser.avatar_url ? (
              <img src={otherUser.avatar_url} alt={otherUser.username} className="w-full h-full object-cover" />
            ) : (
              <User size={20} className="text-slate-400" />
            )}
            {online && (
              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-slate-900" />
            )}
          </Link>
          <div className="min-w-0">
            <Link
              href={`/profile/${otherUser.username}`}
              className="block font-semibold text-white truncate hover:underline text-sm md:text-base leading-tight"
            >
              {otherUser.full_name || "Dostiyaari User"}
            </Link>
            <p className="text-xs truncate mt-0.5">
             {isTypingOther ? (
                <span className="text-emerald-400 font-medium animate-pulse">typing...</span>
              ) : online ? (
                <span className="text-emerald-400 font-medium">online</span>
              ) : (
                <span className="text-slate-400">@{otherUser.username}</span>
              )}
            </p>
          </div>
        </div>
        <div className="relative">
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="p-2 rounded-full hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
            aria-label="More options"
          >
            <MoreVertical size={20} />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-2 w-44 bg-slate-900 border border-slate-800 rounded-xl shadow-xl z-50 overflow-hidden">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmBlock(true);
                }}
                className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-slate-800 flex items-center gap-2"
              >
                <ShieldBan size={14} /> Block user
              </button>
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setReportOpen(true);
                }}
                className="w-full text-left px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800 flex items-center gap-2"
              >
                <Flag size={14} /> Report user
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Scrollable Message List (fills entire remaining height) */}
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900/40 via-[#080d18] to-[#080d18]">
        <MessageList conversationId={conversationId} currentUserId={currentUserId} />
      </div>

      {/* Pinned Bottom Message Input */}
      <div className="shrink-0">
        <MessageInput onSend={handleSend} conversationId={conversationId} currentUserId={currentUserId} />
      </div>

      {confirmBlock && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full">
            <h3 className="text-white font-semibold mb-2">Block user?</h3>
            <p className="text-slate-400 text-sm mb-5">They will no longer be able to message or contact you.</p>
            <div className="flex gap-3">
              <button onClick={handleBlock} disabled={busy} className="flex-1 bg-red-600 hover:bg-red-500 text-white py-2 rounded-xl text-sm font-semibold disabled:opacity-60">
                {busy ? "Blocking..." : "Block"}
              </button>
              <button onClick={() => setConfirmBlock(false)} className="flex-1 border border-slate-700 text-slate-200 py-2 rounded-xl text-sm font-semibold">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      {reportOpen && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-white font-semibold">Report user</h3>
            <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-2 px-3">
              <option value="spam">Spam</option>
              <option value="harassment">Harassment/Bullying</option>
              <option value="impersonation">Fake Identity/Impersonation</option>
              <option value="inappropriate">Inappropriate Content</option>
              <option value="other">Other</option>
            </select>
            <textarea value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Optional description" className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-2 px-3 min-h-[80px]" />
            <div className="flex gap-3">
              <button onClick={handleReport} disabled={busy} className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-2 rounded-xl text-sm font-semibold disabled:opacity-60">
                {busy ? "Reporting..." : "Submit"}
              </button>
              <button onClick={() => setReportOpen(false)} className="flex-1 border border-slate-700 text-slate-200 py-2 rounded-xl text-sm font-semibold">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}