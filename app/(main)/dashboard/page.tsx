import { createClient } from "@/lib/supabase/server";
import { Compass, MessageSquare, Users, Sparkles } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const supabase = await createClient();

  // Current logged-in user ki details nikal rahe hain
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Server-side auth guard: unauthenticated users ko login par bhejo
  if (!user) {
    redirect("/login");
  }

  // Profile fetch kar rahe hain name greeting ke liye
  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, username")
    .eq("id", user.id)
    .single();

  const firstName = profile?.full_name?.split(" ")[0] || "there";

  return (
    <div className="max-w-4xl mx-auto space-y-8 mt-4">
      
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-blue-900/40 to-indigo-900/40 border border-slate-800 rounded-3xl p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10">
          <Sparkles size={120} />
        </div>
        <div className="relative z-10">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">
            Hey {firstName}! 👋
          </h1>
          <p className="text-slate-400 text-lg max-w-xl">
            Welcome back to Dostiyaari. Ready to make some new connections today?
          </p>
        </div>
      </div>

      {/* Quick Actions Grid */}
      <div>
        <h2 className="text-xl font-semibold text-white mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          {/* Discover Card */}
          <Link href="/discover" className="bg-slate-900/60 border border-slate-800/60 p-6 rounded-2xl hover:bg-slate-800/60 transition-all group">
            <div className="w-12 h-12 bg-blue-500/10 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Compass className="text-blue-400" size={24} />
            </div>
            <h3 className="text-lg font-semibold text-white mb-1">Discover People</h3>
            <p className="text-sm text-slate-400">Find new friends and send requests.</p>
          </Link>

          {/* Messages Card */}
          <Link href="/chat" className="bg-slate-900/60 border border-slate-800/60 p-6 rounded-2xl hover:bg-slate-800/60 transition-all group">
            <div className="w-12 h-12 bg-indigo-500/10 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <MessageSquare className="text-indigo-400" size={24} />
            </div>
            <h3 className="text-lg font-semibold text-white mb-1">Messages</h3>
            <p className="text-sm text-slate-400">Check your inbox and chat with friends.</p>
          </Link>

          {/* Requests Card */}
          <Link href="/requests" className="bg-slate-900/60 border border-slate-800/60 p-6 rounded-2xl hover:bg-slate-800/60 transition-all group">
            <div className="w-12 h-12 bg-purple-500/10 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
              <Users className="text-purple-400" size={24} />
            </div>
            <h3 className="text-lg font-semibold text-white mb-1">Friend Requests</h3>
            <p className="text-sm text-slate-400">Manage your pending friend requests.</p>
          </Link>

        </div>
      </div>

      {/* Empty State / Recent Activity Placeholder */}
      <div className="bg-slate-900/40 border border-slate-800/60 border-dashed rounded-3xl p-12 text-center">
        <div className="w-16 h-16 bg-slate-800/50 rounded-full flex items-center justify-center mx-auto mb-4">
          <MessageSquare className="text-slate-500" size={32} />
        </div>
        <h3 className="text-xl font-semibold text-white mb-2">No recent chats</h3>
        <p className="text-slate-400 max-w-sm mx-auto mb-6">
          You haven't started any conversations yet. Head over to Discover and find someone to talk to!
        </p>
        <Link href="/discover" className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-full font-medium transition-all">
          Find Friends
        </Link>
      </div>

    </div>
  );
}