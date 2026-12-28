import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  FolderKanban,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  User,
  X,
} from "lucide-react";
import { getSubtreeCompanyIds, useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

type TaskBucket = "administration" | "operations";
type TaskStatus = "todo" | "in_progress" | "pending_review" | "approved";
type RecurrenceRule = "none" | "weekly" | "monthly" | "quarterly";

type TaskFormState = {
  bucket: TaskBucket;
  title: string;
  description: string;
  company_id: string;
  project_id: string;
  assignee_id: string;
  deadline: string;
  recurrence_rule: RecurrenceRule;
};

const STATUS_META: Record<
  TaskStatus,
  { label: string; badge: string; dot: string }
> = {
  todo: {
    label: "To Do",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
  },
  in_progress: {
    label: "In Progress",
    badge: "bg-[#eef4ff] text-[#1d4ed8] border-[#dbeafe]",
    dot: "bg-[#2563eb]",
  },
  pending_review: {
    label: "Pending Review",
    badge: "bg-amber-50 text-amber-800 border-amber-200/90",
    dot: "bg-amber-500",
  },
  approved: {
    label: "Approved",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/90",
    dot: "bg-emerald-600",
  },
};

const RECURRENCE_LABELS: Record<RecurrenceRule, string> = {
  none: "One-time",
  weekly: "Weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
};

const inputCls =
  "w-full min-w-0 min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition sm:text-sm focus:border-[#1f2f7a] focus:outline-none focus:ring-4 focus:ring-blue-900/10 disabled:bg-slate-50 disabled:text-slate-500";
const selectPillCls =
  "min-h-[42px] sm:min-h-[40px] rounded-xl border border-slate-200/80 bg-[#f8fafc] px-3 py-2 text-sm font-semibold text-slate-700 outline-none transition hover:bg-slate-100/80 focus:border-[#1f2f7a] focus:bg-white cursor-pointer";
const btnPrimary =
  "inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full bg-[#1f2f7a] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f2f7a]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:hover:bg-slate-200";
const btnSecondary =
  "inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100";
const btnDanger =
  "inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100";
const btnCompactSecondary =
  "inline-flex min-h-[40px] sm:min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:border-slate-300 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100";
const btnCompactPrimary =
  "inline-flex min-h-[40px] sm:min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#1f2f7a] px-4 text-xs font-semibold text-white shadow-sm shadow-blue-950/15 transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:hover:bg-slate-200";

const hideScrollbar =
  "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const buildTaskSnapshot = (form: TaskFormState) =>
  JSON.stringify({
    bucket: form.bucket,
    title: form.title.trim(),
    description: form.description.trim(),
    company_id: form.company_id || "",
    project_id: form.bucket === "operations" ? form.project_id || "" : "",
    assignee_id: form.assignee_id || "",
    deadline: form.deadline || "",
    recurrence_rule:
      form.bucket === "administration" ? form.recurrence_rule : "none",
  });

const buildProofSnapshot = (link: string, note: string) =>
  JSON.stringify({
    proof_link: link.trim(),
    proof_note: note.trim(),
  });

const todayISO = () => new Date().toLocaleDateString("en-CA");

const tomorrowISO = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString("en-CA");
};

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const computeNextRecurrence = (
  baseDate: string,
  rule: RecurrenceRule
): string | null => {
  if (rule === "none") return null;
  const d = new Date(`${baseDate || todayISO()}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  if (rule === "weekly") d.setDate(d.getDate() + 7);
  if (rule === "monthly") d.setMonth(d.getMonth() + 1);
  if (rule === "quarterly") d.setMonth(d.getMonth() + 3);
  return d.toLocaleDateString("en-CA");
};

const cleanPhoneForWA = (phone?: string | null) => {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
};

const normalizeProofUrl = (raw?: string | null): string => {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(trimmed)) return `https://${trimmed}`;
  return "";
};

const resolveBucket = (task: any): TaskBucket =>
  task.bucket === "administration" || task.bucket === "operations"
    ? task.bucket
    : task.project_id
    ? "operations"
    : "administration";

const resolveStatus = (task: any): TaskStatus => {
  if (
    task.status === "todo" ||
    task.status === "in_progress" ||
    task.status === "pending_review" ||
    task.status === "approved"
  ) {
    return task.status;
  }
  return task.is_completed ? "approved" : "todo";
};

const getEmployeeCompanyLabel = (emp: any, companies: any[]): string => {
  const ids = new Set<number>();
  if (emp?.company_id) ids.add(Number(emp.company_id));
  if (Array.isArray(emp?.company_roles)) {
    emp.company_roles.forEach((cr: any) => {
      if (cr?.company_id) ids.add(Number(cr.company_id));
    });
  }
  const names = Array.from(ids)
    .map((id) => companies.find((c: any) => Number(c.id) === id)?.name)
    .filter(Boolean);
  return names.join(", ");
};

const employeeBelongsToCompany = (
  emp: any,
  compId: string | number | null
): boolean => {
  if (!compId) return true;
  return (
    Number(emp?.company_id) === Number(compId) ||
    (Array.isArray(emp?.company_roles) &&
      emp.company_roles.some(
        (cr: any) => Number(cr?.company_id) === Number(compId)
      ))
  );
};

/* ================================================================== */
/*  Searchable Assignee Picker                                         */
/* ================================================================== */

function AssigneeSearchDropdown({
  employees,
  companies,
  value,
  onChange,
  allowAll = true,
  fullWidthMenu = false,
  variant = "pill",
  ariaLabel = "Filter by assignee",
}: {
  employees: any[];
  companies: any[];
  value: string;
  onChange: (val: string) => void;
  allowAll?: boolean;
  fullWidthMenu?: boolean;
  variant?: "pill" | "field";
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const sortedEmployees = useMemo(
    () =>
      [...(employees || [])].sort((a: any, b: any) =>
        String(a?.name || "").localeCompare(String(b?.name || ""))
      ),
    [employees]
  );

  const selectedEmployee = useMemo(() => {
    if (!value || value === "none") return null;
    return (
      sortedEmployees.find((e: any) => String(e.id) === String(value)) || null
    );
  }, [sortedEmployees, value]);

  const displayText = useMemo(() => {
    if (!value) return allowAll ? "All Assignees" : "Unassigned";
    if (value === "none") return "Unassigned";
    if (!selectedEmployee) return "All Assignees";
    return selectedEmployee.is_active === false
      ? `${selectedEmployee.name || "Unnamed"} (Inactive)`
      : selectedEmployee.name || "Unnamed";
  }, [value, allowAll, selectedEmployee]);

  const matches = useMemo(() => {
    const q = term.trim().toLowerCase();
    if (!q) return sortedEmployees;
    return sortedEmployees.filter((emp: any) => {
      const compLabel = getEmployeeCompanyLabel(emp, companies);
      return [emp?.name, emp?.role, emp?.email, compLabel].some((v) =>
        String(v || "").toLowerCase().includes(q)
      );
    });
  }, [sortedEmployees, companies, term]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 0);

    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setTerm("");
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setTerm("");
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const handleSelect = (nextVal: string) => {
    onChange(nextVal);
    setOpen(false);
    setTerm("");
  };

  const hasSelection = Boolean(value);

  const triggerBase =
    variant === "field"
      ? "flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-base sm:text-sm transition focus-visible:outline-none focus-visible:border-[#1f2f7a] focus-visible:ring-4 focus-visible:ring-blue-900/10"
      : `flex w-full min-h-[42px] sm:min-h-[40px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:border-[#1f2f7a] ${
          hasSelection
            ? "border-[#1f2f7a]/40 bg-[#eff5ff] text-[#142352]"
            : "border-slate-200/80 bg-[#f8fafc] text-slate-700 hover:bg-slate-100/80"
        }`;

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`${triggerBase} ${hasSelection ? "pr-14" : "pr-9"}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Search
            size={14}
            className={
              hasSelection
                ? "shrink-0 text-[#1f2f7a]"
                : "shrink-0 text-slate-400"
            }
            aria-hidden="true"
          />
          <span className="truncate">{displayText}</span>
        </span>
      </button>

      {hasSelection && (
        <button
          type="button"
          aria-label="Clear assignee"
          title="Clear assignee"
          onClick={() => handleSelect("")}
          className="absolute right-7 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900"
        >
          <X size={13} />
        </button>
      )}

      <ChevronDown
        size={15}
        aria-hidden="true"
        className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 transition-transform ${
          open ? "rotate-180" : ""
        }`}
      />

      {open && (
        <div
          data-assignee-menu="open"
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-[calc(100%+6px)] z-40 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10 ${
            fullWidthMenu
              ? "inset-x-0"
              : "left-0 right-0 lg:left-auto lg:right-0 lg:w-72"
          }`}
        >
          <div className="relative mb-1.5">
            <Search
              size={14}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="Search name, role, or company..."
              className="min-h-[40px] sm:min-h-[38px] w-full rounded-xl border border-slate-200 bg-[#f8fafc] pl-9 pr-8 text-base text-slate-900 placeholder:text-slate-400 outline-none focus:border-[#1f2f7a] focus:bg-white sm:text-xs"
            />
            {term && (
              <button
                type="button"
                aria-label="Clear search text"
                onClick={() => setTerm("")}
                className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto py-0.5">
            {!term.trim() && allowAll && (
              <button
                type="button"
                role="option"
                aria-selected={value === ""}
                onClick={() => handleSelect("")}
                className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                  value === ""
                    ? "bg-[#eff5ff] font-bold text-[#142352]"
                    : "font-medium text-slate-700 hover:bg-[#f8fafc]"
                }`}
              >
                <span>All Assignees</span>
                {value === "" && <Check size={14} className="text-[#1f2f7a]" />}
              </button>
            )}

            {!term.trim() && (
              <button
                type="button"
                role="option"
                aria-selected={allowAll ? value === "none" : value === ""}
                onClick={() => handleSelect(allowAll ? "none" : "")}
                className={`flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                  (allowAll ? value === "none" : value === "")
                    ? "bg-[#eff5ff] font-bold text-[#142352]"
                    : "font-medium text-slate-700 hover:bg-[#f8fafc]"
                }`}
              >
                <span>Unassigned</span>
                {(allowAll ? value === "none" : value === "") && (
                  <Check size={14} className="text-[#1f2f7a]" />
                )}
              </button>
            )}

            {!term.trim() && sortedEmployees.length > 0 && (
              <div className="my-1 border-t border-slate-100" />
            )}

            {matches.length === 0 ? (
              <p className="px-3 py-5 text-center text-xs font-medium text-slate-400">
                No matching names found
              </p>
            ) : (
              matches.map((emp: any) => {
                const isSelected = String(value) === String(emp.id);
                const compLabel = getEmployeeCompanyLabel(emp, companies);
                const subtitle =
                  [compLabel, emp.role].filter(Boolean).join(" · ") ||
                  emp.email ||
                  "";

                return (
                  <button
                    key={emp.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(String(emp.id))}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition ${
                      isSelected
                        ? "bg-[#eff5ff] text-[#142352]"
                        : "text-[#0f172a] hover:bg-[#f8fafc]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {emp.name || "Unnamed"}
                        {emp.is_active === false ? " (Inactive)" : ""}
                      </p>
                      {subtitle && (
                        <p className="truncate text-[11px] text-slate-500">
                          {subtitle}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <Check size={14} className="shrink-0 text-[#1f2f7a]" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/*  Task Manager Page                                                  */
/* ================================================================== */

export default function TaskManagerPage() {
  const { user, role, companyId, activeWorkspace, employeeId } = useAuthStore();
  const { tasks, projects, employees, companies, fetchAllData } =
    useDataStore();

  const isAdmin = role === "admin";
  const isHead = role === "head";
  const isOpsManager = role === "ops_manager";
  const isMarketing = role === "marketing_central";
  const isStaff = role === "user";

  const isGlobalAdmin = isAdmin && !activeWorkspace;
  const canManageTasks = isAdmin || isHead || isOpsManager;
  const canDeleteTasks = isAdmin || isHead; // Matches tasks_delete RLS strictly

  const scopeRootId = isAdmin
    ? activeWorkspace
      ? Number(activeWorkspace)
      : null
    : isMarketing
    ? null
    : companyId != null
    ? Number(companyId)
    : null;

  const scopeCompanyIds = useMemo<number[]>(() => {
    if (isGlobalAdmin) {
      return (companies || []).map((c: any) => Number(c.id));
    }
    if (scopeRootId == null) return [];
    return isHead
      ? getSubtreeCompanyIds(companies || [], scopeRootId)
      : [scopeRootId];
  }, [isGlobalAdmin, companies, scopeRootId, isHead]);

  const filterableCompanies = useMemo(() => {
    if (isGlobalAdmin) return companies || [];
    return (companies || []).filter((c: any) =>
      scopeCompanyIds.includes(Number(c.id))
    );
  }, [isGlobalAdmin, companies, scopeCompanyIds]);

  const canFilterByCompany =
    isGlobalAdmin || (isHead && scopeCompanyIds.length > 1);

  const [bucket, setBucket] = useState<TaskBucket>("administration");
  const [companyFilter, setCompanyFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [errorBanner, setErrorBanner] = useState("");

  // Create / Edit Task Modal
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [initialTaskSnapshot, setInitialTaskSnapshot] = useState<string | null>(
    null
  );
  const [modalError, setModalError] = useState("");
  const [taskForm, setTaskForm] = useState<TaskFormState>({
    bucket: "administration",
    title: "",
    description: "",
    company_id: scopeRootId ? String(scopeRootId) : "",
    project_id: "",
    assignee_id: "",
    deadline: "",
    recurrence_rule: "none",
  });

  // Proof Submission Modal (Staff -> pending_review)
  const [proofTask, setProofTask] = useState<any>(null);
  const [proofLink, setProofLink] = useState("");
  const [proofNote, setProofNote] = useState("");
  const [initialProofSnapshot, setInitialProofSnapshot] = useState<
    string | null
  >(null);
  const [proofError, setProofError] = useState("");

  // Revision Request Modal (Approver -> in_progress)
  const [revisionTask, setRevisionTask] = useState<any>(null);
  const [revisionNote, setRevisionNote] = useState("");
  const [revisionError, setRevisionError] = useState("");

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const closeTaskModal = () => {
    setShowTaskModal(false);
    setEditingTaskId(null);
    setInitialTaskSnapshot(null);
    setModalError("");
  };

  const closeProofModal = () => {
    setProofTask(null);
    setProofLink("");
    setProofNote("");
    setInitialProofSnapshot(null);
    setProofError("");
  };

  const closeRevisionModal = () => {
    setRevisionTask(null);
    setRevisionNote("");
    setRevisionError("");
  };

  const hasTaskChanges = useMemo(() => {
    if (!showTaskModal || initialTaskSnapshot === null) return false;
    return buildTaskSnapshot(taskForm) !== initialTaskSnapshot;
  }, [showTaskModal, taskForm, initialTaskSnapshot]);

  const hasProofChanges = useMemo(() => {
    if (!proofTask || initialProofSnapshot === null) return false;
    return buildProofSnapshot(proofLink, proofNote) !== initialProofSnapshot;
  }, [proofTask, proofLink, proofNote, initialProofSnapshot]);

  const hasRevisionChanges = revisionNote.trim().length > 0;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || busy) return;
      if (document.querySelector('[data-assignee-menu="open"]')) return;
      if (deleteTarget) setDeleteTarget(null);
      else if (revisionTask) closeRevisionModal();
      else if (proofTask) closeProofModal();
      else if (showTaskModal) closeTaskModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, deleteTarget, revisionTask, proofTask, showTaskModal]);

  const getEmployee = (id: number | null | undefined) =>
    (employees || []).find((e: any) => Number(e.id) === Number(id));
  const getCompany = (id: number | null | undefined) =>
    (companies || []).find((c: any) => Number(c.id) === Number(id));
  const getProject = (id: number | null | undefined) =>
    (projects || []).find((p: any) => Number(p.id) === Number(id));

  const getAncestorCompanyIds = (compId: number): number[] => {
    const ids = new Set<number>([compId]);
    let cursor: number | null = compId;
    while (cursor != null && ids.size < 20) {
      const comp = (companies || []).find((c: any) => Number(c.id) === cursor);
      const parentId =
        comp?.parent_company_id != null ? Number(comp.parent_company_id) : null;
      if (parentId == null || ids.has(parentId)) break;
      ids.add(parentId);
      cursor = parentId;
    }
    return Array.from(ids);
  };

  const today = todayISO();
  const tomorrow = tomorrowISO();

  const scopedTasks = useMemo(() => {
    if (isMarketing) return [];
    return (tasks || []).filter((t: any) => {
      const proj = t.project_id ? getProject(t.project_id) : null;
      const taskCompId = t.company_id || proj?.company_id || null;

      if (!canManageTasks) {
        if (Number(t.assignee_id) !== Number(employeeId)) return false;
        if (
          taskCompId != null &&
          scopeCompanyIds.length > 0 &&
          !scopeCompanyIds.includes(Number(taskCompId))
        ) {
          return false;
        }
        return true;
      }

      if (!isGlobalAdmin) {
        if (
          taskCompId != null &&
          !scopeCompanyIds.includes(Number(taskCompId))
        ) {
          return false;
        }
      }

      if (companyFilter && Number(taskCompId) !== Number(companyFilter)) {
        return false;
      }

      return true;
    });
  }, [
    isMarketing,
    tasks,
    projects,
    canManageTasks,
    employeeId,
    isGlobalAdmin,
    scopeCompanyIds,
    companyFilter,
  ]);

  const bucketTasks = useMemo(
    () => scopedTasks.filter((t: any) => resolveBucket(t) === bucket),
    [scopedTasks, bucket]
  );

  const counts = useMemo(() => {
    const adminOpen = scopedTasks.filter(
      (t: any) =>
        resolveBucket(t) === "administration" && resolveStatus(t) !== "approved"
    ).length;
    const opsOpen = scopedTasks.filter(
      (t: any) =>
        resolveBucket(t) === "operations" && resolveStatus(t) !== "approved"
    ).length;
    const pendingReview = bucketTasks.filter(
      (t: any) => resolveStatus(t) === "pending_review"
    ).length;
    const overdue = bucketTasks.filter(
      (t: any) =>
        resolveStatus(t) !== "approved" && t.deadline && t.deadline < today
    ).length;
    const recurring = bucketTasks.filter(
      (t: any) => t.recurrence_rule && t.recurrence_rule !== "none"
    ).length;
    const approved = bucketTasks.filter(
      (t: any) => resolveStatus(t) === "approved"
    ).length;
    return { adminOpen, opsOpen, pendingReview, overdue, recurring, approved };
  }, [scopedTasks, bucketTasks, today]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bucketTasks
      .filter((t: any) => {
        const st = resolveStatus(t);
        if (statusFilter && st !== statusFilter) return false;
        if (
          assigneeFilter &&
          String(t.assignee_id || "none") !== assigneeFilter
        ) {
          return false;
        }
        if (
          overdueOnly &&
          (st === "approved" || !t.deadline || t.deadline >= today)
        ) {
          return false;
        }
        if (!q) return true;
        const projName = getProject(t.project_id)?.name || "";
        const empName = getEmployee(t.assignee_id)?.name || "";
        const compName =
          getCompany(t.company_id || getProject(t.project_id)?.company_id)
            ?.name || "";
        return [t.title, t.description, projName, empName, compName].some((v) =>
          (v || "").toLowerCase().includes(q)
        );
      })
      .sort((a: any, b: any) => {
        const rank: Record<TaskStatus, number> = {
          pending_review: 0,
          in_progress: 1,
          todo: 2,
          approved: 3,
        };
        const rDiff = rank[resolveStatus(a)] - rank[resolveStatus(b)];
        if (rDiff !== 0) return rDiff;
        const dA = a.deadline
          ? new Date(`${a.deadline}T00:00:00`).getTime()
          : Infinity;
        const dB = b.deadline
          ? new Date(`${b.deadline}T00:00:00`).getTime()
          : Infinity;
        return dA - dB;
      });
  }, [
    bucketTasks,
    statusFilter,
    assigneeFilter,
    overdueOnly,
    search,
    projects,
    employees,
    companies,
    today,
  ]);

  const filterEmployeesList = useMemo(() => {
    if (companyFilter) {
      return (employees || []).filter((e: any) =>
        employeeBelongsToCompany(e, companyFilter)
      );
    }
    if (isGlobalAdmin) return employees || [];
    return (employees || []).filter((e: any) =>
      scopeCompanyIds.some((cid) => employeeBelongsToCompany(e, cid))
    );
  }, [companyFilter, isGlobalAdmin, employees, scopeCompanyIds]);

  const modalCompanyOptions = useMemo(() => {
    const base = isAdmin
      ? companies || []
      : (companies || []).filter(
          (c: any) =>
            scopeCompanyIds.includes(Number(c.id)) && c.status === "active"
        );
    if (
      taskForm.company_id &&
      !base.some((c: any) => String(c.id) === String(taskForm.company_id))
    ) {
      const existing = (companies || []).find(
        (c: any) => String(c.id) === String(taskForm.company_id)
      );
      if (existing) return [...base, existing];
    }
    return base;
  }, [isAdmin, companies, scopeCompanyIds, taskForm.company_id]);

  const modalEmployeesList = useMemo(() => {
    const scoped = taskForm.company_id
      ? (employees || []).filter((e: any) =>
          employeeBelongsToCompany(e, taskForm.company_id)
        )
      : isGlobalAdmin
      ? employees || []
      : (employees || []).filter((e: any) =>
          scopeCompanyIds.some((cid) => employeeBelongsToCompany(e, cid))
        );
    return scoped.filter(
      (e: any) =>
        e.is_active !== false ||
        (taskForm.assignee_id &&
          String(e.id) === String(taskForm.assignee_id))
    );
  }, [
    taskForm.company_id,
    taskForm.assignee_id,
    employees,
    isGlobalAdmin,
    scopeCompanyIds,
  ]);

  const availableProjects = useMemo(
    () =>
      (projects || []).filter((p: any) => {
        if (
          taskForm.company_id &&
          Number(p.company_id) !== Number(taskForm.company_id)
        ) {
          return false;
        }
        if (
          p.is_archived &&
          (!taskForm.project_id ||
            String(p.id) !== String(taskForm.project_id))
        ) {
          return false;
        }
        return true;
      }),
    [projects, taskForm.company_id, taskForm.project_id]
  );

  const handleCompanyFilterChange = (nextCompanyId: string) => {
    setCompanyFilter(nextCompanyId);
    if (assigneeFilter && assigneeFilter !== "none" && nextCompanyId) {
      const stillInCompany = (employees || []).some(
        (e: any) =>
          String(e.id) === String(assigneeFilter) &&
          employeeBelongsToCompany(e, nextCompanyId)
      );
      if (!stillInCompany) setAssigneeFilter("");
    }
  };

  const activeFilterCount =
    Number(Boolean(canFilterByCompany && companyFilter)) +
    Number(Boolean(statusFilter)) +
    Number(Boolean(canManageTasks && assigneeFilter)) +
    Number(overdueOnly);
  const hasFilters = Boolean(activeFilterCount || search.trim());

  const resetFilters = () => {
    setCompanyFilter("");
    setStatusFilter("");
    setAssigneeFilter("");
    setOverdueOnly(false);
    setSearch("");
  };

  const notifyEmployee = async (
    targetEmployeeId: number | null | undefined,
    compId: number | null | undefined,
    type: string,
    title: string,
    message: string,
    taskId: number
  ) => {
    if (!targetEmployeeId) return;
    await supabase.from("notifications").insert({
      employee_id: Number(targetEmployeeId),
      company_id: compId ? Number(compId) : null,
      type,
      title,
      message,
      entity_type: "task",
      entity_id: taskId,
    });
  };

  const notifyReviewers = async (
    task: any,
    compId: number | null | undefined
  ) => {
    if (task.created_by && Number(task.created_by) !== Number(employeeId)) {
      const creator = getEmployee(task.created_by);
      if (!creator || creator.is_active !== false) {
        await notifyEmployee(
          Number(task.created_by),
          compId,
          "task_review",
          "Task Pending Review",
          `"${task.title}" was submitted for review.`,
          task.id
        );
        return;
      }
    }
    if (!compId) return;
    const compNum = Number(compId);
    const ancestorIds = getAncestorCompanyIds(compNum);

    const reviewers = (employees || []).filter((e: any) => {
      if (e.is_active === false || Number(e.id) === Number(employeeId)) {
        return false;
      }
      const directOpsOrHead =
        (Number(e.company_id) === compNum &&
          (e.access_level === "head" || e.access_level === "ops_manager")) ||
        e.company_roles?.some(
          (cr: any) =>
            Number(cr.company_id) === compNum &&
            (cr.access_level === "head" || cr.access_level === "ops_manager")
        );
      if (directOpsOrHead) return true;

      const parentHead =
        (ancestorIds.includes(Number(e.company_id)) &&
          e.access_level === "head") ||
        e.company_roles?.some(
          (cr: any) =>
            ancestorIds.includes(Number(cr.company_id)) &&
            cr.access_level === "head"
        );
      return Boolean(parentHead);
    });

    if (reviewers.length > 0) {
      await supabase.from("notifications").insert(
        reviewers.map((rev: any) => ({
          employee_id: Number(rev.id),
          company_id: compNum,
          type: "task_review",
          title: "Task Pending Review",
          message: `"${task.title}" was submitted for review.`,
          entity_type: "task",
          entity_id: task.id,
        }))
      );
    }
  };

  const openCreateModal = () => {
    if (!canManageTasks) return;
    setEditingTaskId(null);
    setModalError("");
    const preselectedCompany =
      companyFilter &&
      modalCompanyOptions.some(
        (c: any) => String(c.id) === String(companyFilter)
      )
        ? companyFilter
        : scopeRootId &&
          modalCompanyOptions.some(
            (c: any) => Number(c.id) === Number(scopeRootId)
          )
        ? String(scopeRootId)
        : modalCompanyOptions[0]?.id
        ? String(modalCompanyOptions[0].id)
        : "";

    const draft: TaskFormState = {
      bucket,
      title: "",
      description: "",
      company_id: preselectedCompany,
      project_id: "",
      assignee_id: "",
      deadline: "",
      recurrence_rule: "none",
    };

    setTaskForm(draft);
    setInitialTaskSnapshot(buildTaskSnapshot(draft));
    setShowTaskModal(true);
  };

  const openEditModal = (task: any) => {
    if (!canManageTasks) return;
    const taskBucket = resolveBucket(task);
    const proj = task.project_id ? getProject(task.project_id) : null;
    setEditingTaskId(task.id);
    setModalError("");

    const draft: TaskFormState = {
      bucket: taskBucket,
      title: task.title || "",
      description: task.description || "",
      company_id: String(
        task.company_id || proj?.company_id || scopeRootId || ""
      ),
      project_id: task.project_id ? String(task.project_id) : "",
      assignee_id: task.assignee_id ? String(task.assignee_id) : "",
      deadline: task.deadline || "",
      recurrence_rule: (task.recurrence_rule || "none") as RecurrenceRule,
    };

    setTaskForm(draft);
    setInitialTaskSnapshot(buildTaskSnapshot(draft));
    setShowTaskModal(true);
  };

  const openProofModal = (task: any) => {
    const initLink = task.proof_link || "";
    const initNote = task.proof_note || "";
    setProofError("");
    setProofTask(task);
    setProofLink(initLink);
    setProofNote(initNote);
    setInitialProofSnapshot(buildProofSnapshot(initLink, initNote));
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageTasks || !hasTaskChanges || busy) return;
    setModalError("");

    if (!taskForm.title.trim()) {
      return setModalError("Enter a task title.");
    }
    if (taskForm.bucket === "operations" && !taskForm.project_id) {
      return setModalError("Operations tasks must be linked to a project.");
    }

    const selectedProj = taskForm.project_id
      ? getProject(Number(taskForm.project_id))
      : null;
    const finalCompanyId =
      selectedProj?.company_id ||
      (taskForm.company_id
        ? Number(taskForm.company_id)
        : scopeRootId != null
        ? Number(scopeRootId)
        : null);

    if (
      !isAdmin &&
      (finalCompanyId == null ||
        !scopeCompanyIds.includes(Number(finalCompanyId)))
    ) {
      return setModalError("Select an authorized company for this task.");
    }

    setBusy(true);
    try {
      const recurrence: RecurrenceRule =
        taskForm.bucket === "administration"
          ? taskForm.recurrence_rule
          : "none";
      const nextRecDate = computeNextRecurrence(
        taskForm.deadline || today,
        recurrence
      );

      const payload = {
        bucket: taskForm.bucket,
        company_id: finalCompanyId,
        project_id:
          taskForm.bucket === "operations" ? Number(taskForm.project_id) : null,
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || null,
        assignee_id: taskForm.assignee_id ? Number(taskForm.assignee_id) : null,
        deadline: taskForm.deadline || null,
        recurrence_rule: recurrence,
        next_recurrence_date: nextRecDate,
      };

      if (editingTaskId) {
        const previous = (tasks || []).find((t: any) => t.id === editingTaskId);
        const { error } = await supabase
          .from("project_tasks")
          .update(payload)
          .eq("id", editingTaskId);
        if (error) throw error;

        if (
          payload.assignee_id &&
          Number(previous?.assignee_id) !== Number(payload.assignee_id)
        ) {
          await notifyEmployee(
            payload.assignee_id,
            finalCompanyId,
            "task_assigned",
            "Task Assigned",
            `"${payload.title}"${
              payload.deadline ? ` · Due ${formatDate(payload.deadline)}` : ""
            }`,
            editingTaskId
          );
        }
        showNotice("Task updated.");
      } else {
        const { data, error } = await supabase
          .from("project_tasks")
          .insert({
            ...payload,
            created_by: employeeId || null,
            status: "todo",
            is_completed: false,
          })
          .select("id")
          .single();
        if (error) throw error;

        if (payload.assignee_id && data?.id) {
          await notifyEmployee(
            payload.assignee_id,
            finalCompanyId,
            "task_assigned",
            `New ${
              payload.bucket === "administration"
                ? "Administration"
                : "Operations"
            } Task`,
            `"${payload.title}"${
              payload.deadline ? ` · Due ${formatDate(payload.deadline)}` : ""
            }`,
            data.id
          );
        }
        showNotice("Task created.");
      }

      closeTaskModal();
      await fetchAllData();
    } catch (err: any) {
      setModalError(err.message || "Could not save task.");
    } finally {
      setBusy(false);
    }
  };

  const handleStartTask = async (task: any) => {
    setBusy(true);
    setErrorBanner("");
    try {
      const { error } = await supabase
        .from("project_tasks")
        .update({ status: "in_progress", is_completed: false })
        .eq("id", task.id);
      if (error) throw error;
      await fetchAllData();
      showNotice("Task moved to In Progress.");
    } catch (err: any) {
      setErrorBanner(err.message || "Could not update task.");
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitProof = async (e: FormEvent) => {
    e.preventDefault();
    if (!proofTask || !hasProofChanges || busy) return;
    setProofError("");

    const rawLink = proofLink.trim();
    const note = proofNote.trim();
    if (!rawLink && !note) {
      return setProofError(
        "Add a proof link or a completion note before submitting."
      );
    }

    const normalizedLink = rawLink ? normalizeProofUrl(rawLink) : "";
    if (rawLink && !normalizedLink) {
      return setProofError(
        "Enter a valid web URL (starting with https:// or a domain name)."
      );
    }

    setBusy(true);
    try {
      const { error } = await supabase
        .from("project_tasks")
        .update({
          status: "pending_review",
          is_completed: false,
          proof_link: normalizedLink || null,
          proof_note: note || null,
        })
        .eq("id", proofTask.id);
      if (error) throw error;

      const proj = proofTask.project_id
        ? getProject(proofTask.project_id)
        : null;
      await notifyReviewers(
        proofTask,
        proofTask.company_id || proj?.company_id || null
      );

      closeProofModal();
      await fetchAllData();
      showNotice("Submitted for review.");
    } catch (err: any) {
      setProofError(err.message || "Could not submit proof.");
    } finally {
      setBusy(false);
    }
  };

  const handleApproveTask = async (task: any) => {
    if (!canManageTasks) return;
    setBusy(true);
    setErrorBanner("");
    try {
      const { error } = await supabase
        .from("project_tasks")
        .update({
          status: "approved",
          is_completed: true,
          reviewed_by: employeeId || null,
          reviewed_at: new Date().toISOString(),
          revision_note: null,
        })
        .eq("id", task.id);
      if (error) throw error;

      await notifyEmployee(
        task.assignee_id,
        task.company_id || null,
        "task_approved",
        "Task Approved",
        `"${task.title}" has been approved and closed.`,
        task.id
      );

      await fetchAllData();
      showNotice("Task approved and closed.");
    } catch (err: any) {
      setErrorBanner(err.message || "Could not approve task.");
    } finally {
      setBusy(false);
    }
  };

  const handleRequestRevision = async (e: FormEvent) => {
    e.preventDefault();
    if (!revisionTask || !canManageTasks || !hasRevisionChanges || busy) return;
    setRevisionError("");

    setBusy(true);
    try {
      const { error } = await supabase
        .from("project_tasks")
        .update({
          status: "in_progress",
          is_completed: false,
          reviewed_by: employeeId || null,
          reviewed_at: new Date().toISOString(),
          revision_note: revisionNote.trim(),
        })
        .eq("id", revisionTask.id);
      if (error) throw error;

      await notifyEmployee(
        revisionTask.assignee_id,
        revisionTask.company_id || null,
        "task_revision",
        "Revision Requested",
        `"${revisionTask.title}" returned to In Progress: ${revisionNote.trim()}`,
        revisionTask.id
      );

      closeRevisionModal();
      await fetchAllData();
      showNotice("Returned to In Progress for revision.");
    } catch (err: any) {
      setRevisionError(err.message || "Could not request revision.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !canDeleteTasks) return;
    setBusy(true);
    setErrorBanner("");
    try {
      const { error } = await supabase
        .from("project_tasks")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;
      setDeleteTarget(null);
      await fetchAllData();
      showNotice("Task deleted.");
    } catch (err: any) {
      setErrorBanner(err.message || "Could not delete task.");
      setDeleteTarget(null);
    } finally {
      setBusy(false);
    }
  };

  if (!user) return null;

  if (isMarketing) {
    return (
      <div className="mx-auto my-12 max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:my-20 sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Task Manager Restricted
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Central Marketing accounts have access to Leads & Ad ROI only. Contact
          a Global Admin if you need operational task access.
        </p>
      </div>
    );
  }

  const labelCls =
    "grid content-start gap-1.5 text-xs font-semibold text-slate-600";
  const activeCompanyFilter = companyFilter
    ? Number(companyFilter)
    : !isGlobalAdmin
    ? scopeRootId
    : null;
  const scopeLabel = activeCompanyFilter
    ? (getCompany(activeCompanyFilter)?.name || "WORKSPACE").toUpperCase()
    : isStaff
    ? "MY TASKS"
    : "TASK MANAGEMENT";
  const showCompanyBadge =
    (isGlobalAdmin || scopeCompanyIds.length > 1) && !companyFilter;

  return (
    <section className="mx-auto w-full max-w-[1400px] space-y-4 pb-20 text-[#0f172a] sm:space-y-6 sm:pb-8">
      {notice && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-[#142352] px-4 py-2.5 text-sm font-semibold text-white shadow-lg sm:bottom-6 sm:left-auto sm:right-6 sm:translate-x-0"
        >
          <Check size={15} className="shrink-0 text-emerald-400" />
          <span className="truncate">{notice}</span>
        </div>
      )}

      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb] sm:text-[11px]">
            {scopeLabel}
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0f172a] sm:mt-2.5 sm:text-[38px] sm:leading-none">
            {isStaff ? "My Tasks." : "Tasks."}
          </h1>
        </div>

        {canManageTasks && (
          <button
            type="button"
            onClick={openCreateModal}
            className={`${btnPrimary} w-full sm:w-auto`}
          >
            <Plus size={16} />
            New {bucket === "administration" ? "Admin" : "Operations"} Task
          </button>
        )}
      </header>

      {/* Bucket Tabs + Quick Stat Filters */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-0 sm:flex-row sm:items-end sm:justify-between">
        <div className={`flex gap-6 overflow-x-auto ${hideScrollbar}`}>
          {[
            {
              id: "administration" as const,
              label: "Administration",
              count: counts.adminOpen,
            },
            {
              id: "operations" as const,
              label: "Operations",
              count: counts.opsOpen,
            },
          ].map((item) => {
            const active = bucket === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setBucket(item.id);
                  setStatusFilter("");
                  setOverdueOnly(false);
                }}
                className={`relative inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap pb-3 text-sm font-bold transition ${
                  active
                    ? "text-[#142352]"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    active
                      ? "bg-[#eff5ff] text-[#1d4ed8]"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {item.count}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#1f2f7a]"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div
          className={`flex items-center gap-2 overflow-x-auto pb-3 text-xs font-semibold text-slate-500 ${hideScrollbar}`}
        >
          <button
            type="button"
            aria-pressed={statusFilter === "pending_review"}
            onClick={() =>
              setStatusFilter((prev) =>
                prev === "pending_review" ? "" : "pending_review"
              )
            }
            className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 transition ${
              statusFilter === "pending_review"
                ? "border-amber-300 bg-amber-50 text-amber-800"
                : counts.pendingReview > 0
                ? "border-amber-200 bg-white text-amber-800 hover:bg-amber-50"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Pending Review{" "}
            <strong className="tabular-nums">{counts.pendingReview}</strong>
          </button>

          <button
            type="button"
            aria-pressed={overdueOnly}
            onClick={() => setOverdueOnly((v) => !v)}
            className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 transition ${
              overdueOnly
                ? "border-rose-300 bg-rose-50 text-rose-700"
                : counts.overdue > 0
                ? "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            Overdue <strong className="tabular-nums">{counts.overdue}</strong>
          </button>

          {bucket === "operations" ? (
            <button
              type="button"
              aria-pressed={statusFilter === "approved"}
              onClick={() =>
                setStatusFilter((prev) =>
                  prev === "approved" ? "" : "approved"
                )
              }
              className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 transition ${
                statusFilter === "approved"
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              Approved{" "}
              <strong className="tabular-nums text-[#0f172a]">
                {counts.approved}
              </strong>
            </button>
          ) : (
            <span className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-600">
              Recurring{" "}
              <strong className="tabular-nums text-[#0f172a]">
                {counts.recurring}
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-2">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search
              size={16}
              className="pointer-events-none absolute left-3 text-slate-400"
              aria-hidden="true"
            />
            <input
              aria-label="Search tasks"
              placeholder={
                bucket === "administration"
                  ? "Search task, category, or assignee..."
                  : "Search deliverable, project, or assignee..."
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-[42px] w-full rounded-xl bg-transparent pl-9 pr-9 text-base text-slate-900 placeholder:text-slate-400 outline-none sm:text-sm"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            aria-expanded={showFiltersMobile}
            onClick={() => setShowFiltersMobile((v) => !v)}
            className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition lg:hidden ${
              activeFilterCount > 0
                ? "border-[#1f2f7a]/35 bg-[#eff5ff] text-[#142352]"
                : "border-slate-200 bg-[#f8fafc] text-slate-700"
            }`}
          >
            <SlidersHorizontal size={14} />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1f2f7a] px-1 text-[10px] font-bold text-white tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>

          <div className="hidden items-center gap-2 lg:flex">
            {canFilterByCompany && (
              <select
                aria-label="Filter by company"
                className={`${selectPillCls} max-w-[190px]`}
                value={companyFilter}
                onChange={(e) => handleCompanyFilterChange(e.target.value)}
              >
                <option value="">
                  {isGlobalAdmin ? "All Companies" : "All Divisions"}
                </option>
                {filterableCompanies.map((c: any) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                    {c.status === "on_hold" ? " (On Hold)" : ""}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter by status"
              className={`${selectPillCls} min-w-[138px]`}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="pending_review">Pending Review</option>
              <option value="approved">Approved</option>
            </select>

            {canManageTasks && (
              <div className="w-[188px] shrink-0">
                <AssigneeSearchDropdown
                  employees={filterEmployeesList}
                  companies={companies || []}
                  value={assigneeFilter}
                  onChange={setAssigneeFilter}
                  allowAll
                  variant="pill"
                  ariaLabel="Search and filter by assignee"
                />
              </div>
            )}

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset filters"
                aria-label="Reset filters"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>
        </div>

        {showFiltersMobile && (
          <div className="mt-2 grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 sm:grid-cols-2 lg:hidden">
            {canFilterByCompany && (
              <select
                aria-label="Filter by company"
                className={selectPillCls}
                value={companyFilter}
                onChange={(e) => handleCompanyFilterChange(e.target.value)}
              >
                <option value="">
                  {isGlobalAdmin ? "All Companies" : "All Divisions"}
                </option>
                {filterableCompanies.map((c: any) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                    {c.status === "on_hold" ? " (On Hold)" : ""}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter by status"
              className={selectPillCls}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="pending_review">Pending Review</option>
              <option value="approved">Approved</option>
            </select>

            {canManageTasks && (
              <div className={canFilterByCompany ? "sm:col-span-2" : ""}>
                <AssigneeSearchDropdown
                  employees={filterEmployeesList}
                  companies={companies || []}
                  value={assigneeFilter}
                  onChange={setAssigneeFilter}
                  allowAll
                  fullWidthMenu
                  variant="pill"
                  ariaLabel="Search and filter by assignee"
                />
              </div>
            )}

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 sm:col-span-2"
              >
                <RotateCcw size={13} /> Clear filters
              </button>
            )}
          </div>
        )}
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            {errorBanner}
          </span>
          <button
            type="button"
            onClick={() => setErrorBanner("")}
            className="text-xs font-bold underline underline-offset-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center sm:px-6 sm:py-16">
          <p className="text-base font-bold text-[#0f172a]">
            {bucketTasks.length
              ? "No tasks match these filters"
              : `No ${bucket} tasks yet`}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500">
            {bucketTasks.length
              ? "Try clearing your search or selecting another company, status, or assignee."
              : isStaff
              ? "Tasks assigned to you will appear here."
              : bucket === "administration"
              ? "Track registrations, legal documentation, renewals, payroll, and audits here."
              : "Link major project deliverables to keep milestones on schedule."}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            {hasFilters ? (
              <button
                type="button"
                className={btnSecondary}
                onClick={resetFilters}
              >
                Clear Filters
              </button>
            ) : canManageTasks ? (
              <button
                type="button"
                className={btnPrimary}
                onClick={openCreateModal}
              >
                <Plus size={16} /> New{" "}
                {bucket === "administration" ? "Admin" : "Operations"} Task
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task: any) => {
            const status = resolveStatus(task);
            const meta = STATUS_META[status];
            const assignee = getEmployee(task.assignee_id);
            const reviewer = getEmployee(task.reviewed_by);
            const proj = getProject(task.project_id);
            const comp = getCompany(task.company_id || proj?.company_id);
            const isOverdue =
              status !== "approved" &&
              Boolean(task.deadline) &&
              task.deadline < today;
            const isDueToday =
              status !== "approved" &&
              Boolean(task.deadline) &&
              task.deadline === today;
            const isDueTomorrow =
              status !== "approved" &&
              Boolean(task.deadline) &&
              task.deadline === tomorrow;
            const isMyTask = Number(task.assignee_id) === Number(employeeId);
            const proofHref = normalizeProofUrl(task.proof_link);

            const hasWorkflowActions =
              (status === "todo" && (isMyTask || canManageTasks)) ||
              ((status === "todo" || status === "in_progress") &&
                (isMyTask || canManageTasks)) ||
              (status === "pending_review" && canManageTasks);

            const waNum = cleanPhoneForWA(assignee?.phone);
            const waText = encodeURIComponent(
              `Hello ${assignee?.name || ""}, reminder regarding task "${
                task.title
              }"${
                task.deadline ? ` (Due: ${formatDate(task.deadline)})` : ""
              }. Please update the status.`
            );

            return (
              <article
                key={task.id}
                className={`rounded-2xl border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition sm:p-5 ${
                  status === "pending_review"
                    ? "border-amber-300"
                    : isOverdue
                    ? "border-rose-300"
                    : "border-slate-200/90 hover:border-slate-300"
                }`}
              >
                <div className="flex flex-col gap-3.5 lg:flex-row lg:items-start lg:justify-between lg:gap-4">
                  {/* Left: Badges, Title, Metadata */}
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.badge}`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${meta.dot}`}
                          aria-hidden="true"
                        />
                        {meta.label}
                      </span>

                      {task.recurrence_rule &&
                        task.recurrence_rule !== "none" && (
                          <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-slate-200 bg-[#f8fafc] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                            <Repeat
                              size={11}
                              className="shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">
                              {
                                RECURRENCE_LABELS[
                                  task.recurrence_rule as RecurrenceRule
                                ]
                              }
                              {task.next_recurrence_date
                                ? ` · Next ${formatDate(
                                    task.next_recurrence_date
                                  )}`
                                : ""}
                            </span>
                          </span>
                        )}

                      {proj && (
                        <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#dbeafe] bg-[#eff5ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#1d4ed8]">
                          <FolderKanban
                            size={11}
                            className="shrink-0"
                            aria-hidden="true"
                          />
                          <span className="truncate">
                            {proj.name}
                            {proj.is_archived ? " (Archived)" : ""}
                          </span>
                        </span>
                      )}

                      {showCompanyBadge && comp && (
                        <span className="max-w-full truncate rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          {comp.name}
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="break-words text-[15px] font-bold leading-snug text-[#0f172a] sm:text-base">
                        {task.title}
                      </h3>
                      {task.description && (
                        <p className="mt-1 break-words text-sm leading-relaxed text-slate-600">
                          {task.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-slate-500">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <User
                          size={13}
                          className="shrink-0 text-slate-400"
                          aria-hidden="true"
                        />
                        <span className="truncate font-semibold text-slate-700">
                          {assignee?.name || "Unassigned"}
                          {assignee?.is_active === false ? " (Inactive)" : ""}
                        </span>
                      </span>

                      {task.deadline && (
                        <span
                          className={`inline-flex items-center gap-1.5 tabular-nums ${
                            isOverdue
                              ? "font-bold text-rose-700"
                              : isDueToday
                              ? "font-bold text-amber-800"
                              : "text-slate-600"
                          }`}
                        >
                          {isOverdue ? (
                            <AlertCircle size={13} aria-hidden="true" />
                          ) : isDueToday || isDueTomorrow ? (
                            <Clock size={13} aria-hidden="true" />
                          ) : (
                            <Calendar
                              size={13}
                              className="text-slate-400"
                              aria-hidden="true"
                            />
                          )}
                          {isOverdue
                            ? `Overdue · ${formatDate(task.deadline)}`
                            : isDueToday
                            ? "Due today"
                            : isDueTomorrow
                            ? "Due tomorrow"
                            : `Due ${formatDate(task.deadline)}`}
                        </span>
                      )}

                      {reviewer && status === "approved" && (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                          <ShieldCheck size={13} aria-hidden="true" />
                          Approved by {reviewer.name}
                        </span>
                      )}
                    </div>

                    {(proofHref || task.proof_note) && (
                      <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 text-xs">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Submitted Proof
                        </p>
                        {task.proof_note && (
                          <p className="mt-1 break-words text-[13px] leading-relaxed text-slate-700">
                            {task.proof_note}
                          </p>
                        )}
                        {proofHref && (
                          <a
                            href={proofHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 inline-flex min-h-[32px] items-center gap-1.5 font-semibold text-[#1f2f7a] hover:underline"
                          >
                            <ExternalLink size={13} /> Open Proof Link
                          </a>
                        )}
                      </div>
                    )}

                    {task.revision_note && status === "in_progress" && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-800">
                        <span className="font-bold">Revision note: </span>
                        {task.revision_note}
                      </div>
                    )}
                  </div>

                  {/* Right / Mobile Bottom Action Bar */}
                  {(hasWorkflowActions || canManageTasks) && (
                    <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between lg:shrink-0 lg:justify-end lg:border-t-0 lg:pt-0">
                      {hasWorkflowActions && (
                        <div className="flex w-full items-center gap-2 sm:w-auto">
                          {status === "todo" && (isMyTask || canManageTasks) && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleStartTask(task)}
                              className={`${btnCompactSecondary} flex-1 sm:flex-none`}
                            >
                              <Play size={13} /> Start
                            </button>
                          )}

                          {(status === "todo" || status === "in_progress") &&
                            (isMyTask || canManageTasks) && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => openProofModal(task)}
                                className={`${btnCompactPrimary} flex-1 sm:flex-none`}
                              >
                                <Send size={13} /> Submit Proof
                              </button>
                            )}

                          {status === "pending_review" && canManageTasks && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setRevisionError("");
                                  setRevisionTask(task);
                                  setRevisionNote("");
                                }}
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 sm:min-h-[38px] sm:flex-none"
                              >
                                <RotateCcw size={13} /> Request Revision
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleApproveTask(task)}
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none sm:min-h-[38px] sm:flex-none"
                              >
                                <Check size={14} /> Approve
                              </button>
                            </>
                          )}
                        </div>
                      )}

                      {canManageTasks && (
                        <div className="flex items-center justify-end gap-2 sm:ml-auto lg:ml-1 lg:gap-1.5">
                          {status !== "approved" && assignee && waNum && (
                            <a
                              href={`https://wa.me/${waNum}?text=${waText}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Send WhatsApp reminder to ${assignee.name}`}
                              title="WhatsApp reminder"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 sm:h-9 sm:w-9"
                            >
                              <MessageCircle size={16} className="sm:h-[15px] sm:w-[15px]" />
                            </a>
                          )}
                          {status !== "approved" && assignee?.email && (
                            <a
                              href={`mailto:${assignee.email}?subject=${encodeURIComponent(
                                `Task Reminder: ${task.title}`
                              )}&body=${waText}`}
                              aria-label={`Send email reminder to ${assignee.name}`}
                              title="Email reminder"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-[#f8fafc] text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:h-9 sm:w-9"
                            >
                              <Mail size={16} className="sm:h-[15px] sm:w-[15px]" />
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEditModal(task)}
                            aria-label={`Edit ${task.title}`}
                            title="Edit task"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-[#1f2f7a] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-300 sm:h-9 sm:w-9"
                          >
                            <Pencil size={15} className="sm:h-[14px] sm:w-[14px]" />
                          </button>
                          {canDeleteTasks && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setDeleteTarget(task)}
                              aria-label={`Delete ${task.title}`}
                              title="Delete task"
                              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-300 sm:h-9 sm:w-9"
                            >
                              <Trash2 size={15} className="sm:h-[14px] sm:w-[14px]" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Task Modal */}
      {showTaskModal && canManageTasks && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingTaskId ? "Edit Task" : "New Task"}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => !busy && closeTaskModal()}
        >
          <form
            onSubmit={handleSaveTask}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />

            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 pb-4 pt-3 sm:px-6 sm:pt-5">
              <div>
                <h3 className="text-lg font-bold text-[#0f172a]">
                  {editingTaskId ? "Edit Task" : "New Task"}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {taskForm.bucket === "administration"
                    ? "Governance, legal, hiring, renewals, payroll, or audits."
                    : "Deliverable linked to an active converted project."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                disabled={busy}
                onClick={closeTaskModal}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
              {modalError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  {modalError}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <label className={labelCls}>
                  Category *
                  <select
                    className={inputCls}
                    value={taskForm.bucket}
                    onChange={(e) =>
                      setTaskForm({
                        ...taskForm,
                        bucket: e.target.value as TaskBucket,
                        project_id: "",
                        recurrence_rule: "none",
                      })
                    }
                  >
                    <option value="administration">Administration</option>
                    <option value="operations">Operations</option>
                  </select>
                </label>

                <label className={labelCls}>
                  Company
                  <select
                    className={inputCls}
                    disabled={
                      (isAdmin && Boolean(activeWorkspace)) ||
                      (!isAdmin && modalCompanyOptions.length <= 1)
                    }
                    value={taskForm.company_id}
                    onChange={(e) =>
                      setTaskForm({
                        ...taskForm,
                        company_id: e.target.value,
                        project_id: "",
                        assignee_id: "",
                      })
                    }
                  >
                    <option value="">Select company</option>
                    {modalCompanyOptions.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.status === "on_hold" ? " (On Hold)" : ""}
                      </option>
                    ))}
                  </select>
                </label>

                {taskForm.bucket === "operations" && (
                  <label className={`${labelCls} sm:col-span-2`}>
                    Linked Project *
                    <select
                      required
                      className={inputCls}
                      value={taskForm.project_id}
                      onChange={(e) =>
                        setTaskForm({ ...taskForm, project_id: e.target.value })
                      }
                    >
                      <option value="">Select project</option>
                      {availableProjects.map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.is_archived ? " (Archived)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className={`${labelCls} sm:col-span-2`}>
                  Task Title *
                  <input
                    required
                    className={inputCls}
                    placeholder={
                      taskForm.bucket === "administration"
                        ? "e.g., Monthly Payroll, GST Filing, Meta Ads Audit"
                        : "e.g., 3D Design Submission, Permit Approval"
                    }
                    value={taskForm.title}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, title: e.target.value })
                    }
                  />
                </label>

                <div className={labelCls}>
                  <span>Assignee</span>
                  <AssigneeSearchDropdown
                    employees={modalEmployeesList}
                    companies={companies || []}
                    value={taskForm.assignee_id}
                    onChange={(val) =>
                      setTaskForm({ ...taskForm, assignee_id: val })
                    }
                    allowAll={false}
                    fullWidthMenu
                    variant="field"
                    ariaLabel="Search and select assignee"
                  />
                </div>

                <label className={labelCls}>
                  Deadline
                  <input
                    type="date"
                    className={inputCls}
                    value={taskForm.deadline}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, deadline: e.target.value })
                    }
                  />
                </label>

                {taskForm.bucket === "administration" && (
                  <label className={`${labelCls} sm:col-span-2`}>
                    Recurrence
                    <select
                      className={inputCls}
                      value={taskForm.recurrence_rule}
                      onChange={(e) =>
                        setTaskForm({
                          ...taskForm,
                          recurrence_rule: e.target.value as RecurrenceRule,
                        })
                      }
                    >
                      <option value="none">One-time</option>
                      <option value="weekly">Weekly (repeats every 7 days)</option>
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">
                        Quarterly (every 3 months)
                      </option>
                    </select>
                    {taskForm.recurrence_rule !== "none" && (
                      <span className="text-[11px] font-normal text-slate-500">
                        Next instance auto-generated on{" "}
                        {formatDate(
                          computeNextRecurrence(
                            taskForm.deadline || today,
                            taskForm.recurrence_rule
                          )
                        )}
                        .
                      </span>
                    )}
                  </label>
                )}

                <label className={`${labelCls} sm:col-span-2`}>
                  Notes
                  <textarea
                    rows={3}
                    className={inputCls}
                    placeholder="Instructions, checklist, or expected deliverable format..."
                    value={taskForm.description}
                    onChange={(e) =>
                      setTaskForm({ ...taskForm, description: e.target.value })
                    }
                  />
                </label>
              </div>
            </div>

            <div className="flex shrink-0 gap-2 border-t border-slate-100 bg-[#f8fafc] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:justify-end sm:px-6">
              <button
                type="button"
                className={`${btnSecondary} flex-1 sm:flex-none`}
                disabled={busy}
                onClick={closeTaskModal}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !hasTaskChanges}
                className={`${btnPrimary} flex-1 sm:flex-none`}
              >
                {busy
                  ? "Saving..."
                  : editingTaskId
                  ? "Save Changes"
                  : "Create Task"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Proof Submission Modal */}
      {proofTask && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Submit Proof for Review"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => !busy && closeProofModal()}
        >
          <form
            onSubmit={handleSubmitProof}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />

            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 pb-4 pt-3 sm:px-6 sm:pt-5">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-[#0f172a]">
                  Submit Proof
                </h3>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {proofTask.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                disabled={busy}
                onClick={closeProofModal}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
              {proofError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  {proofError}
                </p>
              )}

              <label className={labelCls}>
                <span className="inline-flex items-center gap-1.5">
                  <Link2 size={13} /> Proof Link (Google Drive, Figma, or URL)
                </span>
                <input
                  type="text"
                  inputMode="url"
                  className={inputCls}
                  placeholder="https://drive.google.com/..."
                  value={proofLink}
                  onChange={(e) => setProofLink(e.target.value)}
                />
              </label>

              <label className={labelCls}>
                Completion Note
                <textarea
                  rows={3}
                  className={inputCls}
                  placeholder="Summarize what was completed..."
                  value={proofNote}
                  onChange={(e) => setProofNote(e.target.value)}
                />
              </label>
            </div>

            <div className="flex shrink-0 gap-2 border-t border-slate-100 bg-[#f8fafc] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:justify-end sm:px-6">
              <button
                type="button"
                className={`${btnSecondary} flex-1 sm:flex-none`}
                disabled={busy}
                onClick={closeProofModal}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !hasProofChanges}
                className={`${btnPrimary} flex-1 sm:flex-none`}
              >
                {busy ? "Submitting..." : "Mark Pending Review"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Request Revision Modal */}
      {revisionTask && canManageTasks && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Request Revision"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => !busy && closeRevisionModal()}
        >
          <form
            onSubmit={handleRequestRevision}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" />

            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 pb-4 pt-3 sm:px-6 sm:pt-5">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-[#0f172a]">
                  Request Revision
                </h3>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  Returns "{revisionTask.title}" to In Progress.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                disabled={busy}
                onClick={closeRevisionModal}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
              {revisionError && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  {revisionError}
                </p>
              )}

              <label className={labelCls}>
                Revision Instructions *
                <textarea
                  required
                  rows={3}
                  className={inputCls}
                  placeholder="State clearly what needs to be updated..."
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                />
              </label>
            </div>

            <div className="flex shrink-0 gap-2 border-t border-slate-100 bg-[#f8fafc] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:justify-end sm:px-6">
              <button
                type="button"
                className={`${btnSecondary} flex-1 sm:flex-none`}
                disabled={busy}
                onClick={closeRevisionModal}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !hasRevisionChanges}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:hover:bg-slate-200 sm:min-h-[42px] sm:flex-none"
              >
                {busy ? "Sending..." : "Send Back"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && canDeleteTasks && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete Task"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => !busy && setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-t-3xl border border-slate-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="mx-auto -mt-1 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
            <div>
              <h3 className="text-lg font-bold text-[#0f172a]">Delete Task</h3>
              <p className="mt-1 text-sm text-slate-600">
                Permanently remove{" "}
                <strong className="text-[#0f172a]">{deleteTarget.title}</strong>
                ? This action cannot be undone.
              </p>
            </div>
            <div className="flex gap-2 border-t border-slate-100 pt-4 sm:justify-end">
              <button
                type="button"
                className={`${btnSecondary} flex-1 sm:flex-none`}
                disabled={busy}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`${btnDanger} flex-1 sm:flex-none`}
                disabled={busy}
                onClick={() => void handleConfirmDelete()}
              >
                {busy ? "Deleting..." : "Delete Task"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}