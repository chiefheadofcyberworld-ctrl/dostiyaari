import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);

  const code = searchParams.get("code");
  const requestedNext = searchParams.get("next");

  if (code) {
    const supabase = await createClient();

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      if (requestedNext?.startsWith("/") && !requestedNext.startsWith("//")) {
        return NextResponse.redirect(new URL(requestedNext, origin));
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("username")
          .eq("id", user.id)
          .maybeSingle();

        const destination = profile?.username ? "/dashboard" : "/onboarding";
        return NextResponse.redirect(new URL(destination, origin));
      }

      return NextResponse.redirect(new URL("/onboarding", origin));
    }
  }

  return NextResponse.redirect(
    new URL("/login?error=Could%20not%20authenticate%20user", origin)
  );
}