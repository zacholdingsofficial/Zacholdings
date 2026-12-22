import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowRight,
  CalendarClock,
  ChevronRight,
  LayoutGrid,
  List,
  Lock,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

const STATUSES = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"];
const SOURCES = ["Manual", "Website", "Referral", "Phone", "Social media", "Event"];

type Lead = {
  id: number;
  company_id: number;
  title: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  source: string | null;
  status: string;
  expected_value: number;
  follow_up_date: string | null;
  notes: string | null;
  assigned_to: number | null;
  created_by: number | null;
  project_id: number | null;
  updated_at: string;
};

const LABEL: Record<string, string> = {
  New: "New",
  Contacted: "Contacted",
  Qualified: "Qualified",
  Proposal: "Proposal sent",
  Won: "Converted",
  Lost: "Closed",
};

const TEXT_TONE: Record<string, string> = {
  New: "text-blue-700",
  Contacted: "text-sky-700",
  Qualified: "text-violet-700",
  Proposal: "text-amber-700",
  Won: "text-emerald-700",
  Lost: "text-slate-500",
};

const BAR_TONE: Record<string, string> = {
  New: "bg-blue-600",
  Contacted: "bg-sky-500",
  Qualified: "bg-violet-600",
  Proposal: "bg-amber-500",
  Won: "bg-emerald-600",
  Lost: "bg-slate-300",
};

const DOT_TONE: Record<string, string> = {
  New: "bg-blue-600",
  Contacted: "bg-sky-500",
  Qualified: "bg-violet-600",
  Proposal: "bg-amber-500",
  Won: "bg-emerald-600",
  Lost: "bg-slate-400",
};

const inputCls =
  "w-full min-w-0 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition sm:text-sm focus:border-slate-900 focus:outline-none focus:ring-4 focus:ring-slate-900/5 disabled:bg-slate-50 disabled:text-slate-500";
const btnSecondary =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 disabled:opacity-50";
const btnPrimary =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/30 disabled:opacity-50";
const btnDanger =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-rose-200 bg-white px-4 py-2.5 text-sm font-medium text-rose-700 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/20 disabled:opacity-50";

const grow = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight + 2}px`;
};

const today = () => new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD
const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN");
const isOpen = (l: Lead) => l.status !== "Won" && l.status !== "Lost";
const isDue = (l: Lead) => isOpen(l) && !!l.follow_up_date && l.follow_up_date <= today();

const formatDate = (value: string | null) => {
  if (!value) return "No date";
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const StageLabel = ({ status }: { status: string }) => (
  <span className={`inline-flex items-center gap-2 whitespace-nowrap text-xs font-semibold ${TEXT_TONE[status] ?? "text-slate-600"}`}>
    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_TONE[status] ?? "bg-slate-400"}`} aria-hidden="true" />
    {LABEL[status] ?? status}
  </span>
);

