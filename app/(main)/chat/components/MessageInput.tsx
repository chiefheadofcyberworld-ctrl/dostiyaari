"use client";

import { useState, useRef, useCallback, FormEvent } from "react";
import { Send, Paperclip, Smile, Mic } from "lucide-react";

type MessageInputProps = {
  onSend: (content: string) => void;
  disabled?: boolean;
};

export function MessageInput({ onSend, disabled = false }: MessageInputProps) {
  const [content, setContent] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      if (content.trim() && !disabled) {
        onSend(content.trim());
        setContent("");
      }
    },
    [content, disabled, onSend]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (content.trim() && !disabled) {
          onSend(content.trim());
          setContent("");
        }
      }
    },
    [content, disabled, onSend]
  );

  const adjustHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, []);

  return (
    <form onSubmit={handleSubmit} className="border-t border-slate-800 p-4 bg-slate-950/50">
      <div className="flex items-end gap-2">
        <div className="flex items-center gap-1 p-1 bg-slate-800/50 rounded-lg">
          <button type="button" className="p-2 text-slate-400 hover:text-slate-200 rounded transition-colors" aria-label="Attach file">
            <Paperclip size={20} />
          </button>
        </div>
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={content}
            onChange={(e) => {
              setContent(e.target.value);
              adjustHeight();
            }}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            disabled={disabled}
            rows={1}
            className="w-full bg-slate-800/50 border border-slate-700 text-white placeholder-slate-500 rounded-2xl px-4 py-3 pr-12 resize-none focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all text-sm"
            style={{ minHeight: "44px", maxHeight: "120px" }}
            aria-label="Message input"
          />
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-800/50 rounded-lg">
          <button type="button" className="p-2 text-slate-400 hover:text-slate-200 rounded transition-colors" aria-label="Emoji">
            <Smile size={20} />
          </button>
          <button type="button" className="p-2 text-slate-400 hover:text-slate-200 rounded transition-colors" aria-label="Voice message">
            <Mic size={20} />
          </button>
        </div>
        <button
          type="submit"
          disabled={!content.trim() || disabled}
          className="flex items-center justify-center w-10 h-10 rounded-full bg-blue-600 hover:bg-blue-500 disabled:bg-blue-600/50 disabled:cursor-not-allowed text-white transition-colors"
          aria-label="Send message"
        >
          <Send size={20} />
        </button>
      </div>
    </form>
  );
}