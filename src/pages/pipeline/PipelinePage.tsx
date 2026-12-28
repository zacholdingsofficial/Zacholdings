import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  ArrowRightLeft,
  Building2,
  CalendarClock,
  Check,
  ChevronRight,
  FileSignature,
  FolderPlus,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { getSubtreeCompanyIds, useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

const ACTIVE_STAGES = [
  "new_lead",
  "contacted",
  "proposal_sent",
  "negotiation",
  "on_hold",
  "agreement_pending",
] as const;

const CLOSED_STAGES = ["converted", "lost"] as const;
const ALL_STAGES = [...ACTIVE_STAGES, ...CLOSED_STAGES] as const;

type LeadStage = (typeof ALL_STAGES)[number];
type PipelineTab = "active" | "closed" | "all";

const SOURCES = [
  { value: "manual", label: "Manual Entry" },
  { value: "radix_app", label: "RADIX App" },
  { value: "meta_ads", label: "Meta Ads" },
  { value: "website", label: "Website" },
  { value: "referral", label: "Referral" },
] as const;

type Lead = {
  id: number;
  company_id: number;
  company_name?: string | null;
  customer_id: number | null;
  parent_lead_id: number | null;
  title: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  location: string | null;
  source: string | null;
  status: LeadStage | string;
  expected_value: number;
  follow_up_date: string | null;
  next_followup_at: string | null;
  reopen_date: string | null;
  loss_reason: string | null;
  sla_status: "normal" | "yellow_12h" | "red_24h" | "paused" | string;
  is_ibp: boolean;
  notes: string | null;
  assigned_to: number | null;
  created_by: number | null;
  project_id: number | null;
  created_at: string;
  updated_at: string;
  is_mine?: boolean;
};

type MarketingRoiRow = {
  id: number;
  company_id: number;
  company_name: string | null;
  source: string | null;
  status: LeadStage | string;
  expected_value: number;
  loss_reason: string | null;
  is_ibp: boolean;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  is_mine: boolean;
};

const STAGE_META: Record<
  string,
  { label: string; badge: string; dot: string; text: string }
> = {
  new_lead: {
    label: "New Lead",
    badge: "bg-[#eef4ff] text-[#1d4ed8] border-[#dbeafe]",
    dot: "bg-[#2563eb]",
    text: "text-[#1d4ed8]",
  },
  contacted: {
    label: "Contacted",
    badge: "bg-sky-50 text-sky-700 border-sky-200/80",
    dot: "bg-sky-600",
    text: "text-sky-700",
  },
  proposal_sent: {
    label: "Proposal Sent",
    badge: "bg-amber-50 text-amber-800 border-amber-200/80",
    dot: "bg-amber-500",
    text: "text-amber-800",
  },
  negotiation: {
    label: "Negotiation",
    badge: "bg-slate-100 text-slate-800 border-slate-200",
    dot: "bg-slate-600",
    text: "text-slate-800",
  },
  on_hold: {
    label: "On Hold",
    badge: "bg-slate-100 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
    text: "text-slate-600",
  },
  agreement_pending: {
    label: "Agreement Pending",
    badge: "bg-[#eef2ff] text-[#142352] border-[#c7d2fe]",
    dot: "bg-[#1f2f7a]",
    text: "text-[#142352]",
  },
  converted: {
    label: "Converted",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dot: "bg-emerald-600",
    text: "text-emerald-700",
  },
  lost: {
    label: "Lost",
    badge: "bg-rose-50 text-rose-700 border-rose-200/80",
    dot: "bg-rose-500",
    text: "text-rose-700",
  },
};

const SOURCE_LABELS: Record<string, string> = {
  manual: "Manual Entry",
  radix_app: "RADIX App",
  meta_ads: "Meta Ads",
  website: "Website",
  referral: "Referral",
};

const inputCls =
  "w-full min-w-0 min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition sm:text-sm focus:border-[#1f2f7a] focus:outline-none focus:ring-4 focus:ring-blue-900/10 disabled:bg-slate-50 disabled:text-slate-500";
const selectPillCls =
  "min-h-[40px] rounded-xl border border-slate-200/80 bg-[#f8fafc] px-3 py-2 text-sm font-semibold text-slate-700 outline-none transition hover:bg-slate-100/80 focus:border-[#1f2f7a] focus:bg-white cursor-pointer";
const btnPrimary =
  "inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full bg-[#1f2f7a] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f2f7a]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:hover:bg-slate-200";
const btnSecondary =
  "inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100";
const btnDanger =
  "inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100";

const todayISO = () => new Date().toLocaleDateString("en-CA");
const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN");
const isOpenLead = (l: { status: string }) =>
  l.status !== "converted" && l.status !== "lost";

const buildLeadSnapshot = (l: Partial<Lead> | null) =>
  JSON.stringify({
    company_id: l?.company_id ? Number(l.company_id) : null,
    contact_name: (l?.contact_name ?? "").trim(),
    phone: (l?.phone ?? "").trim(),
    location: (l?.location ?? "").trim(),
    source: l?.source || "manual",
    status: l?.status || "new_lead",
    expected_value: Number(l?.expected_value || 0),
    follow_up_date: l?.follow_up_date || "",
    reopen_date: l?.status === "on_hold" ? l?.reopen_date || "" : "",
    loss_reason: l?.status === "lost" ? (l?.loss_reason ?? "").trim() : "",
    notes: (l?.notes ?? "").trim(),
    assigned_to: l?.assigned_to ? Number(l.assigned_to) : null,
  });

const cleanPhoneForWA = (phone: string | null) => {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
};

const buildWhatsAppUrl = (lead: Lead, companyName: string) => {
  const num = cleanPhoneForWA(lead.phone);
  if (!num) return "";
  const greeting = `Hello ${lead.contact_name || "there"}, greetings from ${
    companyName || "Zac Holdings"
  }. Thank you for your enquiry. How can we assist you?`;
  return `https://wa.me/${num}?text=${encodeURIComponent(greeting)}`;
};

const computeLiveSla = (
  lead: Lead
): "normal" | "yellow_12h" | "red_24h" | "paused" => {
  if (lead.status === "on_hold") return "paused";
  if (lead.status === "converted" || lead.status === "lost") return "normal";
  if (lead.sla_status === "red_24h") return "red_24h";

  const now = Date.now();
  if (lead.next_followup_at) {
    const overdueMs = now - new Date(lead.next_followup_at).getTime();
    if (overdueMs > 24 * 3600 * 1000) return "red_24h";
  }
  if (lead.status === "new_lead" && lead.created_at) {
    const ageHours = (now - new Date(lead.created_at).getTime()) / (3600 * 1000);
    if (ageHours >= 24) return "red_24h";
    if (ageHours >= 12) return "yellow_12h";
  }
  return lead.sla_status === "yellow_12h" ? "yellow_12h" : "normal";
};

const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";
  const parsed = new Date(value.includes("T") ? value : `${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

/** Official corporate RADIX badge without decorative gradients or icons. */
const RadixBadge = ({
  isIbp,
  large = false,
}: {
  isIbp?: boolean;
  large?: boolean;
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-md bg-[#142352] font-bold tracking-wider text-white ${
      large ? "px-2.5 py-1 text-[11px]" : "px-1.5 py-0.5 text-[10px]"
    }`}
    title="Source: RADIX App"
  >
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-sm bg-white font-black leading-none text-[#142352] ${
        large ? "h-4 w-4 text-[10px]" : "h-3.5 w-3.5 text-[9px]"
      }`}
    >
      R
    </span>
    <span>RADIX</span>
    {isIbp && (
      <span className="border-l border-white/25 pl-1.5 text-[9px] font-semibold tracking-wider text-blue-100">
        IBP
      </span>
    )}
  </span>
);

const SlaIndicator = ({
  sla,
}: {
  sla: "normal" | "yellow_12h" | "red_24h" | "paused";
}) => {
  if (sla === "red_24h") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-700">
        <span
          className="h-1.5 w-1.5 rounded-full bg-rose-600"
          aria-hidden="true"
        />
        SLA 24h Escalated
      </span>
    );
  }
  if (sla === "yellow_12h") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-700">
        <span
          className="h-1.5 w-1.5 rounded-full bg-amber-500"
          aria-hidden="true"
        />
        SLA 12h Pending
      </span>
    );
  }
  if (sla === "paused") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
        <span
          className="h-1.5 w-1.5 rounded-full bg-slate-400"
          aria-hidden="true"
        />
        SLA Paused
      </span>
    );
  }
  return null;
};

const StagePill = ({ status }: { status: string }) => {
  const meta = STAGE_META[status] || STAGE_META.new_lead;
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.badge}`}
    >
      {meta.label}
    </span>
  );
};

