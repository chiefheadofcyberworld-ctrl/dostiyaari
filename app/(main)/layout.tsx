import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Home, Compass, MessageSquare, Users, Settings, User, UserCheck } from "lucide-react";
import { LogoutButton } from "@/app/_components/logout-button";
import { PresenceProvider } from "@/app/_components/presence-provider";
import { NotificationBell } from "@/app/_components/notification-bell";

// Auth-gated segment: the Supabase server client reads cookies(), so routes
// under (main) are dynamic and opt out of static-shell prerender validation.

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // User ki profile fetch kar rahe hain sidebar me dikhane ke liye
  const { data: profile } = await supabase
    .from("profiles")
    .select("username, full_name, avatar_url")
    .eq("id", user.id)
    .single();

  return (
    <div className="min-h-screen bg-[#080d18] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-72 bg-slate-950/50 border-r border-slate-800/50 p-6 sticky top-0 h-screen">
        
        {/* Logo */}
        <div className="mb-10 px-2">
          <h1 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-500 tracking-tight">
            Dostiyaari
          </h1>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-2">
          <Link href="/dashboard" className="flex items-center gap-3 px-4 py-3 bg-slate-800/50 text-white rounded-xl transition-all">
            <Home size={22} className="text-blue-400" />
            <span className="font-medium">Home</span>
          </Link>
          <Link href="/discover" className="flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-slate-800/30 rounded-xl transition-all">
            <Compass size={22} />
            <span className="font-medium">Discover</span>
          </Link>
          <Link href="/requests" className="flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-slate-800/30 rounded-xl transition-all">
            <Users size={22} />
            <span className="font-medium">Requests</span>
          </Link>
          <Link href="/friends" className="flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-slate-800/30 rounded-xl transition-all">
            <UserCheck size={22} />
            <span className="font-medium">Friends</span>
          </Link>
          <Link href="/chat" className="flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-slate-800/30 rounded-xl transition-all">
            <MessageSquare size={22} />
            <span className="font-medium">Messages</span>
          </Link>
          <Link href="/settings" className="flex items-center gap-3 px-4 py-3 text-slate-400 hover:text-white hover:bg-slate-800/30 rounded-xl transition-all">
            <Settings size={22} />
            <span className="font-medium">Settings</span>
          </Link>
        </nav>

        {/* User Profile Card (Bottom) */}
        <div className="mt-auto border-t border-slate-800/50 pt-4">
          <Link href="/profile" className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-800/30 transition-all">
            <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden border border-slate-700">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
              ) : (
                <User size={20} className="text-slate-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white truncate">{profile?.full_name || "User"}</p>
              <p className="text-xs text-slate-500 truncate">@{profile?.username || "username"}</p>
            </div>
          </Link>
        </div>

        {/* Notifications */}
        <div className="mt-3 pt-3 border-t border-slate-800/50 flex items-center justify-between px-2">
          <span className="text-xs text-slate-500">Notifications</span>
          <NotificationBell userId={user.id} />
        </div>

        {/* Logout */}
        <div className="mt-3 pt-3 border-t border-slate-800/50">
          <LogoutButton />
        </div>

      </aside>

      <PresenceProvider userId={user.id}>
        <main className="flex-1 flex flex-col min-h-screen">
          {/* Page Content */}
          <div className="flex-1 w-full p-4 md:p-8">
            {children}
          </div>
        </main>
      </PresenceProvider>
    </div>
  );
}