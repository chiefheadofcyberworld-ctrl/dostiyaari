"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { Bell, X } from "lucide-react";

type NotificationItem = {
  id: string;
  actor_id: string;
  type: "friend_request" | "friend_accepted" | "new_message";
  related_id: string;
  read_at: string | null;
  created_at: string;
  actorName: string;
};

export function NotificationBell({ userId }: { userId: string }) {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);

  const unreadCount = items.filter((i) => !i.read_at).length;

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("notifications")
      .select("id, actor_id, type, related_id, read_at, created_at")
      .eq("recipient_id", userId)
      .order("created_at", { ascending: false })
      .limit(20);
    const actorIds = Array.from(new Set((data || []).map((n: { actor_id: string }) => n.actor_id)));
    let nameMap: Record<string, string> = {};
    if (actorIds.length) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, full_name, username")
        .in("id", actorIds);
      (profiles || []).forEach((p: { id: string; full_name: string | null; username: string | null }) => {
        nameMap[p.id] = p.full_name || p.username || "Dostiyaari User";
      });
    }
    setItems(
      (data || []).map((n: { id: string; actor_id: string; type: string; related_id: string; read_at: string | null; created_at: string }) => ({
        id: n.id,
        actor_id: n.actor_id,
        type: n.type as NotificationItem["type"],
        related_id: n.related_id,
        read_at: n.read_at,
        created_at: n.created_at,
        actorName: nameMap[n.actor_id] || "Dostiyaari User",
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    load();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `recipient_id=eq.${userId}` },
        () => load()
      )
      .subscribe((status, err) => {
        if (err) {
          console.error("[realtime-notifications]", status, err);
        }
      });
    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const markRead = async (id: string) => {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, read_at: new Date().toISOString() } : i)));
  };

  const markAllRead = async () => {
    await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null).eq("recipient_id", userId);
    setItems((prev) => prev.map((i) => ({ ...i, read_at: i.read_at || new Date().toISOString() })));
  };

  const handleClick = async (n: NotificationItem) => {
    if (!n.read_at) await markRead(n.id);
    setOpen(false);
    if (n.type === "friend_request" || n.type === "friend_accepted") {
      router.push("/requests");
    } else if (n.type === "new_message") {
      router.push("/chat");
    }
  };

  const label = (n: NotificationItem) => {
    if (n.type === "friend_request") return `${n.actorName} sent you a friend request`;
    if (n.type === "friend_accepted") return `${n.actorName} accepted your friend request`;
    return `${n.actorName} sent you a message`;
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-lg hover:bg-slate-800 transition-colors text-slate-400 hover:text-white"
        type="button"
        aria-label="Notifications"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed right-4 top-16 w-[calc(100vw-2rem)] max-w-sm max-h-96 overflow-y-auto bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-50">
          <div className="sticky top-0 bg-slate-900/95 backdrop-blur flex items-center justify-between px-4 py-3 border-b border-slate-800 z-10">
            <span className="text-white font-semibold text-sm">Notifications</span>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button onClick={markAllRead} className="text-xs text-blue-400 hover:text-blue-300 font-medium">
                  Mark all read
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
                aria-label="Close notifications"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="p-4 text-slate-500 text-sm">Loading...</div>
          ) : items.length === 0 ? (
            <div className="p-4 text-slate-500 text-sm">No notifications yet</div>
          ) : (
            items.map((n) => (
              <button
                key={n.id}
                onClick={() => handleClick(n)}
                className={`w-full text-left px-4 py-3 border-b border-slate-800/60 hover:bg-slate-800/50 transition-colors ${!n.read_at ? "bg-slate-800/30" : ""}`}
              >
                <p className="text-sm text-white">{label(n)}</p>
                <p className="text-xs text-slate-500 mt-1">{new Date(n.created_at).toLocaleString()}</p>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
