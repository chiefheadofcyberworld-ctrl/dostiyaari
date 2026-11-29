import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ConversationView } from "./ConversationView";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type ConversationPageProps = {
  params: Promise<{ conversationId: string }>;
};

async function getConversationData(
  supabase: Awaited<ReturnType<typeof createClient>>,
  conversationId: string,
  userId: string
) {
  // First check if user is a member of this conversation
  const { data: membership } = await supabase
    .from("conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!membership) {
    return { conversation: null, otherUser: null };
  }

  // Get the other member's user_id
  const { data: otherMember } = await supabase
    .from("conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId)
    .neq("user_id", userId)
    .maybeSingle();

  if (!otherMember) {
    return { conversation: null, otherUser: null };
  }

  // Fetch other user's profile and conversation details in parallel
  const [{ data: otherUser }, { data: conversation }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .eq("id", otherMember.user_id)
      .maybeSingle(),
    supabase
      .from("conversations")
      .select("id, created_at, updated_at")
      .eq("id", conversationId)
      .maybeSingle(),
  ]);

  return {
    conversation,
    otherUser,
  };
}

export default async function ConversationPage({ params }: ConversationPageProps) {
  const supabase = await createClient();
  const { conversationId } = await params;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { conversation, otherUser } = await getConversationData(supabase, conversationId, user.id);

  if (!conversation || !otherUser) {
    redirect("/chat");
  }

  return <ConversationView conversationId={conversationId} currentUserId={user.id} otherUser={otherUser} />;
}