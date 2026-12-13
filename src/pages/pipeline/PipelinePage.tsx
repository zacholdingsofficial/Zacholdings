import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { AnimatePresence, animate, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, ArrowRight, Check, ChevronRight, ExternalLink, FolderKanban, LoaderCircle,
  Pencil, Plus, Search, SlidersHorizontal, Trash2, X,
} from "lucide-react";
import "@fontsource-variable/geist";
import { useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";

/* ================================================================== */
/*  Data layer (formerly pipelineData.ts)                              */
/* ================================================================== */

const facets = {
  company: "Company",
  track: "Track",
  assignee: "Assignee",
  status: "Status",
  source: "Source",
} as const;

type Facet = keyof typeof facets;
const facetKeys = Object.keys(facets) as Facet[];

type Task = { id: string; title: string; status: string; notes: string };
type CustomField = { id: string; name: string; value: string };

type PipelineItem = Record<Facet, string> & {
  id: string;
  type: "lead" | "project";
  title: string;
  companyId?: string;
  assigneeId?: string;
  externalRef: string;
  sourceUrl: string;
  notes: string;
  fields: CustomField[];
  tasks: Task[];
  convertedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function newLead(): PipelineItem {
  return {
    id: crypto.randomUUID(), type: "lead", title: "", company: "", track: "",
    assignee: "", status: "", source: "Manual", externalRef: "", sourceUrl: "",
    notes: "", fields: [], tasks: [], convertedAt: null, createdAt: "", updatedAt: "",
  };
}

function normalize(item: PipelineItem): PipelineItem {
  return {
    ...item,
    title: item.title.trim(),
    company: item.company.trim(),
    track: item.track.trim(),
    assignee: item.assignee.trim(),
    status: item.status.trim(),
    source: item.source.trim(),
    externalRef: item.externalRef.trim(),
    sourceUrl: item.sourceUrl.trim(),
    notes: item.notes.trim(),
    tasks: item.tasks.map(task => ({
      ...task, title: task.title.trim(), status: task.status.trim(), notes: task.notes.trim(),
    })),
    fields: item.fields.map(field => ({
      ...field, name: field.name.trim(), value: field.value.trim(),
    })),
  };
}

function validate(item: PipelineItem) {
  if (!item.title) return "Enter a title.";
  if (item.tasks.some(task => !task.title)) return "Enter a title for each subtask.";
  if (item.fields.some(field => !field.name)) return "Enter a name for each custom field.";
  if (new Set(item.fields.map(field => field.name.toLowerCase())).size !== item.fields.length) {
    return "Use a different name for each custom field.";
  }
  if (item.sourceUrl) {
    try {
      if (!["http:", "https:"].includes(new URL(item.sourceUrl).protocol)) throw new Error();
    } catch {
      return "Enter a source URL beginning with https:// or http://.";
    }
  }
  return "";
}

function options(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function readPipeline(key: string): PipelineItem[] {
  const stored = localStorage.getItem(key);
  if (stored === null) return [];
  const rows: unknown = JSON.parse(stored);
  if (!Array.isArray(rows)) throw new Error("Invalid pipeline storage");
  return rows as PipelineItem[];
}

function savePipeline(key: string, draft: PipelineItem | null, original: PipelineItem | null) {
  const rows = readPipeline(key);
  const current = original && rows.find(row => row.id === original.id);
  if (original && JSON.stringify(current) !== JSON.stringify(original)) {
    throw new Error("This record changed in another tab. Reopen it to see the latest version.");
  }
  let next = rows.filter(row => row.id !== original?.id);
  if (draft) {
    const now = new Date().toISOString();
    next = [{
      ...draft,
      updatedAt: now,
      createdAt: original?.createdAt || now,
      convertedAt: draft.type === "project" ? original?.convertedAt || now : null,
    }, ...next];
  }
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}

function writePipeline(key: string, draft: PipelineItem | null, original: PipelineItem | null) {
  const save = () => savePipeline(key, draft, original);
  return navigator.locks ? navigator.locks.request(key, save) : Promise.resolve().then(save);
}

/* ================================================================== */
/*  Types, tokens and small components                                 */
/* ================================================================== */

const viewLabels = { all: "All records", lead: "Leads", project: "Projects" } as const;
type View = keyof typeof viewLabels;
type Group = "" | "type" | Facet;
type Editor = { original: PipelineItem | null; baseline: PipelineItem; draft: PipelineItem };
type DirectoryEntry = { id: string; name: string; companyIds?: string[] };
type Employee = {
  id: number | string;
  name?: string;
  company_id?: number | string | null;
  company_roles?: { company_id: number | string | null }[] | null;
};

const emptyFilters: Record<Facet, string> = {
  company: "", track: "", assignee: "", status: "", source: "",
};

const ring = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
const fieldCls = "w-full min-h-11 min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:bg-slate-50 disabled:text-slate-400 max-sm:text-base";
const gradientBtn = `inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-900 px-5 hover:bg-indigo-800 text-[13px] font-bold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${ring}`;
const outlineBtn = `inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 ${ring}`;
const dangerBtn = `inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-rose-200 bg-white px-4 text-[13px] font-bold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60 ${ring}`;
const iconBtn = `inline-grid size-11 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:text-slate-900 disabled:opacity-50 ${ring}`;

const typePill = {
  lead: "border-amber-100 bg-amber-50 text-amber-700",
  project: "border-emerald-100 bg-emerald-50 text-emerald-700",
} as const;

const statusTone = (status?: string) => {
  const value = (status || "").toLowerCase();
  if (value === "completed") return "border-emerald-100 bg-emerald-50 text-emerald-700";
  if (value === "pending" || value === "in progress") return "border-amber-100 bg-amber-50 text-amber-700";
  return "border-indigo-100 bg-indigo-50 text-indigo-700";
};

const dateOf = (value: string) => {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime())
    ? date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—";
};
const timeOf = (value: string) => { const time = Date.parse(value); return Number.isFinite(time) ? time : 0; };
const safeUrl = (value: string) => {
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : null; }
  catch { return null; }
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 content-start gap-1.5">
      <span className="text-[12px] font-semibold text-slate-600">{label}</span>
      {children}
    </label>
  );
}

/** Counts from the previous value (0 on first render) up to `value`. */
function CountUp({ value, duration = 1.6 }: { value: number; duration?: number }) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);
  useEffect(() => {
    if (reduce) { setDisplay(value); from.current = value; return; }
    const controls = animate(from.current, value, {
      duration,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: latest => { from.current = latest; setDisplay(Math.round(latest)); },
    });
    return () => controls.stop();
  }, [value, duration, reduce]);
  return <>{display.toLocaleString()}</>;
}

