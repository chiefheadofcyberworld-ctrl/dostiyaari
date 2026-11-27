"use client";

import { useState } from "react";
import { unblockUser } from "@/app/(main)/chat/actions";
import { User, UserX } from "lucide-react";

type BlockedUser = { id: string; full_name: string | null; username: string | null; avatar_url: string | null };

export function BlockedUsers({ initial }: { initial: BlockedUser[] }) {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);

  const handleUnblock = async (id: string) => {
    setBusy(id);
    await unblockUser(id);
    setItems((prev) => prev.filter((u) => u.id !== id));
    setBusy(null);
  };

  if (items.length === 0) {
    return <p className="text-sm text-slate-500">No blocked users.</p>;
  }

  return (
    <div className="space-y-3">
      {items.map((u) => (
        <div key={u.id} className="flex items-center gap-3 bg-slate-950 border border-slate-800 rounded-xl px-4 py-3">
          <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700">
            {u.avatar_url ? <img src={u.avatar_url} alt={u.username || ""} className="w-full h-full object-cover" /> : <User size={18} className="text-slate-400" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-sm font-medium truncate">{u.full_name || "Dostiyaari User"}</p>
            <p className="text-slate-500 text-xs truncate">@{u.username || "username"}</p>
          </div>
          <button onClick={() => handleUnblock(u.id)} disabled={busy === u.id} className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 disabled:opacity-60">
            {busy === u.id ? "Unblocking..." : "Unblock"}
          </button>
        </div>
      ))}
    </div>
  );
}
