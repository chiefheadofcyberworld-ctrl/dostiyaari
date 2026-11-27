"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export async function logout(): Promise<void> {
  const supabase = await createClient();

  // Secure server-side sign out: clears the Supabase auth cookies.
  await supabase.auth.signOut();

  redirect("/login");
}