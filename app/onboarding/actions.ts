
"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export type OnboardingState = {
  error: string | null;
};

function calculateAge(dob: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    return null;
  }

  const [year, month, day] = dob.split("-").map(Number);

  const birthDate = new Date(Date.UTC(year, month - 1, day));

  // Reject invalid calendar dates
  if (
    birthDate.getUTCFullYear() !== year ||
    birthDate.getUTCMonth() !== month - 1 ||
    birthDate.getUTCDate() !== day
  ) {
    return null;
  }

  const today = new Date();

  let age = today.getUTCFullYear() - year;

  const currentMonth = today.getUTCMonth() + 1;
  const currentDay = today.getUTCDate();

  if (
    currentMonth < month ||
    (currentMonth === month && currentDay < day)
  ) {
    age--;
  }

  return age;
}

export async function createProfile(
  _prevState: OnboardingState,
  formData: FormData
): Promise<OnboardingState> {
  const supabase = await createClient();

  // 1. Verify authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  // 2. Require verified email
  if (!user.email_confirmed_at) {
    return {
      error: "Please verify your email before completing your profile.",
    };
  }

  // 3. Read form data
  const fullName = String(formData.get("fullName") ?? "")
    .trim()
    .replace(/\s+/g, " ");

  const username = String(formData.get("username") ?? "")
    .trim()
    .toLowerCase();

  const dob = String(formData.get("dob") ?? "").trim();

  // 4. Required fields
  if (!fullName || !username || !dob) {
    return {
      error: "Please fill in all required fields.",
    };
  }

  // 5. Full name validation
  if (fullName.length < 2 || fullName.length > 80) {
    return {
      error: "Full name must be between 2 and 80 characters.",
    };
  }

  // 6. Username validation
  if (username.length < 3 || username.length > 20) {
    return {
      error: "Username must be between 3 and 20 characters.",
    };
  }

  if (!/^[a-z0-9_]+$/.test(username)) {
    return {
      error: "Username can contain only lowercase letters, numbers and underscores.",
    };
  }

  // 7. Date of birth and 18+ validation
  const age = calculateAge(dob);

  if (age === null || age < 0) {
    return {
      error: "Please enter a valid date of birth.",
    };
  }

  if (age < 18) {
    return {
      error: "Dostiyaari is available only to users aged 18 or above.",
    };
  }

  // 8. Save profile
  const { error: profileError } = await supabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        full_name: fullName,
        username,
        dob,
      },
      {
        onConflict: "id",
      }
    );

  if (profileError) {
    if (profileError.code === "23505") {
      return {
        error: "This username is already taken. Please choose another.",
      };
    }

    console.error("Profile creation error:", profileError);

    return {
      error: "Unable to save your profile. Please try again.",
    };
  }

  // 9. Redirect after successful profile creation
  redirect("/dashboard");
}
