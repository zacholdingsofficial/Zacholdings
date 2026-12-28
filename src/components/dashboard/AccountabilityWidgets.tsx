import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileSignature,
  ListTodo,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import { getRoleLabel, useAuthStore } from "../../store/authStore";
import { supabase } from "../../supabase";

type SlaLeadRow = {
  id: number;
  company_id: number;
  company_name: string;
  contact_name: string;
  status: string;
  assigned_to: number | null;
  owner_name: string;
  expected_value: number;
  follow_up_date: string | null;
  created_at: string;
  computed_sla: "red_24h" | "yellow_12h" | "normal" | string;
};

type TaskBottleneckRow = {
  id: number;
  title: string;
  company_id: number | null;
  company_name: string | null;
  bucket: string | null;
  status: string;
  deadline: string | null;
  assignee_id: number | null;
  assignee_name: string;
  bottleneck_type: "pending_review" | "overdue" | string;
};

type BlockedStaffRow = {
  employee_id: number;
  name: string;
  access_level: string;
  template_id: number;
  template_title: string;
  template_version: number;
};

type AccountabilitySummary = {
  sla_leads: SlaLeadRow[];
  task_bottlenecks: TaskBottleneckRow[];
  revenue_snapshot: {
    pipeline_value: number;
    confirmed_project_value: number;
    pending_balance_due: number;
  };
  agreement_compliance: {
    pending_client_agreements: number;
    blocked_staff: BlockedStaffRow[];
  };
  generated_at: string;
};

const money = (value?: number | null) =>
  "₹" + Number(value || 0).toLocaleString("en-IN");

const formatShortDate = (value?: string | null) => {
  if (!value) return "—";
  const d = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const formatAgeHours = (iso?: string) => {
  if (!iso) return "";
  const hrs = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 3600000)
  );
  if (hrs < 24) return `${hrs}h`;
  return `${Math.floor(hrs / 24)}d ${hrs % 24}h`;
};

