"use client";

import { useState, useRef, useCallback, FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { Send, Lock } from "lucide-react";

type MessageInputProps = {
  onSend: (content: string) => void;
  disabled?: boolean;
  conversationId?: string;
  currentUserId?: string;
};

export function MessageInput({
  onSend,
  disabled = false,
  conversationId,
  currentUserId,
}: MessageInputProps) {
  const [content, setContent] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSent = useRef<number>(0);

  const supabase = createClient();

  const broadcastTyping = useCallback(
    (isTyping: boolean) => {
      if (!conversationId || !currentUserId) return;
      supabase.channel(`typing:${conversationId}`).send({
        type: "broadcast",
        event: "typing",
        payload: { userId: currentUserId, isTyping },
      });
    },
    [conversationId, currentUserId, supabase]
  );

  const scheduleStop = useCallback(() => {
    if (typingTimer.current) clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      broadcastTyping(false);
    }, 2000);
  }, [broadcastTyping]);

  const resetHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, []);

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      if (content.trim() && !disabled) {
        onSend(content.trim());
        setContent("");
        resetHeight();
        broadcastTyping(false);
      }
    },
    [content, disabled, onSend, resetHeight, broadcastTyping]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (content.trim() && !disabled) {
          onSend(content.trim());
          setContent("");
          resetHeight();
          broadcastTyping(false);
        }
      }
    },
    [content, disabled, onSend, resetHeight, broadcastTyping]
  );

  const adjustHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(
        textareaRef.current.scrollHeight,
        120
      )}px`;
    }
  }, []);

  return (
    <form
      onSubmit={handleSubmit}
      className="border-t border-slate-800/80 px-4 py-3 bg-[#161b27]/90 backdrop-blur-xl"
    >
      <div className="flex items-end gap-2.5 bg-[#252a36]/80 border border-slate-700/70 rounded-2xl p-2 focus-within:border-blue-500/80 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              adjustHeight();
              const now = Date.now();
              if (now - lastSent.current > 1000) {
                broadcastTyping(true);
                lastSent.current = now;
              }
              scheduleStop();
            }}
            onKeyDown={handleKeyDown}
            placeholder="Write a message... (Press Enter to send)"
            disabled={disabled}
            rows={1}
            className="w-full bg-transparent text-slate-100 placeholder-slate-500 px-2.5 py-1.5 resize-none focus:outline-none text-sm leading-relaxed"
            style={{ minHeight: "36px", maxHeight: "120px" }}
            aria-label="Message input"
          />
        </div>
        <button
          type="submit"
          disabled={!content.trim() || disabled}
          className="flex items-center justify-center w-10 h-10 shrink-0 rounded-full bg-gradient-to-r from-[#4d8eff] to-[#3131c0] hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-white shadow-md transition-all active:scale-95"
          aria-label="Send message"
        >
          <Send size={17} />
        </button>
      </div>

      <div className="flex items-center justify-between px-1.5 pt-1.5 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Lock size={11} className="text-slate-500" />
          <span>Realtime private conversation on Dostiyaari</span>
        </span>
        <span className="hidden sm:inline">
          <kbd className="px-1.5 py-0.5 rounded bg-[#1b1f2b] border border-slate-800 text-slate-400 font-mono text-[10px]">
            Enter
          </kbd>{" "}
          to send ·{" "}
          <kbd className="px-1.5 py-0.5 rounded bg-[#1b1f2b] border border-slate-800 text-slate-400 font-mono text-[10px]">
            Shift+Enter
          </kbd>{" "}
          new line
        </span>
      </div>
    </form>
  );
}