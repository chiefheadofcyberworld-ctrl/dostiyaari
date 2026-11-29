import { createClient } from "@/lib/supabase/server";
import { RealtimeRefresh } from "@/app/_components/realtime-refresh";
import { PendingButton } from "@/app/_components/pending-button";
import {
  Users,
  Compass,
  Check,
  X,
  User,
  UserPlus,
  Clock,
  Send,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  acceptFriendRequestAction,
  rejectFriendRequestAction,
  cancelFriendRequestAction,
} from "./actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RequestWithProfile = {
  id: string;
  created_at: string;
  sender_id: string;
  receiver_id: string;
  profile: {
    id: string;
    username: string;
    full_name: string;
    avatar_url: string | null;
    bio?: string | null;
  } | null;
};

async function fetchRequests(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  const [
    { data: incomingRows, error: incomingError },
    { data: outgoingRows, error: outgoingError },
  ] = await Promise.all([
    supabase
      .from("friend_requests")
      .select("id, created_at, sender_id, receiver_id")
      .eq("receiver_id", userId)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
    supabase
      .from("friend_requests")
      .select("id, created_at, sender_id, receiver_id")
      .eq("sender_id", userId)
      .eq("status", "pending")
      .order("created_at", { ascending: false }),
  ]);

  if (incomingError) console.error("Incoming requests error:", incomingError);
  if (outgoingError) console.error("Outgoing requests error:", outgoingError);

  const incomingIds = (incomingRows || []).map(
    (r: { sender_id: string }) => r.sender_id
  );
  const outgoingIds = (outgoingRows || []).map(
    (r: { receiver_id: string }) => r.receiver_id
  );
  const allIds = Array.from(new Set([...incomingIds, ...outgoingIds]));

  const profileMap: Record<
    string,
    {
      id: string;
      username: string;
      full_name: string;
      avatar_url: string | null;
      bio?: string | null;
    }
  > = {};

  if (allIds.length) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url, bio")
      .in("id", allIds);

    (profiles || []).forEach(
      (p: {
        id: string;
        username: string;
        full_name: string;
        avatar_url: string | null;
        bio?: string | null;
      }) => {
        profileMap[p.id] = p;
      }
    );
  }

  const incoming: RequestWithProfile[] = (incomingRows || []).map(
    (r: {
      id: string;
      created_at: string;
      sender_id: string;
      receiver_id: string;
    }) => ({
      id: r.id,
      created_at: r.created_at,
      sender_id: r.sender_id,
      receiver_id: r.receiver_id,
      profile: profileMap[r.sender_id] || null,
    })
  );

  const outgoing: RequestWithProfile[] = (outgoingRows || []).map(
    (r: {
      id: string;
      created_at: string;
      sender_id: string;
      receiver_id: string;
    }) => ({
      id: r.id,
      created_at: r.created_at,
      sender_id: r.sender_id,
      receiver_id: r.receiver_id,
      profile: profileMap[r.receiver_id] || null,
    })
  );

  return { incoming, outgoing };
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default async function RequestsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { incoming, outgoing } = await fetchRequests(supabase, user.id);

  return (
    <>
      <RealtimeRefresh userId={user.id} />
      <div className="max-w-6xl mx-auto flex flex-col gap-6 pb-10 relative">
        {/* Ambient Glow */}
        <div className="absolute -top-24 right-1/4 w-80 h-80 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />

        {/* Segmented Switcher */}
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="inline-flex p-1 rounded-xl bg-[#111827] border border-slate-800/80 max-w-fit shadow-lg">
            <Link
              href="/discover"
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors flex items-center gap-2"
            >
              <Compass size={16} />
              <span>Discover People</span>
            </Link>
            <Link
              href="/requests"
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm flex items-center gap-2"
            >
              <UserPlus size={16} />
              <span>Friend Requests</span>
              {incoming.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white/20 text-white">
                  {incoming.length}
                </span>
              )}
            </Link>
          </div>

          <div className="flex items-center gap-3 text-xs font-medium text-slate-400">
            <span>{incoming.length} incoming</span>
            <span className="text-slate-700">•</span>
            <span>{outgoing.length} sent</span>
          </div>
        </div>

        {/* Incoming Requests Section */}
        <section className="relative z-10 flex flex-col gap-4 bg-[#111827] border border-slate-800/80 p-5 sm:p-6 rounded-2xl shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-400/25 flex items-center justify-center text-blue-400">
                <UserPlus size={18} />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                  <span>Pending Inbound Requests</span>
                  {incoming.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-600/20 text-blue-300 border border-blue-500/30">
                      {incoming.length} pending
                    </span>
                  )}
                </h1>
                <p className="text-xs text-slate-400">
                  Accept or decline friend invitations sent to you.
                </p>
              </div>
            </div>
          </div>

          {incoming.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {incoming.map((request) => {
                const sender = request.profile || {
                  id: request.sender_id,
                  username: "user",
                  full_name: "Dostiyaari User",
                  avatar_url: null,
                  bio: null,
                };

                return (
                  <div
                    key={request.id}
                    className="flex flex-col justify-between bg-[#090e19] border border-slate-800 hover:border-blue-500/40 p-4 rounded-xl transition-all"
                  >
                    <div className="flex flex-col gap-3">
                      <div className="flex items-start gap-3">
                        <Link
                          href={`/profile/${sender.username}`}
                          className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 overflow-hidden flex items-center justify-center shrink-0"
                        >
                          {sender.avatar_url ? (
                            <img
                              src={sender.avatar_url}
                              alt={sender.username}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User size={20} className="text-slate-400" />
                          )}
                        </Link>

                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/profile/${sender.username}`}
                            className="font-semibold text-sm text-white truncate block hover:text-blue-400 transition-colors"
                          >
                            {sender.full_name || "Dostiyaari User"}
                          </Link>
                          <p className="text-xs text-blue-400 truncate">
                            @{sender.username}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                            <Clock size={11} />
                            <span>Sent {formatDate(request.created_at)}</span>
                          </p>
                        </div>
                      </div>

                      {sender.bio && (
                        <p className="text-xs text-slate-400 bg-slate-900/80 border border-slate-800/80 rounded-lg p-2.5 line-clamp-2">
                          {sender.bio}
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 mt-4 pt-3 border-t border-slate-800/80">
                      <form action={acceptFriendRequestAction}>
                        <input
                          type="hidden"
                          name="requestId"
                          value={request.id}
                        />
                        <PendingButton
                          className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:brightness-110 text-white text-xs font-semibold transition-all flex items-center justify-center gap-1.5"
                          pendingLabel="Accepting..."
                        >
                          <Check size={14} />
                          <span>Accept</span>
                        </PendingButton>
                      </form>

                      <form action={rejectFriendRequestAction}>
                        <input
                          type="hidden"
                          name="requestId"
                          value={request.id}
                        />
                        <PendingButton
                          className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-red-600/80 text-slate-300 hover:text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                          pendingLabel="Declining..."
                        >
                          <X size={14} />
                          <span>Decline</span>
                        </PendingButton>
                      </form>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#090e19]/70 border border-slate-800/80 border-dashed rounded-2xl p-10 text-center">
              <div className="w-12 h-12 bg-slate-800/70 rounded-full flex items-center justify-center mx-auto mb-3">
                <Users className="text-slate-500" size={22} />
              </div>
              <h3 className="text-base font-semibold text-white mb-1">
                No incoming requests
              </h3>
              <p className="text-slate-400 text-xs max-w-xs mx-auto">
                When someone sends you a friend request, it will appear here.
              </p>
            </div>
          )}
        </section>

        {/* Outgoing Requests Section */}
        <section className="relative z-10 flex flex-col gap-4 bg-[#111827] border border-slate-800/80 p-5 sm:p-6 rounded-2xl shadow-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-400/25 flex items-center justify-center text-indigo-400">
                <Send size={18} />
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                  <span>Sent Requests</span>
                  {outgoing.length > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
                      {outgoing.length} awaiting
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-400">
                  Friend requests you have sent that are waiting for confirmation.
                </p>
              </div>
            </div>
          </div>

          {outgoing.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {outgoing.map((request) => {
                const receiver = request.profile || {
                  id: request.receiver_id,
                  username: "user",
                  full_name: "Dostiyaari User",
                  avatar_url: null,
                  bio: null,
                };

                return (
                  <div
                    key={request.id}
                    className="flex flex-col justify-between bg-[#090e19] border border-slate-800 p-4 rounded-xl"
                  >
                    <div className="flex items-start gap-3">
                      <Link
                        href={`/profile/${receiver.username}`}
                        className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 overflow-hidden flex items-center justify-center shrink-0"
                      >
                        {receiver.avatar_url ? (
                          <img
                            src={receiver.avatar_url}
                            alt={receiver.username}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User size={20} className="text-slate-400" />
                        )}
                      </Link>

                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/profile/${receiver.username}`}
                          className="font-semibold text-sm text-white truncate block hover:text-blue-400 transition-colors"
                        >
                          {receiver.full_name || "Dostiyaari User"}
                        </Link>
                        <p className="text-xs text-blue-400 truncate">
                          @{receiver.username}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <Clock size={11} />
                          <span>Sent {formatDate(request.created_at)}</span>
                        </p>
                      </div>
                    </div>

                    <form
                      action={cancelFriendRequestAction}
                      className="mt-4 pt-3 border-t border-slate-800/80"
                    >
                      <input
                        type="hidden"
                        name="requestId"
                        value={request.id}
                      />
                      <PendingButton
                        className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-red-600/80 text-slate-300 hover:text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                        pendingLabel="Cancelling..."
                      >
                        <X size={14} />
                        <span>Cancel Request</span>
                      </PendingButton>
                    </form>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-[#090e19]/70 border border-slate-800/80 border-dashed rounded-2xl p-10 text-center">
              <div className="w-12 h-12 bg-slate-800/70 rounded-full flex items-center justify-center mx-auto mb-3">
                <Send className="text-slate-500" size={22} />
              </div>
              <h3 className="text-base font-semibold text-white mb-1">
                No outgoing requests
              </h3>
              <p className="text-slate-400 text-xs max-w-xs mx-auto mb-4">
                Send friend requests from the Discover page to connect with people.
              </p>
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
              >
                <Compass size={14} />
                <span>Discover People</span>
              </Link>
            </div>
          )}
        </section>
      </div>
    </>
  );
}