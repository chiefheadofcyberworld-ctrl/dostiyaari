"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type FriendActionState = { error: string | null; success: boolean };

export async function removeFriend(
  _prevState: FriendActionState,
  formData: FormData
): Promise<FriendActionState> {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "You must be signed in.", success: false };

  const otherId = String(formData.get("otherId") ?? "").trim();
  if (!otherId) return { error: "Invalid user.", success: false };

  const { error } = await supabase.rpc("remove_friend", { p_other_user: otherId });
  if (error) {
    console.error("Remove friend error:", error);
    return { error: "Unable to remove friend. Please try again.", success: false };
  }

  revalidatePath("/discover");
  revalidatePath("/requests");
  revalidatePath("/friends");
  revalidatePath("/chat");
  return { error: null, success: true };
}

export async function removeFriendAction(formData: FormData): Promise<void> {
  await removeFriend({ error: null, success: false }, formData);
}