export default function LeadsPage() {
  const { user, role, companyId, activeWorkspace, employeeId } = useAuthStore() as any;
  const { employees, companies, fetchAllData } = useDataStore() as any;

  const r = String(role || "").toLowerCase();
  const level = r === "admin" ? "admin" : r.includes("head") ? "head" : "employee";
  const scope = activeWorkspace || (level === "admin" ? null : companyId);
  const me = employees.find(
    (e: any) =>
      Number(e.id) === Number(employeeId) ||
      (user?.email && e.email?.toLowerCase() === user.email.toLowerCase())
  );
  const myId: number | null = me ? Number(me.id) : null;

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState("");
  const [dueOnly, setDueOnly] = useState(false);
  const [view, setView] = useState<"list" | "board">("list");

  const [editing, setEditing] = useState<Partial<Lead> | null>(null);
  const [formError, setFormError] = useState("");
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"delete" | "convert" | null>(null);

  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);

  const load = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    setError("");
    setLeads([]);
    if (level !== "admin" && (!scope || !myId)) {
      setLoading(false);
      return;
    }
    let q = supabase.from("leads").select("*").order("updated_at", { ascending: false }).limit(1000);
    if (scope) q = q.eq("company_id", scope);
    if (level === "employee") q = q.or(`assigned_to.eq.${myId},created_by.eq.${myId}`);
    const { data, error } = await q;
    if (current !== request.current) return;
    if (error) setError("Could not load leads: " + error.message);
    else setLeads((data as Lead[]) || []);
    setLoading(false);
  }, [level, scope, myId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (editing && !dialog.current?.open) dialog.current?.showModal();
  }, [editing]);

  const nameOf = (id: number | null) =>
    employees.find((e: any) => Number(e.id) === id)?.name ?? "Unassigned";

  const companyNameOf = (id: number | undefined) =>
    companies.find((c: any) => Number(c.id) === Number(id))?.name ?? "";

  const team = (company?: number) =>
    employees.filter(
      (e: any) =>
        Number(e.company_id) === Number(company) ||
        e.company_roles?.some((c: any) => Number(c.company_id) === Number(company))
    );

  const query = search.trim().toLowerCase();
  const shown = useMemo(
    () =>
      leads.filter(
        (l) =>
          (!status || l.status === status) &&
          (!owner || String(l.assigned_to ?? "none") === owner) &&
          (!dueOnly || isDue(l)) &&
          [l.title, l.contact_name, l.phone, l.email].some((v) =>
            (v || "").toLowerCase().includes(query)
          )
      ),
    [leads, status, owner, dueOnly, query]
  );

  const open = useMemo(() => leads.filter(isOpen), [leads]);
  const dueCount = useMemo(() => open.filter(isDue).length, [open]);
  const openValue = useMemo(() => open.reduce((s, l) => s + Number(l.expected_value), 0), [open]);
  const wonCount = useMemo(() => leads.filter((l) => l.status === "Won").length, [leads]);
  const conversionRate = leads.length ? Math.round((wonCount / leads.length) * 100) : 0;

  const stageCounts = useMemo(() => {
    const map: Record<string, number> = {};
    STATUSES.forEach((s) => {
      map[s] = 0;
    });
    leads.forEach((l) => {
      map[l.status] = (map[l.status] || 0) + 1;
    });
    return map;
  }, [leads]);

  const hasFilters = Boolean(status || owner || dueOnly || query);

  const isNew = editing && !editing.id;
  const saved = leads.find((l) => l.id === editing?.id);
  const locked = level !== "admin" && !!saved?.project_id;

  function resetFilters() {
    setStatus("");
    setOwner("");
    setDueOnly(false);
    setSearch("");
  }

  function start(lead?: Lead) {
    setFormError("");
    setConfirm(null);
    setStep(1);
    setEditing(
      lead
        ? { ...lead }
        : {
            title: "",
            status: "New",
            source: "Manual",
            expected_value: 0,
            company_id: scope ? Number(scope) : undefined,
            assigned_to: level === "employee" ? myId : null,
          }
    );
  }

  const close = () => {
    dialog.current?.close();
    setEditing(null);
    setConfirm(null);
  };

  const set = (patch: Partial<Lead>) => setEditing((e) => ({ ...e, ...patch }));

  async function run(action: () => PromiseLike<{ data: any; error: any }>) {
    setBusy(true);
    setFormError("");
    try {
      const { data, error } = await action();
      if (error) throw new Error(error.message);
      if (Array.isArray(data) && !data.length)
        throw new Error(
          "Nothing was changed. The lead was edited by someone else, or you lack permission. Close and reload."
        );
      const converted = confirm === "convert";
      close();
      await load();
      if (converted) void fetchAllData?.();
    } catch (e: any) {
      setFormError(e.message || "Something went wrong. Try again.");
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    const f = editing!;
    if (!f.id && step === 1) return setStep(2);
    const fail = (message: string, at = 1) => {
      setStep(at);
      setFormError(message);
    };
    if (!f.title?.trim()) return fail("Enter a lead title.");
    if (!f.company_id) return fail("Select a company.");
    if (!f.phone?.trim() && !f.email?.trim()) return fail("Enter a phone number or email.");
    const row = {
      title: f.title.trim(),
      company_id: f.company_id,
      contact_name: f.contact_name?.trim() || null,
      phone: f.phone?.trim() || null,
      email: f.email?.trim() || null,
      source: f.source || null,
      status: f.status,
      expected_value: Number(f.expected_value) || 0,
      follow_up_date: f.follow_up_date || null,
      notes: f.notes?.trim() || null,
      assigned_to: f.assigned_to || null,
      updated_at: new Date().toISOString(),
    };
    void run(() =>
      f.id
        ? supabase.from("leads").update(row).eq("id", f.id).eq("updated_at", f.updated_at!).select()
        : supabase.from("leads").insert({ ...row, created_by: myId }).select()
    );
  }

  const labelCls = "grid content-start gap-1.5 text-xs font-semibold text-slate-600";

  const field = (label: string, key: keyof Lead, type = "text", placeholder = "") => (
    <label className={labelCls}>
      {label}
      <input
        className={inputCls}
        type={type}
        placeholder={placeholder}
        min={type === "number" ? 0 : undefined}
        value={(editing?.[key] as string | number) ?? ""}
        onChange={(e) => set({ [key]: e.target.value })}
      />
    </label>
  );

  if (!user) return null;

  const steps = ["Lead details", "Follow-up & notes"];
  const visibleBoardStatuses = status ? [status] : STATUSES;
  const roleLabel =
    level === "admin" ? "Admin workspace" : level === "head" ? "Head workspace" : "Employee workspace";

  return (
    <section className="mx-auto w-full max-w-[1360px] space-y-6 px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <style>{`
        @keyframes lead-drawer-in {
          from { opacity: 0; transform: translateX(24px); }
          to { opacity: 1; transform: translateX(0); }
        }
        dialog[open].lead-drawer {
          animation: lead-drawer-in 200ms cubic-bezier(0.16, 1, 0.3, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          dialog[open].lead-drawer { animation: none; }
        }
      `}</style>

      {/* Architectural Masthead */}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {scope && companyNameOf(Number(scope)) ? companyNameOf(Number(scope)) : roleLabel}
            <span aria-hidden="true"> · </span>
            Pipeline
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            {level === "employee" ? "My leads" : "Leads"}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Track every enquiry and turn qualified deals into projects.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label="View mode"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5"
          >
            <button
              type="button"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition ${
                view === "list"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List size={14} /> List
            </button>
            <button
              type="button"
              aria-pressed={view === "board"}
              onClick={() => setView("board")}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition ${
                view === "board"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid size={14} /> Board
            </button>
          </div>

          <button
            type="button"
            className={`${btnPrimary} flex-1 sm:flex-none`}
            disabled={!myId && level !== "admin"}
            onClick={() => start()}
          >
            <Plus size={16} /> Add lead
          </button>
        </div>
      </header>

      {/* Hairline Ledger KPI Strip + Interactive Stage Bar */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="grid grid-cols-2 divide-y divide-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="p-5 sm:px-6">
            <p className="text-xs font-medium text-slate-500">Active leads</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-slate-900 sm:text-3xl">
              {open.length}
            </p>
            <p className="mt-1 text-xs tabular-nums text-slate-500">{leads.length} total recorded</p>
          </div>

          <div className="p-5 sm:px-6">
            <p className="text-xs font-medium text-slate-500">Follow-ups due</p>
            <p
              className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl ${
                dueCount > 0 ? "text-rose-700" : "text-slate-900"
              }`}
            >
              {dueCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {dueCount > 0 ? "Due today or overdue" : "All caught up"}
            </p>
          </div>

          <div className="p-5 sm:px-6">
            <p className="text-xs font-medium text-slate-500">Active value</p>
            <p className="mt-2 break-words text-2xl font-semibold tracking-tight tabular-nums text-slate-900 sm:text-3xl">
              {money(openValue)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Across open stages</p>
          </div>

          <div className="p-5 sm:px-6">
            <p className="text-xs font-medium text-slate-500">Converted</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-slate-900 sm:text-3xl">
              {wonCount}
            </p>
            <p className="mt-1 text-xs tabular-nums text-slate-500">
              {conversionRate}% conversion rate
            </p>
          </div>
        </div>

        {/* Proportion bar: click any stage segment to filter */}
        <div
          className="flex h-1.5 w-full bg-slate-100"
          role="group"
          aria-label="Pipeline stage distribution"
        >
          {leads.length > 0 &&
            STATUSES.map((s) => {
              const count = stageCounts[s];
              if (!count) return null;
              const pct = (count / leads.length) * 100;
              const active = !status || status === s;
              return (
                <button
                  key={s}
                  type="button"
                  title={`${LABEL[s]}: ${count}`}
                  aria-label={`Filter by ${LABEL[s]} (${count})`}
                  onClick={() => setStatus(status === s ? "" : s)}
                  style={{ width: `${pct}%` }}
                  className={`h-full transition-opacity ${BAR_TONE[s]} ${
                    active ? "opacity-100" : "opacity-25 hover:opacity-60"
                  }`}
                />
              );
            })}
        </div>
      </div>

      {/* Main Workspace */}
      <div className="space-y-4">
        {/* Underline Stage Tabs + Search Controls */}
        <div className="border-b border-slate-200">
          <div className="flex gap-6 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {["", ...STATUSES].map((s) => {
              const count = s ? stageCounts[s] : leads.length;
              const active = status === s;
              return (
                <button
                  key={s || "all"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatus(s)}
                  className={`relative inline-flex items-center gap-2 whitespace-nowrap shrink-0 pb-3 text-sm font-medium transition ${
                    active ? "text-slate-900" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <span>{s ? LABEL[s] : "All"}</span>
                  <span className="text-xs tabular-nums text-slate-400">{count}</span>
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-slate-900"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              className={`${inputCls} !pl-10`}
              aria-label="Search leads"
              placeholder="Search lead, contact, phone, or email"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            {level !== "employee" && (
              <select
                className={`${inputCls} flex-1 sm:!w-48 sm:flex-none`}
                aria-label="Assignee"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
              >
                <option value="">All assignees</option>
                <option value="none">Unassigned</option>
                {(scope ? team(scope) : employees).map((e: any) => (
                  <option key={e.id} value={String(e.id)}>
                    {e.name}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              aria-pressed={dueOnly}
              onClick={() => setDueOnly((v) => !v)}
              className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border px-3.5 py-2.5 text-sm font-medium transition ${
                dueOnly
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <CalendarClock size={15} />
              Due only
            </button>

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw size={14} /> Reset
              </button>
            )}
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span>{error}</span>
            <button
              type="button"
              className="font-semibold underline underline-offset-2"
              onClick={() => void load()}
            >
              Try again
            </button>
          </div>
        )}
        {!myId && level !== "admin" && (
          <p
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            Your login is not linked to an employee record. Ask an admin.
          </p>
        )}

        {/* Loading Skeleton */}
        {loading ? (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="grid gap-3 px-5 py-4 sm:grid-cols-[2.2fr_1fr_1fr_1fr_1fr]">
                <div className="space-y-2">
                  <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-32 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="hidden h-4 w-20 animate-pulse rounded bg-slate-100 sm:block" />
                <div className="hidden h-4 w-24 animate-pulse rounded bg-slate-100 sm:ml-auto sm:block" />
                <div className="hidden h-4 w-20 animate-pulse rounded bg-slate-100 sm:block" />
                <div className="hidden h-4 w-24 animate-pulse rounded bg-slate-100 sm:block" />
              </div>
            ))}
          </div>
        ) : shown.length === 0 ? (
          /* Empty State */
          <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <p className="text-base font-semibold text-slate-900">
              {leads.length ? "No leads match your filters" : "No leads yet"}
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500">
              {leads.length
                ? "Try clearing your search or switching back to all stages."
                : "Capture your first enquiry to start tracking follow-ups and pipeline value."}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              {leads.length > 0 ? (
                <button type="button" className={btnSecondary} onClick={resetFilters}>
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  className={btnPrimary}
                  disabled={!myId && level !== "admin"}
                  onClick={() => start()}
                >
                  <Plus size={16} /> Add lead
                </button>
              )}
            </div>
          </div>
        ) : view === "list" ? (
          /* Executive Ledger Table View */
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="hidden grid-cols-[minmax(0,2.2fr)_140px_130px_130px_minmax(0,1fr)_20px] items-center gap-4 border-b border-slate-200 bg-slate-50/70 px-5 py-3 text-xs font-medium text-slate-500 md:grid">
              <span>Lead & contact</span>
              <span>Stage</span>
              <span className="text-right">Expected value</span>
              <span>Follow-up</span>
              <span>Owner</span>
              <span aria-hidden="true" />
            </div>

            <ul className="divide-y divide-slate-100">
              {shown.map((l) => {
                const overdue = isDue(l);
                const meta = [l.contact_name, l.phone || l.email].filter(Boolean).join(" · ");
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => start(l)}
                      className="group grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 px-5 py-4 text-left transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none md:grid-cols-[minmax(0,2.2fr)_140px_130px_130px_minmax(0,1fr)_20px]"
                    >
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {l.title}
                          </span>
                          {l.project_id && (
                            <Lock
                              size={12}
                              aria-label="Converted to project"
                              className="shrink-0 text-emerald-600"
                            />
                          )}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">
                          {meta || "No contact info"}
                          {l.source ? ` · ${l.source}` : ""}
                        </span>
                      </span>

                      <span className="justify-self-end md:justify-self-start">
                        <StageLabel status={l.status} />
                      </span>

                      <span className="text-sm font-semibold tabular-nums text-slate-900 md:text-right">
                        {money(l.expected_value)}
                      </span>

                      <span
                        className={`justify-self-end text-xs tabular-nums md:justify-self-start ${
                          overdue ? "font-semibold text-rose-700" : "text-slate-500"
                        }`}
                      >
                        {l.follow_up_date
                          ? `${overdue ? "Due " : ""}${formatDate(l.follow_up_date)}`
                          : "—"}
                      </span>

                      <span className="col-span-2 truncate text-xs text-slate-500 md:col-span-1">
                        <span className="md:hidden">Owner: </span>
                        {nameOf(l.assigned_to)}
                      </span>

                      <ChevronRight
                        size={16}
                        aria-hidden="true"
                        className="hidden text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-600 md:block"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          /* Pipeline Board View */
          <div className="flex gap-4 overflow-x-auto pb-3 snap-x snap-mandatory">
            {visibleBoardStatuses.map((stage) => {
              const items = shown.filter((l) => l.status === stage);
              const stageSum = items.reduce((sum, l) => sum + Number(l.expected_value), 0);
              return (
                <div
                  key={stage}
                  className="flex w-[290px] shrink-0 snap-start flex-col rounded-xl border border-slate-200 bg-slate-50/70"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
                    <div>
                      <StageLabel status={stage} />
                      <p className="mt-1 text-xs font-medium tabular-nums text-slate-500">
                        {money(stageSum)}
                      </p>
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-slate-400">
                      {items.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-2.5 p-3">
                    {items.length === 0 ? (
                      <p className="px-2 py-6 text-center text-xs text-slate-400">No leads</p>
                    ) : (
                      items.map((l) => {
                        const overdue = isDue(l);
                        return (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => start(l)}
                            className="w-full rounded-lg border border-slate-200 bg-white p-3.5 text-left transition hover:border-slate-300 hover:bg-slate-50/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
                                {l.title}
                              </p>
                              {l.project_id && (
                                <Lock
                                  size={12}
                                  aria-label="Converted"
                                  className="mt-0.5 shrink-0 text-emerald-600"
                                />
                              )}
                            </div>
                            <p className="mt-1 truncate text-xs text-slate-500">
                              {l.contact_name || l.phone || l.email || "No contact"}
                            </p>
                            <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                              <span className="font-semibold tabular-nums text-slate-900">
                                {money(l.expected_value)}
                              </span>
                              <span
                                className={`tabular-nums ${
                                  overdue ? "font-semibold text-rose-700" : "text-slate-500"
                                }`}
                              >
                                {formatDate(l.follow_up_date)}
                              </span>
                            </div>
                            <p className="mt-1.5 truncate text-[11px] text-slate-400">
                              {nameOf(l.assigned_to)}
                            </p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right-Docked Slide-Over Editor Drawer */}
      {editing && (
        <dialog
          ref={dialog}
          aria-label="Lead editor"
          onClick={(e) => {
            if (e.target === dialog.current && !busy) close();
          }}
          onCancel={(e) => {
            e.preventDefault();
            if (!busy) close();
          }}
          className="lead-drawer m-0 ml-auto h-dvh max-h-dvh w-full max-w-[540px] overflow-hidden border-l border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/35 backdrop:backdrop-blur-[2px]"
        >
          <form onSubmit={save} noValidate className="flex h-full flex-col">
            {/* Drawer Header */}
            <header className="shrink-0 border-b border-slate-200 px-6 pb-0 pt-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-500">{roleLabel}</p>
                  <h2 className="mt-1 truncate text-xl font-semibold tracking-tight text-slate-900">
                    {isNew ? "New lead" : locked ? "Converted lead" : "Edit lead"}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  disabled={busy}
                  onClick={close}
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="mt-5 flex gap-6">
                {steps.map((name, i) => {
                  const active = step === i + 1;
                  return (
                    <button
                      type="button"
                      key={name}
                      onClick={() => setStep(i + 1)}
                      className={`relative whitespace-nowrap pb-3 text-xs font-semibold transition ${
                        active ? "text-slate-900" : "text-slate-400 hover:text-slate-700"
                      }`}
                    >
                      {i + 1}. {name}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-[2px] bg-slate-900"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </header>

            {/* Drawer Body */}
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
              {locked && (
                <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  <Lock size={14} className="shrink-0" />
                  <span>This lead has been converted to a project and is read-only.</span>
                </div>
              )}

              <fieldset disabled={busy || locked} className="grid min-w-0 gap-5 sm:grid-cols-2">
                {step === 1 ? (
                  <>
                    {level === "admin" && (
                      <label className={`${labelCls} sm:col-span-2`}>
                        Company
                        <select
                          className={inputCls}
                          value={editing.company_id ?? ""}
                          disabled={!!saved?.project_id}
                          onChange={(e) =>
                            set({ company_id: Number(e.target.value), assigned_to: null })
                          }
                        >
                          <option value="">Select company</option>
                          {companies.map((c: any) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="sm:col-span-2">
                      {field("Lead title", "title", "text", "e.g., Commercial fit-out enquiry")}
                    </div>
                    {field("Contact name", "contact_name", "text", "Full name")}
                    {field("Expected value (₹)", "expected_value", "number", "0")}
                    {field("Phone", "phone", "tel", "+91")}
                    {field("Email", "email", "email", "name@company.com")}
                  </>
                ) : (
                  <>
                    <label className={labelCls}>
                      Stage
                      <select
                        className={inputCls}
                        value={editing.status}
                        disabled={!!saved?.project_id}
                        onChange={(e) => set({ status: e.target.value })}
                      >
                        {STATUSES.filter((s) => s !== "Won" || editing.status === "Won").map(
                          (s) => (
                            <option key={s} value={s}>
                              {LABEL[s]}
                            </option>
                          )
                        )}
                      </select>
                    </label>
                    {field("Follow-up date", "follow_up_date", "date")}
                    <label className={labelCls}>
                      Source
                      <select
                        className={inputCls}
                        value={editing.source ?? ""}
                        onChange={(e) => set({ source: e.target.value })}
                      >
                        {SOURCES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    {level !== "employee" && (
                      <label className={labelCls}>
                        Assign to
                        <select
                          className={inputCls}
                          value={editing.assigned_to ?? ""}
                          onChange={(e) => set({ assigned_to: Number(e.target.value) || null })}
                        >
                          <option value="">Unassigned</option>
                          {team(editing.company_id).map((e: any) => (
                            <option key={e.id} value={e.id}>
                              {e.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className={`${labelCls} sm:col-span-2`}>
                      Notes
                      <textarea
                        ref={grow}
                        rows={4}
                        placeholder="Key requirements, next steps, or call summary..."
                        className={`${inputCls} resize-none overflow-hidden`}
                        value={editing.notes ?? ""}
                        onChange={(e) => {
                          set({ notes: e.target.value });
                          grow(e.target);
                        }}
                      />
                    </label>
                  </>
                )}
              </fieldset>
            </div>

            {/* Drawer Footer */}
            <footer className="shrink-0 border-t border-slate-200 bg-slate-50/80 px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {formError && (
                <p role="alert" className="mb-3 text-xs font-medium text-rose-700">
                  {formError}
                </p>
              )}

              {confirm ? (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-slate-700">
                    {confirm === "delete"
                      ? "Delete this lead permanently? This action cannot be undone."
                      : "Create a project from the saved lead? Unsaved edits will not be included."}
                  </p>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      className={btnSecondary}
                      disabled={busy}
                      onClick={() => setConfirm(null)}
                    >
                      Keep lead
                    </button>
                    <button
                      type="button"
                      className={confirm === "delete" ? btnDanger : btnPrimary}
                      disabled={busy}
                      onClick={() =>
                        void run(() =>
                          confirm === "delete"
                            ? supabase.from("leads").delete().eq("id", editing.id!).select()
                            : supabase.rpc("convert_lead", { p_id: editing.id })
                        )
                      }
                    >
                      {busy
                        ? "Working…"
                        : confirm === "delete"
                        ? "Delete lead"
                        : "Convert lead"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {!isNew && level === "admin" && (
                    <button
                      type="button"
                      className={`${btnDanger} mr-auto`}
                      disabled={busy}
                      onClick={() => setConfirm("delete")}
                    >
                      Delete
                    </button>
                  )}
                  {!isNew && level !== "employee" && !saved?.project_id && (
                    <button
                      type="button"
                      className={btnSecondary}
                      disabled={busy}
                      onClick={() => setConfirm("convert")}
                    >
                      Convert to project
                    </button>
                  )}
                  {isNew && step === 1 && (
                    <button
                      key="next"
                      type="button"
                      className={btnPrimary}
                      onClick={() => setStep(2)}
                    >
                      Next: Follow-up <ArrowRight size={15} />
                    </button>
                  )}
                  {!locked && !(isNew && step === 1) && (
                    <button
                      key="save"
                      type="submit"
                      className={btnPrimary}
                      disabled={busy}
                    >
                      {busy ? "Saving…" : "Save lead"}
                    </button>
                  )}
                </div>
              )}
            </footer>
          </form>
        </dialog>
      )}
    </section>
  );
}