export default function PipelinePage() {
  const { user, role, companyId, activeWorkspace, employeeId } =
    useAuthStore();
  const { employees, companies, agreementTemplates, fetchAllData } =
    useDataStore();

  const isAdmin = role === "admin";
  const isHead = role === "head";
  const isOpsManager = role === "ops_manager";
  const isMarketing = role === "marketing_central";
  const isStaff = role === "user";
  const canManageOps = isAdmin || isHead || isOpsManager;

  const isGlobalAdminView = isAdmin && !activeWorkspace;
  const scopeRootId = isAdmin
    ? activeWorkspace
      ? Number(activeWorkspace)
      : null
    : isMarketing
    ? null
    : companyId != null
    ? Number(companyId)
    : null;

  // Parent Company 'head' rolls down across child sub-brands;
  // ops_manager stays strictly isolated to their assigned company.
  const scopeCompanyIds = useMemo<number[]>(() => {
    if (isGlobalAdminView || isMarketing) return [];
    if (scopeRootId == null) return [];
    return isHead ? getSubtreeCompanyIds(companies, scopeRootId) : [scopeRootId];
  }, [isGlobalAdminView, isMarketing, scopeRootId, isHead, companies]);

  const scopeKey = scopeCompanyIds.join(",");

  // Active companies only for new-lead intake & handoff target dropdowns
  const activeCompanies = useMemo(
    () => companies.filter((c: any) => c.status === "active"),
    [companies]
  );

  const filterableCompanies = useMemo(() => {
    if (isGlobalAdminView) return companies;
    if (isMarketing) return activeCompanies;
    if (isHead) {
      return companies.filter((c: any) =>
        scopeCompanyIds.includes(Number(c.id))
      );
    }
    return companies.filter((c: any) => Number(c.id) === Number(scopeRootId));
  }, [
    isGlobalAdminView,
    isMarketing,
    isHead,
    companies,
    activeCompanies,
    scopeCompanyIds,
    scopeRootId,
  ]);

  const canFilterByCompany =
    isGlobalAdminView || isMarketing || (isHead && scopeCompanyIds.length > 1);

  const intakeCompanies = useMemo(() => {
    if (isGlobalAdminView || isMarketing) return activeCompanies;
    return activeCompanies.filter((c: any) =>
      scopeCompanyIds.includes(Number(c.id))
    );
  }, [isGlobalAdminView, isMarketing, activeCompanies, scopeCompanyIds]);

  const me = employees.find(
    (e: any) =>
      Number(e.id) === Number(employeeId) ||
      (user?.email && e.email?.toLowerCase() === user.email.toLowerCase())
  );
  const myId: number | null =
    employeeId != null ? Number(employeeId) : me ? Number(me.id) : null;

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [openingLeadId, setOpeningLeadId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Navigation & Filters
  const [tab, setTab] = useState<PipelineTab>("active");
  const [view, setView] = useState<"board" | "list">("board");
  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("");
  const [stageFilter, setStageFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("");
  const [slaOnly, setSlaOnly] = useState(false);
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  // Detail / Intake Drawer
  const [editing, setEditing] = useState<Partial<Lead> | null>(null);
  const [roiViewing, setRoiViewing] = useState<MarketingRoiRow | null>(null);
  const [initialLeadSnapshot, setInitialLeadSnapshot] = useState<string | null>(
    null
  );
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Convert to Project Modal
  const [convertModalLead, setConvertModalLead] = useState<Lead | null>(null);
  const [convertError, setConvertError] = useState("");
  const [convertForm, setConvertForm] = useState({
    name: "",
    description: "",
    total_value: 0,
    advance_paid: 0,
    start_date: todayISO(),
    due_date: "",
  });

  // Cross-Company Handoff Modal
  const [handoffModalLead, setHandoffModalLead] = useState<Lead | null>(null);
  const [handoffError, setHandoffError] = useState("");
  const [handoffTargetCompany, setHandoffTargetCompany] = useState("");
  const [handoffNotes, setHandoffNotes] = useState("");

  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef(0);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const load = useCallback(async () => {
    const current = ++request.current;
    setLoading(true);
    setError("");

    if (!user || isStaff) {
      setLeads([]);
      setLoading(false);
      return;
    }

    if (isMarketing) {
      const { data, error: roiErr } = await supabase
        .from("leads_marketing_roi")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000);

      if (current !== request.current) return;
      if (roiErr) {
        setError("Could not load campaign leads. " + roiErr.message);
        setLeads([]);
      } else {
        const mapped: Lead[] = ((data as MarketingRoiRow[]) || []).map((r) => ({
          id: r.id,
          company_id: r.company_id,
          company_name: r.company_name,
          customer_id: null,
          parent_lead_id: null,
          title: null,
          contact_name: null,
          phone: null,
          email: null,
          location: null,
          source: r.source,
          status: r.status,
          expected_value: Number(r.expected_value || 0),
          follow_up_date: null,
          next_followup_at: null,
          reopen_date: null,
          loss_reason: r.loss_reason,
          sla_status: "normal",
          is_ibp: Boolean(r.is_ibp),
          notes: null,
          assigned_to: null,
          created_by: r.created_by,
          project_id: null,
          created_at: r.created_at,
          updated_at: r.updated_at,
          is_mine: Boolean(r.is_mine),
        }));
        setLeads(mapped);
      }
      setLoading(false);
      return;
    }

    const ids = scopeKey
      ? scopeKey
          .split(",")
          .map((n) => Number(n))
          .filter((n) => !Number.isNaN(n))
      : [];

    if (!isGlobalAdminView && (ids.length === 0 || !myId)) {
      setLeads([]);
      setLoading(false);
      return;
    }

    let q = supabase
      .from("leads")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(1000);

    if (!isGlobalAdminView && ids.length > 0) {
      q = ids.length === 1 ? q.eq("company_id", ids[0]) : q.in("company_id", ids);
    }

    const { data, error: fetchError } = await q;
    if (current !== request.current) return;
    if (fetchError) setError("Could not load leads. " + fetchError.message);
    else setLeads((data as Lead[]) || []);
    setLoading(false);
  }, [user, isStaff, isMarketing, isGlobalAdminView, scopeKey, myId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if ((editing || roiViewing) && !dialog.current?.open) {
      dialog.current?.showModal();
    }
  }, [editing, roiViewing]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        if (convertModalLead) setConvertModalLead(null);
        else if (handoffModalLead) setHandoffModalLead(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [convertModalLead, handoffModalLead, busy]);

  const nameOf = (id: number | null) =>
    employees.find((e: any) => Number(e.id) === Number(id))?.name ??
    "Unassigned";

  const companyNameOf = (
    id: number | undefined | null,
    fallback?: string | null
  ) =>
    companies.find((c: any) => Number(c.id) === Number(id))?.name ??
    fallback ??
    "";

  const teamForCompany = (company?: number | null) =>
    employees.filter(
      (e: any) =>
        e.is_active !== false &&
        (Number(e.company_id) === Number(company) ||
          e.company_roles?.some(
            (c: any) => Number(c.company_id) === Number(company)
          ))
    );

  // Metrics & Tab counts
  const openLeads = useMemo(() => leads.filter(isOpenLead), [leads]);
  const closedLeads = useMemo(
    () => leads.filter((l) => !isOpenLead(l)),
    [leads]
  );
  const openValue = useMemo(
    () => openLeads.reduce((s, l) => s + Number(l.expected_value || 0), 0),
    [openLeads]
  );
  const slaRiskCount = useMemo(
    () =>
      isMarketing
        ? 0
        : openLeads.filter((l) => {
            const s = computeLiveSla(l);
            return s === "yellow_12h" || s === "red_24h";
          }).length,
    [isMarketing, openLeads]
  );
  const radixCount = useMemo(
    () => leads.filter((l) => l.source === "radix_app").length,
    [leads]
  );
  const convertedCount = useMemo(
    () => leads.filter((l) => l.status === "converted").length,
    [leads]
  );

  const tabStages = useMemo(() => {
    if (tab === "active") return [...ACTIVE_STAGES];
    if (tab === "closed") return [...CLOSED_STAGES];
    return [...ALL_STAGES];
  }, [tab]);

  const query = search.trim().toLowerCase();

  const shown = useMemo(() => {
    return leads.filter((l) => {
      if (tab === "active" && !isOpenLead(l)) return false;
      if (tab === "closed" && isOpenLead(l)) return false;
      if (companyFilter && String(l.company_id) !== companyFilter) return false;
      if (stageFilter && l.status !== stageFilter) return false;
      if (sourceFilter && l.source !== sourceFilter) return false;
      if (
        !isMarketing &&
        ownerFilter &&
        String(l.assigned_to ?? "none") !== ownerFilter
      ) {
        return false;
      }
      if (!isMarketing && slaOnly) {
        const liveSla = computeLiveSla(l);
        if (liveSla !== "yellow_12h" && liveSla !== "red_24h") return false;
      }
      if (!query) return true;

      const compLabel = companyNameOf(l.company_id, l.company_name);
      if (isMarketing) {
        return [
          `#${l.id}`,
          compLabel,
          SOURCE_LABELS[l.source || "manual"] || l.source,
          STAGE_META[l.status]?.label || l.status,
          l.loss_reason,
        ].some((v) => (v || "").toLowerCase().includes(query));
      }
      return [
        l.title,
        l.contact_name,
        l.phone,
        l.location,
        l.notes,
        compLabel,
      ].some((v) => (v || "").toLowerCase().includes(query));
    });
  }, [
    leads,
    tab,
    companyFilter,
    stageFilter,
    sourceFilter,
    ownerFilter,
    slaOnly,
    query,
    isMarketing,
    companies,
  ]);

  const visibleBoardStages = stageFilter ? [stageFilter] : tabStages;
  const activeFilterCount =
    Number(Boolean(companyFilter)) +
    Number(Boolean(stageFilter)) +
    Number(Boolean(sourceFilter)) +
    Number(Boolean(!isMarketing && ownerFilter)) +
    Number(Boolean(!isMarketing && slaOnly));
  const hasFilters = Boolean(activeFilterCount || query);

  const isNew = Boolean(editing && !editing.id);
  const savedLead = leads.find((l) => l.id === editing?.id);
  const locked = !isAdmin && !!savedLead?.project_id;
  const hasLeadChanges = useMemo(() => {
    if (!editing || initialLeadSnapshot === null) return false;
    return buildLeadSnapshot(editing) !== initialLeadSnapshot;
  }, [editing, initialLeadSnapshot]);

  const childLeads = useMemo(
    () =>
      !isMarketing && savedLead
        ? leads.filter(
            (l) => Number(l.parent_lead_id) === Number(savedLead.id)
          )
        : [],
    [isMarketing, leads, savedLead]
  );

  // Company dropdown options inside the drawer:
  // New leads only show active companies; historical edits keep the existing company visible.
  const drawerCompanyOptions = useMemo(() => {
    const base = [...intakeCompanies];
    if (
      editing?.company_id != null &&
      !base.some((c: any) => Number(c.id) === Number(editing.company_id))
    ) {
      const existingComp = companies.find(
        (c: any) => Number(c.id) === Number(editing.company_id)
      );
      if (existingComp) base.push(existingComp);
    }
    return base;
  }, [intakeCompanies, editing?.company_id, companies]);

  const handoffTargetCompanies = useMemo(
    () =>
      activeCompanies.filter(
        (c: any) => Number(c.id) !== Number(handoffModalLead?.company_id)
      ),
    [activeCompanies, handoffModalLead?.company_id]
  );

  const resetFilters = () => {
    setCompanyFilter("");
    setStageFilter("");
    setSourceFilter("");
    setOwnerFilter("");
    setSlaOnly(false);
    setSearch("");
  };

  const switchTab = (next: PipelineTab) => {
    setTab(next);
    setStageFilter("");
  };

  const closeDrawer = () => {
    dialog.current?.close();
    setEditing(null);
    setRoiViewing(null);
    setInitialLeadSnapshot(null);
    setConfirmDelete(false);
    setFormError("");
  };

  const openDrawer = async (lead?: Lead) => {
    setFormError("");
    setConfirmDelete(false);
    setRoiViewing(null);

    if (!lead) {
      const defaultCompId =
        companyFilter &&
        intakeCompanies.some((c: any) => String(c.id) === companyFilter)
          ? Number(companyFilter)
          : scopeRootId &&
            intakeCompanies.some((c: any) => Number(c.id) === scopeRootId)
          ? scopeRootId
          : intakeCompanies[0]?.id;

      const draft: Partial<Lead> = {
        contact_name: "",
        phone: "",
        location: "",
        company_id: defaultCompId != null ? Number(defaultCompId) : undefined,
        source: isMarketing ? "meta_ads" : "manual",
        status: "new_lead",
        expected_value: 0,
        is_ibp: false,
        notes: "",
        assigned_to: null,
      };
      setEditing(draft);
      setInitialLeadSnapshot(buildLeadSnapshot(draft));
      return;
    }

    // Marketing Central: editable only for own leads still in new_lead;
    // otherwise open sanitized read-only Ad ROI drawer.
    if (isMarketing) {
      if (lead.is_mine && lead.status === "new_lead") {
        setOpeningLeadId(lead.id);
        setError("");
        try {
          const { data: fullRow, error: fetchErr } = await supabase
            .from("leads")
            .select("*")
            .eq("id", lead.id)
            .maybeSingle();

          if (fetchErr) throw fetchErr;
          if (!fullRow || fullRow.status !== "new_lead") {
            setNotice(
              "This lead has already been picked up and is now view-only."
            );
            window.setTimeout(() => setNotice(""), 3500);
            await load();
            setRoiViewing({
              id: lead.id,
              company_id: lead.company_id,
              company_name: lead.company_name || companyNameOf(lead.company_id),
              source: lead.source,
              status: fullRow?.status || lead.status,
              expected_value: lead.expected_value,
              loss_reason: lead.loss_reason,
              is_ibp: lead.is_ibp,
              created_by: lead.created_by,
              created_at: lead.created_at,
              updated_at: lead.updated_at,
              is_mine: Boolean(lead.is_mine),
            });
            return;
          }

          setEditing({ ...(fullRow as Lead), is_mine: true });
          setInitialLeadSnapshot(buildLeadSnapshot(fullRow as Lead));
        } catch (err: any) {
          setError(err.message || "Could not open lead.");
        } finally {
          setOpeningLeadId(null);
        }
        return;
      }

      setRoiViewing({
        id: lead.id,
        company_id: lead.company_id,
        company_name: lead.company_name || companyNameOf(lead.company_id),
        source: lead.source,
        status: lead.status,
        expected_value: lead.expected_value,
        loss_reason: lead.loss_reason,
        is_ibp: lead.is_ibp,
        created_by: lead.created_by,
        created_at: lead.created_at,
        updated_at: lead.updated_at,
        is_mine: Boolean(lead.is_mine),
      });
      return;
    }

    const draft: Partial<Lead> = { ...lead };
    setEditing(draft);
    setInitialLeadSnapshot(buildLeadSnapshot(draft));
  };

  const patchEditing = (patch: Partial<Lead>) =>
    setEditing((prev) => ({ ...prev, ...patch }));

  const openConvertModal = (lead: Lead, overrides?: Partial<Lead>) => {
    const merged = { ...lead, ...overrides };
    setConvertError("");
    setConvertModalLead(merged);
    setConvertForm({
      name: merged.title || merged.contact_name || "",
      description: merged.notes || "",
      total_value: Number(merged.expected_value || 0),
      advance_paid: 0,
      start_date: todayISO(),
      due_date: "",
    });
  };

  const handleSaveLead = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !hasLeadChanges || busy) return;
    setFormError("");

    const clientName = editing.contact_name?.trim() || "";
    const phone = editing.phone?.trim() || "";

    if (!clientName) return setFormError("Enter the client name.");
    if (!phone) {
      return setFormError("Enter a phone number to link the client record.");
    }
    if (!editing.company_id) return setFormError("Select an active company.");

    // Marketing Central: strict intake/new_lead-only path matching RLS & guard_lead
    if (isMarketing) {
      setBusy(true);
      try {
        if (editing.id) {
          // Do NOT include company_id, status, assigned_to, or SLA columns on UPDATE
          const { error: updErr } = await supabase
            .from("leads")
            .update({
              title: clientName,
              contact_name: clientName,
              phone,
              location: editing.location?.trim() || null,
              source: editing.source || "meta_ads",
              expected_value: Number(editing.expected_value) || 0,
              notes: editing.notes?.trim() || null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", editing.id);

          if (updErr) throw updErr;
        } else {
          const { error: insErr } = await supabase.from("leads").insert({
            company_id: Number(editing.company_id),
            title: clientName,
            contact_name: clientName,
            phone,
            location: editing.location?.trim() || null,
            source: editing.source || "meta_ads",
            status: "new_lead",
            expected_value: Number(editing.expected_value) || 0,
            notes: editing.notes?.trim() || null,
            assigned_to: null,
            created_by: myId,
            updated_at: new Date().toISOString(),
          });

          if (insErr) throw insErr;
        }

        closeDrawer();
        await load();
        void fetchAllData?.();
        showNotice(editing.id ? "Lead updated." : "Lead submitted.");
      } catch (err: any) {
        setFormError(
          err.message ||
            "Could not save lead. It may have moved past New Lead."
        );
      } finally {
        setBusy(false);
      }
      return;
    }

    if (editing.status === "on_hold" && !editing.reopen_date) {
      return setFormError(
        "Select a re-open date before placing this lead on hold."
      );
    }
    if (editing.status === "lost" && !editing.loss_reason?.trim()) {
      return setFormError(
        "Enter a loss reason before marking this lead as lost."
      );
    }

    if (editing.id && editing.status === "converted" && !savedLead?.project_id) {
      const target = savedLead || (editing as Lead);
      const unsavedOverrides = {
        contact_name: clientName,
        title: editing.title?.trim() || clientName,
        notes: editing.notes ?? target.notes,
        expected_value: Number(editing.expected_value) || 0,
      };
      closeDrawer();
      openConvertModal(target, unsavedOverrides);
      return;
    }

    setBusy(true);
    try {
      const nextFollowupIso = editing.follow_up_date
        ? new Date(`${editing.follow_up_date}T18:00:00`).toISOString()
        : null;

      const payload: Record<string, any> = {
        company_id: Number(editing.company_id),
        title: editing.title?.trim() || clientName,
        contact_name: clientName,
        phone,
        location: editing.location?.trim() || null,
        source: editing.source || "manual",
        status: editing.status || "new_lead",
        expected_value: Number(editing.expected_value) || 0,
        follow_up_date: editing.follow_up_date || null,
        next_followup_at: nextFollowupIso,
        reopen_date:
          editing.status === "on_hold" ? editing.reopen_date || null : null,
        loss_reason:
          editing.status === "lost" ? editing.loss_reason?.trim() || null : null,
        notes: editing.notes?.trim() || null,
        assigned_to: editing.assigned_to ? Number(editing.assigned_to) : null,
        updated_at: new Date().toISOString(),
      };

      const { error: saveError } = editing.id
        ? await supabase.from("leads").update(payload).eq("id", editing.id)
        : await supabase.from("leads").insert({ ...payload, created_by: myId });

      if (saveError) throw saveError;
      closeDrawer();
      await load();
      void fetchAllData?.();
      showNotice(editing.id ? "Lead updated." : "Lead added.");
    } catch (err: any) {
      setFormError(err.message || "Could not save lead.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteLead = async () => {
    if (!editing?.id || !isAdmin) return;
    setBusy(true);
    setFormError("");
    try {
      const { error: deleteError } = await supabase
        .from("leads")
        .delete()
        .eq("id", editing.id);
      if (deleteError) throw deleteError;
      closeDrawer();
      await load();
      showNotice("Lead deleted.");
    } catch (err: any) {
      setFormError(err.message || "Could not delete lead.");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateOtpAgreement = async () => {
    if (!savedLead || !canManageOps) return;
    if (!savedLead.customer_id) {
      return setFormError(
        "Save this lead with a valid phone number first to link a client record."
      );
    }

    setBusy(true);
    setFormError("");
    try {
      const template = (agreementTemplates || []).find(
        (t: any) => Number(t.company_id) === Number(savedLead.company_id)
      );
      const compName = companyNameOf(savedLead.company_id) || "Zac Holdings";
      const content =
        template?.content ||
        `CLIENT SERVICE AGREEMENT\n\nCompany: ${compName}\nClient: ${
          savedLead.contact_name || savedLead.title
        }\nPhone: ${savedLead.phone || "N/A"}\nEstimated Value: ${money(
          savedLead.expected_value
        )}\n\nScope & Notes:\n${
          savedLead.notes || "As discussed."
        }\n\nAccepted via OTP verification.`;

      const { data, error: agError } = await supabase
        .from("client_agreements")
        .insert({
          company_id: savedLead.company_id,
          customer_id: savedLead.customer_id,
          template_id: template?.id || null,
          title: `OTP Agreement - ${savedLead.contact_name || savedLead.title}`,
          content,
          status: "pending",
          created_by: myId,
        })
        .select("id")
        .single();

      if (agError) throw agError;
      void fetchAllData?.();
      showNotice(`Agreement generated (Ref: ${String(data.id).slice(0, 8)}).`);
    } catch (err: any) {
      setFormError(err.message || "Failed to generate agreement.");
    } finally {
      setBusy(false);
    }
  };

  const handleConvertSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!convertModalLead || !convertForm.name.trim() || !canManageOps) return;
    setConvertError("");

    setBusy(true);
    try {
      const { error: convError } = await supabase.rpc(
        "convert_lead_to_project",
        {
          p_lead_id: convertModalLead.id,
          p_project_name: convertForm.name.trim(),
          p_description: convertForm.description.trim(),
          p_total_value: Number(convertForm.total_value) || 0,
          p_advance_paid: Number(convertForm.advance_paid) || 0,
          p_start_date: convertForm.start_date || todayISO(),
          p_due_date: convertForm.due_date || null,
          p_actor_id: myId,
        }
      );

      if (convError) throw convError;
      setConvertModalLead(null);
      await load();
      await fetchAllData?.();
      showNotice("Project created from lead.");
    } catch (err: any) {
      setConvertError(err.message || "Could not convert lead to project.");
    } finally {
      setBusy(false);
    }
  };

  const handleHandoffSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!handoffModalLead || !handoffTargetCompany || !canManageOps) return;
    setHandoffError("");

    setBusy(true);
    try {
      const { error: handoffErr } = await supabase.rpc(
        "create_handoff_sub_lead",
        {
          p_parent_lead_id: handoffModalLead.id,
          p_target_company_id: Number(handoffTargetCompany),
          p_notes: handoffNotes.trim() || null,
          p_actor_id: myId,
        }
      );

      if (handoffErr) throw handoffErr;
      setHandoffModalLead(null);
      setHandoffTargetCompany("");
      setHandoffNotes("");
      await load();
      showNotice("Internal sub-lead created.");
    } catch (err: any) {
      setHandoffError(err.message || "Could not create handoff lead.");
    } finally {
      setBusy(false);
    }
  };

  if (!user) return null;

  if (isStaff) {
    return (
      <div className="mx-auto my-20 max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Lead Pipeline Restricted
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Lead intake and pipeline management are handled by Global Admins,
          Company Leads, Ops Managers, and Central Marketing. Check your Tasks
          page for assigned work.
        </p>
      </div>
    );
  }

  const labelCls =
    "grid content-start gap-1.5 text-xs font-semibold text-slate-600";
  const scopeLabel = isMarketing
    ? "CENTRAL MARKETING · AD ROI"
    : scopeRootId && companyNameOf(scopeRootId)
    ? companyNameOf(scopeRootId).toUpperCase()
    : "LEAD PIPELINE";

  const renderLeadCard = (l: Lead, showStage = false) => {
    const compName = companyNameOf(l.company_id, l.company_name);
    const isOpening = openingLeadId === l.id;

    // Sanitized card for Central Marketing (ZERO phone, email, name, location, or notes)
    if (isMarketing) {
      const canEditThis = Boolean(l.is_mine && l.status === "new_lead");
      return (
        <article
          key={l.id}
          role="button"
          tabIndex={0}
          onClick={() => void openDrawer(l)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              void openDrawer(l);
            }
          }}
          className="group flex cursor-pointer flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-blue-300/80 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f2f7a]/30"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-[15px] font-bold text-[#0f172a]">
                {compName || `Company #${l.company_id}`}
              </h3>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                Lead #{l.id} · {SOURCE_LABELS[l.source || "manual"] || "Manual"}
              </p>
            </div>
            {l.source === "radix_app" ? (
              <RadixBadge isIbp={l.is_ibp} />
            ) : showStage ? (
              <StagePill status={l.status} />
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {canEditThis ? (
              <span className="rounded-md bg-[#eff5ff] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1d4ed8]">
                Editable (My New Lead)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <Lock size={10} /> ROI View-Only
              </span>
            )}
            {isOpening && (
              <Loader2 size={13} className="animate-spin text-[#1f2f7a]" />
            )}
          </div>

          {l.status === "lost" && l.loss_reason && (
            <p className="mt-2.5 line-clamp-2 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
              {l.loss_reason}
            </p>
          )}

          <div className="mt-4 flex items-end justify-between gap-3 border-t border-slate-100 pt-3.5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Est. Value
              </p>
              <p className="mt-0.5 text-[16px] font-bold tabular-nums text-[#0f172a]">
                {money(l.expected_value)}
              </p>
            </div>
            <span className="text-xs font-medium tabular-nums text-slate-500">
              {formatDate(l.created_at)}
            </span>
          </div>
        </article>
      );
    }

    const liveSla = computeLiveSla(l);
    const waUrl = buildWhatsAppUrl(l, compName);
    const isOverdueBorder =
      liveSla === "red_24h"
        ? "border-rose-300"
        : liveSla === "yellow_12h"
        ? "border-amber-300"
        : "border-slate-200/90";

    return (
      <article
        key={l.id}
        role="button"
        tabIndex={0}
        onClick={() => void openDrawer(l)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            void openDrawer(l);
          }
        }}
        className={`group flex cursor-pointer flex-col rounded-2xl border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-blue-300/80 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f2f7a]/30 ${isOverdueBorder}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-bold text-[#0f172a]">
              {l.contact_name || l.title || "Unnamed Lead"}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              {liveSla !== "normal" ? (
                <SlaIndicator sla={liveSla} />
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      STAGE_META[l.status]?.dot || "bg-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  {l.project_id
                    ? `Project #${l.project_id}`
                    : l.parent_lead_id
                    ? "Sub-Lead"
                    : SOURCE_LABELS[l.source || "manual"] || "Manual"}
                </span>
              )}
            </div>
          </div>

          {l.source === "radix_app" ? (
            <RadixBadge isIbp={l.is_ibp} />
          ) : showStage ? (
            <StagePill status={l.status} />
          ) : null}
        </div>

        {showStage && l.source === "radix_app" && (
          <div className="mt-2">
            <StagePill status={l.status} />
          </div>
        )}

        <div className="mt-3.5 space-y-1.5 text-[13px] text-slate-600">
          {compName && (
            <p className="flex items-center gap-2 truncate">
              <Building2
                size={14}
                className="shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <span className="truncate">{compName}</span>
            </p>
          )}
          {l.location && (
            <p className="flex items-center gap-2 truncate">
              <MapPin
                size={14}
                className="shrink-0 text-slate-400"
                aria-hidden="true"
              />
              <span className="truncate">{l.location}</span>
            </p>
          )}
          {l.status === "on_hold" && l.reopen_date && (
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <CalendarClock
                size={14}
                className="shrink-0 text-slate-500"
                aria-hidden="true"
              />
              Re-opens {formatDate(l.reopen_date)}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-end justify-between gap-3 border-t border-slate-100 pt-3.5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Est. Value
            </p>
            <p className="mt-0.5 text-[16px] font-bold tabular-nums text-[#0f172a]">
              {money(l.expected_value)}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {l.phone && (
              <a
                href={`tel:${l.phone}`}
                onClick={(e) => e.stopPropagation()}
                aria-label={`Call ${l.contact_name || l.phone}`}
                title={`Call ${l.phone}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-[#f8fafc] text-slate-700 transition hover:border-blue-300 hover:bg-[#eff5ff] hover:text-[#1f2f7a]"
              >
                <Phone size={15} />
              </a>
            )}
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                aria-label={`WhatsApp ${l.contact_name || l.phone}`}
                title="Open WhatsApp with company greeting"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100"
              >
                <MessageCircle size={15} />
              </a>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className="mx-auto w-full max-w-[1400px] space-y-6 pb-8 text-[#0f172a]">
      <style>{`
        @keyframes lead-drawer-in {
          from { opacity: 0; transform: translateX(20px); }
          to { opacity: 1; transform: translateX(0); }
        }
        dialog[open].lead-drawer {
          animation: lead-drawer-in 180ms cubic-bezier(0.16, 1, 0.3, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          dialog[open].lead-drawer { animation: none; }
        }
      `}</style>

      {notice && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#142352] px-4 py-2.5 text-sm font-semibold text-white shadow-lg sm:bottom-6 sm:left-auto sm:right-6 sm:translate-x-0"
        >
          <Check size={15} className="text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
            {scopeLabel}
          </span>
          <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-[#0f172a] sm:text-[38px] sm:leading-none">
            {isMarketing ? "Leads & Ad ROI." : "Leads."}
          </h1>
          {isMarketing && (
            <p className="mt-1.5 text-xs font-medium text-slate-500">
              Submit leads for active companies. Client contact details and
              internal notes remain hidden for ad ROI tracking.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div
            role="group"
            aria-label="Layout view"
            className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1 shadow-xs"
          >
            <button
              type="button"
              aria-pressed={view === "board"}
              onClick={() => setView("board")}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
                view === "board"
                  ? "bg-[#142352] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutGrid size={14} /> Board
            </button>
            <button
              type="button"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition ${
                view === "list"
                  ? "bg-[#142352] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <List size={14} /> List
            </button>
          </div>

          <button
            type="button"
            className={`${btnPrimary} flex-1 sm:flex-none`}
            disabled={(!myId && !isAdmin) || intakeCompanies.length === 0}
            onClick={() => void openDrawer()}
          >
            <Plus size={16} /> Add Lead
          </button>
        </div>
      </header>

      <div className="flex flex-col gap-3 border-b border-slate-200 pb-0 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex gap-6 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[
            {
              id: "active" as const,
              label: "Active Leads",
              count: openLeads.length,
            },
            {
              id: "closed" as const,
              label: "Converted & Lost",
              count: closedLeads.length,
            },
            { id: "all" as const, label: "All Stages", count: leads.length },
          ].map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => switchTab(item.id)}
                className={`relative inline-flex items-center gap-2 whitespace-nowrap pb-3.5 text-sm font-bold transition ${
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

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-3 text-xs font-semibold text-slate-500">
          <span>
            Open Value{" "}
            <strong className="ml-1 tabular-nums text-[#0f172a]">
              {money(openValue)}
            </strong>
          </span>
          {!isMarketing && (
            <button
              type="button"
              aria-pressed={slaOnly}
              onClick={() => setSlaOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition ${
                slaOnly
                  ? "border-rose-300 bg-rose-50 text-rose-700"
                  : slaRiskCount > 0
                  ? "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              SLA Alerts <strong className="tabular-nums">{slaRiskCount}</strong>
            </button>
          )}
          <button
            type="button"
            aria-pressed={sourceFilter === "radix_app"}
            onClick={() =>
              setSourceFilter((prev) =>
                prev === "radix_app" ? "" : "radix_app"
              )
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 transition ${
              sourceFilter === "radix_app"
                ? "border-[#142352] bg-[#142352] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
            }`}
          >
            RADIX <strong className="tabular-nums">{radixCount}</strong>
          </button>
          <span className="hidden md:inline">
            Converted{" "}
            <strong className="ml-1 tabular-nums text-emerald-700">
              {convertedCount}
            </strong>
          </span>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <div className="relative flex min-w-0 flex-1 items-center">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 text-slate-400"
              aria-hidden="true"
            />
            <input
              aria-label="Search leads"
              placeholder={
                isMarketing
                  ? "Search by company, source, stage, or lead #..."
                  : "Search by client name, phone, location, or company..."
              }
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="min-h-[42px] w-full rounded-xl bg-transparent pl-10 pr-3 text-base text-slate-900 placeholder:text-slate-400 outline-none sm:text-sm"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFiltersMobile((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 text-sm font-semibold text-slate-700 sm:hidden"
          >
            <SlidersHorizontal size={14} />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </button>

          <div className="hidden items-center gap-2 sm:flex">
            {canFilterByCompany && (
              <select
                aria-label="Filter by company"
                className={`${selectPillCls} max-w-[170px]`}
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
              >
                <option value="">All Companies</option>
                {filterableCompanies.map((c: any) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                    {c.status === "on_hold" ? " (On Hold)" : ""}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter by stage"
              className={`${selectPillCls} min-w-[140px]`}
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="">All Stages</option>
              {tabStages.map((s) => (
                <option key={s} value={s}>
                  {STAGE_META[s].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by source"
              className={`${selectPillCls} min-w-[136px]`}
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="">All Sources</option>
              {SOURCES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>

            {!isMarketing && (
              <select
                aria-label="Filter by owner"
                className={`${selectPillCls} min-w-[144px]`}
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
              >
                <option value="">All Owners</option>
                <option value="none">Unassigned</option>
                {(companyFilter
                  ? teamForCompany(Number(companyFilter))
                  : isGlobalAdminView
                  ? employees.filter((e: any) => e.is_active !== false)
                  : employees.filter(
                      (e: any) =>
                        e.is_active !== false &&
                        (scopeCompanyIds.includes(Number(e.company_id)) ||
                          e.company_roles?.some((cr: any) =>
                            scopeCompanyIds.includes(Number(cr.company_id))
                          ))
                    )
                ).map((e: any) => (
                  <option key={e.id} value={String(e.id)}>
                    {e.name}
                  </option>
                ))}
              </select>
            )}

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset filters"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>
        </div>

        {showFiltersMobile && (
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-2.5 sm:hidden">
            {canFilterByCompany && (
              <select
                aria-label="Filter by company"
                className={`${selectPillCls} col-span-2`}
                value={companyFilter}
                onChange={(e) => setCompanyFilter(e.target.value)}
              >
                <option value="">All Companies</option>
                {filterableCompanies.map((c: any) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                    {c.status === "on_hold" ? " (On Hold)" : ""}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label="Filter by stage"
              className={selectPillCls}
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="">All Stages</option>
              {tabStages.map((s) => (
                <option key={s} value={s}>
                  {STAGE_META[s].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by source"
              className={selectPillCls}
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="">All Sources</option>
              {SOURCES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>

            {!isMarketing && (
              <select
                aria-label="Filter by owner"
                className={`${selectPillCls} col-span-2`}
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
              >
                <option value="">All Owners</option>
                <option value="none">Unassigned</option>
                {employees
                  .filter((e: any) => e.is_active !== false)
                  .map((e: any) => (
                    <option key={e.id} value={String(e.id)}>
                      {e.name}
                    </option>
                  ))}
              </select>
            )}

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="col-span-2 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700"
              >
                <RotateCcw size={13} /> Clear all filters
              </button>
            )}
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800"
        >
          <span className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0" />
            {error}
          </span>
          <button
            type="button"
            className="font-bold underline underline-offset-2"
            onClick={() => void load()}
          >
            Retry
          </button>
        </div>
      )}

      {!myId && !isAdmin && (
        <p
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800"
        >
          Your account is not linked to an active employee record. Contact an
          administrator.
        </p>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <p className="text-base font-bold text-[#0f172a]">
            {leads.length
              ? "No leads match these filters"
              : "No leads recorded yet"}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500">
            {leads.length
              ? "Try clearing your search or switching to another stage tab."
              : "Add your first enquiry to track follow-ups and campaign conversions."}
          </p>
          <div className="mt-5 flex justify-center gap-2">
            {leads.length > 0 && hasFilters ? (
              <button
                type="button"
                className={btnSecondary}
                onClick={resetFilters}
              >
                Clear Filters
              </button>
            ) : (
              <button
                type="button"
                className={btnPrimary}
                disabled={(!myId && !isAdmin) || intakeCompanies.length === 0}
                onClick={() => void openDrawer()}
              >
                <Plus size={16} /> Add Lead
              </button>
            )}
          </div>
        </div>
      ) : view === "board" ? (
        <div className="flex gap-4 overflow-x-auto pb-4 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:thin]">
          {visibleBoardStages.map((stage) => {
            const items = shown.filter((l) => l.status === stage);
            const stageSum = items.reduce(
              (sum, l) => sum + Number(l.expected_value || 0),
              0
            );
            const meta = STAGE_META[stage];

            return (
              <div
                key={stage}
                className="flex w-[84vw] max-w-[310px] shrink-0 snap-start flex-col rounded-2xl border border-slate-200/80 bg-[#f4f7fc] sm:w-[300px]"
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${meta.dot}`}
                        aria-hidden="true"
                      />
                      <h2 className="truncate text-sm font-bold text-[#0f172a]">
                        {meta.label}
                      </h2>
                    </div>
                    <p className="mt-0.5 pl-4 text-xs font-medium tabular-nums text-slate-500">
                      {money(stageSum)}
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold tabular-nums text-slate-600 ring-1 ring-slate-200/80">
                    {items.length}
                  </span>
                </div>

                <div className="flex-1 space-y-3 px-3 pb-3">
                  {items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200/90 bg-white/50 py-10 text-center text-xs font-medium text-slate-400">
                      No leads
                    </div>
                  ) : (
                    items.map((l) => renderLeadCard(l, false))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:hidden">
            {shown.map((l) => renderLeadCard(l, true))}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:block">
            {isMarketing ? (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-5 pr-3">Company</th>
                    <th className="px-3 py-3.5">Source</th>
                    <th className="px-3 py-3.5">Stage</th>
                    <th className="px-3 py-3.5 text-right">Est. Value</th>
                    <th className="px-3 py-3.5">Loss Reason</th>
                    <th className="py-3.5 pl-3 pr-5 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {shown.map((l) => (
                    <tr
                      key={l.id}
                      onClick={() => void openDrawer(l)}
                      className="cursor-pointer transition hover:bg-[#f8fafc]"
                    >
                      <td className="py-4 pl-5 pr-3">
                        <p className="font-bold text-[#0f172a]">
                          {companyNameOf(l.company_id, l.company_name)}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          Lead #{l.id}
                          {l.is_mine && l.status === "new_lead"
                            ? " · Editable"
                            : " · View-only"}
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-slate-700">
                            {SOURCE_LABELS[l.source || "manual"] || l.source}
                          </span>
                          {l.source === "radix_app" && (
                            <RadixBadge isIbp={l.is_ibp} />
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-4">
                        <StagePill status={l.status} />
                      </td>
                      <td className="px-3 py-4 text-right font-bold tabular-nums text-[#0f172a]">
                        {money(l.expected_value)}
                      </td>
                      <td className="px-3 py-4 text-xs text-slate-600 max-w-[200px] truncate">
                        {l.loss_reason || "—"}
                      </td>
                      <td className="py-4 pl-3 pr-5 text-right text-xs font-medium tabular-nums text-slate-600">
                        {formatDate(l.created_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-5 pr-3">Client</th>
                    <th className="px-3 py-3.5">Stage & SLA</th>
                    <th className="px-3 py-3.5 text-right">Est. Value</th>
                    <th className="px-3 py-3.5">Follow-up</th>
                    <th className="px-3 py-3.5">Owner</th>
                    <th className="py-3.5 pl-3 pr-5 text-right">Contact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {shown.map((l) => {
                    const liveSla = computeLiveSla(l);
                    const compName = companyNameOf(l.company_id);
                    const waUrl = buildWhatsAppUrl(l, compName);

                    return (
                      <tr
                        key={l.id}
                        onClick={() => void openDrawer(l)}
                        className="cursor-pointer transition hover:bg-[#f8fafc]"
                      >
                        <td className="py-4 pl-5 pr-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#0f172a]">
                              {l.contact_name || l.title}
                            </span>
                            {l.source === "radix_app" && (
                              <RadixBadge isIbp={l.is_ibp} />
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {[compName, l.location, l.phone]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </td>

                        <td className="px-3 py-4">
                          <div className="flex flex-col items-start gap-1">
                            <StagePill status={l.status} />
                            <SlaIndicator sla={liveSla} />
                          </div>
                        </td>

                        <td className="px-3 py-4 text-right font-bold tabular-nums text-[#0f172a]">
                          {money(l.expected_value)}
                        </td>

                        <td className="px-3 py-4 text-xs font-medium text-slate-600 tabular-nums">
                          {l.status === "on_hold" && l.reopen_date
                            ? `Re-open ${formatDate(l.reopen_date)}`
                            : formatDate(l.follow_up_date)}
                        </td>

                        <td className="px-3 py-4 text-xs text-slate-600">
                          {nameOf(l.assigned_to)}
                        </td>

                        <td className="py-4 pl-3 pr-5">
                          <div className="flex items-center justify-end gap-1.5">
                            {l.phone && (
                              <a
                                href={`tel:${l.phone}`}
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`Call ${l.contact_name || l.phone}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-blue-300 hover:bg-[#eff5ff] hover:text-[#1f2f7a]"
                              >
                                <Phone size={15} />
                              </a>
                            )}
                            {waUrl && (
                              <a
                                href={waUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`WhatsApp ${
                                  l.contact_name || l.phone
                                }`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100"
                              >
                                <MessageCircle size={15} />
                              </a>
                            )}
                            <ChevronRight
                              size={16}
                              className="ml-1 text-slate-300"
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* SANITIZED READ-ONLY ROI DRAWER FOR CENTRAL MARKETING */}
      {roiViewing && (
        <dialog
          ref={dialog}
          aria-label="Campaign Lead ROI Details"
          onClick={(e) => {
            if (e.target === dialog.current) closeDrawer();
          }}
          onCancel={(e) => {
            e.preventDefault();
            closeDrawer();
          }}
          className="lead-drawer m-0 ml-auto h-dvh max-h-dvh w-full max-w-[460px] overflow-hidden border-l border-slate-200 bg-white p-0 text-[#0f172a] shadow-2xl backdrop:bg-slate-950/35 backdrop:backdrop-blur-[2px]"
        >
          <div className="flex h-full flex-col">
            <header className="shrink-0 border-b border-slate-200 px-5 py-5 sm:px-6 flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-[#0f172a]">
                    Lead #{roiViewing.id}
                  </h2>
                  {roiViewing.source === "radix_app" && (
                    <RadixBadge isIbp={roiViewing.is_ibp} large />
                  )}
                </div>
                <p className="mt-1 text-xs font-medium text-slate-500">
                  Ad ROI View · Non-sensitive status only
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={closeDrawer}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
              >
                <X size={17} />
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#f8fafc] px-4 py-3 text-xs font-medium text-slate-600">
                <Lock size={14} className="shrink-0 text-slate-500" />
                Client phone, email, and internal notes are restricted. Leads
                become view-only once picked up past New Lead.
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Company
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#0f172a]">
                    {roiViewing.company_name ||
                      companyNameOf(roiViewing.company_id)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Source
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#0f172a]">
                    {SOURCE_LABELS[roiViewing.source || "manual"] ||
                      roiViewing.source}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Stage
                  </p>
                  <div className="mt-1.5">
                    <StagePill status={roiViewing.status} />
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Est. Value
                  </p>
                  <p className="mt-1 text-sm font-bold tabular-nums text-[#0f172a]">
                    {money(roiViewing.expected_value)}
                  </p>
                </div>
                <div className="col-span-2 rounded-xl border border-slate-200/80 bg-[#f8fafc] p-3.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Created Date
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#0f172a]">
                    {new Date(roiViewing.created_at).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                {roiViewing.loss_reason && (
                  <div className="col-span-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                      Loss Reason
                    </p>
                    <p className="mt-1 text-sm font-medium text-rose-900">
                      {roiViewing.loss_reason}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <footer className="shrink-0 border-t border-slate-200 bg-[#f8fafc] px-5 py-4 flex justify-end">
              <button type="button" onClick={closeDrawer} className={btnSecondary}>
                Close
              </button>
            </footer>
          </div>
        </dialog>
      )}

      {/* LEAD CREATE / EDIT DRAWER */}
      {editing && (
        <dialog
          ref={dialog}
          aria-label={isNew ? "Add Lead" : "Lead Details"}
          onClick={(e) => {
            if (e.target === dialog.current && !busy) closeDrawer();
          }}
          onCancel={(e) => {
            e.preventDefault();
            if (!busy) closeDrawer();
          }}
          className="lead-drawer m-0 ml-auto h-dvh max-h-dvh w-full max-w-[540px] overflow-hidden border-l border-slate-200 bg-white p-0 text-[#0f172a] shadow-2xl backdrop:bg-slate-950/35 backdrop:backdrop-blur-[2px]"
        >
          <form
            onSubmit={handleSaveLead}
            noValidate
            className="flex h-full flex-col"
          >
            <header className="shrink-0 border-b border-slate-200 px-5 py-5 sm:px-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-xl font-bold text-[#0f172a]">
                      {isNew
                        ? "New Lead"
                        : editing.contact_name || editing.title}
                    </h2>
                    {editing.source === "radix_app" && (
                      <RadixBadge isIbp={editing.is_ibp} large />
                    )}
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-500">
                    {isNew
                      ? "Phone number auto-links to the Master Client database."
                      : `Lead #${editing.id} · ${companyNameOf(
                          editing.company_id
                        )}${
                          editing.parent_lead_id
                            ? ` · From Lead #${editing.parent_lead_id}`
                            : ""
                        }`}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close"
                  disabled={busy}
                  onClick={closeDrawer}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X size={17} />
                </button>
              </div>

              {!isNew && !isMarketing && savedLead && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {savedLead.phone && (
                    <a
                      href={`tel:${savedLead.phone}`}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <Phone size={13} /> Call
                    </a>
                  )}
                  {savedLead.phone && (
                    <a
                      href={buildWhatsAppUrl(
                        savedLead,
                        companyNameOf(savedLead.company_id)
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                    >
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  )}
                  {canManageOps && (
                    <button
                      type="button"
                      onClick={() => {
                        setHandoffError("");
                        setHandoffModalLead(savedLead);
                        setHandoffTargetCompany("");
                        setHandoffNotes("");
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-blue-200 bg-[#eff5ff] px-3.5 text-xs font-semibold text-[#1f2f7a] transition hover:bg-blue-100/70"
                    >
                      <ArrowRightLeft size={13} /> Cross-Company Handoff
                    </button>
                  )}
                </div>
              )}
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
              {locked && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
                  <Lock size={14} className="shrink-0" />
                  Converted to Project #{savedLead?.project_id}. Read-only for
                  non-admin accounts.
                </div>
              )}

              {isMarketing && !isNew && (
                <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-[#eff5ff] px-4 py-3 text-xs font-medium text-[#142352]">
                  Editable while in <strong>New Lead</strong>. Once an Ops
                  Manager moves this stage, it locks to read-only status.
                </div>
              )}

              {!isNew &&
                !isMarketing &&
                canManageOps &&
                editing.status === "agreement_pending" && (
                  <div className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-[#eff5ff] p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-bold text-[#142352]">
                        Client Agreement Ready
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Generate an OTP verification agreement for this client.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleGenerateOtpAgreement()}
                      className={btnPrimary}
                    >
                      <FileSignature size={15} /> Generate OTP Agreement
                    </button>
                  </div>
                )}

              <fieldset
                disabled={busy || locked}
                className="grid gap-4 sm:grid-cols-2"
              >
                <label className={labelCls}>
                  Client Name *
                  <input
                    className={inputCls}
                    placeholder="Full name"
                    value={editing.contact_name ?? ""}
                    onChange={(e) =>
                      patchEditing({ contact_name: e.target.value })
                    }
                  />
                </label>

                <label className={labelCls}>
                  Phone Number *
                  <input
                    className={inputCls}
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={editing.phone ?? ""}
                    onChange={(e) => patchEditing({ phone: e.target.value })}
                  />
                </label>

                <label className={labelCls}>
                  Location
                  <input
                    className={inputCls}
                    placeholder="City or area"
                    value={editing.location ?? ""}
                    onChange={(e) => patchEditing({ location: e.target.value })}
                  />
                </label>

                <label className={labelCls}>
                  Company *
                  <select
                    className={inputCls}
                    value={editing.company_id ?? ""}
                    disabled={
                      (isMarketing && !isNew) ||
                      (!isGlobalAdminView &&
                        !isMarketing &&
                        drawerCompanyOptions.length <= 1)
                    }
                    onChange={(e) =>
                      patchEditing({
                        company_id: Number(e.target.value),
                        assigned_to: null,
                      })
                    }
                  >
                    <option value="">Select active company</option>
                    {drawerCompanyOptions.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.status === "on_hold" ? " (On Hold)" : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={labelCls}>
                  Source
                  <select
                    className={inputCls}
                    value={
                      editing.source ?? (isMarketing ? "meta_ads" : "manual")
                    }
                    onChange={(e) => patchEditing({ source: e.target.value })}
                  >
                    {SOURCES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={labelCls}>
                  Estimated Value (₹)
                  <input
                    className={inputCls}
                    type="number"
                    min={0}
                    value={editing.expected_value ?? 0}
                    onChange={(e) =>
                      patchEditing({
                        expected_value:
                          e.target.value === "" ? 0 : Number(e.target.value),
                      })
                    }
                  />
                </label>
              </fieldset>

              {!isNew && !isMarketing && (
                <fieldset
                  disabled={busy || locked}
                  className="grid gap-4 rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-4 sm:grid-cols-2"
                >
                  <label className={labelCls}>
                    Pipeline Stage
                    <select
                      className={inputCls}
                      value={editing.status ?? "new_lead"}
                      disabled={!!savedLead?.project_id}
                      onChange={(e) => patchEditing({ status: e.target.value })}
                    >
                      {ALL_STAGES.map((s) => (
                        <option key={s} value={s}>
                          {STAGE_META[s].label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className={labelCls}>
                    Next Follow-up Date
                    <input
                      className={inputCls}
                      type="date"
                      value={editing.follow_up_date ?? ""}
                      onChange={(e) =>
                        patchEditing({ follow_up_date: e.target.value })
                      }
                    />
                  </label>

                  {canManageOps && (
                    <label className={`${labelCls} sm:col-span-2`}>
                      Assigned Owner
                      <select
                        className={inputCls}
                        value={editing.assigned_to ?? ""}
                        onChange={(e) =>
                          patchEditing({
                            assigned_to: e.target.value
                              ? Number(e.target.value)
                              : null,
                          })
                        }
                      >
                        <option value="">Unassigned</option>
                        {teamForCompany(editing.company_id).map((e: any) => (
                          <option key={e.id} value={e.id}>
                            {e.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  {editing.status === "on_hold" && (
                    <label
                      className={`${labelCls} sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50 p-3`}
                    >
                      <span className="text-amber-900">
                        Re-open Date * (SLA pauses and lead returns to
                        Negotiation on this date)
                      </span>
                      <input
                        className={inputCls}
                        type="date"
                        min={todayISO()}
                        value={editing.reopen_date ?? ""}
                        onChange={(e) =>
                          patchEditing({ reopen_date: e.target.value })
                        }
                      />
                    </label>
                  )}

                  {editing.status === "lost" && (
                    <label
                      className={`${labelCls} sm:col-span-2 rounded-xl border border-rose-200 bg-rose-50 p-3`}
                    >
                      <span className="text-rose-900">Loss Reason *</span>
                      <input
                        className={inputCls}
                        placeholder="Budget mismatch, delayed timeline, competitor..."
                        value={editing.loss_reason ?? ""}
                        onChange={(e) =>
                          patchEditing({ loss_reason: e.target.value })
                        }
                      />
                    </label>
                  )}
                </fieldset>
              )}

              <fieldset disabled={busy || locked}>
                <label className={labelCls}>
                  Notes
                  <textarea
                    rows={4}
                    placeholder="Enquiry details, requirements, or call summary..."
                    className={inputCls}
                    value={editing.notes ?? ""}
                    onChange={(e) => patchEditing({ notes: e.target.value })}
                  />
                </label>
              </fieldset>

              {childLeads.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Linked Sub-Leads ({childLeads.length})
                  </p>
                  <div className="space-y-1.5">
                    {childLeads.map((child) => (
                      <button
                        key={child.id}
                        type="button"
                        onClick={() => void openDrawer(child)}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs transition hover:border-blue-300"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#0f172a]">
                            {companyNameOf(child.company_id) ||
                              `Lead #${child.id}`}
                          </p>
                          <p className="text-slate-500">
                            {child.contact_name || child.title}
                          </p>
                        </div>
                        <StagePill status={child.status} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <footer className="shrink-0 border-t border-slate-200 bg-[#f8fafc] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
              {formError && (
                <p
                  role="alert"
                  className="mb-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  <AlertCircle size={14} className="shrink-0" />
                  {formError}
                </p>
              )}

              {confirmDelete ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-rose-700">
                    Delete this lead permanently?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={btnSecondary}
                      disabled={busy}
                      onClick={() => setConfirmDelete(false)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className={btnDanger}
                      disabled={busy}
                      onClick={() => void handleDeleteLead()}
                    >
                      {busy ? "Deleting..." : "Confirm Delete"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  {!isNew && isAdmin && (
                    <button
                      type="button"
                      className={`${btnDanger} mr-auto`}
                      disabled={busy}
                      onClick={() => setConfirmDelete(true)}
                    >
                      Delete
                    </button>
                  )}

                  {!isNew && !isAdmin && !isMarketing && (
                    <span className="mr-auto text-[11px] font-medium text-slate-400">
                      Mark Lost with reason to close
                    </span>
                  )}

                  {!isNew &&
                    canManageOps &&
                    savedLead &&
                    !savedLead.project_id && (
                      <button
                        type="button"
                        className={btnSecondary}
                        disabled={busy}
                        onClick={() => {
                          const snapshot = {
                            contact_name:
                              editing.contact_name?.trim() ||
                              savedLead.contact_name,
                            title: editing.title?.trim() || savedLead.title,
                            notes: editing.notes ?? savedLead.notes,
                            expected_value:
                              Number(
                                editing.expected_value ??
                                  savedLead.expected_value
                              ) || 0,
                          };
                          closeDrawer();
                          openConvertModal(savedLead, snapshot);
                        }}
                      >
                        <FolderPlus size={15} /> Convert to Project
                      </button>
                    )}

                  {!locked && (
                    <button
                      type="submit"
                      className={btnPrimary}
                      disabled={busy || !hasLeadChanges}
                    >
                      {busy
                        ? "Saving..."
                        : isNew
                        ? "Save Lead"
                        : "Save Changes"}
                    </button>
                  )}
                </div>
              )}
            </footer>
          </form>
        </dialog>
      )}

      {/* CONVERT TO PROJECT MODAL */}
      {convertModalLead && canManageOps && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Convert Lead to Project"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => !busy && setConvertModalLead(null)}
        >
          <form
            onSubmit={handleConvertSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#0f172a]">
                  Convert to Project
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Enter full project scope, contract value, advance received,
                  and dates.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setConvertModalLead(null)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
              >
                <X size={16} />
              </button>
            </div>

            {convertError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                {convertError}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${labelCls} sm:col-span-2`}>
                Project Name *
                <input
                  required
                  className={inputCls}
                  value={convertForm.name}
                  onChange={(e) =>
                    setConvertForm({ ...convertForm, name: e.target.value })
                  }
                />
              </label>

              <label className={labelCls}>
                Total Contract Value (₹) *
                <input
                  type="number"
                  min={0}
                  required
                  className={inputCls}
                  value={convertForm.total_value}
                  onChange={(e) =>
                    setConvertForm({
                      ...convertForm,
                      total_value:
                        e.target.value === "" ? 0 : Number(e.target.value),
                    })
                  }
                />
              </label>

              <label className={labelCls}>
                Advance Received (₹)
                <input
                  type="number"
                  min={0}
                  className={inputCls}
                  value={convertForm.advance_paid}
                  onChange={(e) =>
                    setConvertForm({
                      ...convertForm,
                      advance_paid:
                        e.target.value === "" ? 0 : Number(e.target.value),
                    })
                  }
                />
              </label>

              <label className={labelCls}>
                Start Date
                <input
                  type="date"
                  className={inputCls}
                  value={convertForm.start_date}
                  onChange={(e) =>
                    setConvertForm({
                      ...convertForm,
                      start_date: e.target.value,
                    })
                  }
                />
              </label>

              <label className={labelCls}>
                End / Due Date
                <input
                  type="date"
                  className={inputCls}
                  value={convertForm.due_date}
                  onChange={(e) =>
                    setConvertForm({ ...convertForm, due_date: e.target.value })
                  }
                />
              </label>

              <label className={`${labelCls} sm:col-span-2`}>
                Project Scope
                <textarea
                  rows={4}
                  className={inputCls}
                  placeholder="Deliverables, specifications, or schedule details..."
                  value={convertForm.description}
                  onChange={(e) =>
                    setConvertForm({
                      ...convertForm,
                      description: e.target.value,
                    })
                  }
                />
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                className={btnSecondary}
                disabled={busy}
                onClick={() => setConvertModalLead(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !convertForm.name.trim()}
                className={btnPrimary}
              >
                {busy ? "Creating Project..." : "Create Project"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CROSS-COMPANY HANDOFF MODAL */}
      {handoffModalLead && canManageOps && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Cross-Company Handoff"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => !busy && setHandoffModalLead(null)}
        >
          <form
            onSubmit={handleHandoffSubmit}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#0f172a]">
                  Cross-Company Handoff
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Create a linked support lead for{" "}
                  <strong className="text-slate-800">
                    {handoffModalLead.contact_name || handoffModalLead.title}
                  </strong>
                  .
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setHandoffModalLead(null)}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
              >
                <X size={16} />
              </button>
            </div>

            {handoffError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                {handoffError}
              </p>
            )}

            <label className={labelCls}>
              Target Division *
              <select
                required
                className={inputCls}
                value={handoffTargetCompany}
                onChange={(e) => setHandoffTargetCompany(e.target.value)}
              >
                <option value="">Select active company</option>
                {handoffTargetCompanies.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label className={labelCls}>
              Brief / Requirements
              <textarea
                rows={3}
                className={inputCls}
                placeholder="Describe the support required from the target division..."
                value={handoffNotes}
                onChange={(e) => setHandoffNotes(e.target.value)}
              />
            </label>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                className={btnSecondary}
                disabled={busy}
                onClick={() => setHandoffModalLead(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !handoffTargetCompany}
                className={btnPrimary}
              >
                {busy ? "Creating..." : "Create Sub-Lead"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}