const photoOf = (e: any): string | null =>
  [e?.avatar_url, e?.photo_url, e?.profile_image, e?.profile_image_url, e?.profile_photo, e?.profile_pic, e?.image_url, e?.image, e?.photo, e?.avatar, e?.picture]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0) ?? null;

/** Employee photo with initial fallback (also used when the image fails to load). */
function MemberAvatar({ person, name, size = 28 }: { person?: any; name: string; size?: number }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = photoOf(person);
  const box = { height: size, width: size };
  return typeof src === "string" && src && failedSrc !== src ? (
    <img src={src} alt="" onError={() => setFailedSrc(src)} style={box} className="shrink-0 rounded-full border border-blue-100 object-cover" />
  ) : (
    <span style={box} className="grid shrink-0 place-items-center rounded-full border border-blue-100 bg-blue-50 text-[11px] font-bold text-blue-700">
      {(name || "?").trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** Centered dialog: spring-in, click outside or Escape to close, keeps clear of the mobile bottom nav. */
function Dialog({ open, onClose, labelledBy, children }: { open: boolean; onClose: () => void; labelledBy: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); closeRef.current(); return; }
      if (event.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])',
      )].filter(element => !element.matches(":disabled") && element.getClientRects().length > 0);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const inside = panel.current.contains(active);
      if (event.shiftKey && (active === first || !inside)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (active === last || !inside)) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={reduce ? { duration: 0 } : undefined} onClick={() => closeRef.current()}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm max-sm:px-4 max-sm:pt-20 max-sm:pb-[110px] sm:p-6"
        >
          <motion.div
            ref={panel} role="dialog" aria-modal="true" aria-labelledby={labelledBy}
            initial={reduce ? false : { opacity: 0, scale: 0.96, y: 16 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 16 }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 380, damping: 30 }}
            onClick={event => event.stopPropagation()}
            className="flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:h-auto sm:max-h-[88svh]"
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function directoryOptions(entries: DirectoryEntry[], id: string | undefined, name: string) {
  const matchingName = entries.filter(entry => entry.name === name);
  const selected = id || (matchingName.length === 1 ? matchingName[0].id : "");
  const previous = Boolean(selected || name) && !entries.some(entry => entry.id === selected);
  return { value: previous ? selected || "previous" : selected, previous };
}

/* ================================================================== */
/*  Pipeline                                                           */
/* ================================================================== */

