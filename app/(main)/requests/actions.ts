"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type RequestActionState = {
  error: string | null;
  success: boolean;
};

export async function acceptFriendRequest(
  _prevState: RequestActionState,
  formData: FormData
): Promise<RequestActionState> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in.", success: false };
  }

  const requestId = String(formData.get("requestId") ?? "").trim();

  if (!requestId) {
    return { error: "Invalid request.", success: false };
  }

  const { error } = await supabase.rpc("accept_friend_request", { p_request_id: requestId });

  if (error) {
    if (error.message.includes("not found")) {
      return { error: "Request not found.", success: false };
    }
    if (error.message.includes("only the receiver may accept")) {
      return { error: "Not authorized.", success: false };
    }
    if (error.message.includes("not pending")) {
      return { error: "This request is no longer pending.", success: false };
    }
    if (error.message.includes("block exists")) {
      return { error: "Cannot accept: a block exists.", success: false };
    }
    console.error("Accept friend request error:", error);
    return { error: "Unable to accept request. Please try again.", success: false };
  }

  revalidatePath("/requests");
  revalidatePath("/discover");
  revalidatePath("/dashboard");

  return { error: null, success: true };
}

export async function rejectFriendRequest(
  _prevState: RequestActionState,
  formData: FormData
): Promise<RequestActionState> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in.", success: false };
  }

  const requestId = String(formData.get("requestId") ?? "").trim();

  if (!requestId) {
    return { error: "Invalid request.", success: false };
  }

  const { error } = await supabase.rpc("reject_friend_request", { p_request_id: requestId });

  if (error) {
    if (error.message.includes("not found")) {
      return { error: "Request not found.", success: false };
    }
    if (error.message.includes("only the receiver may reject")) {
      return { error: "Not authorized.", success: false };
    }
    if (error.message.includes("not pending")) {
      return { error: "This request is no longer pending.", success: false };
    }
    console.error("Reject friend request error:", error);
    return { error: "Unable to reject request. Please try again.", success: false };
  }

  revalidatePath("/requests");
  revalidatePath("/discover");

  return { error: null, success: true };
}

export async function cancelFriendRequest(
  _prevState: RequestActionState,
  formData: FormData
): Promise<RequestActionState> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in.", success: false };
  }

  const requestId = String(formData.get("requestId") ?? "").trim();

  if (!requestId) {
    return { error: "Invalid request.", success: false };
  }

  const { error } = await supabase
    .from("friend_requests")
    .delete()
    .eq("id", requestId)
    .eq("sender_id", user.id)
    .eq("status", "pending");

  if (error) {
    console.error("Cancel friend request error:", error);
    return { error: "Unable to cancel request. Please try again.", success: false };
  }

  revalidatePath("/requests");
  revalidatePath("/discover");

  return { error: null, success: true };
}

// Wrappers for plain form actions (take only FormData)
export async function acceptFriendRequestAction(formData: FormData): Promise<void> {
  await acceptFriendRequest({ error: null, success: false }, formData);
}

export async function rejectFriendRequestAction(formData: FormData): Promise<void> {
  await rejectFriendRequest({ error: null, success: false }, formData);
}

export async function cancelFriendRequestAction(formData: FormData): Promise<void> {
  await cancelFriendRequest({ error: null, success: false }, formData);
}