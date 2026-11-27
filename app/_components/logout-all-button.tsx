"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

export function LogoutAllButton() {
  const [loading, setLoading] = useState(false);
  const supabase = createClient();
  const router = useRouter();
  const handle = async () => {
    setLoading(true);
    await supabase.auth.signOut({ scope: "global" });
    router.push("/login");
  };
  return (
    <button onClick={handle} disabled={loading} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-200 text-sm font-semibold hover:bg-slate-800 disabled:opacity-60">
      {loading ? "Signing out..." : "Log out from all devices"}
    </button>
  );
}
