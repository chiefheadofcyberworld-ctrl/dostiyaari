import { createClient } from "@/lib/supabase/server";
import { RealtimeRefresh } from "@/app/_components/realtime-refresh";

export const dynamic = "force-dynamic";
export const revalidate = 0;
import { Users, Compass, CheckCircle, XCircle, User, Loader2 } from "lucide-react";
import { acceptFriendRequestAction, cancelFriendRequestAction } from "./actions";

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
  } | null;
};

async function fetchRequests(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  const [{ data: incomingRows, error: incomingError }, { data: outgoingRows, error: outgoingError }] = await Promise.all([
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
  console.log("[requests-diag] incoming count:", (incomingRows || []).length, "outgoing count:", (outgoingRows || []).length);
  console.log("[requests-diag] expected pending present incoming:", (incomingRows || []).some((r: { id: string }) => r.id === "c27c5b73-87b1-41c5-9500-0df6f9946834"), "outgoing:", (outgoingRows || []).some((r: { id: string }) => r.id === "c27c5b73-87b1-41c5-9500-0df6f9946834"));
  const incomingIds = (incomingRows || []).map((r: { sender_id: string }) => r.sender_id);
  const outgoingIds = (outgoingRows || []).map((r: { receiver_id: string }) => r.receiver_id);
  const allIds = Array.from(new Set([...incomingIds, ...outgoingIds]));

  let profileMap: Record<string, { id: string; username: string; full_name: string; avatar_url: string | null }> = {};
  if (allIds.length) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .in("id", allIds);
    (profiles || []).forEach((p: { id: string; username: string; full_name: string; avatar_url: string | null }) => {
      profileMap[p.id] = p;
    });
  }

  const incoming = (incomingRows || []).map((r: { id: string; created_at: string; sender_id: string; receiver_id: string }) => ({
    id: r.id,
    created_at: r.created_at,
    sender_id: r.sender_id,
    receiver_id: r.receiver_id,
    profile: profileMap[r.sender_id] || null,
  }));

  const outgoing = (outgoingRows || []).map((r: { id: string; created_at: string; sender_id: string; receiver_id: string }) => ({
    id: r.id,
    created_at: r.created_at,
    sender_id: r.sender_id,
    receiver_id: r.receiver_id,
    profile: profileMap[r.receiver_id] || null,
  }));

  return { incoming, outgoing };
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function RequestCard({
  request,
  action,
  isLoading,
  icon,
  buttonText,
  buttonClass,
}: {
  request: RequestWithProfile;
  action: (formData: FormData) => Promise<void>;
  isLoading: boolean;
  icon: React.ReactNode;
  buttonText: string;
  buttonClass: string;
}) {
  const otherUser = request.profile || {
    id: request.sender_id,
    username: "user",
    full_name: "Dostiyaari User",
    avatar_url: null,
  };

  return (
    <form action={action} className="bg-slate-900/60 border border-slate-800/60 p-5 rounded-2xl flex items-center gap-4 transition-colors">
      <input type="hidden" name="requestId" value={request.id} />
      {/* Avatar */}
      <div className="w-14 h-14 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden shrink-0 border border-slate-700">
        {otherUser.avatar_url ? (
          <img src={otherUser.avatar_url} alt={otherUser.username} className="w-full h-full object-cover" />
        ) : (
          <User size={24} className="text-slate-400" />
        )}
      </div>

      {/* User Info */}
      <div className="flex-1 min-w-0">
        <h3 className="font-semibold text-white truncate">{otherUser.full_name || "Dostiyaari User"}</h3>
        <p className="text-sm text-blue-400 truncate">@{otherUser.username}</p>
        <p className="text-xs text-slate-500 mt-1">{formatDate(request.created_at)}</p>
      </div>

      {/* Action */}
      <div className="flex items-center gap-2 shrink-0">
        {isLoading ? (
          <Loader2 size={18} className="text-slate-400 animate-spin" />
        ) : (
          <button
            type="submit"
            className={buttonClass}
            disabled={isLoading}
          >
            {icon}
            <span className="font-medium">{buttonText}</span>
          </button>
        )}
      </div>
    </form>
  );
}

function EmptyState({ icon: Icon, title, description }: { icon: React.ComponentType<{ size?: number; className?: string }>; title: string; description: string }) {
  return (
    <div className="bg-slate-900/40 border border-slate-800/60 border-dashed rounded-3xl p-12 text-center">
      <div className="w-16 h-16 bg-slate-800/50 rounded-full flex items-center justify-center mx-auto mb-4">
        <Icon className="text-slate-500" size={32} />
      </div>
      <h3 className="text-xl font-semibold text-white mb-2">{title}</h3>
      <p className="text-slate-400">{description}</p>
    </div>
  );
}

export default async function RequestsPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  console.log("[requests-diag] auth user id:", user?.id ?? null);

  if (!user) return null;

  const { incoming, outgoing } = await fetchRequests(supabase, user.id);

  return (
    <>
      <RealtimeRefresh userId={user.id} />
      <div className="max-w-4xl mx-auto mt-4 space-y-8">
      <div className="bg-slate-900/60 border border-slate-800/60 rounded-3xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-white">Friend Requests</h1>
        </div>

        {/* Incoming Requests */}
        <section className="mb-10">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Users className="text-purple-400" size={20} />
            Incoming Requests
            {incoming.length > 0 && (
              <span className="bg-purple-500/10 text-purple-400 text-xs font-medium px-2 py-0.5 rounded-full">
                {incoming.length}
              </span>
            )}
          </h2>

          {incoming.length > 0 ? (
            <div className="space-y-3">
            {incoming.map((request) =>
              request.profile ? (
                <RequestCard
                  key={request.id}
                  request={request}
                  action={acceptFriendRequestAction}
                  isLoading={false}
                  icon={<CheckCircle size={16} />}
                  buttonText="Accept"
                  buttonClass="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg text-sm transition-colors flex items-center gap-2"
                />
              ) : null
            )}
            </div>
          ) : (
            <EmptyState
              icon={Users}
              title="No incoming requests"
              description="When someone sends you a friend request, it will appear here."
            />
          )}
        </section>

        {/* Outgoing Requests */}
        <section>
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Users className="text-blue-400" size={20} />
            Outgoing Requests
            {outgoing.length > 0 && (
              <span className="bg-blue-500/10 text-blue-400 text-xs font-medium px-2 py-0.5 rounded-full">
                {outgoing.length}
              </span>
            )}
          </h2>

          {outgoing.length > 0 ? (
            <div className="space-y-3">
            {outgoing.map((request) =>
              request.profile ? (
                <RequestCard
                  key={request.id}
                  request={request}
                  action={cancelFriendRequestAction}
                  isLoading={false}
                  icon={<XCircle size={16} />}
                  buttonText="Cancel"
                  buttonClass="bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-lg text-sm transition-colors flex items-center gap-2"
                />
              ) : null
            )}
            </div>
          ) : (
            <EmptyState
              icon={Users}
              title="No outgoing requests"
              description="Send friend requests from the Discover page to connect with people."
            />
          )}
        </section>

        {incoming.length === 0 && outgoing.length === 0 && (
          <div className="mt-8 pt-8 border-t border-slate-800/50">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-700/70 bg-slate-900/70 px-4 py-2 text-sm text-slate-300">
              <Compass size={16} />
              <a href="/discover" className="text-blue-400 hover:text-blue-300 underline underline-offset-2">
                Discover people
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
    </>
  );
}