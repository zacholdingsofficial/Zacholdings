import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Briefcase,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  FileText,
  FolderKanban,
  Globe,
  ImagePlus,
  Layers,
  ListTodo,
  Loader2,
  LogIn,
  Megaphone,
  PauseCircle,
  Phone,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Tags,
  Trash2,
  TrendingUp,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import AccountabilityWidgets from "../../components/dashboard/AccountabilityWidgets";
import {
  getRoleLabel,
  getSubtreeCompanyIds,
  useAuthStore,
} from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

/* ================================================================== */
/*  Helpers & Shared Styles                                            */
/* ================================================================== */

type CompanyFormState = {
  name: string;
  slug: string;
  area: string;
  head_name: string;
  phone: string;
  website_url: string;
  logo_url: string;
  business_type: string;
  status: "active" | "on_hold";
  parent_company_id: string;
  allow_head_finance: boolean;
  can_verify_payments: boolean;
};

const buildCompanySnapshot = (
  form: CompanyFormState,
  hasLogoFile: boolean,
  logoRemovedFromOriginal: boolean,
  isCustomType: boolean,
  customLabel: string
) =>
  JSON.stringify({
    name: form.name.trim(),
    slug: form.slug.trim(),
    area: form.area.trim(),
    head_name: form.head_name.trim(),
    phone: form.phone.trim(),
    website_url: form.website_url.trim(),
    business_type:
      isCustomType && customLabel.trim()
        ? `custom:${customLabel.trim()}`
        : form.business_type,
    status: form.status,
    parent_company_id: form.parent_company_id || "",
    allow_head_finance: Boolean(form.allow_head_finance),
    can_verify_payments: Boolean(form.can_verify_payments),
    hasLogoFile,
    logoRemovedFromOriginal,
  });

const slugify = (val: string) =>
  val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const compressImage = async (
  file: File,
  maxWidth = 400,
  quality = 0.8
): Promise<File> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
        }
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(
                new File(
                  [blob],
                  file.name.replace(/\.[^/.]+$/, "") + ".jpg",
                  { type: "image/jpeg", lastModified: Date.now() }
                )
              );
            } else {
              reject(new Error("Image compression failed."));
            }
          },
          "image/jpeg",
          quality
        );
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
};

const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN");

const SOURCE_LABELS: Record<string, string> = {
  manual: "Manual Entry",
  radix_app: "RADIX App",
  meta_ads: "Meta Ads",
  website: "Website",
  referral: "Referral",
};

const inputCls =
  "w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base font-medium text-[#0f172a] placeholder:text-slate-400 outline-none transition sm:text-sm focus:border-[#1f2f7a] focus:ring-4 focus:ring-blue-900/10 disabled:bg-slate-50 disabled:text-slate-500";
const btnPrimary =
  "inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full bg-[#1f2f7a] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1f2f7a]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none disabled:hover:bg-slate-200";
const btnSecondary =
  "inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/40 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100";
const btnDanger =
  "inline-flex min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400 disabled:hover:bg-slate-100";

const hideScroll =
  "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="grid gap-1.5 text-xs font-semibold text-slate-600">
    <span>{label}</span>
    {children}
  </label>
);

const ToggleRow = ({
  title,
  description,
  checked,
  onChange,
  activeColor = "bg-[#1f2f7a]",
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
  activeColor?: string;
}) => (
  <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-[#f8fafc] p-4 transition hover:bg-slate-100/70">
    <div>
      <p className="text-sm font-semibold text-[#0f172a]">{title}</p>
      <p className="mt-0.5 text-xs text-slate-500">{description}</p>
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
        checked ? activeColor : "bg-slate-300"
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
          checked ? "translate-x-6" : "translate-x-1"
        }`}
      />
    </span>
    <input
      type="checkbox"
      className="sr-only"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
    />
  </label>
);

const CompanyLogo = ({
  src,
  size = 44,
}: {
  src?: string | null;
  size?: number;
}) => (
  <div
    style={{ height: size, width: size }}
    className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white"
  >
    {src ? (
      <img src={src} alt="" className="h-full w-full object-contain p-1.5" />
    ) : (
      <Building2
        style={{ height: size * 0.44, width: size * 0.44 }}
        className="text-slate-300"
        aria-hidden="true"
      />
    )}
  </div>
);

const photoOf = (e: any) =>
  e?.avatar_url ||
  e?.photo_url ||
  e?.profile_image ||
  e?.profile_image_url ||
  e?.profile_photo ||
  e?.profile_pic ||
  e?.image_url ||
  e?.image ||
  e?.photo ||
  e?.avatar ||
  e?.picture ||
  null;

const MemberAvatar = ({ person, size = 34 }: { person: any; size?: number }) => {
  const [failed, setFailed] = useState(false);
  const src = photoOf(person);
  const initial = (person?.name || "?").trim().charAt(0).toUpperCase() || "?";
  const box = { height: size, width: size };

  return src && !failed ? (
    <img
      src={src}
      alt=""
      onError={() => setFailed(true)}
      style={box}
      className="shrink-0 rounded-full border border-slate-200 object-cover"
    />
  ) : (
    <div
      style={box}
      className="flex shrink-0 items-center justify-center rounded-full border border-[#dbeafe] bg-[#eff5ff] text-xs font-bold text-[#1d4ed8]"
    >
      {initial}
    </div>
  );
};

const statusTone = (st?: string) => {
  const v = (st || "").toLowerCase();
  if (v === "completed")
    return "bg-emerald-50 text-emerald-700 border-emerald-200/80";
  if (v === "pending" || v === "in progress")
    return "bg-amber-50 text-amber-800 border-amber-200/80";
  return "bg-[#eff5ff] text-[#1d4ed8] border-[#dbeafe]";
};

const activityStyles: Record<string, { icon: any; tone: string }> = {
  Project: {
    icon: Briefcase,
    tone: "text-[#1d4ed8] bg-[#eff5ff] border-[#dbeafe]",
  },
  Payment: {
    icon: Wallet,
    tone: "text-emerald-700 bg-emerald-50 border-emerald-200",
  },
  Announcement: {
    icon: Megaphone,
    tone: "text-[#142352] bg-slate-100 border-slate-200",
  },
  Invoice: {
    icon: FileText,
    tone: "text-amber-800 bg-amber-50 border-amber-200",
  },
  Alert: {
    icon: AlertCircle,
    tone: "text-rose-700 bg-rose-50 border-rose-200",
  },
};

const ModalShell = ({
  open,
  onClose,
  maxW = "max-w-4xl",
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  maxW?: string;
  label: string;
  children: ReactNode;
}) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[92dvh] w-full ${maxW} flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[86dvh] sm:rounded-3xl`}
      >
        {children}
      </div>
    </div>
  );
};

/* ================================================================== */
/*  Dashboard Page                                                     */
/* ================================================================== */

