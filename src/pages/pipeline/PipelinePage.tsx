import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { CalendarClock, CheckCircle2, IndianRupee, Plus, Search, Users, X } from "lucide-react";
import { useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

const STATUSES = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"];
const SOURCES = ["Manual", "Website", "Referral", "Phone", "Social media", "Event"];

type Lead = {
  id: number; company_id: number; title: string; contact_name: string | null;
  phone: string | null; email: string | null; source: string | null; status: string;
  expected_value: number; follow_up_date: string | null; notes: string | null;
  assigned_to: number | null; created_by: number | null; project_id: number | null;
  updated_at: string;
};

const LABEL: Record<string, string> = { New: "New", Contacted: "Contacted", Qualified: "Qualified", Proposal: "Proposal sent", Won: "Converted", Lost: "Closed" };
const TONE: Record<string, string> = { New: "bg-blue-50 text-blue-700", Contacted: "bg-sky-50 text-sky-700", Qualified: "bg-violet-50 text-violet-700", Proposal: "bg-amber-50 text-amber-700", Won: "bg-emerald-50 text-emerald-700", Lost: "bg-slate-100 text-slate-600" };

const input = "w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-3 text-base shadow-sm sm:text-sm focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-600/10 disabled:bg-slate-50 disabled:text-slate-500";
const btn = "rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50";
const primary = "inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50";
const badge = (s: string) => <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${TONE[s]}`}>{LABEL[s]}</span>;
const grow = (el: HTMLTextAreaElement | null) => {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = el.scrollHeight + 2 + "px";
};

const today = () => new Date().toLocaleDateString("en-CA"); // local YYYY-MM-DD
const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN");
const isOpen = (l: Lead) => l.status !== "Won" && l.status !== "Lost";

export default function LeadsPage() {
  const { user, role, companyId, activeWorkspace, employeeId } = useAuthStore() as any;
  const { employees, companies, fetchAllData } = useDataStore() as any;

  const r = String(role || "").toLowerCase();
  const level = r === "admin" ? "admin" : r.includes("head") ? "head" : "employee";
  const scope = activeWorkspace || (level === "admin" ? null : companyId);
  const me = employees.find((e: any) =>
    Number(e.id) === Number(employeeId) ||
    (user?.email && e.email?.toLowerCase() === user.email.toLowerCase()));
  const myId: number | null = me ? Number(me.id) : null;

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState("");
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
    if (level !== "admin" && (!scope || !myId)) { setLoading(false); return; }
    let q = supabase.from("leads").select("*").order("updated_at", { ascending: false }).limit(1000);
    if (scope) q = q.eq("company_id", scope);
    if (level === "employee") q = q.or(`assigned_to.eq.${myId},created_by.eq.${myId}`);
    const { data, error } = await q;
    if (current !== request.current) return; // an older request finished late
    if (error) setError("Could not load leads: " + error.message);
    else setLeads(data as Lead[]);
    setLoading(false);
  }, [level, scope, myId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (editing && !dialog.current?.open) dialog.current?.showModal();
  }, [editing]);

  const nameOf = (id: number | null) =>
    employees.find((e: any) => Number(e.id) === id)?.name ?? "Unassigned";
  const team = (company?: number) => employees.filter((e: any) =>
    Number(e.company_id) === Number(company) ||
    e.company_roles?.some((c: any) => Number(c.company_id) === Number(company)));

  const query = search.trim().toLowerCase();
  const shown = leads.filter(l =>
    (!status || l.status === status) &&
    (!owner || String(l.assigned_to ?? "none") === owner) &&
    [l.title, l.contact_name, l.phone, l.email].some(v => (v || "").toLowerCase().includes(query)));

  const open = leads.filter(isOpen);
  const stats = [
    ["Open leads", open.length],
    ["Follow-ups due", open.filter(l => l.follow_up_date && l.follow_up_date <= today()).length],
    ["Open value", money(open.reduce((s, l) => s + Number(l.expected_value), 0))],
    ["Won", leads.filter(l => l.status === "Won").length],
  ];

  const isNew = editing && !editing.id;
  const saved = leads.find(l => l.id === editing?.id);
  const locked = level !== "admin" && !!saved?.project_id;

  function start(lead?: Lead) {
    setFormError("");
    setConfirm(null);
    setStep(1);
    setEditing(lead ? { ...lead } : {
      title: "", status: "New", source: "Manual", expected_value: 0,
      company_id: scope ? Number(scope) : undefined,
      assigned_to: level === "employee" ? myId : null,
    });
  }
  const close = () => { dialog.current?.close(); setEditing(null); };
  const set = (patch: Partial<Lead>) => setEditing(e => ({ ...e, ...patch }));

  async function run(action: () => PromiseLike<{ data: any; error: any }>) {
    setBusy(true);
    setFormError("");
    try {
      const { data, error } = await action();
      if (error) throw new Error(error.message);
      if (Array.isArray(data) && !data.length)
        throw new Error("Nothing was changed. The lead was edited by someone else, or you lack permission. Close and reload.");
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
    const fail = (message: string, at = 1) => { setStep(at); setFormError(message); };
    if (!f.title?.trim()) return fail("Enter a lead title.");
    if (!f.company_id) return fail("Select a company.");
    if (!f.phone?.trim() && !f.email?.trim()) return fail("Enter a phone number or email.");
    const row = {
      title: f.title.trim(), company_id: f.company_id,
      contact_name: f.contact_name?.trim() || null, phone: f.phone?.trim() || null,
      email: f.email?.trim() || null, source: f.source || null, status: f.status,
      expected_value: Number(f.expected_value) || 0,
      follow_up_date: f.follow_up_date || null, notes: f.notes?.trim() || null,
      assigned_to: f.assigned_to || null, updated_at: new Date().toISOString(),
    };
    void run(() => f.id
      ? supabase.from("leads").update(row).eq("id", f.id).eq("updated_at", f.updated_at!).select()
      : supabase.from("leads").insert({ ...row, created_by: myId }).select());
  }

  const field = (label: string, key: keyof Lead, type = "text") => (
    <label className="grid content-start gap-2 text-sm font-semibold text-slate-700">{label}
      <input className={input} type={type} min={type === "number" ? 0 : undefined}
        value={(editing?.[key] as string | number) ?? ""}
        onChange={e => set({ [key]: e.target.value })} />
    </label>
  );

  if (!user) return null;

  const lab = "grid content-start gap-2 text-sm font-semibold text-slate-700";
  const due = (l: Lead) => isOpen(l) && !!l.follow_up_date && l.follow_up_date <= today();
  const icons = [Users, CalendarClock, IndianRupee, CheckCircle2];
  const names = ["Active leads", "Follow-ups due", "Active value", "Converted"];
  const steps = ["Lead details", "Follow-up and notes"];

  return (
    <section className="mx-auto w-full max-w-7xl space-y-6 p-4 text-slate-800 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 to-white p-5 sm:p-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{level === "employee" ? "My leads" : "Leads"}</h1>
          <p className="mt-1 text-sm text-slate-500">Track every enquiry and turn it into a project.</p>
        </div>
        <button className={`${primary} w-full sm:w-auto`} disabled={!myId && level !== "admin"} onClick={() => start()}><Plus size={18} /> Add lead</button>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {stats.map(([, value], i) => {
          const Icon = icons[i];
          return (
            <div key={names[i]} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <span className="inline-grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-600"><Icon size={20} /></span>
              <p className="mt-3 break-words text-2xl font-bold tabular-nums text-slate-900">{value}</p>
              <p className="text-sm text-slate-500">{names[i]}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="space-y-3 border-b border-slate-100 p-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {["", ...STATUSES].map(s => (
              <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)}
                className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${status === s ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                {s ? LABEL[s] : "All"} {s ? leads.filter(l => l.status === s).length : leads.length}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input className={`${input} !pl-11`} aria-label="Search leads" placeholder="Search name, contact, phone or email" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            {level !== "employee" && (
              <select className={`${input} sm:!w-56`} aria-label="Assignee" value={owner} onChange={e => setOwner(e.target.value)}>
                <option value="">All assignees</option>
                <option value="none">Unassigned</option>
                {(scope ? team(scope) : employees).map((e: any) => <option key={e.id} value={String(e.id)}>{e.name}</option>)}
              </select>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error} <button className="underline" onClick={() => void load()}>Try again</button></p>}
          {!myId && level !== "admin" && <p role="alert" className="text-sm text-red-700">Your login is not linked to an employee record. Ask an admin.</p>}
        </div>

        <ul className="divide-y divide-slate-100">
          {shown.map(l => (
            <li key={l.id}>
              <button onClick={() => start(l)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 p-4 text-left hover:bg-blue-50/50 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-slate-900">{l.title}</span>
                  <span className="block truncate text-sm text-slate-500">{[l.contact_name, l.phone || l.email].filter(Boolean).join(", ")}</span>
                </span>
                <span className="justify-self-end md:order-last">{badge(l.status)}</span>
                <span className="text-sm font-semibold tabular-nums">{money(l.expected_value)}</span>
                <span className={`justify-self-end text-sm md:justify-self-start ${due(l) ? "font-semibold text-red-600" : "text-slate-500"}`}>{l.follow_up_date ? `Follow up ${l.follow_up_date}` : "No follow-up"}</span>
                <span className="truncate text-sm text-slate-500">{nameOf(l.assigned_to)}</span>
              </button>
            </li>
          ))}
        </ul>
        {!shown.length && <p className="p-10 text-center text-sm text-slate-500">{loading ? "Loading leads…" : leads.length ? "No leads match these filters." : "No leads yet. Use Add lead to create one."}</p>}
      </div>

      {editing && (
        <dialog ref={dialog} aria-label="Lead" onCancel={e => { e.preventDefault(); if (!busy) close(); }}
          className="m-auto h-[min(720px,94dvh)] max-h-[94dvh] w-[min(960px,95vw)] max-w-none overflow-hidden rounded-3xl p-0 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-md">
          <form onSubmit={save} noValidate className="flex h-full flex-col md:flex-row">
            <aside className="shrink-0 border-b border-slate-200 bg-slate-50 p-4 md:w-72 md:border-b-0 md:border-r md:p-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">{level === "admin" ? "Admin" : level === "head" ? "Head" : "Employee"} workspace</span>
                  <h2 className="mt-3 text-xl font-bold text-slate-900">{isNew ? "Create new lead" : locked ? "Converted lead" : "Edit lead"}</h2>
                </div>
                <button type="button" aria-label="Close" disabled={busy} onClick={close} className={`${btn} !p-2 md:hidden`}><X size={18} /></button>
              </div>
              <div className="mt-4 flex gap-2 md:mt-8 md:flex-col">
                {steps.map((name, i) => (
                  <button type="button" key={name} onClick={() => setStep(i + 1)}
                    className={`flex flex-1 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold md:flex-none md:px-5 ${step === i + 1 ? "bg-blue-600 text-white shadow" : "text-slate-500"}`}>
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-slate-400/20">{i + 1}</span>{name}
                  </button>
                ))}
              </div>
            </aside>

            <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white">
              <div className="hidden items-center justify-between border-b border-slate-100 px-8 py-5 md:flex">
                <h3 className="text-xl font-bold">{steps[step - 1]}</h3>
                <button type="button" aria-label="Close" disabled={busy} onClick={close} className={`${btn} !p-3`}><X size={18} /></button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">
                <fieldset disabled={busy || locked} className="grid min-w-0 gap-5 sm:grid-cols-2">
                  {step === 1 ? (<>
                    {level === "admin" && (
                      <label className={lab}>Company
                        <select className={input} value={editing.company_id ?? ""} disabled={!!saved?.project_id} onChange={e => set({ company_id: Number(e.target.value), assigned_to: null })}>
                          <option value="">Select company</option>
                          {companies.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </label>
                    )}
                    {field("Lead title", "title")}
                    {field("Contact name", "contact_name")}
                    {field("Phone", "phone", "tel")}
                    {field("Email", "email", "email")}
                    {field("Expected value (₹)", "expected_value", "number")}
                  </>) : (<>
                    <label className={lab}>Stage
                      <select className={input} value={editing.status} disabled={!!saved?.project_id} onChange={e => set({ status: e.target.value })}>
                        {STATUSES.filter(s => s !== "Won" || editing.status === "Won").map(s => <option key={s} value={s}>{LABEL[s]}</option>)}
                      </select>
                    </label>
                    {field("Follow-up date", "follow_up_date", "date")}
                    <label className={lab}>Source
                      <select className={input} value={editing.source ?? ""} onChange={e => set({ source: e.target.value })}>
                        {SOURCES.map(s => <option key={s}>{s}</option>)}
                      </select>
                    </label>
                    {level !== "employee" && (
                      <label className={lab}>Assign to
                        <select className={input} value={editing.assigned_to ?? ""} onChange={e => set({ assigned_to: Number(e.target.value) || null })}>
                          <option value="">Unassigned</option>
                          {team(editing.company_id).map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
                        </select>
                      </label>
                    )}
                    <label className={`${lab} sm:col-span-2`}>Notes
                      <textarea ref={grow} rows={3} className={`${input} resize-none overflow-hidden`} value={editing.notes ?? ""} onChange={e => set({ notes: e.target.value })} />
                    </label>
                  </>)}
                </fieldset>
              </div>

              <footer className="border-t border-slate-100 bg-slate-50 p-4 md:px-8">
                {formError && <p role="alert" className="mb-3 text-sm text-red-700">{formError}</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  {confirm ? (<>
                    <p className="w-full text-sm">{confirm === "delete" ? "Delete this lead permanently?" : "Create a project from the saved lead? Unsaved edits are not included."}</p>
                    <button type="button" className={btn} disabled={busy} onClick={() => setConfirm(null)}>Keep lead</button>
                    <button type="button" className={primary} disabled={busy} onClick={() => void run(() => confirm === "delete"
                      ? supabase.from("leads").delete().eq("id", editing.id!).select()
                      : supabase.rpc("convert_lead", { p_id: editing.id }))}>{confirm === "delete" ? "Delete lead" : "Convert lead"}</button>
                  </>) : (<>
                    {!isNew && level === "admin" && <button type="button" className={`${btn} mr-auto !text-red-600`} disabled={busy} onClick={() => setConfirm("delete")}>Delete</button>}
                    {!isNew && level !== "employee" && !saved?.project_id && <button type="button" className={btn} disabled={busy} onClick={() => setConfirm("convert")}>Convert to project</button>}
                    {isNew && step === 1 && <button key="next" type="button" className={primary} onClick={() => setStep(2)}>Next: follow-up</button>}
                    {!locked && !(isNew && step === 1) && <button key="save" type="submit" className={primary} disabled={busy}>{busy ? "Saving…" : "Save lead"}</button>}
                  </>)}
                </div>
              </footer>
            </div>
          </form>
        </dialog>
      )}
    </section>
  );
}