function Pipeline({ storageKey }: { storageKey: string }) {
  const { activeWorkspace, companyId, role } = useAuthStore();
  const { companies, employees, projects, tasks, isLoading } = useDataStore();
  const reduce = useReducedMotion();
  const overviewRef = useRef<HTMLElement>(null);
  const directoryRef = useRef<HTMLDivElement>(null);
  const workspace = activeWorkspace || (role !== "admin" ? companyId : null);
  const globalDirectory = role === "admin" && workspace == null;

  const companyOptions: DirectoryEntry[] = companies
    .filter(company => company.id != null && company.name &&
      (globalDirectory || String(company.id) === String(workspace)))
    .map(company => ({ id: String(company.id), name: company.name }))
    .sort((a: DirectoryEntry, b: DirectoryEntry) => a.name.localeCompare(b.name));

  const people: DirectoryEntry[] = (employees as Employee[])
    .filter(employee => employee.id != null && employee.name)
    .map(employee => ({
      id: String(employee.id),
      name: employee.name!,
      companyIds: [employee.company_id, ...(employee.company_roles ?? []).map(link => link.company_id)]
        .filter(id => id != null).map(String),
    }))
    .filter(employee => globalDirectory || employee.companyIds.includes(String(workspace)))
    .sort((a, b) => a.name.localeCompare(b.name));

  const [records, setRecords] = useState<PipelineItem[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [view, setView] = useState<View>("all");
  const [filters, setFilters] = useState(emptyFilters);
  const [group, setGroup] = useState<Group>("");
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetail, setMobileDetail] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirmation, setConfirmation] = useState<"discard" | "delete" | null>(null);
  const [notice, setNotice] = useState("");
  const [activityIndex, setActivityIndex] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const titleInput = useRef<HTMLInputElement>(null);
  const keepEditing = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);

  const original = editor?.original ?? null;
  const draft = editor?.draft;
  const clean = draft && normalize(draft);
  const dirty = Boolean(clean && editor && JSON.stringify(clean) !== JSON.stringify(normalize(editor.baseline)));
  const validation = clean ? validate(clean) : "";
  const editorOpen = Boolean(editor);
  const selectedCompany = draft && directoryOptions(companyOptions, draft.companyId, draft.company);
  const selectablePeople = people.filter(person =>
    !selectedCompany?.value || selectedCompany.previous || person.companyIds?.includes(selectedCompany.value),
  );

  function fieldValue(record: PipelineItem, key: Facet) {
    if (key === "company") return companyOptions.find(company => company.id === record.companyId)?.name || record.company;
    if (key === "assignee") return people.find(person => person.id === record.assigneeId)?.name || record.assignee;
    return record[key];
  }

  const optionSets = {
    company: options([...companyOptions.map(company => company.name), ...records.map(record => fieldValue(record, "company"))]),
    assignee: options([...people.map(person => person.name), ...records.map(record => fieldValue(record, "assignee"))]),
    track: options(records.map(record => record.track)),
    status: options([...projects.map(project => project.status), ...records.map(record => record.status)]),
    source: options(records.map(record => record.source)),
  };
  const taskStatuses = options([
    ...tasks.map(task => task.status),
    ...records.flatMap(record => record.tasks.map(task => task.status)),
  ]);
  const query = search.trim().toLowerCase();
  const visible = records.filter(record => (
    (view === "all" || record.type === view) &&
    facetKeys.every(key => !filters[key] || fieldValue(record, key) === filters[key]) &&
    (!query || [record.title, record.notes, record.externalRef, ...facetKeys.map(key => fieldValue(record, key))]
      .some(value => value.toLowerCase().includes(query)))
  ));

  const groups = new Map<string | null, PipelineItem[]>();
  for (const record of visible) {
    const key = group === "type" ? viewLabels[record.type] : group ? fieldValue(record, group) || null : "";
    const items = groups.get(key) ?? [];
    items.push(record);
    groups.set(key, items);
  }

  const leadCount = records.filter(record => record.type === "lead").length;
  const projectCount = records.length - leadCount;
  const subtaskTotal = records.reduce((sum, record) => sum + record.tasks.length, 0);
  const counts: Record<View, number> = { all: records.length, lead: leadCount, project: projectCount };
  const activeFilterCount = facetKeys.filter(key => filters[key]).length + (group ? 1 : 0);
  const filtersActive = Boolean(query) || view !== "all" || Boolean(group) || facetKeys.some(key => filters[key]);

  const detail = visible.find(record => record.id === selectedId) ?? visible[0] ?? null;
  const detailPerson = detail
    ? (employees as any[]).find(employee => String(employee.id) === detail.assigneeId || (!detail.assigneeId && detail.assignee && employee.name === detail.assignee))
    : null;
  const detailAge = detail?.createdAt && Number.isFinite(Date.parse(detail.createdAt)) ? Math.max(0, Math.floor((Date.now() - Date.parse(detail.createdAt)) / 86400000)) : 0;
  const detailInvalid = detail ? validate(normalize(detail)) : "";

  useEffect(() => {
    function refresh() {
      try {
        setRecords(readPipeline(storageKey));
        setLoadState("ready");
      } catch {
        setLoadState("error");
      }
    }
    const timer = window.setTimeout(refresh, 0);
    function onStorage(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) refresh();
    }
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", onStorage);
    };
  }, [storageKey, loadAttempt]);

  useEffect(() => {
    if (editorOpen) {
      const frame = requestAnimationFrame(() => titleInput.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [editorOpen]);

  useEffect(() => {
    if (confirmation) keepEditing.current?.focus();
  }, [confirmation]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function open(record?: PipelineItem) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setConfirmation(null);
    setError("");
    setNotice("");
    const baseline = record ?? {
      ...newLead(),
      ...(workspace && companyOptions.length === 1 ? {
        companyId: companyOptions[0].id, company: companyOptions[0].name,
      } : {}),
    };
    setEditor({ original: record ?? null, baseline, draft: baseline });
  }

  function close() {
    setEditor(null);
    setConfirmation(null);
    setError("");
    requestAnimationFrame(() => {
      if (opener.current?.isConnected) opener.current.focus();
      else addButton.current?.focus();
    });
  }

  function requestClose() {
    if (saving) return;
    if (dirty) setConfirmation("discard");
    else close();
  }

  function update(patch: Partial<PipelineItem>) {
    setError("");
    setEditor(previous => previous && { ...previous, draft: { ...previous.draft, ...patch } });
  }

  async function commit(next: PipelineItem | null, message: string, base: PipelineItem | null = original) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      setRecords(await writePipeline(storageKey, next, base));
      setNotice(message);
      if (next) setSelectedId(next.id);
      setView(current => next && current !== "all" && current !== next.type ? "all" : current);
      if (editorOpen) close();
    } catch (failure) {
      const text = failure instanceof Error && failure.message.startsWith("This record changed")
        ? failure.message
        : "Could not write to this browser. Verify storage is available and try again.";
      setError(text);
      setConfirmation(null);
    } finally {
      setSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (clean && dirty && !validation && !confirmation) {
      void commit(clean, original ? "Changes saved" : "Lead added");
    }
  }

  function clearFilters() {
    setSearch(""); setView("all"); setFilters(emptyFilters); setGroup(""); setMobileDetail(false);
  }

  const leadPct = records.length ? (leadCount / records.length) * 100 : 0;
  const allCompleted = records.reduce((sum, record) => sum + record.tasks.filter(task => task.status.trim().toLowerCase() === "completed").length, 0);
  const allCompletion = subtaskTotal ? Math.round(allCompleted / subtaskTotal * 100) : 0;
  const assignedRecords = records.filter(record => Boolean(record.assigneeId || record.assignee)).length;
  const completed = detail?.tasks.filter(task => task.status.trim().toLowerCase() === "completed").length ?? 0;
  const completion = detail?.tasks.length ? Math.round(completed / detail.tasks.length * 100) : 0;
  const activity = [...records].filter(record => timeOf(record.updatedAt || record.createdAt) > 0)
    .sort((a, b) => timeOf(b.updatedAt || b.createdAt) - timeOf(a.updatedAt || a.createdAt)).slice(0, 5);
  const activeActivityIndex = activity.length ? activityIndex % activity.length : 0;
  const recent = activity[activeActivityIndex];
  const scopedTeam = people.filter(person => !detail?.companyId || person.companyIds?.includes(detail.companyId)).slice(0, 4);
  const chooseView = (next: View) => { setView(next); setMobileDetail(false); };
  const jumpToSection = (target: HTMLElement | null) => {
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  const jumpToDirectory = (next?: View) => {
    if (next) chooseView(next);
    jumpToSection(directoryRef.current);
  };
  const openFromOverview = (record: PipelineItem) => {
    // A direct link to a real record must not be blocked by an old filter.
    clearFilters();
    setSelectedId(record.id);
    setMobileDetail(true);
    jumpToDirectory();
  };

  return (
    <section
      className="rp-page mx-auto w-full min-w-0 max-w-[1440px] space-y-8 pb-8 sm:space-y-12 text-slate-800"
      style={{ fontFamily: '"Geist Variable", system-ui, sans-serif' }}
      aria-labelledby="rp-title"
    >
      <style>{`
        .rp-page .rp-link-arrow { transition: transform 180ms ease; }
        .rp-page button:hover .rp-link-arrow { transform: translateX(4px); }
        @media (prefers-reduced-motion: reduce) {
          .rp-page .rp-link-arrow { transform: none !important; transition: none !important; }
          .rp-page *, .rp-page *::before, .rp-page *::after { scroll-behavior: auto !important; }
        }
      `}</style>
      {/* A local website masthead, not a replacement for the app's global navigation. */}
      <header ref={overviewRef} tabIndex={-1} className={`scroll-mt-6 overflow-hidden rounded-[1.75rem] border border-blue-100 bg-gradient-to-br from-blue-50 via-white to-indigo-50 ${ring}`}>
        <nav aria-label="Pipeline page navigation" className="flex flex-wrap items-center justify-between gap-2 border-b border-blue-100/80 px-5 py-3 sm:px-10 lg:px-12">
          <span className="text-base font-extrabold tracking-tight text-blue-900">Leads &amp; projects</span>
          <div className="flex flex-wrap items-center gap-x-1 sm:gap-x-4">
            <button type="button" onClick={() => jumpToSection(overviewRef.current)} className={`rounded px-2 py-3 text-xs font-bold text-blue-900 sm:text-sm ${ring}`}>Overview</button>
            <button type="button" disabled={loadState !== "ready"} onClick={() => jumpToDirectory()} className={`rounded px-2 py-3 text-xs font-semibold text-slate-600 hover:text-blue-900 disabled:opacity-50 sm:text-sm ${ring}`}>Records</button>
          </div>
        </nav>
        <div className="grid items-center gap-8 px-5 py-10 sm:px-10 sm:py-14 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,.8fr)] lg:gap-12 lg:px-12 lg:py-16">
          <div className="min-w-0">
            <h1 id="rp-title" className="text-[clamp(2.65rem,6.7vw,6.5rem)] font-black leading-[.94] tracking-[-.07em] text-slate-900">Make work<br className="hidden sm:block"/> <span className="text-blue-900">move forward.</span></h1>
            <p className="mt-6 max-w-[48ch] text-base font-medium leading-relaxed text-slate-600 sm:text-lg">Leads, projects and the work in between. Manage every opportunity from the first conversation to delivery.</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button ref={addButton} type="button" className={`${gradientBtn} !min-h-12`} disabled={loadState !== "ready"} onClick={() => open()}><Plus size={18} aria-hidden="true"/> Add lead</button>
              <button type="button" className={`${outlineBtn} !min-h-12`} disabled={loadState !== "ready"} onClick={() => jumpToDirectory()}>Browse records <ArrowRight size={16} aria-hidden="true" className="rp-link-arrow"/></button>
            </div>
          </div>
          <div className="min-w-0 border-t border-blue-200 pt-6 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-sm font-semibold text-slate-600">Total records</p><div className="mt-1 text-[clamp(4rem,8vw,8rem)] font-black leading-none tracking-[-.075em] tabular-nums text-blue-900"><CountUp value={records.length}/></div></div>
              <button type="button" disabled={loadState !== "ready"} className={`mb-1 rounded py-2 text-sm font-bold text-blue-900 disabled:opacity-50 ${ring}`} onClick={() => jumpToDirectory()}>View all <ArrowRight size={14} className="inline" aria-hidden="true"/></button>
            </div>
            <div className="mt-5 grid grid-cols-2 divide-x divide-blue-100 border-y border-blue-100">
              {([{label:"Leads",value:leadCount,id:"lead"},{label:"Projects",value:projectCount,id:"project"}] as const).map(metric => <button key={metric.id} type="button" aria-pressed={view===metric.id} disabled={loadState!=="ready"} onClick={()=>jumpToDirectory(metric.id)} className={`min-w-0 py-4 text-left first:pr-3 last:pl-4 hover:bg-blue-50/70 disabled:opacity-50 ${ring} focus-visible:-outline-offset-2`}><span className="block text-xs font-semibold text-slate-600">{metric.label}</span><span className="mt-1 block text-3xl font-black tracking-tight tabular-nums text-blue-900"><CountUp value={metric.value}/></span></button>)}
            </div>
            <div className="mt-4 min-w-0">
              <p className="text-xs font-semibold text-slate-500">Recent record</p>
              {recent ? <button type="button" onClick={()=>openFromOverview(recent)} className={`mt-2 flex w-full items-center justify-between gap-3 rounded-lg text-left ${ring}`}><span className="min-w-0"><span className="block truncate text-base font-bold text-slate-900">{recent.title}</span><span className="mt-1 block text-xs text-slate-500">{viewLabels[recent.type]} / {dateOf(recent.updatedAt || recent.createdAt)}</span></span><ArrowRight className="rp-link-arrow shrink-0 text-blue-900" size={18} aria-hidden="true"/></button> : <p className="mt-2 text-sm text-slate-600">{loadState === "ready" ? "Add your first lead to get started." : "Record information will appear here."}</p>}
            </div>
          </div>
        </div>
        <div className="flex min-h-12 items-center justify-between gap-2 border-t border-blue-100 bg-white/90 px-4 py-2 sm:px-8">
          <div className="min-w-0 flex-1 text-xs font-medium text-slate-600" role="status" aria-live="polite">
            {error && !editorOpen ? <p className="break-words text-rose-700">{error}</p> : notice ? <p className="flex items-center gap-2 text-emerald-700"><Check size={15} aria-hidden="true" />{notice}</p> : recent ? <p className="truncate"><strong className="text-slate-800">Recent update: </strong>{recent.title} <span className="text-slate-500">/ {dateOf(recent.updatedAt || recent.createdAt)}</span></p> : <p>Records are stored in this browser for your account.</p>}
          </div>
          {activity.length > 0 && !notice && !(error && !editorOpen) && <div className="flex shrink-0 items-center gap-1">
            <button type="button" aria-label="Previous update" disabled={activity.length<2} onClick={() => setActivityIndex((activeActivityIndex+activity.length-1)%activity.length)} className={`${iconBtn} !size-8`}><ArrowLeft size={14}/></button>
            <span className="px-1 text-xs tabular-nums text-slate-500">{activeActivityIndex+1}/{activity.length}</span>
            <button type="button" aria-label="Next update" disabled={activity.length<2} onClick={() => setActivityIndex((activeActivityIndex+1)%activity.length)} className={`${iconBtn} !size-8`}><ArrowRight size={14}/></button>
          </div>}
        </div>
      </header>

      {loadState === "loading" && (
        <div className="flex items-center justify-center gap-2 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-sm font-medium text-slate-500" role="status">
          <LoaderCircle className="motion-safe:animate-spin" size={18} /> Loading pipeline…
        </div>
      )}
      {loadState === "error" && (
        <div className="grid justify-items-center gap-3 rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p role="alert" className="text-sm font-medium text-slate-600">Pipeline storage could not be opened.</p>
          <button type="button" className={outlineBtn} onClick={() => { setLoadState("loading"); setLoadAttempt(value => value + 1); }}>Try again</button>
        </div>
      )}

      {loadState === "ready" && (
        <section aria-labelledby="rp-insights-title" className="border-y border-slate-200 py-6 sm:py-8">
          <div className="flex flex-wrap items-end justify-between gap-4"><div><h2 id="rp-insights-title" className="text-3xl font-black tracking-tight text-slate-900 sm:text-4xl">Pipeline at a glance</h2><p className="mt-2 text-sm text-slate-600">Actual progress across your leads and projects.</p></div><button type="button" onClick={()=>jumpToDirectory()} className={outlineBtn}>Open records <ArrowRight size={16}/></button></div>
          <div className="mt-6 grid grid-cols-2 gap-y-5 sm:grid-cols-4 sm:divide-x sm:divide-slate-200">
            {([{label:"Leads",value:leadCount,id:"lead"},{label:"Projects",value:projectCount,id:"project"},{label:"Subtasks",value:subtaskTotal,id:"all"},{label:"Assigned records",value:assignedRecords,id:"all"}] as const).map(metric=><button type="button" key={metric.label} onClick={()=>jumpToDirectory(metric.id)} className={`min-w-0 px-3 py-2 text-left first:pl-0 hover:bg-blue-50 ${ring}`}><span className="block text-sm font-medium text-slate-600">{metric.label}</span><span className="mt-1 block text-4xl font-black tracking-tight tabular-nums text-blue-900"><CountUp value={metric.value}/></span></button>)}
          </div>
          <div className="mt-6 grid gap-5 sm:grid-cols-2"><div><div className="flex justify-between gap-3 text-sm font-semibold text-slate-600"><span>Record distribution</span><span>{records.length?Math.round(100-leadPct):0}% projects</span></div><div className="mt-2 flex h-2 overflow-hidden rounded-sm bg-slate-100" role="img" aria-label={`${leadCount} leads, ${projectCount} projects`}>{records.length>0&&<><div className="bg-blue-400" style={{width:`${leadPct}%`}}/><div className="bg-indigo-700" style={{width:`${100-leadPct}%`}}/></>}</div></div><div><div className="flex justify-between gap-3 text-sm font-semibold text-slate-600"><span>Subtasks completed</span><span>{allCompleted} / {subtaskTotal}</span></div><div className="mt-2 h-2 overflow-hidden rounded-sm bg-slate-100" role="progressbar" aria-label="Subtask completion" aria-valuenow={allCompletion} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-emerald-600" style={{width:`${allCompletion}%`}}/></div></div></div>
        </section>
      )}

      {/* ================= master / detail ================= */}
      {loadState === "ready" && (
        <div ref={directoryRef} tabIndex={-1} aria-labelledby="rp-directory-title" className={`scroll-mt-24 rounded-2xl ${ring}`}>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
            <div><h2 id="rp-directory-title" className="text-4xl font-black tracking-[-.055em] text-slate-900 sm:text-6xl">Your pipeline</h2><p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-slate-600">Browse your records, review the details and move work forward.</p></div>
            <button type="button" className={outlineBtn} onClick={()=>open()}><Plus size={16} aria-hidden="true"/> Add lead</button>
          </div>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-4 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h3 className="text-xl font-extrabold tracking-tight text-slate-900">Records</h3><p className="mt-1 text-xs text-slate-500" aria-live="polite">{visible.length} of {records.length} records</p></div>
              <div className="flex w-full min-w-0 gap-2 sm:w-auto">
                <div className="relative min-w-0 flex-1 sm:w-64"><Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input aria-label="Search records" value={search} onChange={event=>{setSearch(event.target.value);setMobileDetail(false);}} placeholder="Search records" className={`${fieldCls} !pl-10 !pr-10`}/>{search && <button type="button" aria-label="Clear search" onClick={()=>setSearch("")} className={`absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 ${ring}`}><X size={16}/></button>}</div>
                <button type="button" aria-expanded={showFilters} aria-label="Filters and grouping" onClick={()=>setShowFilters(value=>!value)} className={`${outlineBtn} !px-3 ${showFilters||activeFilterCount ? "border-blue-200 bg-blue-50 text-blue-900" : ""}`}><SlidersHorizontal size={16} aria-hidden="true"/> Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}</button>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-0 flex-wrap gap-1" role="group" aria-label="Record type">
                {(Object.entries(viewLabels) as [View,string][]).map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>chooseView(id)} className={`min-h-10 rounded-lg px-3 text-xs font-bold transition sm:text-sm ${ring} ${view===id ? "bg-blue-900 text-white" : "bg-slate-50 text-slate-600 hover:bg-blue-50"}`}>{id==="all" ? "All" : label} <span className="ml-1 tabular-nums">{counts[id]}</span></button>)}
              </div>
              {filtersActive && <button type="button" onClick={clearFilters} className={`rounded px-2 py-2 text-xs font-bold text-blue-700 ${ring}`}>Clear filters</button>}
            </div>
            {showFilters && <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-3 xl:grid-cols-6">
              {facetKeys.map(key=><Field key={key} label={facets[key]}><select className={fieldCls} value={filters[key]} onChange={event=>{setFilters(previous=>({...previous,[key]:event.target.value}));setMobileDetail(false);}}><option value="">All</option>{options([...optionSets[key],filters[key]]).map(value=><option key={value}>{value}</option>)}</select></Field>)}
              <Field label="Group by"><select className={fieldCls} value={group} onChange={event=>setGroup(event.target.value as Group)}><option value="">None</option><option value="type">Record type</option>{facetKeys.map(key=><option key={key} value={key}>{facets[key]}</option>)}</select></Field>
            </div>}
          </div>
          <div className="grid items-stretch lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,390px)_minmax(0,1fr)]">
          <aside className={`${mobileDetail ? "hidden lg:flex" : "flex"} min-h-0 min-w-0 flex-col overflow-hidden lg:h-0 lg:min-h-full lg:border-r lg:border-slate-200`}>
            <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3"><h3 className="text-sm font-bold text-slate-800">Records</h3><span className="text-xs tabular-nums text-slate-500">{visible.length}</span></div>
            <div className="min-h-0 max-h-[60dvh] flex-1 overflow-y-auto lg:max-h-none">
              {visible.length === 0 && (
                <div className="grid justify-items-center gap-3 p-8 text-center">
                  <FolderKanban className="text-slate-300" size={34} aria-hidden="true" />
                  <strong className="text-[14px] text-slate-800">{records.length ? "No matching records" : "Your pipeline is empty"}</strong>
                  {records.length ? (
                    <button type="button" className={outlineBtn} onClick={clearFilters}>Clear filters</button>
                  ) : <p className="text-[13px] text-slate-500">Use “Add lead” above to start tracking your first enquiry.</p>}
                </div>
              )}

              {[...groups].map(([label, items]) => (
                <div key={JSON.stringify(label)} className="border-b border-slate-100 last:border-b-0">
                  {group && (
                    <h2 className="sticky top-0 z-[1] flex items-baseline gap-2 bg-slate-50 px-5 py-2 text-[13px] font-bold tracking-tight text-slate-900">
                      <span className="min-w-0 truncate">{label ?? "Unassigned"}</span>
                      <span className="text-[12px] font-medium tabular-nums text-slate-400">{items.length}</span>
                    </h2>
                  )}
                  <ul>
                    {items.map(record => {
                      const active = detail?.id === record.id;
                      const meta = [fieldValue(record, "company"), record.track, fieldValue(record, "assignee")].filter(Boolean).join(" / ");
                      return (
                        <li key={record.id}>
                          <button type="button" aria-current={active ? "true" : undefined} aria-label={`Open ${record.title}`}
                            onClick={() => { setSelectedId(record.id); setMobileDetail(true); if (window.matchMedia("(max-width: 1023px)").matches) requestAnimationFrame(() => directoryRef.current?.scrollIntoView({ block: "start", behavior: "auto" })); }}
                            className={`relative flex w-full items-center gap-3 border-b border-slate-100 px-5 py-4 text-left transition ${ring} focus-visible:-outline-offset-2 ${active ? "bg-blue-50" : "hover:bg-slate-50"}`}>
                            {active && <span className="absolute bottom-0 left-0 top-0 w-1 bg-blue-700" aria-hidden="true" />}
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2">
                                <strong className={`min-w-0 truncate text-[14px] font-bold ${active ? "text-blue-900" : "text-slate-900"}`}>{record.title}</strong>
                              </span>
                              <span className="mt-0.5 block truncate text-[12px] font-medium text-slate-400">{meta || "No company, track or assignee"}</span>
                            </span>
                            <span className="flex shrink-0 flex-col items-end gap-1">
                              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${typePill[record.type]}`}>{record.type === "lead" ? "Lead" : "Project"}</span>
                              <span className="max-w-[95px] truncate text-[11px] text-slate-500">{record.status || `${record.tasks.length} ${record.tasks.length === 1 ? "subtask" : "subtasks"}`}</span>
                            </span>
                            <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-slate-300 lg:hidden" />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
            <div className="mt-auto shrink-0 border-t border-slate-200 bg-slate-50 p-4"><p className="mb-2 text-xs text-slate-500">{companyOptions.length} {companyOptions.length===1?"company":"companies"} / {people.length} team members</p><button type="button" className={`${outlineBtn} w-full`} onClick={()=>open()}><Plus size={15} aria-hidden="true"/> Add lead</button></div>
          </aside>

          {/* Record profile */}
          <section className={`${mobileDetail ? "flex" : "hidden lg:flex"} min-h-0 min-w-0 flex-col overflow-hidden bg-white lg:min-h-[590px]`} aria-label="Record details">
            {detail ? (
              <>
                <div className="shrink-0 border-b border-slate-200 bg-gradient-to-r from-blue-50 to-white px-5 py-5 sm:px-8">
                  <button type="button" onClick={() => setMobileDetail(false)} className={`${outlineBtn} -ml-1 mb-4 min-h-10 px-3 lg:hidden`}>
                    <ArrowLeft size={15} /> All records
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${typePill[detail.type]}`}>{detail.type === "lead" ? "Lead" : "Project"}</span>
                    {detail.status && <span className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${statusTone(detail.status)}`}>{detail.status}</span>}
                  </div>
                  <h2 className="mt-3 break-words text-2xl font-black tracking-tight text-slate-900 sm:text-4xl">{detail.title}</h2>
                  <p className="mt-1 text-[13px] font-medium text-slate-500">
                    {[fieldValue(detail, "company"), detail.track].filter(Boolean).join(" / ") || "No company or track set"}
                  </p>
                  {fieldValue(detail,"assignee") && <div className="mt-4 flex items-center gap-2"><MemberAvatar person={detailPerson} name={fieldValue(detail,"assignee")} size={32}/><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-800">{fieldValue(detail,"assignee")}</p><p className="text-xs text-slate-500">Assigned owner</p></div></div>}
                </div>

                <div className="min-h-0 flex-1">
                  {/* stat strip */}
                  <div className="grid grid-cols-3 divide-x divide-slate-100 border-b border-slate-100">
                    {[
                      { label: "Subtasks", value: detail.tasks.length },
                      { label: "Custom fields", value: detail.fields.length },
                      { label: "Days in pipeline", value: detailAge },
                    ].map(stat => (
                      <div key={stat.label} className="px-4 py-4 sm:px-8">
                        <p className="text-[12px] font-medium text-slate-400">{stat.label}</p>
                        <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight text-blue-900"><CountUp value={stat.value} duration={1} /></p>
                      </div>
                    ))}
                  </div>

                  <div className="grid gap-6 px-5 py-6 sm:px-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                    <div className="min-w-0">
                      <h3 className="text-base font-extrabold tracking-tight text-slate-900">Project context</h3>
                      <p className="mt-2 max-w-[65ch] whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-600">{detail.notes || "No notes yet. Edit this record to add context."}</p>
                      <div className="mt-5 border-t border-slate-200 pt-4">
                        <div className="flex flex-wrap items-end justify-between gap-2"><h3 className="text-sm font-bold text-slate-900">Subtask progress</h3><span className="text-lg font-extrabold tabular-nums text-blue-900">{detail.tasks.length ? <><CountUp value={completion} duration={1.2}/>%</> : "—"}</span></div>
                        <div role="progressbar" aria-label="Subtask completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completion} className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"><motion.div className="h-full rounded-full bg-emerald-600" initial={false} animate={{width:`${completion}%`}} transition={{duration:reduce?0:.65}}/></div>
                        <p className="mt-2 text-xs text-slate-500">{detail.tasks.length ? `${completed} of ${detail.tasks.length} subtasks completed` : "Add subtasks to track progress."}</p>
                      </div>
                    </div>
                    <dl className="grid min-w-0 content-start gap-3 border-t border-slate-200 pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
                      <div><dt className="text-xs font-medium text-slate-500">Assignee</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-800">{fieldValue(detail,"assignee") || "Unassigned"}</dd></div>
                      <div><dt className="text-xs font-medium text-slate-500">Source</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-800">{detail.source || "—"}</dd></div>
                      <div><dt className="text-xs font-medium text-slate-500">External reference</dt><dd className="mt-1 break-all text-sm font-semibold text-slate-800">{detail.externalRef || "—"}</dd></div>
                      {detail.sourceUrl && <div><dt className="text-xs font-medium text-slate-500">Source link</dt><dd className="mt-1">{safeUrl(detail.sourceUrl) ? <a href={safeUrl(detail.sourceUrl)!} target="_blank" rel="noopener noreferrer" className={`inline-flex max-w-full items-center gap-1.5 break-all rounded text-sm font-semibold text-blue-700 ${ring}`}><span className="min-w-0 break-all">{detail.sourceUrl}</span><ExternalLink size={14} className="shrink-0" aria-hidden="true"/></a> : <span className="break-all text-sm text-rose-700">Invalid source URL</span>}</dd></div>}
                    </dl>
                  </div>

                  <div className="grid gap-px border-t border-slate-200 bg-slate-200 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
                    <div className="bg-white px-5 py-5 sm:px-8">
                      <div className="mb-3 flex items-baseline justify-between">
                        <h3 className="text-[14px] font-bold tracking-tight text-slate-900">Subtasks</h3>
                        <span className="text-[12px] font-medium tabular-nums text-slate-400">{detail.tasks.length}</span>
                      </div>
                      {detail.tasks.length === 0 ? (
                        <p className="text-[13px] text-slate-400">No subtasks yet. Add them from the editor.</p>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {detail.tasks.map(task => (
                            <li key={task.id} className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                              <div className="min-w-0">
                                <p className="break-words text-[13px] font-semibold text-slate-800">{task.title}</p>
                                {task.notes && <p className="mt-0.5 whitespace-pre-wrap break-words text-[12px] text-slate-500">{task.notes}</p>}
                              </div>
                              {task.status && <span className={`max-w-[45%] shrink-0 break-words rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusTone(task.status)}`}>{task.status}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="bg-white px-5 py-5 sm:px-8">
                      <div className="mb-3 flex items-baseline justify-between">
                        <h3 className="text-[14px] font-bold tracking-tight text-slate-900">Custom fields</h3>
                        <span className="text-[12px] font-medium tabular-nums text-slate-400">{detail.fields.length}</span>
                      </div>
                      {detail.fields.length === 0 ? (
                        <p className="text-[13px] text-slate-400">No custom fields. Add the details you track for this record.</p>
                      ) : (
                        <dl className="space-y-3">
                          {detail.fields.map(field => (
                            <div key={field.id}>
                              <dt className="text-[12px] font-medium text-slate-400">{field.name}</dt>
                              <dd className="break-words text-[13px] font-semibold text-slate-800">{field.value || "—"}</dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  </div>

                  {scopedTeam.length > 0 && <div className="border-t border-slate-200 px-5 py-4 sm:px-8"><h3 className="text-sm font-bold text-slate-900">{detail.companyId ? "Company directory" : "Workspace directory"}</h3><div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">{scopedTeam.map(person => <div key={person.id} className="flex min-w-0 items-center gap-2"><MemberAvatar person={(employees as Employee[]).find(employee=>String(employee.id)===person.id)} name={person.name}/><span className="max-w-[14ch] truncate text-xs font-medium text-slate-700" title={person.name}>{person.name}</span></div>)}</div></div>}
                  <p className="border-t border-slate-100 px-5 py-4 text-[12px] text-slate-500 sm:px-8">
                    Created {dateOf(detail.createdAt)} · Updated {dateOf(detail.updatedAt)}
                    {detail.convertedAt && ` · Converted ${dateOf(detail.convertedAt)}`}
                  </p>
                </div>

                <div className="mt-auto flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4 sm:px-8">
                  <button type="button" className={gradientBtn} onClick={() => open(detail)}>
                    <Pencil size={15} aria-hidden="true" /> Edit record
                  </button>
                  {detail.type === "lead" && (
                    <button type="button" className={outlineBtn} disabled={saving || Boolean(detailInvalid)} title={detailInvalid || undefined}
                      onClick={() => void commit({ ...normalize(detail), type: "project" }, "Converted to project", detail)}>
                      {saving ? <LoaderCircle className="motion-safe:animate-spin" size={15} /> : null}
                      Convert to project <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="grid h-full min-h-[320px] place-content-center justify-items-center gap-3 p-8 text-center">
                <button type="button" className={`${outlineBtn} lg:hidden`} onClick={()=>setMobileDetail(false)}><ArrowLeft size={15} aria-hidden="true"/> All records</button>
                <FolderKanban className="text-slate-300" size={40} aria-hidden="true" />
                <p className="max-w-[40ch] text-[14px] font-medium text-slate-500">
                  {records.length ? "No record matches the current filters. Clear them to see the full pipeline." : "Nothing to show yet. Add your first lead to see its profile here."}
                </p>
                {!records.length && <button type="button" className={gradientBtn} onClick={() => open()}><Plus size={16} /> Add lead</button>}
              </div>
            )}
          </section>
          </div>
          </div>
        </div>
      )}

      {/* ================= editor dialog ================= */}
      <Dialog open={editorOpen} labelledBy="rp-editor-title" onClose={() => (confirmation && !saving ? setConfirmation(null) : requestClose())}>
        {draft && (
          <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-blue-100 bg-blue-50 px-5 py-4 sm:px-7">
              <h2 id="rp-editor-title" className="text-xl font-black tracking-tight text-slate-900">{original ? "Edit record" : "Add lead"}</h2>
              <button type="button" aria-label="Close editor" disabled={saving} onClick={requestClose} className={iconBtn}><X size={18} /></button>
            </header>

            <fieldset disabled={saving || Boolean(confirmation)} className="m-0 flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto border-0 p-0 md:flex-row md:overflow-hidden">
              {/* identity column */}
              <div className="grid shrink-0 content-start gap-4 border-b border-slate-200 bg-slate-50 p-5 sm:p-7 md:w-72 md:overflow-y-auto md:border-b-0 md:border-r">
                <div className="border-b border-slate-200 pb-3"><h3 className="text-base font-extrabold tracking-tight text-slate-900">Record identity</h3><p className="mt-1 text-xs leading-relaxed text-slate-500">Name, type and ownership.</p></div>
                <Field label="Title">
                  <input ref={titleInput} required className={`${fieldCls} font-bold`} value={draft.title} onChange={event => update({ title: event.target.value })} />
                </Field>
                <Field label="Record type">
                  <select className={fieldCls} disabled={!original} value={draft.type} onChange={event => update({ type: event.target.value as PipelineItem["type"] })}>
                    <option value="lead">Lead</option>
                    <option value="project">Project</option>
                  </select>
                </Field>
                {(["company", "assignee"] as const).map(key => {
                  const entries = key === "company" ? companyOptions : selectablePeople;
                  const selected = directoryOptions(entries, key === "company" ? draft.companyId : draft.assigneeId, draft[key]);
                  return (
                    <Field key={key} label={facets[key]}>
                      <select className={fieldCls} value={selected.value} onChange={event => {
                        const choice = entries.find(entry => entry.id === event.target.value);
                        if (selected.previous && event.target.value && !choice) return;
                        if (key === "assignee") {
                          update({ assigneeId: choice?.id, assignee: choice?.name ?? "" });
                          return;
                        }
                        const person = people.find(entry => entry.id === draft.assigneeId ||
                          (!draft.assigneeId && entry.name === draft.assignee));
                        const compatible = !choice || person?.companyIds?.includes(choice.id);
                        update({
                          companyId: choice?.id, company: choice?.name ?? "",
                          ...(!compatible ? { assigneeId: undefined, assignee: "" } : {}),
                        });
                      }}>
                        <option value="">{isLoading && entries.length === 0 ? "Loading directory…" : "Unassigned"}</option>
                        {selected.previous && <option value={selected.value}>{draft[key]} (saved)</option>}
                        {entries.map(entry => (
                          <option key={entry.id} value={entry.id}>
                            {entry.name}{entries.some(other => other.id !== entry.id && other.name === entry.name) ? ` · #${entry.id}` : ""}
                          </option>
                        ))}
                      </select>
                    </Field>
                  );
                })}
              </div>

              {/* details column */}
              <div className="grid min-w-0 flex-1 content-start gap-6 p-5 sm:p-7 md:overflow-y-auto">
                <h3 className="text-base font-extrabold tracking-tight text-slate-900">Record details</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {(["track", "status", "source"] as const).map(key => (
                    <Field key={key} label={facets[key]}>
                      <input className={fieldCls} value={draft[key]} list={`rp-options-${key}`} onChange={event => update({ [key]: event.target.value })} />
                      <datalist id={`rp-options-${key}`}>
                        {options(key === "source" ? [...optionSets[key], "Manual", "Referral/Event", "Radix"] : optionSets[key])
                          .map(value => <option key={value} value={value} />)}
                      </datalist>
                    </Field>
                  ))}
                  <Field label="External reference">
                    <input className={fieldCls} value={draft.externalRef} onChange={event => update({ externalRef: event.target.value })} />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Source URL">
                      <input type="url" className={fieldCls} placeholder="https://" value={draft.sourceUrl} onChange={event => update({ sourceUrl: event.target.value })} />
                    </Field>
                  </div>
                </div>

                <Field label="Notes">
                  <textarea rows={3} className={`${fieldCls} resize-y`} value={draft.notes} onChange={event => update({ notes: event.target.value })} />
                </Field>

                <section className="grid gap-3 border-t border-slate-100 pt-5" aria-labelledby="rp-task-title">
                  <div className="flex items-center justify-between gap-3">
                    <h3 id="rp-task-title" className="text-[14px] font-bold tracking-tight text-slate-900">Subtasks <span className="font-medium tabular-nums text-slate-400">{draft.tasks.length}</span></h3>
                    <button type="button" className={`${outlineBtn} min-h-10`} onClick={() => update({ tasks: [...draft.tasks, { id: crypto.randomUUID(), title: "", status: "", notes: "" }] })}>
                      <Plus size={15} /> Add subtask
                    </button>
                  </div>
                  <datalist id="rp-task-statuses">{taskStatuses.map(value => <option key={value} value={value} />)}</datalist>
                  {draft.tasks.map((task, index) => {
                    const change = (patch: Partial<Task>) => update({
                      tasks: draft.tasks.map(row => row.id === task.id ? { ...row, ...patch } : row),
                    });
                    return (
                      <div className="grid gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5" key={task.id}>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field label={`Subtask ${index + 1} title`}><input required className={fieldCls} value={task.title} onChange={event => change({ title: event.target.value })} /></Field>
                          <Field label="Status"><input className={fieldCls} list="rp-task-statuses" value={task.status} onChange={event => change({ status: event.target.value })} /></Field>
                        </div>
                        <Field label="Subtask notes"><textarea rows={2} className={`${fieldCls} resize-y`} value={task.notes} onChange={event => change({ notes: event.target.value })} /></Field>
                        <button className={`${dangerBtn} min-h-10 justify-self-end`} type="button" aria-label={`Remove subtask ${index + 1}`} onClick={() => update({ tasks: draft.tasks.filter(row => row.id !== task.id) })}>
                          <Trash2 size={15} /> Remove subtask
                        </button>
                      </div>
                    );
                  })}
                </section>

                <section className="grid gap-3 border-t border-slate-100 pt-5" aria-labelledby="rp-custom-title">
                  <div className="flex items-center justify-between gap-3">
                    <h3 id="rp-custom-title" className="text-[14px] font-bold tracking-tight text-slate-900">Custom fields <span className="font-medium tabular-nums text-slate-400">{draft.fields.length}</span></h3>
                    <button type="button" className={`${outlineBtn} min-h-10`} onClick={() => update({ fields: [...draft.fields, { id: crypto.randomUUID(), name: "", value: "" }] })}>
                      <Plus size={15} /> Add field
                    </button>
                  </div>
                  {draft.fields.map((field, index) => (
                    <div className="grid items-end gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" key={field.id}>
                      <Field label={`Field ${index + 1} name`}>
                        <input required className={fieldCls} value={field.name} onChange={event => update({
                          fields: draft.fields.map(row => row.id === field.id ? { ...row, name: event.target.value } : row),
                        })} />
                      </Field>
                      <Field label="Value">
                        <input className={fieldCls} value={field.value} onChange={event => update({
                          fields: draft.fields.map(row => row.id === field.id ? { ...row, value: event.target.value } : row),
                        })} />
                      </Field>
                      <button className={`${dangerBtn} justify-self-end`} type="button" aria-label={`Remove field ${index + 1}`} onClick={() => update({ fields: draft.fields.filter(row => row.id !== field.id) })}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </section>
              </div>
            </fieldset>

            <footer className="shrink-0 border-t border-slate-100 bg-white px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-7">
              {error && <p className="mb-2 text-[13px] font-medium text-rose-700" role="alert">{error}</p>}
              {confirmation ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[13px] font-semibold text-rose-700">{confirmation === "delete" ? "Delete this record and all its subtasks?" : "Discard your unsaved changes?"}</p>
                  <div className="flex flex-wrap gap-2">
                    <button ref={keepEditing} type="button" className={outlineBtn} disabled={saving} onClick={() => {
                      setConfirmation(null);
                      requestAnimationFrame(() => titleInput.current?.focus());
                    }}>Keep editing</button>
                    <button type="button" className={dangerBtn} disabled={saving}
                      onClick={() => confirmation === "delete" ? void commit(null, "Record deleted") : close()}>
                      {saving ? "Deleting…" : confirmation === "delete" ? "Delete record" : "Discard changes"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  {original && (
                    <button type="button" className={dangerBtn} disabled={saving} onClick={() => setConfirmation("delete")}><Trash2 size={15} /> Delete</button>
                  )}
                  <p className="min-w-0 flex-1 text-[12px] text-slate-500 max-sm:basis-full max-sm:order-first" aria-live="polite">
                    {saving ? "Saving to this browser…" : dirty ? validation || "Unsaved changes" : ""}
                  </p>
                  <div className="ml-auto flex flex-wrap justify-end gap-2">
                    {original?.type === "lead" && clean && (
                      <button type="button" className={outlineBtn} disabled={saving || Boolean(validation)} onClick={() => void commit({ ...clean, type: "project" }, "Converted to project")}>
                        Convert to project <ArrowRight size={15} />
                      </button>
                    )}
                    <button type="button" className={outlineBtn} disabled={saving} onClick={requestClose}>Cancel</button>
                    <button type="submit" className={gradientBtn} disabled={!dirty || Boolean(validation) || saving}>
                      {saving ? <LoaderCircle className="motion-safe:animate-spin" size={16} /> : <Check size={16} />}
                      {saving ? "Saving…" : original ? "Save changes" : "Save lead"}
                    </button>
                  </div>
                </div>
              )}
            </footer>
          </form>
        )}
      </Dialog>
    </section>
  );
}

export default function PipelinePage() {
  const userId = useAuthStore(state => state.user?.id);
  if (!userId) return null;
  const storageKey = `zac:pipeline:v1:${userId}`;
  return <Pipeline key={storageKey} storageKey={storageKey} />;
}