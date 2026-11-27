"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type UpdateProfileState = {
  error: string | null;
  success: boolean;
};

export async function updateProfile(
  _prevState: UpdateProfileState,
  formData: FormData
): Promise<UpdateProfileState> {
  const supabase = await createClient();

  // 1. Verify the authenticated user (never trust a client-supplied id).
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { error: "You must be signed in to update your profile.", success: false };
  }

  // 2. Read and normalize inputs.
  const fullName = String(formData.get("fullName") ?? "")
    .trim()
    .replace(/\s+/g, " ");

  const username = String(formData.get("username") ?? "")
    .trim()
    .toLowerCase();

  const bio = String(formData.get("bio") ?? "").trim();

  // 3. Server-side validation.
  if (fullName.length < 2 || fullName.length > 80) {
    return {
      error: "Full name must be between 2 and 80 characters.",
      success: false,
    };
  }

  if (username.length < 3 || username.length > 20) {
    return {
      error: "Username must be between 3 and 20 characters.",
      success: false,
    };
  }

  if (!/^[a-z0-9_]+$/.test(username)) {
    return {
      error: "Username can contain only lowercase letters, numbers and underscores.",
      success: false,
    };
  }

  if (bio.length > 160) {
    return {
      error: "Bio must be 160 characters or fewer.",
      success: false,
    };
  }

  // 4. Update only the current user's row.
  const { error: updateError } = await supabase
    .from("profiles")
    .update({
      full_name: fullName,
      username,
      bio: bio || null,
    })
    .eq("id", user.id);

  if (updateError) {
    // 23505 = unique_violation (username already taken).
    if (updateError.code === "23505") {
      return {
        error: "This username is already taken. Please choose another.",
        success: false,
      };
    }

    console.error("Profile update error:", updateError);
    return {
      error: "Unable to update your profile. Please try again.",
      success: false,
    };
  }

  // 5. Refresh server components that read the profile (sidebar, etc.).
  revalidatePath("/profile");
  revalidatePath("/dashboard");
  revalidatePath("/discover");

  return { error: null, success: true };
}