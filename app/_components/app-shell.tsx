"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  Home,
  Compass,
  MessageSquare,
  Users,
  Settings,
  User,
  UserCheck,
  ShieldCheck,
} from "lucide-react";
import { LogoutButton } from "@/app/_components/logout-button";
import { createClient } from "@/lib/supabase/client";
import { NotificationBell } from "@/app/_components/notification-bell";

type AppShellProps = {
  userId: string;
  isAdmin?: boolean;
  profile: {
    username: string | null;
    full_name: string | null;
    avatar_url: string | null;
    restricted_until?: string | null;
    restriction_reason?: string | null;
  } | null;
  children: React.ReactNode;
};

const NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/requests", label: "Requests", icon: Users },
  { href: "/friends", label: "Friends", icon: UserCheck },
  { href: "/chat", label: "Messages", icon: MessageSquare },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ userId, isAdmin = false, profile, children }: AppShellProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const pathname = usePathname();

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    const supabase = createClient();
    let convIds: string[] = [];

    const fetchUnread = async () => {
      const { data: memberships } = await supabase
        .from("conversation_members")
        .select("conversation_id")
        .eq("user_id", userId);
      convIds = (memberships || []).map((m: { conversation_id: string }) => m.conversation_id);
      if (!convIds.length) { setUnreadCount(0); return; }
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .in("conversation_id", convIds)
        .neq("sender_id", userId)
        .is("read_at", null);
      setUnreadCount(count || 0);
    };

    fetchUnread();

    const channel = supabase
      .channel(`global-unread-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        window.dispatchEvent(new CustomEvent("dostiyaari:message-insert", { detail: payload.new }));
        const msg = payload.new as { conversation_id: string; sender_id: string; read_at: string | null };
        if (msg.sender_id !== userId && convIds.includes(msg.conversation_id) && msg.read_at === null) {
          setUnreadCount((c) => c + 1);
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, (payload) => {
        window.dispatchEvent(new CustomEvent("dostiyaari:message-update", { detail: payload.new }));
        const msg = payload.new as { conversation_id: string; sender_id: string; read_at: string | null };
        if (msg.sender_id !== userId && convIds.includes(msg.conversation_id)) {
          if (msg.read_at) {
            setUnreadCount((c) => Math.max(0, c - 1));
          }
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const isActive = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Check if we are inside a chat room (/chat/[conversationId]) or chat inbox (/chat)
  const isChatRoute = pathname === "/chat" || pathname.startsWith("/chat/");
  const isRestricted =
    !!profile?.restricted_until && new Date(profile.restricted_until).getTime() > Date.now();

  return (
    <div className="min-h-dvh bg-[#080d18] text-slate-100 flex flex-col">
      {/* Unified Telegram-Style Top Header (Phone + Desktop) */}
      <header className="sticky top-0 z-30 h-14 shrink-0 bg-slate-950/95 backdrop-blur border-b border-slate-800/70 px-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors"
              aria-label="Open navigation menu"
            >
              <Menu size={22} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-blue-500 ring-2 ring-slate-950" />
              )}
            </button>
          <Link
            href="/dashboard"
            className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-500 tracking-tight"
          >
            Dostiyaari
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <NotificationBell userId={userId} />
          <Link
            href="/profile"
            className="w-9 h-9 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700 hover:border-blue-500 transition-colors"
            aria-label="My Profile"
          >
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name || "Profile"}
                className="w-full h-full object-cover"
              />
            ) : (
              <User size={18} className="text-slate-400" />
            )}
          </Link>
        </div>
      </header>

      {/* Temporary Restriction Warning Banner */}
      {isRestricted && (
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs text-amber-300 text-center">
          Your account has a temporary limit until{" "}
          <strong>{new Date(profile!.restricted_until!).toLocaleString()}</strong>
          {profile?.restriction_reason ? ` (${profile.restriction_reason})` : ""}. Messaging & friend requests are paused.
        </div>
      )}

      {/* Backdrop Overlay */}
      {drawerOpen && (
        <div
          onClick={() => setDrawerOpen(false)}
          className="fixed inset-0 bg-black/60 backdrop-blur-[1px] z-40 transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Unified Telegram-Style Slide-Over Navigation Drawer */}
      <aside
        className={`fixed top-0 left-0 bottom-0 w-72 max-w-[82vw] bg-[#0b1120] border-r border-slate-800/80 z-50 flex flex-col transform transition-transform duration-200 ease-out ${
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Main navigation"
      >
        <div className="p-5 bg-gradient-to-br from-slate-900 to-slate-950 border-b border-slate-800/70">
          <div className="flex items-center justify-between mb-4">
            <Link
              href="/profile"
              onClick={() => setDrawerOpen(false)}
              className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border-2 border-blue-500/50"
            >
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User size={26} className="text-slate-300" />
              )}
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors"
              aria-label="Close navigation menu"
            >
              <X size={20} />
            </button>
          </div>
          <Link
            href="/profile"
            onClick={() => setDrawerOpen(false)}
            className="block group"
          >
            <p className="text-base font-semibold text-white truncate group-hover:text-blue-400 transition-colors">
              {profile?.full_name || "Dostiyaari User"}
            </p>
            <p className="text-xs text-slate-400 truncate">
              @{profile?.username || "username"}
            </p>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setDrawerOpen(false)}
                className={`flex items-center gap-3.5 px-4 py-3 rounded-xl transition-all ${
                  active
                    ? "bg-blue-600/20 text-white border border-blue-500/30"
                    : "text-slate-400 hover:text-white hover:bg-slate-800/40"
                }`}
              >
                 <Icon
                   size={20}
                   className={active ? "text-blue-400" : "text-slate-400"}
                 />
                 <span className="font-medium text-sm">{label}</span>
                 {label === "Messages" && unreadCount > 0 && (
                   <span className="ml-auto bg-blue-600 text-white text-xs font-medium px-2 py-0.5 rounded-full">
                     {unreadCount > 99 ? "99+" : unreadCount}
                   </span>
                 )}
              </Link>
            );
          })}

          {isAdmin && (
            <Link
              href="/admin"
              onClick={() => setDrawerOpen(false)}
              className={`flex items-center gap-3.5 px-4 py-3 rounded-xl transition-all mt-2 ${
                isActive("/admin")
                  ? "bg-purple-600/20 text-white border border-purple-500/30"
                  : "text-purple-300 hover:text-white hover:bg-purple-950/40 border border-purple-500/20"
              }`}
            >
              <ShieldCheck size={20} className="text-purple-400" />
              <span className="font-medium text-sm">Admin Panel</span>
            </Link>
          )}
        </nav>

        <div className="p-4 border-t border-slate-800/70">
          <LogoutButton />
        </div>
      </aside>

      {/* Main Content: Full locked viewport height for Chat, normal scrollable container for other pages */}
      {isChatRoute ? (
        <main className="h-[calc(100dvh-3.5rem)] flex flex-col overflow-hidden">
          {children}
        </main>
      ) : (
        <main className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 w-full p-4 md:p-6">{children}</div>
        </main>
      )}
    </div>
  );
}