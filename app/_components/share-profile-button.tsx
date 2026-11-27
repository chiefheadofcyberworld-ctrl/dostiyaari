"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";

export function ShareProfileButton({ username }: { username: string }) {
  const [copied, setCopied] = useState(false);
  const handleShare = async () => {
    const url = `${window.location.origin}/profile/${username}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `@${username}`, url });
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleShare} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-200 text-sm font-semibold flex items-center gap-2 hover:bg-slate-800">
      <Share2 size={14} /> {copied ? "Copied" : "Share"}
    </button>
  );
}
