"use client";

import { useState, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  Ban,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  UserCog,
  UserCheck,
} from "lucide-react";

type AdminProfile = {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: "user" | "admin" | "super_admin";
  is_suspended: boolean;
  suspended_reason: string | null;
  restricted_until: string | null;
  restriction_reason: string | null;
  created_at?: string;
};

type ReportRow = {
  id: string;
  reporter_id: string;
  reported_id: string;
  reason: string;
  details: string | null;
  status: "pending" | "resolved" | "dismissed";
  admin_note: string | null;
  created_at: string;
  reporter?: { username: string | null; full_name: string | null } | null;
  reported?: AdminProfile | null;
};

type Props = {
  currentUserId: string;
  currentRole: "admin" | "super_admin";
  initialReports: ReportRow[];
  initialUsers: AdminProfile[];
};

export function AdminDashboardClient({
  currentUserId,
  currentRole,
  initialReports,
  initialUsers,
}: Props) {
  const supabase = createClient();
  const router = useRouter();

  const [tab, setTab] = useState<"reports" | "users" | "admins">("reports");
  const [reports, setReports] = useState<ReportRow[]>(initialReports);
  const [users, setUsers] = useState<AdminProfile[]>(initialUsers);
  const [search, setSearch] = useState("");
  const [reportFilter, setReportFilter] = useState<"all" | "pending" | "resolved" | "dismissed">("pending");
  const [busyId, setBusyId] = useState<string | null>(null);

  // Action modal state
  const [modalUser, setModalUser] = useState<AdminProfile | null>(null);
  const [modalAction, setModalAction] = useState<"suspend" | "temp_limit">("temp_limit");
  const [limitHours, setLimitHours] = useState(24);
  const [actionReason, setActionReason] = useState("");

  const isSuperAdmin = currentRole === "super_admin";

  const pendingCount = useMemo(
    () => reports.filter((r) => r.status === "pending").length,
    [reports]
  );

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (reportFilter !== "all" && r.status !== reportFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.reason.toLowerCase().includes(q) ||
        (r.details || "").toLowerCase().includes(q) ||
        (r.reported?.username || "").toLowerCase().includes(q) ||
        (r.reported?.full_name || "").toLowerCase().includes(q) ||
        (r.reporter?.username || "").toLowerCase().includes(q)
      );
    });
  }, [reports, reportFilter, search]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (tab === "admins" && u.role === "user") return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        (u.username || "").toLowerCase().includes(q) ||
        (u.full_name || "").toLowerCase().includes(q)
      );
    });
  }, [users, tab, search]);

  const handleReportStatus = async (
    reportId: string,
    status: "resolved" | "dismissed"
  ) => {
    setBusyId(reportId);
    const { error } = await supabase.rpc("admin_review_report", {
      target_report_id: reportId,
      new_status: status,
    });

    setBusyId(null);
    if (error) {
      alert(error.message);
      return;
    }
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status } : r))
    );
    router.refresh();
  };

  const handleModerateSubmit = async () => {
    if (!modalUser) return;
    setBusyId(modalUser.id);
    const { error } = await supabase.rpc("admin_moderate_user", {
      target_user_id: modalUser.id,
      action_type: modalAction,
      reason_text: actionReason.trim() || null,
      limit_hours: limitHours,
    });
    setBusyId(null);

    if (error) {
      alert(error.message);
      return;
    }

    const updatedRestriction =
      modalAction === "temp_limit"
        ? new Date(Date.now() + limitHours * 3600 * 1000).toISOString()
        : modalUser.restricted_until;

    setUsers((prev) =>
      prev.map((u) =>
        u.id === modalUser.id
          ? {
              ...u,
              is_suspended: modalAction === "suspend" ? true : u.is_suspended,
              suspended_reason:
                modalAction === "suspend"
                  ? actionReason.trim() || "Suspended by administrator"
                  : u.suspended_reason,
              restricted_until: updatedRestriction,
              restriction_reason:
                modalAction === "temp_limit"
                  ? actionReason.trim() || "Temporary restriction applied"
                  : u.restriction_reason,
            }
          : u
      )
    );

    setModalUser(null);
    setActionReason("");
    router.refresh();
  };

  const handleClearModeration = async (
    user: AdminProfile,
    actionType: "unsuspend" | "clear_limit"
  ) => {
    setBusyId(user.id);
    const { error } = await supabase.rpc("admin_moderate_user", {
      target_user_id: user.id,
      action_type: actionType,
    });
    setBusyId(null);

    if (error) {
      alert(error.message);
      return;
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === user.id
          ? {
              ...u,
              is_suspended: actionType === "unsuspend" ? false : u.is_suspended,
              suspended_reason: actionType === "unsuspend" ? null : u.suspended_reason,
              restricted_until: actionType === "clear_limit" ? null : u.restricted_until,
              restriction_reason: actionType === "clear_limit" ? null : u.restriction_reason,
            }
          : u
      )
    );
    router.refresh();
  };

  const handleToggleAdmin = async (user: AdminProfile) => {
    const newRole = user.role === "admin" ? "user" : "admin";
    const confirmMsg =
      newRole === "admin"
        ? `Make @${user.username} an Authorised Admin?`
        : `Remove Admin access from @${user.username}?`;
    if (!confirm(confirmMsg)) return;

    setBusyId(user.id);
    const { error } = await supabase.rpc("set_user_admin_role", {
      target_user_id: user.id,
      new_role: newRole,
    });
    setBusyId(null);

    if (error) {
      alert(error.message);
      return;
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, role: newRole } : u))
    );
    router.refresh();
  };

  const isRestrictedActive = (u: AdminProfile) =>
    !!u.restricted_until && new Date(u.restricted_until).getTime() > Date.now();

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center">
            <ShieldCheck className="text-blue-400" size={24} />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-white">Admin Control Panel</h1>
            <p className="text-xs text-slate-400">
              Signed in as{" "}
              <span className="text-blue-400 font-semibold uppercase">
                {currentRole.replace("_", " ")}
              </span>
            </p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setTab("reports")}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 ${
              tab === "reports"
                ? "bg-blue-600 text-white"
                : "bg-slate-800/70 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <ShieldAlert size={16} />
            Reports
            {pendingCount > 0 && (
              <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setTab("users")}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 ${
              tab === "users"
                ? "bg-blue-600 text-white"
                : "bg-slate-800/70 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <UserCog size={16} />
            Users ({users.length})
          </button>
          {isSuperAdmin && (
            <button
              onClick={() => setTab("admins")}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors flex items-center gap-2 ${
                tab === "admins"
                  ? "bg-blue-600 text-white"
                  : "bg-slate-800/70 text-slate-300 hover:bg-slate-800"
              }`}
            >
              <Shield size={16} />
              Manage Admins
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === "reports"
                ? "Search reports by user or reason..."
                : "Search users by name or @username..."
            }
            className="w-full bg-slate-900/80 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        {tab === "reports" && (
          <div className="flex gap-1.5 bg-slate-900/80 border border-slate-800 p-1 rounded-xl">
            {(["pending", "resolved", "dismissed", "all"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setReportFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  reportFilter === st
                    ? "bg-slate-800 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* TAB 1: REPORTS */}
      {tab === "reports" && (
        <div className="space-y-3">
          {filteredReports.length === 0 ? (
            <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-sm">
              No {reportFilter !== "all" ? reportFilter : ""} reports found.
            </div>
          ) : (
            filteredReports.map((report) => {
              const target = report.reported;
              return (
                <div
                  key={report.id}
                  className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase bg-red-500/15 text-red-400 border border-red-500/30">
                        {report.reason}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                          report.status === "pending"
                            ? "bg-amber-500/15 text-amber-400"
                            : report.status === "resolved"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {report.status}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(report.created_at).toLocaleString()}
                      </span>
                    </div>

                    <p className="text-sm text-white">
                      Reported User:{" "}
                      <span className="font-semibold text-blue-400">
                        {target?.full_name || "Unknown"} (@{target?.username || "user"})
                      </span>{" "}
                      <span className="text-slate-500 text-xs">
                        • by @{report.reporter?.username || "user"}
                      </span>
                    </p>

                    {report.details && (
                      <p className="text-sm text-slate-300 bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-2">
                        {report.details}
                      </p>
                    )}
                  </div>

                  {/* Admin Actions on Report */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {target && target.role !== "super_admin" && (
                      <>
                        <button
                          onClick={() => {
                            setModalUser(target);
                            setModalAction("temp_limit");
                            setActionReason(`Report: ${report.reason}`);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Clock size={14} /> Temp Limit
                        </button>
                        <button
                          onClick={() => {
                            setModalUser(target);
                            setModalAction("suspend");
                            setActionReason(`Report: ${report.reason}`);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Ban size={14} /> Suspend
                        </button>
                      </>
                    )}

                    {report.status === "pending" && (
                      <>
                        <button
                          disabled={busyId === report.id}
                          onClick={() => handleReportStatus(report.id, "resolved")}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <CheckCircle2 size={14} /> Verify & Resolve
                        </button>
                        <button
                          disabled={busyId === report.id}
                          onClick={() => handleReportStatus(report.id, "dismissed")}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1"
                        >
                          <XCircle size={14} /> Dismiss
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2 & 3: USERS & MANAGE ADMINS */}
      {(tab === "users" || tab === "admins") && (
        <div className="space-y-3">
          {filteredUsers.map((u) => {
            const restricted = isRestrictedActive(u);
            const canModerate =
              u.id !== currentUserId &&
              u.role !== "super_admin" &&
              (u.role !== "admin" || isSuperAdmin);

            return (
              <div
                key={u.id}
                className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-white truncate">
                      {u.full_name || "Dostiyaari User"}
                    </p>
                    <span className="text-xs text-slate-400">@{u.username}</span>

                    {u.role === "super_admin" && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        SUPER ADMIN
                      </span>
                    )}
                    {u.role === "admin" && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                        ADMIN
                      </span>
                    )}
                    {u.is_suspended && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-red-500/20 text-red-300 border border-red-500/30">
                        SUSPENDED
                      </span>
                    )}
                    {restricted && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        LIMITED UNTIL {new Date(u.restricted_until!).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {u.is_suspended && u.suspended_reason && (
                    <p className="text-xs text-red-400 mt-1">Reason: {u.suspended_reason}</p>
                  )}
                  {restricted && u.restriction_reason && (
                    <p className="text-xs text-amber-400 mt-1">Limit reason: {u.restriction_reason}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {/* Super Admin Only: Make / Remove Admin */}
                  {isSuperAdmin && u.id !== currentUserId && u.role !== "super_admin" && (
                    <button
                      disabled={busyId === u.id}
                      onClick={() => handleToggleAdmin(u)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border ${
                        u.role === "admin"
                          ? "bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700"
                          : "bg-blue-600/20 text-blue-300 border-blue-500/30 hover:bg-blue-600/30"
                      }`}
                    >
                      <UserCheck size={14} />
                      {u.role === "admin" ? "Remove Admin" : "Make Admin"}
                    </button>
                  )}

                  {canModerate && (
                    <>
                      {restricted ? (
                        <button
                          disabled={busyId === u.id}
                          onClick={() => handleClearModeration(u, "clear_limit")}
                          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-semibold"
                        >
                          Remove Limit
                        </button>
                      ) : (
                        <button
                          disabled={busyId === u.id}
                          onClick={() => {
                            setModalUser(u);
                            setModalAction("temp_limit");
                            setActionReason("");
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 text-xs font-semibold flex items-center gap-1"
                        >
                          <Clock size={14} /> Temp Limit
                        </button>
                      )}

                      {u.is_suspended ? (
                        <button
                          disabled={busyId === u.id}
                          onClick={() => handleClearModeration(u, "unsuspend")}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                        >
                          Unsuspend
                        </button>
                      ) : (
                        <button
                          disabled={busyId === u.id}
                          onClick={() => {
                            setModalUser(u);
                            setModalAction("suspend");
                            setActionReason("");
                          }}
                          className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1"
                        >
                          <Ban size={14} /> Suspend
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Action Modal (Suspend / Temp Limit) */}
      {modalUser && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-lg font-bold text-white">
              {modalAction === "suspend"
                ? `Suspend @${modalUser.username}?`
                : `Apply Temporary Limit on @${modalUser.username}`}
            </h3>
            <p className="text-xs text-slate-400">
              {modalAction === "suspend"
                ? "This user will be locked out of Dostiyaari until unsuspended."
                : "This user will be temporarily blocked from sending messages and friend requests."}
            </p>

            {modalAction === "temp_limit" && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">Duration</label>
                <select
                  value={limitHours}
                  onChange={(e) => setLimitHours(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-3 py-2 text-sm"
                >
                  <option value={1}>1 Hour</option>
                  <option value={6}>6 Hours</option>
                  <option value={24}>24 Hours (1 Day)</option>
                  <option value={72}>3 Days</option>
                  <option value={168}>7 Days</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">Reason</label>
              <input
                type="text"
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="e.g., Spamming or policy violation"
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-3 py-2 text-sm"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={handleModerateSubmit}
                disabled={busyId === modalUser.id}
                className={`flex-1 py-2.5 rounded-xl text-sm font-semibold text-white ${
                  modalAction === "suspend"
                    ? "bg-red-600 hover:bg-red-500"
                    : "bg-amber-600 hover:bg-amber-500"
                }`}
              >
                {busyId === modalUser.id ? "Applying..." : "Confirm"}
              </button>
              <button
                onClick={() => setModalUser(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold border border-slate-700 text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}