export default function AccountabilityWidgets() {
  const navigate = useNavigate();
  const { role, activeWorkspace, permissions } = useAuthStore();

  const isAdmin = role === "admin";
  const isHead = role === "head";
  const isEligible = isAdmin || isHead;
  const showRevenue = isAdmin || Boolean(permissions?.canViewFinancials);

  const [data, setData] = useState<AccountabilitySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchSummary = useCallback(
    async (isBackground = false) => {
      if (!isEligible) {
        setLoading(false);
        return;
      }

      if (isBackground) setRefreshing(true);
      else setLoading(true);
      setError("");

      try {
        const { data: rpcData, error: rpcError } = await supabase.rpc(
          "get_executive_accountability_summary"
        );
        if (rpcError) throw rpcError;
        setData(rpcData as AccountabilitySummary);
      } catch (err: any) {
        setError(
          err.message || "Could not load executive accountability metrics."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isEligible]
  );

  useEffect(() => {
    void fetchSummary(false);
  }, [fetchSummary, activeWorkspace]);

  useEffect(() => {
    const onSync = () => void fetchSummary(true);
    window.addEventListener("zac-data-sync", onSync);
    return () => window.removeEventListener("zac-data-sync", onSync);
  }, [fetchSummary]);

  if (!isEligible) return null;

  const workspaceFilterId =
    isAdmin && activeWorkspace ? Number(activeWorkspace) : null;

  const slaLeads = (data?.sla_leads || []).filter((item) =>
    workspaceFilterId ? Number(item.company_id) === workspaceFilterId : true
  );
  const redSlaCount = slaLeads.filter((l) => l.computed_sla === "red_24h").length;

  const taskBottlenecks = (data?.task_bottlenecks || []).filter((item) =>
    workspaceFilterId ? Number(item.company_id) === workspaceFilterId : true
  );
  const pendingReviewCount = taskBottlenecks.filter(
    (t) => t.bottleneck_type === "pending_review"
  ).length;
  const overdueTaskCount = taskBottlenecks.filter(
    (t) => t.bottleneck_type === "overdue"
  ).length;

  const revenue = data?.revenue_snapshot || {
    pipeline_value: 0,
    confirmed_project_value: 0,
    pending_balance_due: 0,
  };

  const compliance = data?.agreement_compliance || {
    pending_client_agreements: 0,
    blocked_staff: [],
  };

  return (
    <section
      aria-label="Executive Accountability"
      className="space-y-5 text-[#0f172a]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
            EXECUTIVE ACCOUNTABILITY
          </span>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[#0f172a]">
            Control Center.
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {data?.generated_at && (
            <span className="hidden text-xs font-medium tabular-nums text-slate-400 sm:inline">
              Updated{" "}
              {new Date(data.generated_at).toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          <button
            type="button"
            disabled={loading || refreshing}
            onClick={() => void fetchSummary(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={13}
              className={refreshing ? "animate-spin" : ""}
              aria-hidden="true"
            />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void fetchSummary(true)}
            className="underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : (
        <>
          {/* WIDGET 1: REVENUE SNAPSHOT */}
          {showRevenue && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Active Pipeline
                  </span>
                  <TrendingUp size={15} className="text-[#2563eb]" />
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                  {money(revenue.pipeline_value)}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  Open leads across authorized companies
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Confirmed Projects
                  </span>
                  <CheckCircle2 size={15} className="text-emerald-600" />
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                  {money(revenue.confirmed_project_value)}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  Active non-archived contract value
                </p>
              </div>

              <div
                className={`rounded-2xl border p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
                  revenue.pending_balance_due > 0
                    ? "border-amber-200 bg-amber-50/40"
                    : "border-slate-200/90 bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Pending Balance Due
                  </span>
                  <Clock
                    size={15}
                    className={
                      revenue.pending_balance_due > 0
                        ? "text-amber-600"
                        : "text-slate-400"
                    }
                  />
                </div>
                <p className="mt-2.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                  {money(revenue.pending_balance_due)}
                </p>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  Uncollected receivable balance
                </p>
              </div>
            </div>
          )}

          {/* WIDGETS 2, 3 & 4 */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {/* WIDGET 2: SLA RED-FLAG FEED */}
            <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2">
                  <ShieldAlert size={16} className="text-rose-600" />
                  <h3 className="text-sm font-bold text-[#0f172a]">
                    SLA Red-Flag Feed
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      redSlaCount > 0
                        ? "border border-rose-200 bg-rose-50 text-rose-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {slaLeads.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate("/pipeline")}
                    aria-label="Open Lead Pipeline"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-[#142352]"
                  >
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>

              <div className="max-h-80 flex-1 divide-y divide-slate-100 overflow-y-auto">
                {slaLeads.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                    <CheckCircle2 size={20} className="text-emerald-600" />
                    <p className="mt-2 text-xs font-semibold text-slate-700">
                      All active leads within SLA
                    </p>
                  </div>
                ) : (
                  slaLeads.slice(0, 8).map((lead) => {
                    const isRed = lead.computed_sla === "red_24h";
                    return (
                      <button
                        key={lead.id}
                        type="button"
                        onClick={() => navigate("/pipeline")}
                        className="flex w-full items-start justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-[#f8fafc]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#0f172a]">
                            {lead.contact_name}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {lead.company_name} · {lead.owner_name}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              isRed
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                          >
                            {isRed ? "24h+" : "12h+"}
                          </span>
                          <p className="mt-1 text-[10px] font-medium tabular-nums text-slate-400">
                            {formatAgeHours(lead.created_at)}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* WIDGET 3: TASK BOTTLENECKS */}
            <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2">
                  <ListTodo size={16} className="text-[#1f2f7a]" />
                  <h3 className="text-sm font-bold text-[#0f172a]">
                    Task Bottlenecks
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      overdueTaskCount > 0
                        ? "border border-rose-200 bg-rose-50 text-rose-700"
                        : "bg-[#eff5ff] text-[#1d4ed8]"
                    }`}
                  >
                    {taskBottlenecks.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate("/tasks")}
                    aria-label="Open Tasks"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-[#142352]"
                  >
                    <ArrowUpRight size={14} />
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 border-b border-slate-100 bg-[#f8fafc] px-5 py-2 text-[11px] font-semibold text-slate-500">
                <span>
                  Pending Review{" "}
                  <strong className="tabular-nums text-[#0f172a]">
                    {pendingReviewCount}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Overdue{" "}
                  <strong className="tabular-nums text-rose-700">
                    {overdueTaskCount}
                  </strong>
                </span>
              </div>

              <div className="max-h-72 flex-1 divide-y divide-slate-100 overflow-y-auto">
                {taskBottlenecks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                    <CheckCircle2 size={20} className="text-emerald-600" />
                    <p className="mt-2 text-xs font-semibold text-slate-700">
                      No overdue or review-blocked tasks
                    </p>
                  </div>
                ) : (
                  taskBottlenecks.slice(0, 8).map((task) => {
                    const isReview = task.bottleneck_type === "pending_review";
                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={() => navigate("/tasks")}
                        className="flex w-full items-start justify-between gap-3 px-5 py-3.5 text-left transition hover:bg-[#f8fafc]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-[#0f172a]">
                            {task.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {[task.company_name, task.assignee_name]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              isReview
                                ? "border-amber-200 bg-amber-50 text-amber-800"
                                : "border-rose-200 bg-rose-50 text-rose-700"
                            }`}
                          >
                            {isReview ? "Review" : "Overdue"}
                          </span>
                          <p className="mt-1 text-[10px] font-medium tabular-nums text-slate-400">
                            {formatShortDate(task.deadline)}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* WIDGET 4: AGREEMENT COMPLIANCE */}
            <div className="flex flex-col rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div className="flex items-center gap-2">
                  <FileSignature size={16} className="text-[#142352]" />
                  <h3 className="text-sm font-bold text-[#0f172a]">
                    Agreement Compliance
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/agreements")}
                  aria-label="Open Agreements"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-[#142352]"
                >
                  <ArrowUpRight size={14} />
                </button>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 bg-[#f8fafc] px-5 py-2.5 text-xs">
                <span className="font-semibold text-slate-600">
                  Pending Client / RADIX NDAs
                </span>
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-[#0f172a]">
                  {compliance.pending_client_agreements}
                </span>
              </div>

              <div className="max-h-72 flex-1 divide-y divide-slate-100 overflow-y-auto">
                {compliance.blocked_staff.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-5 py-10 text-center">
                    <CheckCircle2 size={20} className="text-emerald-600" />
                    <p className="mt-2 text-xs font-semibold text-slate-700">
                      All active staff & partners signed
                    </p>
                  </div>
                ) : (
                  compliance.blocked_staff.slice(0, 8).map((row) => (
                    <div
                      key={`${row.employee_id}-${row.template_id}`}
                      className="flex items-start justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-[#0f172a]">
                          {row.name}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {getRoleLabel(row.access_level as any)} ·{" "}
                          {row.template_title}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                        Gate v{row.template_version}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}