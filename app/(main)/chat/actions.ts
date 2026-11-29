"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type CreateConversationState = {
  error: string | null;
  conversationId: string | null;
};

export async function createConversation(
  _prevState: CreateConversationState,
  formData: FormData
): Promise<CreateConversationState> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in.", conversationId: null };
  }

  const otherUserId = String(formData.get("otherUserId") ?? "").trim();

  if (!otherUserId) {
    return { error: "Invalid user.", conversationId: null };
  }

  if (otherUserId === user.id) {
    return { error: "You cannot start a conversation with yourself.", conversationId: null };
  }

  const { data: conversationId, error } = await supabase.rpc("create_direct_conversation", {
    p_other_user: otherUserId,
  });

  if (error) {
    if (error.message.includes("not authenticated")) {
      return { error: "You must be signed in.", conversationId: null };
    }
    if (error.message.includes("invalid participant")) {
      return { error: "Invalid participant.", conversationId: null };
    }
    if (error.message.includes("only chat with friends")) {
      return { error: "You can only chat with friends.", conversationId: null };
    }
    if (error.message.includes("block exists")) {
      return { error: "Cannot start conversation: a block exists.", conversationId: null };
    }
    console.error("Create conversation error:", error);
    return { error: "Unable to create conversation. Please try again.", conversationId: null };
  }

  revalidatePath("/chat");
  revalidatePath("/discover");
  revalidatePath("/dashboard");

  return { error: null, conversationId: conversationId as string };
}

export async function startDirectChatAction(formData: FormData): Promise<void> {
  const res = await createConversation({ error: null, conversationId: null }, formData);
  console.log("[chat-diag] startDirectChatAction result:", JSON.stringify(res));
  if (res.conversationId) {
    redirect(`/chat/${res.conversationId}`);
  }
  redirect("/chat");
}

export async function blockUser(blockedId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id === blockedId) return { error: 'Invalid request' };
  const { error } = await supabase.from('user_blocks').insert({ blocker_id: user.id, blocked_id: blockedId });
  if (error && !error.message.toLowerCase().includes('duplicate')) return { error: error.message };
  revalidatePath('/settings'); revalidatePath('/chat');
  return { success: true };
}

export async function unblockUser(blockedId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: 'Not authenticated' };
  const { error } = await supabase.from('user_blocks').delete().eq('blocker_id', user.id).eq('blocked_id', blockedId);
  if (error) return { error: error.message };
  revalidatePath('/settings');
  return { success: true };
}

export async function reportUser(reportedId: string, reason: string, details?: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id === reportedId) return { error: 'Invalid request' };
  const { error } = await supabase.from('user_reports').insert({ reporter_id: user.id, reported_id: reportedId, reason, details: details || null });
  if (error) return { error: error.message };
  return { success: true };
}