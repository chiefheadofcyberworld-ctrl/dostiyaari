"use client";

import { useState, useRef, useCallback, FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { Send } from "lucide-react";

type MessageInputProps = {
  onSend: (content: string) => void;
  disabled?: boolean;
  conversationId?: string;
  currentUserId?: string;
};

export function MessageInput({ onSend, disabled = false, conversationId, currentUserId }: MessageInputProps) {
  const [content, setContent] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSent = useRef<number>(0);

  const supabase = createClient();

  const broadcastTyping = useCallback((isTyping: boolean) => {
    if (!conversationId || !currentUserId) return;
    supabase.channel(`typing:${conversationId}`).send({
      type: "broadcast",
      event: "typing",
      payload: { userId: currentUserId, isTyping },
    });
  }, [conversationId, currentUserId, supabase]);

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
    [content, disabled, onSend, resetHeight]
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
    [content, disabled, onSend, resetHeight]
  );

  const adjustHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, []);

  return (
    <form onSubmit={handleSubmit} className="border-t border-slate-800 p-4 bg-slate-950/50">
      <div className="flex items-end gap-3">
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
            placeholder="Type a message..."
            disabled={disabled}
            rows={1}
            className="w-full bg-slate-800/50 border border-slate-700 text-white placeholder-slate-500 rounded-2xl px-4 py-3 resize-none focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all text-sm"
            style={{ minHeight: "44px", maxHeight: "120px" }}
            aria-label="Message input"
          />
        </div>
        <button
          type="submit"
          disabled={!content.trim() || disabled}
          className="flex items-center justify-center w-11 h-11 shrink-0 rounded-full bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 disabled:cursor-not-allowed text-white transition-colors"
          aria-label="Send message"
        >
          <Send size={18} />
        </button>
      </div>
    </form>
  );
}