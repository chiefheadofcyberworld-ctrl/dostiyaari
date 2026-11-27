"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type PresenceContextValue = {
  online: Set<string>;
  isOnline: (userId: string) => boolean;
};

const PresenceContext = createContext<PresenceContextValue>({
  online: new Set(),
  isOnline: () => false,
});

export function usePresence() {
  return useContext(PresenceContext);
}

const ONLINE_TIMEOUT_MS = 90_000;

export function PresenceProvider({
  userId,
  children,
}: {
  userId: string;
  children: React.ReactNode;
}) {
  const [online, setOnline] = useState<Set<string>>(new Set());
  const supabase = useRef(createClient()).current;
  const heartbeatRef = useRef<number | null>(null);
  const refreshRef = useRef<number | null>(null);

  const writeHeartbeat = async () => {
    if (document.visibilityState === "hidden") return;
    await supabase
      .from("user_online_status")
      .upsert({ user_id: userId, last_heartbeat: new Date().toISOString(), updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  };

  const refreshOnline = async () => {
    const cutoff = new Date(Date.now() - ONLINE_TIMEOUT_MS).toISOString();
    const { data } = await supabase
      .from("user_online_status")
      .select("user_id, last_heartbeat")
      .gte("last_heartbeat", cutoff);
    setOnline(new Set((data || []).map((r: { user_id: string }) => r.user_id)));
  };

  useEffect(() => {
    writeHeartbeat();
    refreshOnline();

    heartbeatRef.current = window.setInterval(() => {
      if (document.visibilityState !== "hidden") writeHeartbeat();
    }, 30_000);

    refreshRef.current = window.setInterval(() => {
      refreshOnline();
    }, 30_000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        writeHeartbeat();
        refreshOnline();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const handlePageHide = () => {
      // best-effort offline marker handled by stale timeout
    };
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      if (heartbeatRef.current) window.clearInterval(heartbeatRef.current);
      if (refreshRef.current) window.clearInterval(refreshRef.current);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [userId, supabase]);

  const value: PresenceContextValue = {
    online,
    isOnline: (id: string) => online.has(id),
  };

  return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>;
}
