"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Loader2, Mail } from "lucide-react";

export function ChangeEmailForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const supabase = createClient();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMsg(null);
    const { error } = await supabase.auth.updateUser({ email });
    setLoading(false);
    setMsg(error ? error.message : "Confirmation email sent to new address.");
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-3 px-4" placeholder="New email" />
      <button disabled={loading} className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-60">
        {loading ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />} Update email
      </button>
      {msg && <p className="text-sm text-slate-400">{msg}</p>}
    </form>
  );
}
