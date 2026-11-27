"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Save, Loader2 } from "lucide-react";

type Prefs = { last_seen_visibility: string; online_visibility: string; read_receipts: boolean };

export function PrivacySettings() {
  const [prefs, setPrefs] = useState<Prefs>({ last_seen_visibility: "everyone", online_visibility: "everyone", read_receipts: true });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase.from("user_privacy_settings").select("*").eq("user_id", user.id).maybeSingle();
      if (data) setPrefs({ last_seen_visibility: data.last_seen_visibility, online_visibility: data.online_visibility, read_receipts: data.read_receipts });
      setLoading(false);
    })();
  }, [supabase]);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error } = await supabase.from("user_privacy_settings").upsert({ user_id: user.id, ...prefs, updated_at: new Date().toISOString() });
    setSaving(false);
    setMsg(error ? error.message : "Saved");
  };

  if (loading) return <p className="text-sm text-slate-500">Loading...</p>;

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm text-slate-300 mb-2">Last seen visibility</label>
        <select value={prefs.last_seen_visibility} onChange={(e) => setPrefs({ ...prefs, last_seen_visibility: e.target.value })} className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-2 px-3">
          <option value="everyone">Everyone</option>
          <option value="friends">Friends</option>
          <option value="nobody">Nobody</option>
        </select>
      </div>
      <div>
        <label className="block text-sm text-slate-300 mb-2">Online status visibility</label>
        <select value={prefs.online_visibility} onChange={(e) => setPrefs({ ...prefs, online_visibility: e.target.value })} className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl py-2 px-3">
          <option value="everyone">Everyone</option>
          <option value="friends">Friends</option>
          <option value="nobody">Nobody</option>
        </select>
      </div>
      <label className="flex items-center gap-3 text-sm text-slate-300">
        <input type="checkbox" checked={prefs.read_receipts} onChange={(e) => setPrefs({ ...prefs, read_receipts: e.target.checked })} />
        Send read receipts
      </label>
      <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-60">
        {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
      </button>
      {msg && <p className="text-sm text-slate-400">{msg}</p>}
    </div>
  );
}