export default function DashboardPage() {
  const navigate = useNavigate();
  const {
    role,
    activeWorkspace,
    setActiveWorkspace,
    employeeId,
    companyId,
    user,
    permissions,
  } = useAuthStore();
  const {
    companies,
    businessTypes,
    employees,
    projects,
    tasks,
    invoices,
    invoicePayments,
    salaryPayments,
    announcements,
    notifications,
    projectRevenueSummary,
    paymentVerificationQueue,
    marketingLeads,
    fetchAllData,
  } = useDataStore();

  const isAdmin = role === "admin";
  const isHead = role === "head";
  const isOpsManager = role === "ops_manager";
  const isMarketing = role === "marketing_central";
  const isStaff = role === "user";

  const activeCompanyId = isAdmin
    ? activeWorkspace
    : isMarketing
    ? null
    : activeWorkspace || companyId;
  const currentCompany = companies.find(
    (c: any) => c.id?.toString() === activeCompanyId?.toString()
  );

  // Directory & Company modal state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingCompany, setEditingCompany] = useState<any>(null);
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [companyModalMode, setCompanyModalMode] = useState<"edit" | "add">("add");
  const [initialCompanySnapshot, setInitialCompanySnapshot] = useState<string | null>(null);
  const [companyError, setCompanyError] = useState("");
  const [confirmDeleteCompany, setConfirmDeleteCompany] = useState(false);
  const [directoryQuery, setDirectoryQuery] = useState("");
  const [directoryStatusFilter, setDirectoryStatusFilter] = useState<
    "all" | "active" | "on_hold"
  >("all");

  // Workspace Types CRUD Modal (Global Admin only)
  const [isTypesModalOpen, setIsTypesModalOpen] = useState(false);
  const [newTypeLabel, setNewTypeLabel] = useState("");
  const [newTypeSlug, setNewTypeSlug] = useState("");
  const [newTypeSlugTouched, setNewTypeSlugTouched] = useState(false);
  const [editingTypeSlug, setEditingTypeSlug] = useState<string | null>(null);
  const [editingTypeLabel, setEditingTypeLabel] = useState("");
  const [pendingDeleteTypeSlug, setPendingDeleteTypeSlug] = useState<string | null>(null);
  const [typesBusy, setTypesBusy] = useState(false);
  const [typesError, setTypesError] = useState("");

  // Announcements state
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    content: "",
    company_id: "all",
  });
  const [announcementError, setAnnouncementError] = useState("");
  const [pendingDeleteAnnId, setPendingDeleteAnnId] = useState<number | null>(null);
  const [activeAnnouncementIndex, setActiveAnnouncementIndex] = useState(0);
  const [isSavingAnnouncement, setIsSavingAnnouncement] = useState(false);

  // Inline custom type in Edit Company modal
  const [showCustomTypeInput, setShowCustomTypeInput] = useState(false);
  const [customTypeLabel, setCustomTypeLabel] = useState("");

  // Activity Log state
  const [isActivityModalOpen, setIsActivityModalOpen] = useState(false);
  const [activityFilterCompanyId, setActivityFilterCompanyId] = useState<string>("all");
  const [activityTypeFilter, setActivityTypeFilter] = useState<string>("All");

  // Revenue Tracker Rollup state
  const [showProjectBreakdown, setShowProjectBreakdown] = useState(false);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [revenueFeedback, setRevenueFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Logo upload
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [removeLogo, setRemoveLogo] = useState(false);

  const [notice, setNotice] = useState("");
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "compressing" | "uploading" | "saving"
  >("idle");
  const [companyFormData, setCompanyFormData] = useState<CompanyFormState>({
    name: "",
    slug: "",
    area: "",
    head_name: "",
    phone: "",
    website_url: "",
    logo_url: "",
    business_type: "normal",
    status: "active",
    parent_company_id: "",
    allow_head_finance: true,
    can_verify_payments: false,
  });

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(""), 3500);
  };

  const hasCompanyChanges = useMemo(() => {
    if (!isCompanyModalOpen || initialCompanySnapshot === null) return false;
    const logoRemovedFromOriginal = Boolean(
      removeLogo && editingCompany?.logo_url
    );
    return (
      buildCompanySnapshot(
        companyFormData,
        Boolean(logoFile),
        logoRemovedFromOriginal,
        showCustomTypeInput,
        customTypeLabel
      ) !== initialCompanySnapshot
    );
  }, [
    isCompanyModalOpen,
    initialCompanySnapshot,
    companyFormData,
    logoFile,
    removeLogo,
    editingCompany,
    showCustomTypeInput,
    customTypeLabel,
  ]);

  const hasAnnouncementChanges =
    announcementForm.title.trim().length > 0 &&
    announcementForm.content.trim().length > 0;

  const visibleAnnouncements = announcements.filter((a: any) => {
    const tid = a.target_company_id ?? a.company_id;
    return !tid || tid?.toString() === activeCompanyId?.toString();
  });
  const safeAnnouncementIndex =
    activeAnnouncementIndex % (visibleAnnouncements.length || 1);
  const shownAnnouncement = visibleAnnouncements[safeAnnouncementIndex];

  const currentEmployee = employees.find(
    (e: any) =>
      Number(e.id) === Number(employeeId) ||
      (user?.email && e.email?.toLowerCase() === user.email.toLowerCase())
  );
  const displayName =
    currentEmployee?.name?.trim() ||
    user?.email?.split("@")[0] ||
    "User";

  // Parent-child company subtree IDs when Head views their division
  const headSubtreeIds = useMemo<number[]>(() => {
    if (!isHead || !activeCompanyId) return [];
    return getSubtreeCompanyIds(companies, Number(activeCompanyId));
  }, [isHead, activeCompanyId, companies]);

  const allowedFinanceCompanyIds = useMemo<number[]>(() => {
    if (isAdmin) return companies.map((c: any) => Number(c.id));
    if (!isHead) return [];
    return headSubtreeIds.filter((cid) => {
      const c = companies.find((item: any) => Number(item.id) === cid);
      return c && c.allow_head_finance !== false;
    });
  }, [isAdmin, isHead, headSubtreeIds, companies]);

  // Dynamic payment verification authority: Global Admin OR direct head/ops_manager
  // of any ACTIVE company where can_verify_payments = true (zero hardcoded names)
  const canVerifyPayments = useMemo(() => {
    if (isAdmin || permissions?.canVerifyPayments) return true;
    if (isStaff || isMarketing || !currentEmployee) return false;

    const verifierCompanyIds = new Set<number>(
      companies
        .filter((c: any) => c.status === "active" && c.can_verify_payments === true)
        .map((c: any) => Number(c.id))
    );
    if (verifierCompanyIds.size === 0) return false;

    if (
      currentEmployee.company_id != null &&
      verifierCompanyIds.has(Number(currentEmployee.company_id)) &&
      (currentEmployee.access_level === "head" ||
        currentEmployee.access_level === "ops_manager")
    ) {
      return true;
    }

    return (currentEmployee.company_roles || []).some(
      (cr: any) =>
        cr.company_id != null &&
        verifierCompanyIds.has(Number(cr.company_id)) &&
        (cr.access_level === "head" || cr.access_level === "ops_manager")
    );
  }, [isAdmin, permissions, isStaff, isMarketing, currentEmployee, companies]);

  const showRevenueRollup =
    isAdmin || (isHead && allowedFinanceCompanyIds.length > 0);
  const showVerificationQueueOnly = !showRevenueRollup && canVerifyPayments;

  // Non-archived projects helper
  const activeProjectsOnly = useMemo(
    () => projects.filter((p: any) => !p.is_archived),
    [projects]
  );

  // Active employees helper
  const activeEmployeesOnly = useMemo(
    () => employees.filter((e: any) => e.is_active !== false),
    [employees]
  );

  // Revenue Tracker Rollup computation (admin or head with finance-enabled companies)
  const scopedRevenueRows = useMemo(() => {
    if (!showRevenueRollup) return [];

    const matchScope = (cid: any) => {
      const cNum = Number(cid);
      if (isAdmin) {
        return activeWorkspace ? cNum === Number(activeWorkspace) : true;
      }
      return allowedFinanceCompanyIds.includes(cNum);
    };

    const rows = (projectRevenueSummary || []).filter((row: any) =>
      matchScope(row.company_id)
    );
    if (rows.length > 0) return rows;

    const relevantProjects = activeProjectsOnly.filter((p: any) =>
      matchScope(p.company_id)
    );
    return relevantProjects.map((p: any) => {
      const pPays = (invoicePayments || []).filter(
        (ip: any) => String(ip.project_id) === String(p.id)
      );
      const hasAdv = pPays.some(
        (ip: any) => (ip.payment_category || "milestone") === "advance"
      );
      const advVerified = hasAdv
        ? pPays
            .filter(
              (ip: any) =>
                ip.is_verified &&
                (ip.payment_category || "milestone") === "advance"
            )
            .reduce((s: number, ip: any) => s + Number(ip.amount || 0), 0)
        : Number(p.advance_paid || 0);
      const milestonesVerified = pPays
        .filter(
          (ip: any) =>
            ip.is_verified && (ip.payment_category || "milestone") !== "advance"
        )
        .reduce((s: number, ip: any) => s + Number(ip.amount || 0), 0);
      const pendingVer = pPays
        .filter((ip: any) => !ip.is_verified)
        .reduce((s: number, ip: any) => s + Number(ip.amount || 0), 0);
      const contract = Number(p.total_value || p.expected_amount || 0);
      return {
        project_id: p.id,
        company_id: p.company_id,
        project_name: p.name,
        total_contract_value: contract,
        advance_received: advVerified,
        milestones_paid: milestonesVerified,
        pending_verification: pendingVer,
        balance_due: Math.max(0, contract - advVerified - milestonesVerified),
      };
    });
  }, [
    showRevenueRollup,
    isAdmin,
    activeWorkspace,
    allowedFinanceCompanyIds,
    projectRevenueSummary,
    activeProjectsOnly,
    invoicePayments,
  ]);

  const revenueTotals = useMemo(
    () =>
      scopedRevenueRows.reduce(
        (acc: any, row: any) => ({
          contract: acc.contract + Number(row.total_contract_value || 0),
          advance: acc.advance + Number(row.advance_received || 0),
          milestones: acc.milestones + Number(row.milestones_paid || 0),
          pending: acc.pending + Number(row.pending_verification || 0),
          balance: acc.balance + Number(row.balance_due || 0),
        }),
        { contract: 0, advance: 0, milestones: 0, pending: 0, balance: 0 }
      ),
    [scopedRevenueRows]
  );

  // Payment Verification Queue (uses safe read-only view so cross-company ops_manager
  // can see company name, project name, invoice number/total/due date cleanly)
  const pendingPaymentsQueue = useMemo(() => {
    const queueSource =
      (paymentVerificationQueue || []).length > 0
        ? paymentVerificationQueue.map((q: any) => ({
            id: q.payment_id,
            company_id: q.company_id,
            company_name: q.company_name,
            project_id: q.project_id,
            project_name: q.project_name,
            invoice_number: q.invoice_number,
            invoice_total: q.invoice_total,
            invoice_due_date: q.invoice_due_date,
            amount: q.amount,
            payment_date: q.payment_date,
            payment_method: q.payment_method,
            payment_category: q.payment_category,
            reference_note: q.reference_note,
            is_verified: q.is_verified,
            created_at: q.created_at,
          }))
        : (invoicePayments || []).map((ip: any) => ({
            ...ip,
            company_name: companies.find(
              (c: any) => String(c.id) === String(ip.company_id)
            )?.name,
            project_name: projects.find(
              (p: any) => String(p.id) === String(ip.project_id)
            )?.name,
          }));

    return queueSource
      .filter((pay: any) => {
        if (pay.is_verified) return false;
        // Global Admin inside a single workspace scopes to that workspace;
        // Global Admin on Global View and non-admin verifiers see ALL group pending payments.
        if (isAdmin && activeWorkspace) {
          return String(pay.company_id) === String(activeWorkspace);
        }
        return true;
      })
      .sort(
        (a: any, b: any) =>
          new Date(b.payment_date || b.created_at || 0).getTime() -
          new Date(a.payment_date || a.created_at || 0).getTime()
      );
  }, [
    paymentVerificationQueue,
    invoicePayments,
    companies,
    projects,
    isAdmin,
    activeWorkspace,
  ]);

  // Operational shortcut counts
  const pendingReviewTasksCount = useMemo(
    () =>
      isMarketing
        ? 0
        : (tasks || []).filter((t: any) => {
            if (t.status !== "pending_review") return false;
            if (!activeCompanyId) return true;
            const proj = projects.find(
              (p: any) => String(p.id) === String(t.project_id)
            );
            const cid = t.company_id || proj?.company_id;
            if (isHead) return !cid || headSubtreeIds.includes(Number(cid));
            return !cid || String(cid) === String(activeCompanyId);
          }).length,
    [isMarketing, isHead, headSubtreeIds, tasks, projects, activeCompanyId]
  );

  const unreadSlaAlertsCount = useMemo(
    () =>
      isStaff || isMarketing
        ? 0
        : (notifications || []).filter(
            (n: any) =>
              !n.is_read && (n.type === "sla_red" || n.type === "sla_yellow")
          ).length,
    [isStaff, isMarketing, notifications]
  );

  // Staff personal task stats
  const myTaskCounts = useMemo(() => {
    if (!isStaff) return { todo: 0, inProgress: 0, pendingReview: 0, overdue: 0 };
    const today = new Date().toLocaleDateString("en-CA");
    const mine = (tasks || []).filter(
      (t: any) => Number(t.assignee_id) === Number(employeeId)
    );
    return {
      todo: mine.filter((t: any) => (t.status || "todo") === "todo").length,
      inProgress: mine.filter((t: any) => t.status === "in_progress").length,
      pendingReview: mine.filter((t: any) => t.status === "pending_review").length,
      overdue: mine.filter(
        (t: any) => t.status !== "approved" && t.deadline && t.deadline < today
      ).length,
    };
  }, [isStaff, tasks, employeeId]);

  // Marketing Ad ROI stats (from sanitized leads_marketing_roi view)
  const marketingStats = useMemo(() => {
    if (!isMarketing) return null;
    const rows = marketingLeads || [];
    const total = rows.length;
    const editableMine = rows.filter(
      (r: any) => r.is_mine && r.status === "new_lead"
    ).length;
    const converted = rows.filter((r: any) => r.status === "converted").length;
    const pipelineValue = rows
      .filter((r: any) => r.status !== "lost")
      .reduce((s: number, r: any) => s + Number(r.expected_value || 0), 0);

    const bySourceMap = new Map<string, { total: number; converted: number }>();
    const byCompanyMap = new Map<
      string,
      { name: string; total: number; converted: number; value: number }
    >();

    for (const row of rows) {
      const src = row.source || "manual";
      const srcEntry = bySourceMap.get(src) || { total: 0, converted: 0 };
      srcEntry.total += 1;
      if (row.status === "converted") srcEntry.converted += 1;
      bySourceMap.set(src, srcEntry);

      const cid = String(row.company_id);
      const compEntry = byCompanyMap.get(cid) || {
        name: row.company_name || `Company #${cid}`,
        total: 0,
        converted: 0,
        value: 0,
      };
      compEntry.total += 1;
      if (row.status === "converted") compEntry.converted += 1;
      if (row.status !== "lost") compEntry.value += Number(row.expected_value || 0);
      byCompanyMap.set(cid, compEntry);
    }

    return {
      total,
      editableMine,
      converted,
      pipelineValue,
      bySource: Array.from(bySourceMap.entries()).sort((a, b) => b[1].total - a[1].total),
      byCompany: Array.from(byCompanyMap.values()).sort((a, b) => b.total - a.total),
    };
  }, [isMarketing, marketingLeads]);

  const resetLogoState = () => {
    setLogoFile(null);
    setLogoPreview(null);
    setRemoveLogo(false);
    setShowCustomTypeInput(false);
    setCustomTypeLabel("");
    setCompanyError("");
    setConfirmDeleteCompany(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const closeCompanyModal = () => {
    setIsCompanyModalOpen(false);
    setEditingCompany(null);
    setInitialCompanySnapshot(null);
    resetLogoState();
  };

  const closeTypesModal = () => {
    if (typesBusy) return;
    setIsTypesModalOpen(false);
    setNewTypeLabel("");
    setNewTypeSlug("");
    setNewTypeSlugTouched(false);
    setEditingTypeSlug(null);
    setEditingTypeLabel("");
    setPendingDeleteTypeSlug(null);
    setTypesError("");
  };

  const closeAnnouncementModal = () => {
    setIsAnnouncementModalOpen(false);
    setAnnouncementError("");
    setPendingDeleteAnnId(null);
  };

  // AppLayout top utility bar event listeners
  useEffect(() => {
    const openAnnouncements = () => {
      setAnnouncementError("");
      setPendingDeleteAnnId(null);
      setIsAnnouncementModalOpen(true);
    };
    const openActivity = () => setIsActivityModalOpen(true);
    window.addEventListener("open-announcements", openAnnouncements);
    window.addEventListener("open-activity", openActivity);
    return () => {
      window.removeEventListener("open-announcements", openAnnouncements);
      window.removeEventListener("open-activity", openActivity);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isTypesModalOpen && !typesBusy) closeTypesModal();
      else if (isActivityModalOpen) setIsActivityModalOpen(false);
      else if (isAnnouncementModalOpen && !isSavingAnnouncement)
        closeAnnouncementModal();
      else if (isCompanyModalOpen && saveStatus === "idle")
        closeCompanyModal();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isTypesModalOpen,
    typesBusy,
    isActivityModalOpen,
    isAnnouncementModalOpen,
    isSavingAnnouncement,
    isCompanyModalOpen,
    saveStatus,
  ]);

  useEffect(() => {
    if (visibleAnnouncements.length > 1) {
      const timer = window.setInterval(() => {
        setActiveAnnouncementIndex(
          (prev) => (prev + 1) % visibleAnnouncements.length
        );
      }, 7000);
      return () => window.clearInterval(timer);
    }
  }, [visibleAnnouncements.length]);

  /* ---------------- Payment Verification ---------------- */

  const handleVerifyPayment = async (paymentId: number) => {
    const actorId = currentEmployee?.id ?? employeeId;
    if (!canVerifyPayments || !actorId) return;
    setVerifyingId(paymentId);
    setRevenueFeedback(null);
    try {
      const { error } = await supabase.rpc("verify_project_payment", {
        p_payment_id: paymentId,
        p_actor_id: Number(actorId),
        p_verified: true,
      });
      if (error) throw error;
      await fetchAllData();
      setRevenueFeedback({
        type: "success",
        text: "Payment verified and revenue summary updated.",
      });
    } catch (err: any) {
      setRevenueFeedback({
        type: "error",
        text: err.message || "Could not verify payment.",
      });
    } finally {
      setVerifyingId(null);
    }
  };

  /* ---------------- Workspace Types CRUD (Global Admin) ---------------- */

  const handleAddWorkspaceType = async () => {
    const label = newTypeLabel.trim();
    const slug = slugify(newTypeSlug || label);
    if (!label || !slug) {
      setTypesError("Enter a valid workspace type name.");
      return;
    }
    setTypesBusy(true);
    setTypesError("");
    try {
      const { error } = await supabase
        .from("business_types")
        .insert([{ slug, label }]);
      if (error) {
        throw new Error(
          error.code === "23505"
            ? `A workspace type with slug "${slug}" already exists.`
            : error.message
        );
      }
      setNewTypeLabel("");
      setNewTypeSlug("");
      setNewTypeSlugTouched(false);
      await fetchAllData();
      showNotice("Workspace type added.");
    } catch (err: any) {
      setTypesError(err.message || "Could not add workspace type.");
    } finally {
      setTypesBusy(false);
    }
  };

  const handleSaveWorkspaceTypeLabel = async (slug: string) => {
    const label = editingTypeLabel.trim();
    if (!label) {
      setTypesError("Label cannot be empty.");
      return;
    }
    setTypesBusy(true);
    setTypesError("");
    try {
      const { error } = await supabase
        .from("business_types")
        .update({ label })
        .eq("slug", slug);
      if (error) throw error;
      setEditingTypeSlug(null);
      setEditingTypeLabel("");
      await fetchAllData();
      showNotice("Workspace type updated.");
    } catch (err: any) {
      setTypesError(err.message || "Could not update workspace type.");
    } finally {
      setTypesBusy(false);
    }
  };

  const handleDeleteWorkspaceType = async (slug: string) => {
    const inUseCount = companies.filter(
      (c: any) => c.business_type === slug
    ).length;
    if (inUseCount > 0) {
      setTypesError(
        `Cannot delete: ${inUseCount} compan${
          inUseCount === 1 ? "y uses" : "ies use"
        } this workspace type. Reassign them first.`
      );
      setPendingDeleteTypeSlug(null);
      return;
    }
    setTypesBusy(true);
    setTypesError("");
    try {
      const { error } = await supabase
        .from("business_types")
        .delete()
        .eq("slug", slug);
      if (error) throw error;
      setPendingDeleteTypeSlug(null);
      await fetchAllData();
      showNotice("Workspace type deleted.");
    } catch (err: any) {
      setTypesError(err.message || "Could not delete workspace type.");
    } finally {
      setTypesBusy(false);
    }
  };

  /* ---------------- Company Actions ---------------- */

  const eligibleParentCompanies = useMemo(() => {
    if (!isCompanyModalOpen) return [];
    const excluded = editingCompany?.id
      ? new Set(getSubtreeCompanyIds(companies, Number(editingCompany.id)))
      : new Set<number>();
    return companies.filter((c: any) => !excluded.has(Number(c.id)));
  }, [isCompanyModalOpen, editingCompany, companies]);

  const openAddCompany = () => {
    setCompanyModalMode("add");
    setEditingCompany(null);
    resetLogoState();
    const defaultType =
      businessTypes.find((t: any) => t.slug === "normal")?.slug ||
      businessTypes[0]?.slug ||
      "normal";
    const draft: CompanyFormState = {
      name: "",
      slug: "",
      area: "",
      head_name: "",
      phone: "",
      website_url: "",
      logo_url: "",
      business_type: defaultType,
      status: "active",
      parent_company_id: "",
      allow_head_finance: true,
      can_verify_payments: false,
    };
    setCompanyFormData(draft);
    setInitialCompanySnapshot(buildCompanySnapshot(draft, false, false, false, ""));
    setIsCompanyModalOpen(true);
  };

  const openEditCompany = (company: any) => {
    setCompanyModalMode("edit");
    setEditingCompany(company);
    resetLogoState();
    const draft: CompanyFormState = {
      name: company.name || "",
      slug: company.slug || "",
      area: company.area || "",
      head_name: company.head_name || "",
      phone: company.phone || "",
      website_url: company.website_url || "",
      logo_url: company.logo_url || "",
      business_type: company.business_type || "normal",
      status: company.status === "on_hold" ? "on_hold" : "active",
      parent_company_id:
        company.parent_company_id != null
          ? String(company.parent_company_id)
          : "",
      allow_head_finance: company.allow_head_finance ?? true,
      can_verify_payments: Boolean(company.can_verify_payments),
    };
    setCompanyFormData(draft);
    setInitialCompanySnapshot(buildCompanySnapshot(draft, false, false, false, ""));
    setIsCompanyModalOpen(true);
  };

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setLogoFile(e.target.files[0]);
      setLogoPreview(URL.createObjectURL(e.target.files[0]));
      setRemoveLogo(false);
    }
    e.target.value = "";
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(null);
    setRemoveLogo(Boolean(editingCompany?.logo_url));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const deleteOldLogo = async (url: string | null) => {
    if (!url) return;
    try {
      const urlParts = url.split("/");
      const fileName = urlParts[urlParts.length - 1];
      if (fileName) await supabase.storage.from("logos").remove([fileName]);
    } catch {
      console.warn("Could not delete old logo.");
    }
  };

  const handleSaveCompany = async () => {
    if (!hasCompanyChanges || saveStatus !== "idle") return;
    setCompanyError("");
    if (!companyFormData.name.trim()) {
      setCompanyError("Enter a company name.");
      return;
    }

    setSaveStatus("saving");
    let finalLogoUrl = editingCompany?.logo_url || null;
    let finalBusinessType = companyFormData.business_type;

    try {
      if (showCustomTypeInput && customTypeLabel.trim()) {
        const newSlug = slugify(customTypeLabel);
        const { error: typeError } = await supabase
          .from("business_types")
          .insert([{ slug: newSlug, label: customTypeLabel.trim() }]);
        if (typeError && typeError.code !== "23505") {
          throw new Error(`Type error: ${typeError.message}`);
        }
        finalBusinessType = newSlug;
      }

      if (logoFile || (removeLogo && editingCompany?.logo_url)) {
        if (editingCompany?.logo_url)
          await deleteOldLogo(editingCompany.logo_url);
      }

      if (logoFile) {
        setSaveStatus("compressing");
        const compressedFile = await compressImage(logoFile, 400, 0.8);
        setSaveStatus("uploading");
        const fileName = `${Date.now()}_${Math.random()
          .toString(36)
          .substring(2)}.jpg`;
        const { error: uploadError } = await supabase.storage
          .from("logos")
          .upload(fileName, compressedFile);
        if (uploadError) {
          throw new Error(`Logo upload error: ${uploadError.message}`);
        }
        const { data } = supabase.storage.from("logos").getPublicUrl(fileName);
        finalLogoUrl = data.publicUrl;
      } else if (removeLogo) {
        finalLogoUrl = null;
      }

      const normalizedSlug = companyFormData.slug
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");

      setSaveStatus("saving");
      const payload = {
        name: companyFormData.name.trim(),
        slug: normalizedSlug || null,
        area: companyFormData.area.trim(),
        head_name: companyFormData.head_name.trim(),
        phone: companyFormData.phone.trim(),
        website_url: companyFormData.website_url.trim(),
        logo_url: finalLogoUrl,
        business_type: finalBusinessType,
        status: companyFormData.status,
        parent_company_id: companyFormData.parent_company_id
          ? parseInt(companyFormData.parent_company_id, 10)
          : null,
        allow_head_finance: companyFormData.allow_head_finance,
        can_verify_payments: companyFormData.can_verify_payments,
      };

      if (companyModalMode === "add") {
        const { error } = await supabase.from("companies").insert([payload]);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("companies")
          .update(payload)
          .eq("id", editingCompany.id);
        if (error) throw error;
      }

      await fetchAllData();
      closeCompanyModal();
      showNotice(
        companyModalMode === "add" ? "Company added." : "Company updated."
      );
    } catch (error: any) {
      setCompanyError(error.message || "Could not save company.");
    } finally {
      setSaveStatus("idle");
    }
  };

  const handleDeleteCompany = async () => {
    if (!editingCompany || !isAdmin) return;
    setSaveStatus("saving");
    setCompanyError("");
    try {
      if (editingCompany.logo_url) await deleteOldLogo(editingCompany.logo_url);
      const { error } = await supabase
        .from("companies")
        .delete()
        .eq("id", editingCompany.id);
      if (error) throw error;
      if (selectedId === editingCompany.id?.toString()) setSelectedId(null);
      await fetchAllData();
      closeCompanyModal();
      showNotice("Company deleted.");
    } catch (error: any) {
      setCompanyError(error.message || "Could not delete company.");
      setConfirmDeleteCompany(false);
    } finally {
      setSaveStatus("idle");
    }
  };

  /* ---------------- Announcements ---------------- */

  const handlePostAnnouncement = async () => {
    if (!hasAnnouncementChanges || isSavingAnnouncement) return;
    setAnnouncementError("");

    setIsSavingAnnouncement(true);
    try {
      const payload = {
        title: announcementForm.title.trim(),
        content: announcementForm.content.trim(),
        target_company_id:
          announcementForm.company_id === "all"
            ? null
            : parseInt(announcementForm.company_id, 10),
      };
      const { error } = await supabase.from("announcements").insert([payload]);
      if (error) throw error;
      await fetchAllData();
      setAnnouncementForm({ title: "", content: "", company_id: "all" });
      closeAnnouncementModal();
      showNotice("Announcement posted.");
    } catch (error: any) {
      setAnnouncementError(error.message || "Could not post announcement.");
    } finally {
      setIsSavingAnnouncement(false);
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    setAnnouncementError("");
    const { error } = await supabase
      .from("announcements")
      .delete()
      .eq("id", id);
    if (error) {
      setAnnouncementError(error.message || "Could not delete announcement.");
      return;
    }
    setPendingDeleteAnnId(null);
    await fetchAllData();
    showNotice("Announcement deleted.");
  };

  const handleEnterWorkspace = (company: any) => {
    const parsedId = Number(company.id);
    if (setActiveWorkspace) void setActiveWorkspace(parsedId);
    useAuthStore.setState({ activeWorkspace: parsedId });
  };

  /* ---------------- Scoped Overview & Directory ---------------- */

  const overviewCompanies = isAdmin
    ? activeWorkspace
      ? companies.filter(
          (c: any) => c.id?.toString() === activeWorkspace?.toString()
        )
      : companies
    : [];
  const onHoldCompaniesCount = companies.filter(
    (c: any) => c.status === "on_hold"
  ).length;
  const overviewEmployees = isAdmin
    ? activeWorkspace
      ? activeEmployeesOnly.filter(
          (e: any) =>
            e.company_id?.toString() === activeWorkspace?.toString() ||
            (e.company_roles &&
              e.company_roles.some(
                (r: any) =>
                  r.company_id?.toString() === activeWorkspace?.toString()
              ))
        )
      : activeEmployeesOnly
    : [];
  const overviewProjects = isAdmin
    ? activeWorkspace
      ? activeProjectsOnly.filter(
          (p: any) => p.company_id?.toString() === activeWorkspace?.toString()
        )
      : activeProjectsOnly
    : [];
  const overviewPayroll = isAdmin
    ? salaryPayments
        .filter((p: any) =>
          activeWorkspace
            ? p.company_id?.toString() === activeWorkspace?.toString()
            : true
        )
        .reduce((sum: number, p: any) => sum + (parseFloat(p.amount) || 0), 0)
    : 0;

  const workspaceProjects = activeProjectsOnly.filter((p: any) => {
    if (!activeCompanyId) return false;
    if (isHead) return headSubtreeIds.includes(Number(p.company_id));
    return p.company_id?.toString() === activeCompanyId?.toString();
  });
  const completedProjects = workspaceProjects.filter(
    (p: any) => p.status?.toLowerCase() === "completed"
  ).length;
  const pendingProjects = workspaceProjects.filter(
    (p: any) =>
      p.status?.toLowerCase() === "pending" ||
      p.status?.toLowerCase() === "in progress"
  ).length;
  const otherProjects = Math.max(
    workspaceProjects.length - completedProjects - pendingProjects,
    0
  );
  const workspaceEmployeesCount = activeEmployeesOnly.filter((e: any) => {
    if (!activeCompanyId) return false;
    const matchIds = isHead ? headSubtreeIds : [Number(activeCompanyId)];
    return (
      matchIds.includes(Number(e.company_id)) ||
      (e.company_roles &&
        e.company_roles.some((r: any) => matchIds.includes(Number(r.company_id))))
    );
  }).length;

  const myChildDivisions = useMemo(() => {
    if (!activeCompanyId || !isHead) return [];
    return companies.filter(
      (c: any) =>
        Number(c.parent_company_id) === Number(activeCompanyId) &&
        c.status === "active"
    );
  }, [activeCompanyId, isHead, companies]);

  const myProjects = !isAdmin && !isMarketing
    ? isStaff
      ? activeProjectsOnly
      : workspaceProjects
    : [];
  const mySalaries =
    (isHead && allowedFinanceCompanyIds.length > 0)
      ? salaryPayments
          .filter((s: any) => s.employee_id === employeeId)
          .sort(
            (a: any, b: any) =>
              new Date(b.payment_date).getTime() -
              new Date(a.payment_date).getTime()
          )
      : [];
  const lastSalary = mySalaries[0];

  const filteredCompanies = overviewCompanies.filter((c: any) => {
    if (directoryStatusFilter !== "all" && c.status !== directoryStatusFilter) {
      return false;
    }
    return (c.name || "")
      .toLowerCase()
      .includes(directoryQuery.trim().toLowerCase());
  });
  const detailCompany: any =
    companies.find((c: any) => c.id?.toString() === selectedId) ||
    filteredCompanies[0] ||
    null;
  const detailParentCompany = detailCompany?.parent_company_id
    ? companies.find(
        (c: any) => Number(c.id) === Number(detailCompany.parent_company_id)
      )
    : null;
  const detailChildCompanies = detailCompany
    ? companies.filter(
        (c: any) => Number(c.parent_company_id) === Number(detailCompany.id)
      )
    : [];
  const detailEmployeeIds = detailCompany
    ? activeEmployeesOnly
        .filter(
          (e: any) =>
            e.company_id === detailCompany.id ||
            (e.company_roles &&
              e.company_roles.some(
                (r: any) => r.company_id === detailCompany.id
              ))
        )
        .map((e: any) => e.id)
    : [];
  const detailPayroll = salaryPayments
    .filter((p: any) => Number(p.company_id) === Number(detailCompany?.id))
    .reduce((sum: number, p: any) => sum + (parseFloat(p.amount) || 0), 0);
  const detailPersonnel = detailEmployeeIds.length;
  const detailOperations = detailCompany
    ? activeProjectsOnly.filter((p: any) => p.company_id === detailCompany.id)
        .length
    : 0;
  const detailType = detailCompany
    ? businessTypes.find((t: any) => t.slug === detailCompany.business_type)
        ?.label || "Standard Corporate"
    : "";
  const detailProjects: any[] = detailCompany
    ? activeProjectsOnly
        .filter((p: any) => p.company_id === detailCompany.id)
        .sort(
          (a: any, b: any) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
    : [];
  const detailTeam: any[] = detailCompany
    ? activeEmployeesOnly.filter((e: any) => detailEmployeeIds.includes(e.id))
    : [];

  const displayLogo =
    logoPreview ||
    (!removeLogo && editingCompany?.logo_url ? editingCompany.logo_url : null);

  /* ---------------- Activity Log Feed ---------------- */

  const pulseFeed = useMemo(() => {
    const feed: any[] = [];
    const todayStr = new Date().toISOString();

    const isCompanyMatch = (itemCompanyId: any) => {
      if (isAdmin) {
        if (activeWorkspace)
          return itemCompanyId?.toString() === activeWorkspace?.toString();
        return (
          activityFilterCompanyId === "all" ||
          itemCompanyId?.toString() === activityFilterCompanyId
        );
      }
      if (isHead) return headSubtreeIds.includes(Number(itemCompanyId));
      return itemCompanyId?.toString() === activeCompanyId?.toString();
    };

    if (!isMarketing) {
      activeProjectsOnly.forEach((p: any) => {
        if (isStaff && !(p.assignee_ids || []).includes(employeeId)) return;
        if ((isAdmin || isHead) && !isCompanyMatch(p.company_id)) return;
        const compName =
          companies.find((c: any) => c.id === p.company_id)?.name || "Subsidiary";
        feed.push({
          id: `proj_${p.id}`,
          type: "Project",
          title:
            isAdmin || isHead
              ? `Project Created: ${p.name}`
              : `Assigned Project: ${p.name}`,
          desc: p.description || "Project record initialized.",
          date: p.created_at || todayStr,
          companyName: compName,
        });
      });
    }

    if (showRevenueRollup) {
      salaryPayments.forEach((p: any) => {
        const compId =
          p.company_id ||
          employees.find((e: any) => e.id === p.employee_id)?.company_id;
        if (!isCompanyMatch(compId)) return;
        const emp = employees.find((e: any) => e.id === p.employee_id);
        const compName =
          companies.find((c: any) => c.id === compId)?.name || "Subsidiary";
        feed.push({
          id: `pay_${p.id}`,
          type: "Payment",
          title: `Payout: ${money(parseFloat(p.amount || 0))}`,
          desc: `Paid to ${emp?.name || "Employee"} (${p.payment_type || "Standard"})`,
          date: p.created_at || p.payment_date || todayStr,
          companyName: compName,
        });
      });
    }

    announcements.forEach((a: any) => {
      const tid = a.target_company_id ?? a.company_id;
      if (!isAdmin && tid && !isCompanyMatch(tid)) return;
      if (isAdmin && !isCompanyMatch(tid)) return;
      const compName = tid
        ? companies.find((c: any) => c.id === tid)?.name || "Subsidiary"
        : "All Companies";
      feed.push({
        id: `ann_${a.id}`,
        type: "Announcement",
        title: a.title,
        desc: a.content,
        date: a.created_at || todayStr,
        companyName: compName,
      });
    });

    (notifications || []).forEach((n: any) => {
      if (
        isAdmin &&
        activeWorkspace &&
        n.company_id &&
        !isCompanyMatch(n.company_id)
      )
        return;
      const compName = n.company_id
        ? companies.find((c: any) => c.id === n.company_id)?.name || "Subsidiary"
        : "Group";
      feed.push({
        id: `notif_${n.id}`,
        type: "Alert",
        title: n.title,
        desc: n.message,
        date: n.created_at || todayStr,
        companyName: compName,
      });
    });

    if (showRevenueRollup) {
      (invoices || []).forEach((inv: any) => {
        if (!isCompanyMatch(inv.company_id)) return;
        const compName =
          companies.find((c: any) => c.id === inv.company_id)?.name ||
          "Subsidiary";
        feed.push({
          id: `inv_${inv.id}`,
          type: "Invoice",
          title: `Invoice ${inv.invoice_number}`,
          desc: `${money(parseFloat(inv.total_amount || 0))} · Status: ${
            inv.status
          }`,
          date: inv.created_at || inv.issue_date || todayStr,
          companyName: compName,
        });
      });
    }

    return feed
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 50);
  }, [
    isAdmin,
    isHead,
    isMarketing,
    isStaff,
    headSubtreeIds,
    showRevenueRollup,
    activeWorkspace,
    activeCompanyId,
    activityFilterCompanyId,
    activeProjectsOnly,
    salaryPayments,
    announcements,
    notifications,
    invoices,
    companies,
    employees,
    employeeId,
  ]);

  const feedTypes = [
    "All",
    ...Object.keys(activityStyles).filter((t) =>
      pulseFeed.some((i) => i.type === t)
    ),
  ];
  const shownFeed =
    activityTypeFilter === "All"
      ? pulseFeed
      : pulseFeed.filter((i) => i.type === activityTypeFilter);

  const feedDays: { day: string; items: any[] }[] = [];
  shownFeed.forEach((item) => {
    const k = new Date(item.date).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    const last = feedDays[feedDays.length - 1];
    if (last && last.day === k) last.items.push(item);
    else feedDays.push({ day: k, items: [item] });
  });

  const announcementCompanies = (
    isAdmin
      ? overviewCompanies
      : isHead
      ? companies.filter((c: any) => headSubtreeIds.includes(Number(c.id)))
      : [currentCompany]
  ).filter(Boolean) as any[];
  const manageableAnnouncements = announcements.filter((a: any) => {
    const tid = a.target_company_id ?? a.company_id;
    if (isAdmin) return true;
    if (isHead) return tid != null && headSubtreeIds.includes(Number(tid));
    return tid?.toString() === activeCompanyId?.toString();
  });

  const scopeEyebrow = isMarketing
    ? "CENTRAL MARKETING · AD ROI"
    : isAdmin && !activeWorkspace
    ? "ZAC HOLDINGS · GLOBAL"
    : `${(currentCompany?.name || "WORKSPACE").toUpperCase()}${
        permissions?.isParentHeadRollup ? " · PARENT ROLL-UP" : ""
      }`;

  const verifiedTotal = revenueTotals.advance + revenueTotals.milestones;
  const collectedPct =
    revenueTotals.contract > 0
      ? Math.min(100, (verifiedTotal / revenueTotals.contract) * 100)
      : 0;
  const pendingPct =
    revenueTotals.contract > 0
      ? Math.min(
          100 - collectedPct,
          (revenueTotals.pending / revenueTotals.contract) * 100
        )
      : 0;

  /* ---------------- Verification Queue Block Helper ---------------- */

  const renderPendingVerificationQueue = (standalone = false) => {
    if (!canVerifyPayments) return null;
    if (!standalone && pendingPaymentsQueue.length === 0) return null;

    return (
      <div
        className={
          standalone
            ? "space-y-4 rounded-2xl border border-amber-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6"
            : "space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/40 p-4"
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck
              size={standalone ? 18 : 14}
              className="text-amber-700"
              aria-hidden="true"
            />
            <div>
              <p
                className={
                  standalone
                    ? "text-base font-bold text-[#0f172a]"
                    : "text-xs font-bold uppercase tracking-wider text-amber-900"
                }
              >
                {standalone
                  ? "Payment Verification Queue"
                  : `Awaiting Verification (${pendingPaymentsQueue.length})`}
              </p>
              {standalone && (
                <p className="text-xs font-medium text-slate-500">
                  Authorized cross-company receipt verification across all active entities.
                </p>
              )}
            </div>
          </div>
          {standalone && (
            <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold tabular-nums text-amber-800">
              {pendingPaymentsQueue.length} pending
            </span>
          )}
        </div>

        {standalone && revenueFeedback && (
          <div
            role={revenueFeedback.type === "error" ? "alert" : "status"}
            className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              revenueFeedback.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            <span className="flex items-center gap-2">
              {revenueFeedback.type === "error" ? (
                <AlertCircle size={14} className="shrink-0" />
              ) : (
                <Check size={14} className="shrink-0" />
              )}
              {revenueFeedback.text}
            </span>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => setRevenueFeedback(null)}
              className="p-0.5 opacity-60 hover:opacity-100"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {pendingPaymentsQueue.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-[#f8fafc] py-8 text-center text-xs font-medium text-slate-500">
            All incoming receipts have been verified.
          </p>
        ) : (
          <div
            className={`max-h-72 divide-y overflow-y-auto ${
              standalone ? "divide-slate-100" : "divide-amber-200/70"
            } ${hideScroll}`}
          >
            {pendingPaymentsQueue.map((pay: any) => {
              const isBusy = verifyingId === pay.id;
              const invoiceMeta = pay.invoice_number
                ? `Invoice ${pay.invoice_number}${
                    pay.invoice_total != null
                      ? ` (${money(Number(pay.invoice_total))})`
                      : ""
                  }${
                    pay.invoice_due_date
                      ? ` · Due ${new Date(
                          pay.invoice_due_date
                        ).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}`
                      : ""
                  }`
                : null;

              return (
                <div
                  key={pay.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold tabular-nums text-[#0f172a]">
                        {money(Number(pay.amount || 0))}
                      </span>
                      <span className="rounded-full border border-amber-200 bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        {pay.payment_category || "milestone"}
                      </span>
                      {pay.payment_method && (
                        <span className="text-[11px] font-medium text-slate-500">
                          {pay.payment_method}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      {[
                        pay.project_name ||
                          (pay.project_id
                            ? `Project #${pay.project_id}`
                            : "Unlinked"),
                        pay.company_name,
                        invoiceMeta,
                        pay.reference_note,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleVerifyPayment(pay.id)}
                    className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                  >
                    {isBusy ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <ShieldCheck size={14} />
                    )}
                    Verify
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  /* ================================================================== */
  /*  Render                                                             */
  /* ================================================================== */

  return (
    <>
      <section className="mx-auto w-full max-w-[1400px] space-y-6 pb-8 text-[#0f172a]">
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
              {scopeEyebrow}
            </span>
            <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-[#0f172a] sm:text-[38px] sm:leading-none">
              Dashboard.
            </h1>
            <p className="mt-1.5 text-sm font-medium text-slate-500">
              Signed in as {displayName} · {getRoleLabel(role)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {pendingReviewTasksCount > 0 && (
              <button
                type="button"
                onClick={() => navigate("/tasks")}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 text-xs font-bold text-amber-800 transition hover:bg-amber-100"
              >
                {pendingReviewTasksCount} Task
                {pendingReviewTasksCount === 1 ? "" : "s"} Pending Review
              </button>
            )}
            {unreadSlaAlertsCount > 0 && (
              <button
                type="button"
                onClick={() => navigate("/pipeline")}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
              >
                {unreadSlaAlertsCount} SLA Alert
                {unreadSlaAlertsCount === 1 ? "" : "s"}
              </button>
            )}
            {isAdmin && !activeWorkspace && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setTypesError("");
                    setIsTypesModalOpen(true);
                  }}
                  className={btnSecondary}
                >
                  <Tags size={15} /> Workspace Types
                </button>
                <button
                  type="button"
                  onClick={openAddCompany}
                  className={`${btnPrimary} w-full sm:w-auto`}
                >
                  <Plus size={16} /> Add Company
                </button>
              </>
            )}
            {isAdmin && activeWorkspace && currentCompany && (
              <button
                type="button"
                onClick={() => openEditCompany(currentCompany)}
                className={btnSecondary}
              >
                <Edit3 size={15} /> Edit Company
              </button>
            )}
          </div>
        </header>

        {shownAnnouncement && (
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#eff5ff] text-[#2563eb]">
              <Megaphone size={15} aria-hidden="true" />
            </div>
            <p className="min-w-0 flex-1 truncate text-sm text-slate-600">
              <strong className="font-bold text-[#0f172a]">
                {shownAnnouncement.title}
              </strong>
              <span className="hidden sm:inline">
                {" "}
                — {shownAnnouncement.content}
              </span>
            </p>
            {visibleAnnouncements.length > 1 && (
              <div className="flex shrink-0 items-center gap-1 text-slate-500">
                <button
                  type="button"
                  aria-label="Previous announcement"
                  onClick={() =>
                    setActiveAnnouncementIndex(
                      (safeAnnouncementIndex - 1 + visibleAnnouncements.length) %
                        visibleAnnouncements.length
                    )
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="w-8 text-center text-xs font-semibold tabular-nums">
                  {safeAnnouncementIndex + 1}/{visibleAnnouncements.length}
                </span>
                <button
                  type="button"
                  aria-label="Next announcement"
                  onClick={() =>
                    setActiveAnnouncementIndex(
                      (safeAnnouncementIndex + 1) % visibleAnnouncements.length
                    )
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-100"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* ---------------- CENTRAL MARKETING AD ROI VIEW ---------------- */}
        {isMarketing && marketingStats && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Tracked Leads
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                  {marketingStats.total}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  My New Leads (Editable)
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1d4ed8]">
                  {marketingStats.editableMine}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Converted
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                  {marketingStats.converted}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Est. Pipeline Value
                </p>
                <p className="mt-1.5 truncate text-xl font-bold tabular-nums text-[#0f172a] sm:text-2xl">
                  {money(marketingStats.pipelineValue)}
                </p>
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#0f172a]">
                    <TrendingUp size={17} className="text-[#1f2f7a]" />
                    Performance by Source
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate("/pipeline")}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1f2f7a] hover:underline"
                  >
                    Open Leads <ArrowRight size={13} />
                  </button>
                </div>
                {marketingStats.bySource.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">
                    No campaign leads tracked yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {marketingStats.bySource.map(([src, stats]) => {
                      const pct =
                        stats.total > 0
                          ? Math.round((stats.converted / stats.total) * 100)
                          : 0;
                      return (
                        <div
                          key={src}
                          className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#f8fafc] px-4 py-3"
                        >
                          <div>
                            <p className="text-sm font-bold text-[#0f172a]">
                              {SOURCE_LABELS[src] || src}
                            </p>
                            <p className="text-xs text-slate-500">
                              {stats.converted} converted of {stats.total} leads
                            </p>
                          </div>
                          <span className="rounded-full bg-[#eff5ff] px-2.5 py-1 text-xs font-bold tabular-nums text-[#1d4ed8]">
                            {pct}% CVR
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[#0f172a]">
                    <Building2 size={17} className="text-[#1f2f7a]" />
                    Leads by Active Company
                  </h2>
                  <FolderKanban size={16} className="text-slate-400" />
                </div>
                {marketingStats.byCompany.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">
                    No company lead activity yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {marketingStats.byCompany.map((comp) => {
                      const pct =
                        comp.total > 0
                          ? Math.round((comp.converted / comp.total) * 100)
                          : 0;
                      return (
                        <div
                          key={comp.name}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-[#f8fafc] px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-[#0f172a]">
                              {comp.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {comp.total} leads · {money(comp.value)} est.
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold tabular-nums text-emerald-700">
                            {pct}% won
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* ---------------- GLOBAL ADMIN KPI STRIP ---------------- */}
        {isAdmin && !activeWorkspace && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Total Payroll
              </p>
              <p className="mt-1.5 truncate text-xl font-bold tabular-nums text-[#0f172a] sm:text-2xl">
                {money(overviewPayroll)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Companies
              </p>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-[#0f172a] sm:text-2xl">
                {overviewCompanies.length}
              </p>
              {onHoldCompaniesCount > 0 && (
                <p className="mt-1 text-[11px] font-medium text-amber-700">
                  {onHoldCompaniesCount} on hold
                </p>
              )}
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Employees
              </p>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-[#0f172a] sm:text-2xl">
                {overviewEmployees.length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Projects
              </p>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-[#0f172a] sm:text-2xl">
                {overviewProjects.length}
              </p>
            </div>
          </div>
        )}

        {/* ---------------- ADMIN IN WORKSPACE KPI STRIP ---------------- */}
        {isAdmin && activeWorkspace && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Employees
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                {workspaceEmployeesCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Projects
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                {workspaceProjects.length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Completed
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                {completedProjects}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                In Progress
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-700">
                {pendingProjects}
              </p>
            </div>
          </div>
        )}

        {/* ---------------- HEAD / OPS MANAGER KPI STRIP ---------------- */}
        {(isHead || isOpsManager) && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Projects
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                {workspaceProjects.length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Team Members
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                {workspaceEmployeesCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Pending Review
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-700">
                {pendingReviewTasksCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {myChildDivisions.length > 0 ? "Child Sub-Brands" : "SLA Alerts"}
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                {myChildDivisions.length > 0
                  ? myChildDivisions.length
                  : unreadSlaAlertsCount}
              </p>
            </div>
          </div>
        )}

        {/* ---------------- STAFF TASK SUMMARY STRIP ---------------- */}
        {isStaff && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                To Do
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#0f172a]">
                {myTaskCounts.todo}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                In Progress
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1d4ed8]">
                {myTaskCounts.inProgress}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Pending Review
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-amber-700">
                {myTaskCounts.pendingReview}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Overdue
              </p>
              <p className="mt-1.5 text-2xl font-bold tabular-nums text-rose-700">
                {myTaskCounts.overdue}
              </p>
            </div>
          </div>
        )}

        {/* Head personal payout card (only shown when head has finance access) */}
        {isHead && allowedFinanceCompanyIds.length > 0 && lastSalary && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Latest Payout
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[#0f172a] sm:text-3xl">
                {money(parseFloat(lastSalary.amount) || 0)}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500">
                Paid on{" "}
                {new Date(lastSalary.payment_date).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700 sm:mt-0">
              Disbursed
            </span>
          </div>
        )}

        {/* ---------------- EXECUTIVE ACCOUNTABILITY CONTROL CENTER ---------------- */}
        <AccountabilityWidgets />

        {/* Standalone cross-company Payment Verification Queue for finance-company ops_manager */}
        {showVerificationQueueOnly && renderPendingVerificationQueue(true)}

        {/* Full Revenue Overview Rollup for Admin & finance-enabled Heads */}
        {showRevenueRollup && (
          <section className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#dbeafe] bg-[#eff5ff] text-[#1f2f7a]">
                  <Receipt size={18} aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#0f172a]">
                    Revenue Overview
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {scopedRevenueRows.length} project
                    {scopedRevenueRows.length === 1 ? "" : "s"}
                    {" · "}
                    {canVerifyPayments
                      ? "Payment verification enabled"
                      : "Verified by Global Admin and Authorized Finance Team"}
                  </p>
                </div>
              </div>

              {scopedRevenueRows.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowProjectBreakdown((v) => !v)}
                  className={`${btnSecondary} min-h-[38px] self-start sm:self-auto`}
                >
                  {showProjectBreakdown ? "Hide Breakdown" : "Project Breakdown"}
                  <ChevronDown
                    size={15}
                    className={`transition-transform ${
                      showProjectBreakdown ? "rotate-180" : ""
                    }`}
                  />
                </button>
              )}
            </div>

            {revenueFeedback && (
              <div
                role={revenueFeedback.type === "error" ? "alert" : "status"}
                className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
                  revenueFeedback.type === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                <span className="flex items-center gap-2">
                  {revenueFeedback.type === "error" ? (
                    <AlertCircle size={14} className="shrink-0" />
                  ) : (
                    <Check size={14} className="shrink-0" />
                  )}
                  {revenueFeedback.text}
                </span>
                <button
                  type="button"
                  aria-label="Dismiss"
                  onClick={() => setRevenueFeedback(null)}
                  className="p-0.5 opacity-60 hover:opacity-100"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Contract Value
                </p>
                <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-[#0f172a] sm:text-xl">
                  {money(revenueTotals.contract)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Advance Received
                </p>
                <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-[#142352] sm:text-xl">
                  {money(revenueTotals.advance)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Milestones Paid
                </p>
                <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-emerald-700 sm:text-xl">
                  {money(revenueTotals.milestones)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Balance Due
                </p>
                <p className="mt-1.5 truncate text-lg font-bold tabular-nums text-rose-700 sm:text-xl">
                  {money(revenueTotals.balance)}
                </p>
                {revenueTotals.pending > 0 && (
                  <p className="mt-1 text-[11px] font-semibold text-amber-800">
                    {money(revenueTotals.pending)} awaiting verification
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full bg-[#1f2f7a] transition-all duration-300"
                  style={{ width: `${collectedPct}%` }}
                />
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${pendingPct}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-slate-500">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-[#1f2f7a]" aria-hidden="true" />
                    Verified {money(verifiedTotal)} ({Math.round(collectedPct)}%)
                  </span>
                  {revenueTotals.pending > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-amber-800">
                      <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
                      Pending {money(revenueTotals.pending)}
                    </span>
                  )}
                </div>
                <span className="tabular-nums">
                  {pendingPaymentsQueue.length} unverified receipt
                  {pendingPaymentsQueue.length === 1 ? "" : "s"}
                </span>
              </div>
            </div>

            {renderPendingVerificationQueue(false)}

            {showProjectBreakdown && scopedRevenueRows.length > 0 && (
              <div className="border-t border-slate-100 pt-4">
                <div className="grid grid-cols-1 gap-3 md:hidden">
                  {scopedRevenueRows.map((row: any) => {
                    const compName = companies.find(
                      (c: any) => String(c.id) === String(row.company_id)
                    )?.name;
                    return (
                      <div
                        key={row.project_id}
                        className="rounded-xl border border-slate-200/80 bg-[#f8fafc] p-3.5 text-xs"
                      >
                        <p className="truncate text-sm font-bold text-[#0f172a]">
                          {row.project_name || `Project #${row.project_id}`}
                        </p>
                        {!activeWorkspace && compName && (
                          <p className="text-[11px] text-slate-500">{compName}</p>
                        )}
                        <div className="mt-3 grid grid-cols-2 gap-y-2 tabular-nums">
                          <div>
                            <span className="block text-[10px] font-bold uppercase text-slate-400">
                              Contract
                            </span>
                            <span className="font-bold text-[#0f172a]">
                              {money(Number(row.total_contract_value || 0))}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="block text-[10px] font-bold uppercase text-slate-400">
                              Balance Due
                            </span>
                            <span className="font-bold text-rose-700">
                              {money(Number(row.balance_due || 0))}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] font-bold uppercase text-slate-400">
                              Advance
                            </span>
                            <span className="font-semibold text-[#142352]">
                              {money(Number(row.advance_received || 0))}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="block text-[10px] font-bold uppercase text-slate-400">
                              Milestones
                            </span>
                            <span className="font-semibold text-emerald-700">
                              {money(Number(row.milestones_paid || 0))}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden overflow-hidden rounded-xl border border-slate-200/80 md:block">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3 pl-4 pr-3">Project</th>
                        <th className="px-3 py-3 text-right">Contract</th>
                        <th className="px-3 py-3 text-right">Advance</th>
                        <th className="px-3 py-3 text-right">Milestones</th>
                        <th className="px-3 py-3 text-right">Pending</th>
                        <th className="py-3 pl-3 pr-4 text-right">Balance Due</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {scopedRevenueRows.map((row: any) => {
                        const compName = companies.find(
                          (c: any) => String(c.id) === String(row.company_id)
                        )?.name;
                        return (
                          <tr
                            key={row.project_id}
                            className="transition hover:bg-[#f8fafc]"
                          >
                            <td className="py-3 pl-4 pr-3">
                              <p className="max-w-[260px] truncate font-semibold text-[#0f172a]">
                                {row.project_name || `Project #${row.project_id}`}
                              </p>
                              {!activeWorkspace && compName && (
                                <p className="text-xs text-slate-500">{compName}</p>
                              )}
                            </td>
                            <td className="px-3 py-3 text-right font-semibold tabular-nums text-[#0f172a]">
                              {money(Number(row.total_contract_value || 0))}
                            </td>
                            <td className="px-3 py-3 text-right font-medium tabular-nums text-[#142352]">
                              {money(Number(row.advance_received || 0))}
                            </td>
                            <td className="px-3 py-3 text-right font-medium tabular-nums text-emerald-700">
                              {money(Number(row.milestones_paid || 0))}
                            </td>
                            <td className="px-3 py-3 text-right font-medium tabular-nums text-amber-800">
                              {Number(row.pending_verification || 0) > 0
                                ? money(Number(row.pending_verification))
                                : "—"}
                            </td>
                            <td className="py-3 pl-3 pr-4 text-right font-bold tabular-nums text-rose-700">
                              {money(Number(row.balance_due || 0))}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* ---------------- ADMIN IN WORKSPACE / GLOBAL DIRECTORY / PROJECTS ---------------- */}
        {isAdmin && activeWorkspace ? (
          <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
            <aside className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white p-6 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <CompanyLogo src={currentCompany?.logo_url} size={96} />
              <h2 className="mt-4 max-w-full truncate text-xl font-bold text-[#0f172a]">
                {currentCompany?.name}
              </h2>
              <p className="mt-1 max-w-full truncate text-sm text-slate-500">
                {currentCompany?.area || "Subsidiary"}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {currentCompany?.status === "on_hold" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                    <PauseCircle size={11} /> On Hold
                  </span>
                )}
                {currentCompany?.can_verify_payments && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    <ShieldCheck size={11} /> Verifies Payments
                  </span>
                )}
              </div>
            </aside>

            <section className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-bold text-[#0f172a]">
                  Project Status
                </h2>
                <span className="text-xs font-semibold tabular-nums text-slate-500">
                  {workspaceProjects.length} active total
                </span>
              </div>

              {workspaceProjects.length === 0 ? (
                <p className="py-8 text-sm text-slate-500">
                  No active projects recorded in this workspace yet.
                </p>
              ) : (
                <div className="mt-6 space-y-5">
                  <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100">
                    {completedProjects > 0 && (
                      <div
                        className="bg-emerald-600"
                        style={{
                          width: `${
                            (completedProjects / workspaceProjects.length) * 100
                          }%`,
                        }}
                      />
                    )}
                    {pendingProjects > 0 && (
                      <div
                        className="bg-amber-500"
                        style={{
                          width: `${
                            (pendingProjects / workspaceProjects.length) * 100
                          }%`,
                        }}
                      />
                    )}
                    {otherProjects > 0 && (
                      <div
                        className="bg-[#1f2f7a]"
                        style={{
                          width: `${
                            (otherProjects / workspaceProjects.length) * 100
                          }%`,
                        }}
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    {[
                      {
                        label: "Completed",
                        value: completedProjects,
                        dot: "bg-emerald-600",
                      },
                      {
                        label: "In Progress",
                        value: pendingProjects,
                        dot: "bg-amber-500",
                      },
                      {
                        label: "Other",
                        value: otherProjects,
                        dot: "bg-[#1f2f7a]",
                      },
                    ].map((s) => (
                      <div key={s.label}>
                        <p className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                          <span
                            className={`h-2 w-2 rounded-full ${s.dot}`}
                            aria-hidden="true"
                          />
                          {s.label}
                        </p>
                        <p className="mt-1 text-2xl font-bold tabular-nums text-[#0f172a]">
                          {s.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        ) : isAdmin && !activeWorkspace ? (
          <div className="grid gap-5 lg:h-[640px] lg:grid-cols-[350px_1fr]">
            <aside className="flex max-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:max-h-full">
              <div className="shrink-0 space-y-2.5 border-b border-slate-100 p-4">
                <div className="flex items-center justify-between px-0.5">
                  <h2 className="text-sm font-bold text-[#0f172a]">
                    Companies ({filteredCompanies.length})
                  </h2>
                  <select
                    aria-label="Filter companies by status"
                    value={directoryStatusFilter}
                    onChange={(e) =>
                      setDirectoryStatusFilter(
                        e.target.value as "all" | "active" | "on_hold"
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-[#f8fafc] px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none"
                  >
                    <option value="all">All</option>
                    <option value="active">Active</option>
                    <option value="on_hold">On Hold</option>
                  </select>
                </div>
                <div className="relative">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    aria-label="Search companies"
                    value={directoryQuery}
                    onChange={(e) => setDirectoryQuery(e.target.value)}
                    placeholder="Search companies..."
                    className={`${inputCls} !min-h-[40px] !bg-[#f8fafc] !pl-9`}
                  />
                </div>
              </div>

              <ul
                className={`min-h-0 flex-1 space-y-1 overflow-y-auto p-2 ${hideScroll}`}
              >
                {filteredCompanies.length === 0 ? (
                  <li className="p-6 text-center text-sm text-slate-500">
                    {overviewCompanies.length === 0
                      ? "No companies added yet."
                      : "No companies match your search."}
                  </li>
                ) : (
                  filteredCompanies.map((company: any) => {
                    const active = detailCompany?.id === company.id;
                    const isOnHold = company.status === "on_hold";
                    const parentName = company.parent_company_id
                      ? companies.find(
                          (c: any) =>
                            Number(c.id) === Number(company.parent_company_id)
                        )?.name
                      : null;

                    return (
                      <li key={company.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedId(company.id.toString())}
                          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                            active
                              ? "bg-[#142352] text-white"
                              : "text-[#0f172a] hover:bg-[#f8fafc]"
                          }`}
                        >
                          <CompanyLogo src={company.logo_url} size={38} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="truncate text-sm font-semibold">
                                {company.name}
                              </p>
                              {isOnHold && (
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                                    active
                                      ? "bg-amber-400/20 text-amber-200"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  Hold
                                </span>
                              )}
                              {company.can_verify_payments && (
                                <ShieldCheck
                                  size={13}
                                  className={`shrink-0 ${
                                    active ? "text-emerald-300" : "text-emerald-600"
                                  }`}
                                  aria-label="Authorized Payment Verifier"
                                />
                              )}
                            </div>
                            <p
                              className={`truncate text-xs ${
                                active ? "text-blue-100" : "text-slate-500"
                              }`}
                            >
                              {parentName
                                ? `Under ${parentName}`
                                : company.area || "Subsidiary"}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </aside>

            <section className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:h-full">
              {detailCompany ? (
                <>
                  <div className="flex shrink-0 flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                    <div className="flex min-w-0 items-center gap-4">
                      <CompanyLogo src={detailCompany.logo_url} size={60} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-xl font-bold text-[#0f172a] sm:text-2xl">
                            {detailCompany.name}
                          </h2>
                          {detailCompany.status === "on_hold" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                              <PauseCircle size={11} /> On Hold
                            </span>
                          )}
                          {detailCompany.can_verify_payments && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                              <ShieldCheck size={11} /> Verifies Payments
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                          {[
                            detailCompany.area || "Subsidiary",
                            detailParentCompany
                              ? `Parent: ${detailParentCompany.name}`
                              : null,
                            detailCompany.slug
                              ? `Slug: ${detailCompany.slug}`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </div>
                    </div>
                    <span className="self-start rounded-full border border-[#dbeafe] bg-[#eff5ff] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8] sm:self-auto">
                      {detailType}
                    </span>
                  </div>

                  <div className="shrink-0 space-y-5 p-5 sm:p-6">
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { label: "Active Staff", value: detailPersonnel },
                        { label: "Active Projects", value: detailOperations },
                        { label: "Payroll", value: money(detailPayroll) },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-xl border border-slate-200/80 bg-[#f8fafc] px-3.5 py-3"
                        >
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            {stat.label}
                          </p>
                          <p className="mt-1 truncate text-lg font-bold tabular-nums text-[#0f172a] sm:text-xl">
                            {stat.value}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#f8fafc] text-slate-500">
                          <UserRound size={15} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-slate-400">
                            Director
                          </p>
                          <p className="truncate text-sm font-semibold text-[#0f172a]">
                            {detailCompany.head_name || "Unassigned"}
                          </p>
                        </div>
                      </div>
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#f8fafc] text-slate-500">
                          <Phone size={15} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-slate-400">
                            Phone
                          </p>
                          <p className="truncate text-sm font-semibold text-[#0f172a]">
                            {detailCompany.phone || "—"}
                          </p>
                        </div>
                      </div>
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#f8fafc] text-slate-500">
                          <Wallet size={15} aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-slate-400">
                            Head Finance Access
                          </p>
                          <p className="text-sm font-semibold text-[#0f172a]">
                            {detailCompany.allow_head_finance === false
                              ? "Disabled"
                              : "Enabled"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {detailChildCompanies.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200/80 bg-[#f8fafc] px-3.5 py-2.5">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <Layers size={13} /> Child Sub-Brands:
                        </span>
                        {detailChildCompanies.map((child: any) => (
                          <button
                            key={child.id}
                            type="button"
                            onClick={() => setSelectedId(child.id.toString())}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-[#142352] transition hover:border-blue-300"
                          >
                            {child.name}
                            {child.status === "on_hold" ? " (Hold)" : ""}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid min-h-0 flex-1 gap-px border-t border-slate-100 bg-slate-100 md:grid-cols-2">
                    <div className="flex min-h-0 flex-col bg-white p-5 sm:px-6">
                      <div className="mb-3 flex items-baseline justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Recent Projects
                        </h3>
                        <span className="text-xs font-semibold tabular-nums text-slate-400">
                          {detailProjects.length}
                        </span>
                      </div>
                      {detailProjects.length === 0 ? (
                        <p className="text-sm text-slate-400">No active projects yet.</p>
                      ) : (
                        <ul
                          className={`max-h-[220px] flex-1 space-y-2.5 overflow-y-auto md:max-h-none ${hideScroll}`}
                        >
                          {detailProjects.map((p: any) => (
                            <li
                              key={p.id}
                              className="flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[#0f172a]">
                                  {p.name}
                                </p>
                                <p className="text-xs text-slate-400">
                                  {new Date(p.created_at).toLocaleDateString("en-IN", {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  })}
                                </p>
                              </div>
                              <span
                                className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusTone(
                                  p.status
                                )}`}
                              >
                                {p.status || "Active"}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="flex min-h-0 flex-col bg-white p-5 sm:px-6">
                      <div className="mb-3 flex items-baseline justify-between">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Active Team
                        </h3>
                        <span className="text-xs font-semibold tabular-nums text-slate-400">
                          {detailTeam.length}
                        </span>
                      </div>
                      {detailTeam.length === 0 ? (
                        <p className="text-sm text-slate-400">
                          No active team members assigned.
                        </p>
                      ) : (
                        <ul
                          className={`max-h-[220px] flex-1 space-y-2.5 overflow-y-auto md:max-h-none ${hideScroll}`}
                        >
                          {detailTeam.map((m: any) => (
                            <li
                              key={m.id}
                              className="flex min-w-0 items-center gap-3"
                            >
                              <MemberAvatar person={m} size={34} />
                              <p className="truncate text-sm font-semibold text-[#0f172a]">
                                {m.name}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-t border-slate-100 bg-[#f8fafc] px-5 py-4 sm:px-6">
                    <button
                      type="button"
                      onClick={() => handleEnterWorkspace(detailCompany)}
                      className={btnPrimary}
                    >
                      <LogIn size={15} /> Enter Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditCompany(detailCompany)}
                      className={btnSecondary}
                    >
                      <Edit3 size={15} /> Edit Details
                    </button>
                    {detailCompany.website_url && (
                      <a
                        href={
                          detailCompany.website_url.startsWith("http")
                            ? detailCompany.website_url
                            : `https://${detailCompany.website_url}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-auto inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-[#1f2f7a]"
                      >
                        <Globe size={15} /> Website
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex min-h-[320px] flex-1 flex-col items-center justify-center p-8 text-center">
                  <Building2
                    size={36}
                    className="mb-3 text-slate-300"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-slate-500">
                    Select a company to view its details.
                  </p>
                </div>
              )}
            </section>
          </div>
        ) : !isMarketing ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-baseline gap-3">
                <h2 className="text-base font-bold text-[#0f172a]">
                  {isStaff ? "My Linked Projects" : "Active Projects"}
                </h2>
                <span className="text-xs font-semibold tabular-nums text-slate-500">
                  {myProjects.length} active
                </span>
              </div>
              {isStaff && (
                <button
                  type="button"
                  onClick={() => navigate("/tasks")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1f2f7a] hover:underline"
                >
                  <ListTodo size={14} /> Open My Tasks
                </button>
              )}
            </div>

            {myProjects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-500">
                  No active projects assigned right now.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myProjects.map((project: any) => {
                  const compName = companies.find(
                    (c: any) => Number(c.id) === Number(project.company_id)
                  )?.name;
                  return (
                    <article
                      key={project.id}
                      className="flex flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[15px] font-bold text-[#0f172a]">
                          {project.name}
                        </h3>
                        <span
                          className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${statusTone(
                            project.status
                          )}`}
                        >
                          {project.status || "Active"}
                        </span>
                      </div>
                      {myChildDivisions.length > 0 && compName && (
                        <p className="mt-1 text-xs font-semibold text-[#1d4ed8]">
                          {compName}
                        </p>
                      )}
                      {!isStaff && (
                        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-600">
                          {project.description || "No description provided."}
                        </p>
                      )}
                      <p className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-xs font-medium text-slate-400">
                        <Clock size={12} />
                        {project.due_date
                          ? `Due ${new Date(project.due_date).toLocaleDateString(
                              "en-IN",
                              { day: "numeric", month: "short", year: "numeric" }
                            )}`
                          : project.created_at
                          ? `Started ${new Date(
                              project.created_at
                            ).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}`
                          : "No deadline set"}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : null}
      </section>

      {/* Activity Log Modal */}
      <ModalShell
        open={isActivityModalOpen}
        onClose={() => setIsActivityModalOpen(false)}
        label="Activity Log"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff5ff] text-[#1f2f7a]">
              <Activity size={17} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0f172a]">
                Activity Log
              </h3>
              <p className="text-xs text-slate-500">
                Recent projects, payments, invoices, announcements, and alerts.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={() => setIsActivityModalOpen(false)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <nav className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-slate-100 bg-[#f8fafc] p-3 md:w-52 md:flex-col md:border-b-0 md:border-r md:p-4">
            {feedTypes.map((t) => {
              const count =
                t === "All"
                  ? pulseFeed.length
                  : pulseFeed.filter((i) => i.type === t).length;
              const active = activityTypeFilter === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setActivityTypeFilter(t)}
                  className={`flex items-center justify-between gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-[#142352] text-white"
                      : "text-slate-600 hover:bg-white hover:text-[#0f172a]"
                  }`}
                >
                  <span>
                    {t === "All"
                      ? "All Activity"
                      : t === "Announcement"
                      ? "Announcements"
                      : `${t}s`}
                  </span>
                  <span
                    className={`tabular-nums ${
                      active ? "text-blue-200" : "text-slate-400"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}

            {isAdmin && !activeWorkspace && (
              <select
                aria-label="Filter activity by company"
                value={activityFilterCompanyId}
                onChange={(e) => setActivityFilterCompanyId(e.target.value)}
                className={`${inputCls} min-w-[160px] !min-h-[40px] md:mt-3`}
              >
                <option value="all">All Companies</option>
                {companies.map((c: any) => (
                  <option key={c.id} value={c.id.toString()}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </nav>

          <div
            className={`min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 ${hideScroll}`}
          >
            {feedDays.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-400">
                No recent activity recorded.
              </p>
            ) : (
              feedDays.map((group) => (
                <div key={group.day} className="mb-6 last:mb-0">
                  <p className="sticky top-0 bg-white py-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                    {group.day}
                  </p>
                  <ul className="divide-y divide-slate-100">
                    {group.items.map((item) => {
                      const st =
                        activityStyles[item.type] || activityStyles.Alert;
                      return (
                        <li key={item.id} className="flex gap-3 py-3.5">
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${st.tone}`}
                          >
                            <st.icon size={15} aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-[#0f172a]">
                              {item.title}
                            </p>
                            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                              {item.desc}
                            </p>
                            <p className="mt-1 text-[11px] font-medium text-slate-400">
                              {item.companyName}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-medium tabular-nums text-slate-400">
                            {new Date(item.date).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>
        </div>
      </ModalShell>

      {/* Announcements Modal */}
      <ModalShell
        open={isAnnouncementModalOpen}
        onClose={() => !isSavingAnnouncement && closeAnnouncementModal()}
        label="Announcements"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff5ff] text-[#1f2f7a]">
              <Megaphone size={17} aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0f172a]">
                Announcements
              </h3>
              <p className="text-xs text-slate-500">
                Post notices to all companies or a single workspace.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={isSavingAnnouncement}
            onClick={closeAnnouncementModal}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        <div
          className={`grid min-h-0 flex-1 overflow-y-auto md:grid-cols-2 md:overflow-hidden ${hideScroll}`}
        >
          <div className="space-y-4 p-5 sm:p-6 md:overflow-y-auto">
            {announcementError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                {announcementError}
              </p>
            )}

            <Field label="Audience">
              <select
                value={announcementForm.company_id}
                onChange={(e) =>
                  setAnnouncementForm({
                    ...announcementForm,
                    company_id: e.target.value,
                  })
                }
                className={inputCls}
              >
                {isAdmin && <option value="all">All Companies</option>}
                {announcementCompanies.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Title">
              <input
                type="text"
                value={announcementForm.title}
                onChange={(e) =>
                  setAnnouncementForm({
                    ...announcementForm,
                    title: e.target.value,
                  })
                }
                className={inputCls}
                placeholder="Notice heading"
              />
            </Field>

            <Field label="Message">
              <textarea
                rows={4}
                value={announcementForm.content}
                onChange={(e) =>
                  setAnnouncementForm({
                    ...announcementForm,
                    content: e.target.value,
                  })
                }
                placeholder="Announcement details..."
                className={inputCls}
              />
            </Field>

            <button
              type="button"
              onClick={() => void handlePostAnnouncement()}
              disabled={isSavingAnnouncement || !hasAnnouncementChanges}
              className={`${btnPrimary} w-full`}
            >
              {isSavingAnnouncement ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Posting...
                </>
              ) : (
                "Post Announcement"
              )}
            </button>
          </div>

          <div className="border-t border-slate-100 bg-[#f8fafc] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6 md:overflow-y-auto md:border-l md:border-t-0">
            <div className="mb-3 flex items-baseline justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Active Notices
              </h4>
              <span className="text-xs font-semibold tabular-nums text-slate-400">
                {manageableAnnouncements.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {manageableAnnouncements.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No announcements posted yet.
                </p>
              ) : (
                manageableAnnouncements.map((ann: any) => {
                  const tid = ann.target_company_id ?? ann.company_id;
                  const confirming = pendingDeleteAnnId === ann.id;

                  return (
                    <div
                      key={ann.id}
                      className="rounded-xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0f172a]">
                            {ann.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600">
                            {ann.content}
                          </p>
                          <p className="mt-2 text-[11px] font-medium text-slate-400">
                            {tid
                              ? companies.find((c: any) => c.id === tid)?.name ||
                                "Specific Company"
                              : "All Companies"}{" "}
                            ·{" "}
                            {new Date(ann.created_at).toLocaleDateString(
                              "en-IN",
                              { day: "numeric", month: "short" }
                            )}
                          </p>
                        </div>

                        {confirming ? (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPendingDeleteAnnId(null)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Keep
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void handleDeleteAnnouncement(ann.id)
                              }
                              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                            >
                              Delete
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingDeleteAnnId(ann.id)}
                            aria-label="Delete announcement"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </ModalShell>

      {/* Workspace Types CRUD Modal (Global Admin Only) */}
      {isAdmin && (
        <ModalShell
          open={isTypesModalOpen}
          onClose={closeTypesModal}
          maxW="max-w-xl"
          label="Manage Workspace Types"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff5ff] text-[#1f2f7a]">
                <Tags size={17} aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#0f172a]">
                  Workspace Types
                </h3>
                <p className="text-xs text-slate-500">
                  Add, rename, or remove operating categories for companies.
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close"
              disabled={typesBusy}
              onClick={closeTypesModal}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-50"
            >
              <X size={16} />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 sm:p-6">
            {typesError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                {typesError}
              </p>
            )}

            <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-[#f8fafc] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Add New Type
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Display Label *">
                  <input
                    type="text"
                    placeholder="e.g., Travel & Hospitality"
                    value={newTypeLabel}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNewTypeLabel(val);
                      if (!newTypeSlugTouched) setNewTypeSlug(slugify(val));
                    }}
                    className={inputCls}
                  />
                </Field>
                <Field label="Slug (unique key)">
                  <input
                    type="text"
                    placeholder="e.g., travel_hospitality"
                    value={newTypeSlug}
                    onChange={(e) => {
                      setNewTypeSlugTouched(true);
                      setNewTypeSlug(e.target.value);
                    }}
                    className={`${inputCls} font-mono text-xs`}
                  />
                </Field>
              </div>
              <button
                type="button"
                disabled={typesBusy || !newTypeLabel.trim()}
                onClick={() => void handleAddWorkspaceType()}
                className={btnPrimary}
              >
                {typesBusy ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Plus size={14} />
                )}
                Add Workspace Type
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Existing Types ({businessTypes.length})
              </p>
              <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
                {businessTypes.map((t: any) => {
                  const isEditing = editingTypeSlug === t.slug;
                  const isConfirming = pendingDeleteTypeSlug === t.slug;
                  const usageCount = companies.filter(
                    (c: any) => c.business_type === t.slug
                  ).length;

                  return (
                    <li
                      key={t.slug}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                    >
                      {isEditing ? (
                        <div className="flex flex-1 items-center gap-2">
                          <input
                            type="text"
                            autoFocus
                            value={editingTypeLabel}
                            onChange={(e) => setEditingTypeLabel(e.target.value)}
                            className={`${inputCls} !min-h-[38px] flex-1`}
                          />
                          <button
                            type="button"
                            disabled={typesBusy || !editingTypeLabel.trim()}
                            onClick={() =>
                              void handleSaveWorkspaceTypeLabel(t.slug)
                            }
                            className="inline-flex min-h-[38px] items-center rounded-full bg-[#1f2f7a] px-3.5 text-xs font-semibold text-white hover:bg-[#17245e] disabled:opacity-50"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            disabled={typesBusy}
                            onClick={() => {
                              setEditingTypeSlug(null);
                              setEditingTypeLabel("");
                            }}
                            className="inline-flex min-h-[38px] items-center rounded-full border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-[#0f172a]">
                              {t.label}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400">
                              {t.slug} · {usageCount}{" "}
                              {usageCount === 1 ? "company" : "companies"}
                            </p>
                          </div>

                          {isConfirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={typesBusy}
                                onClick={() => setPendingDeleteTypeSlug(null)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600"
                              >
                                Keep
                              </button>
                              <button
                                type="button"
                                disabled={typesBusy}
                                onClick={() =>
                                  void handleDeleteWorkspaceType(t.slug)
                                }
                                className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                              >
                                Delete
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={typesBusy}
                                onClick={() => {
                                  setTypesError("");
                                  setPendingDeleteTypeSlug(null);
                                  setEditingTypeSlug(t.slug);
                                  setEditingTypeLabel(t.label);
                                }}
                                aria-label={`Edit ${t.label}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-[#1f2f7a]"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                disabled={typesBusy || usageCount > 0}
                                title={
                                  usageCount > 0
                                    ? `In use by ${usageCount} compan${
                                        usageCount === 1 ? "y" : "ies"
                                      }`
                                    : "Delete workspace type"
                                }
                                onClick={() => {
                                  setTypesError("");
                                  setPendingDeleteTypeSlug(t.slug);
                                }}
                                aria-label={`Delete ${t.label}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </ModalShell>
      )}

      {/* Add / Edit Company Modal */}
      <ModalShell
        open={isCompanyModalOpen}
        onClose={() => saveStatus === "idle" && closeCompanyModal()}
        maxW="max-w-3xl"
        label={companyModalMode === "add" ? "Add Company" : "Edit Company"}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <h3 className="text-base font-bold text-[#0f172a]">
            {companyModalMode === "add" ? "Add Company" : "Edit Company"}
          </h3>
          <button
            type="button"
            aria-label="Close"
            disabled={saveStatus !== "idle"}
            onClick={closeCompanyModal}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        <div
          className={`flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden ${hideScroll}`}
        >
          <div className="flex shrink-0 flex-col items-center gap-4 border-b border-slate-100 bg-[#f8fafc] p-5 sm:p-6 md:w-64 md:border-b-0 md:border-r">
            <input
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handleLogoSelect}
              className="hidden"
            />
            <CompanyLogo src={displayLogo} size={96} />
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={saveStatus !== "idle"}
                onClick={() => fileInputRef.current?.click()}
                className={`${btnSecondary} !min-h-[36px] !px-3.5 !text-xs`}
              >
                <ImagePlus size={14} />{" "}
                {displayLogo ? "Replace" : "Upload Logo"}
              </button>
              {displayLogo && (
                <button
                  type="button"
                  disabled={saveStatus !== "idle"}
                  onClick={handleRemoveLogo}
                  aria-label="Remove logo"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-rose-200 bg-white text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>

            <div className="w-full space-y-3">
              <Field label="Company Name *">
                <input
                  type="text"
                  value={companyFormData.name}
                  onChange={(e) =>
                    setCompanyFormData({
                      ...companyFormData,
                      name: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </Field>

              <Field label="Webhook Slug (RADIX)">
                <input
                  type="text"
                  placeholder="e.g., flyorio, asaas"
                  value={companyFormData.slug}
                  onChange={(e) =>
                    setCompanyFormData({
                      ...companyFormData,
                      slug: e.target.value,
                    })
                  }
                  className={`${inputCls} font-mono text-xs`}
                />
              </Field>

              <Field label="Company Status">
                <select
                  value={companyFormData.status}
                  onChange={(e) =>
                    setCompanyFormData({
                      ...companyFormData,
                      status: e.target.value as "active" | "on_hold",
                    })
                  }
                  className={inputCls}
                >
                  <option value="active">Active</option>
                  <option value="on_hold">On Hold (Hidden)</option>
                </select>
              </Field>
            </div>
          </div>

          <div
            className={`flex-1 space-y-4 p-5 sm:p-6 md:overflow-y-auto ${hideScroll}`}
          >
            {companyError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
              >
                {companyError}
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span>Workspace Type</span>
                  <button
                    type="button"
                    onClick={() => {
                      setTypesError("");
                      setIsTypesModalOpen(true);
                    }}
                    className="text-[11px] font-semibold text-[#1f2f7a] hover:underline"
                  >
                    Manage types
                  </button>
                </div>
                <select
                  value={
                    showCustomTypeInput
                      ? "ADD_NEW"
                      : companyFormData.business_type
                  }
                  onChange={(e) => {
                    if (e.target.value === "ADD_NEW") {
                      setShowCustomTypeInput(true);
                    } else {
                      setShowCustomTypeInput(false);
                      setCustomTypeLabel("");
                      setCompanyFormData({
                        ...companyFormData,
                        business_type: e.target.value,
                      });
                    }
                  }}
                  className={inputCls}
                >
                  {businessTypes.map((type: any) => (
                    <option key={type.slug} value={type.slug}>
                      {type.label}
                    </option>
                  ))}
                  <option value="ADD_NEW">+ Add custom type...</option>
                </select>
              </div>

              <Field label="Parent Company (Optional)">
                <select
                  value={companyFormData.parent_company_id}
                  onChange={(e) =>
                    setCompanyFormData({
                      ...companyFormData,
                      parent_company_id: e.target.value,
                    })
                  }
                  className={inputCls}
                >
                  <option value="">Independent (No Parent)</option>
                  {eligibleParentCompanies.map((c: any) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                      {c.status === "on_hold" ? " (On Hold)" : ""}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {showCustomTypeInput && (
              <Field label="New Type Name">
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g., Real Estate"
                  value={customTypeLabel}
                  onChange={(e) => setCustomTypeLabel(e.target.value)}
                  className={inputCls}
                />
              </Field>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Industry">
                <input
                  type="text"
                  value={companyFormData.area}
                  onChange={(e) =>
                    setCompanyFormData({
                      ...companyFormData,
                      area: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Director">
                <input
                  type="text"
                  value={companyFormData.head_name}
                  onChange={(e) =>
                    setCompanyFormData({
                      ...companyFormData,
                      head_name: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Phone">
                <input
                  type="tel"
                  value={companyFormData.phone}
                  onChange={(e) =>
                    setCompanyFormData({
                      ...companyFormData,
                      phone: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Website URL">
                <input
                  type="url"
                  value={companyFormData.website_url}
                  onChange={(e) =>
                    setCompanyFormData({
                      ...companyFormData,
                      website_url: e.target.value,
                    })
                  }
                  className={inputCls}
                />
              </Field>
            </div>

            <div className="space-y-2.5 pt-1">
              <ToggleRow
                title="Financial Access for Head"
                description="Allows this company's Company Lead (and parent Head via roll-up) to view invoices, expenses, payments, and ledgers."
                checked={companyFormData.allow_head_finance}
                onChange={(val) =>
                  setCompanyFormData({
                    ...companyFormData,
                    allow_head_finance: val,
                  })
                }
              />

              <ToggleRow
                title="Authorized Payment Verifier"
                description="Allows this company's Company Lead and Ops Manager to view and verify incoming payments across all companies (plus read-only group invoices for Head)."
                checked={companyFormData.can_verify_payments}
                activeColor="bg-emerald-600"
                onChange={(val) =>
                  setCompanyFormData({
                    ...companyFormData,
                    can_verify_payments: val,
                  })
                }
              />
            </div>

            {companyFormData.status === "on_hold" && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs font-medium text-amber-900">
                <PauseCircle size={15} className="mt-0.5 shrink-0" />
                <p>
                  While <strong>On Hold</strong>, this company is hidden from
                  lead/intake forms and the Login Page company picker. Historical
                  records remain accessible to Global Admins.
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5 border-t border-slate-200 bg-[#f8fafc] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
          {companyModalMode === "edit" &&
            isAdmin &&
            (confirmDeleteCompany ? (
              <div className="mr-auto flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-rose-700">
                  Permanently delete {editingCompany?.name}? (Use Status: On Hold to keep history.)
                </span>
                <button
                  type="button"
                  disabled={saveStatus !== "idle"}
                  onClick={() => setConfirmDeleteCompany(false)}
                  className={`${btnSecondary} !min-h-[36px] !px-3 !text-xs`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saveStatus !== "idle"}
                  onClick={() => void handleDeleteCompany()}
                  className="inline-flex min-h-[36px] items-center rounded-full bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
                >
                  Confirm Delete
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={saveStatus !== "idle"}
                onClick={() => setConfirmDeleteCompany(true)}
                className={`${btnDanger} mr-auto`}
              >
                <Trash2 size={14} /> Delete
              </button>
            ))}

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              disabled={saveStatus !== "idle"}
              onClick={closeCompanyModal}
              className={btnSecondary}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saveStatus !== "idle" || !hasCompanyChanges}
              onClick={() => void handleSaveCompany()}
              className={`${btnPrimary} min-w-[130px]`}
            >
              {saveStatus === "compressing" && (
                <>
                  <Loader2 size={15} className="animate-spin" /> Compressing...
                </>
              )}
              {saveStatus === "uploading" && (
                <>
                  <Loader2 size={15} className="animate-spin" /> Uploading...
                </>
              )}
              {saveStatus === "saving" && (
                <>
                  <Loader2 size={15} className="animate-spin" /> Saving...
                </>
              )}
              {saveStatus === "idle" && "Save Company"}
            </button>
          </div>
        </div>
      </ModalShell>
    </>
  );
}