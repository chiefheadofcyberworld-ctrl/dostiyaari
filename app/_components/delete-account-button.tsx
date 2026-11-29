"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export function DeleteAccountButton() {
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const supabase = createClient();
  const router = useRouter();

  const handleDelete = async () => {
    setLoading(true);
    setMsg(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoading(false);
      return;
    }

    const { error } = await supabase.rpc("delete_own_account");

    if (error) {
      setMsg(error.message);
      setLoading(false);
      return;
    }

    await supabase.auth.signOut();
    setLoading(false);
    router.push("/login");
    router.refresh();
  };

  return (
    <>
      <button
        onClick={() => setConfirm(true)}
        className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-sm font-semibold"
      >
        Delete account
      </button>
      {confirm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-sm w-full">
            <h3 className="text-white font-semibold mb-2">Delete account permanently?</h3>
            <p className="text-slate-400 text-sm mb-5">
              This action is irreversible. Your profile data will be removed.
            </p>
            {msg && <p className="text-red-400 text-sm mb-3">{msg}</p>}
            <div className="flex gap-3">
              <button
                onClick={handleDelete}
                disabled={loading}
                className="flex-1 bg-red-600 hover:bg-red-500 text-white py-2 rounded-xl text-sm font-semibold disabled:opacity-60"
              >
                {loading ? "Deleting..." : "Delete"}
              </button>
              <button
                onClick={() => setConfirm(false)}
                disabled={loading}
                className="flex-1 border border-slate-700 text-slate-200 py-2 rounded-xl text-sm font-semibold disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}