"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type SendRequestState = {
  error: string | null;
  success: boolean;
};

export async function sendFriendRequest(
  _prevState: SendRequestState,
  formData: FormData
): Promise<SendRequestState> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in to send a friend request.", success: false };
  }

  const receiverId = String(formData.get("receiverId") ?? "").trim();

  if (!receiverId) {
    return { error: "Invalid request. Please try again.", success: false };
  }

  if (receiverId === user.id) {
    return { error: "You cannot send a request to yourself.", success: false };
  }

  const { error } = await supabase.from("friend_requests").insert({
    sender_id: user.id,
    receiver_id: receiverId,
  });

  if (error) {
    if (error.code === "23505") {
      return { error: "A friend request already exists for this user.", success: false };
    }

    if (error.message.includes("already friends")) {
      return { error: "You are already friends with this user.", success: false };
    }

    if (error.message.includes("block exists")) {
      return { error: "A block prevents this request.", success: false };
    }

    console.error("Send friend request error:", error);
    return { error: "Unable to send friend request. Please try again.", success: false };
  }

  revalidatePath("/discover");
  revalidatePath("/requests");

  return { error: null, success: true };
}

// Wrapper for plain form action (takes only FormData)
export async function sendFriendRequestAction(formData: FormData): Promise<void> {
  await sendFriendRequest({ error: null, success: false }, formData);
}