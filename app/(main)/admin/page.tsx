import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "./AdminDashboardClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: me } = await supabase
    .from("profiles")
    .select("id, role, is_suspended")
    .eq("id", user.id)
    .single();

  if (!me || me.is_suspended || (me.role !== "admin" && me.role !== "super_admin")) {
    redirect("/dashboard");
  }

  const [{ data: users }, { data: reports }] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, username, full_name, avatar_url, role, is_suspended, suspended_reason, restricted_until, restriction_reason"
      )
      .order("username", { ascending: true }),
    supabase
      .from("user_reports")
      .select("id, reporter_id, reported_id, reason, details, status, admin_note, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const userMap = new Map((users || []).map((u) => [u.id, u]));

  const hydratedReports = (reports || []).map((r) => ({
    ...r,
    reporter: userMap.get(r.reporter_id) || null,
    reported: userMap.get(r.reported_id) || null,
  }));

  return (
    <AdminDashboardClient
      currentUserId={user.id}
      currentRole={me.role as "admin" | "super_admin"}
      initialReports={hydratedReports}
      initialUsers={users || []}
    />
  );
}