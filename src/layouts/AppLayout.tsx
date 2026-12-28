import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  Banknote,
  Bell,
  Briefcase,
  CalendarClock,
  CheckCheck,
  Clock,
  FileText,
  FolderKanban,
  LayoutDashboard,
  ListTodo,
  LoaderCircle,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Send,
  Settings,
  Sparkles,
  Users,
  UserSquare2,
  X,
} from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import AgreementLoginGate from "../components/layout/AgreementLoginGate";
import PwaInstallPrompt from "../components/layout/PwaInstallPrompt";
import { getRoleLabel, getSubtreeCompanyIds, useAuthStore } from "../store/authStore";
import { useDataStore } from "../store/dataStore";
import { supabase } from "../supabase";

const iconButton =
  "inline-grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-blue-50 hover:text-blue-800 disabled:opacity-40";

const hideScrollbar = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

function formatRelativeTime(iso?: string) {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 0) return "Just now";
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function notifStyle(type?: string) {
  switch (type) {
    case "sla_red":
    case "task_overdue":
      return { icon: AlertTriangle, cls: "bg-rose-50 text-rose-600 border-rose-200" };
    case "sla_yellow":
    case "task_due_24h":
    case "task_review":
      return { icon: Clock, cls: "bg-amber-50 text-amber-700 border-amber-200" };
    case "radix_lead":
      return { icon: Sparkles, cls: "bg-indigo-50 text-indigo-700 border-indigo-200" };
    case "lead_handoff":
      return { icon: ArrowRightLeft, cls: "bg-sky-50 text-sky-700 border-sky-200" };
    case "lead_reopened":
      return { icon: CalendarClock, cls: "bg-violet-50 text-violet-700 border-violet-200" };
    case "task_approved":
      return { icon: CheckCheck, cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    default:
      return { icon: Bell, cls: "bg-slate-100 text-slate-600 border-slate-200" };
  }
}

function LetterWave({ text, active }: { text: string; active: boolean }) {
  const reduce = useReducedMotion();
  if (!active || reduce) return <>{text}</>;
  return (
    <span aria-label={text} className="inline-flex">
      {[...text].map((char, index) => (
        <motion.span
          key={`${index}-${char}`}
          aria-hidden="true"
          initial={{ opacity: 0, y: 14, filter: "blur(4px)", color: "#ffffff" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)", color: ["#ffffff", "#bfdbfe", "#ffffff"] }}
          transition={{
            duration: 1,
            ease: [0.22, 1, 0.36, 1],
            delay: index * 0.09,
            color: { duration: 1.6, delay: 0.6 + index * 0.09, times: [0, 0.45, 1], ease: "easeInOut" },
          }}
          className="inline-block whitespace-pre"
        >
          {char}
        </motion.span>
      ))}
    </span>
  );
}

export default function AppLayout() {
  const {
    role,
    user,
    employeeId,
    companyId,
    signOut,
    activeWorkspace,
    setActiveWorkspace,
    permissions,
  } = useAuthStore();
  const {
    companies,
    businessTypes,
    employees,
    messages,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    fetchAllData,
    isLoading,
  } = useDataStore();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [sidebar, setSidebar] = useState(true);
  const [menu, setMenu] = useState(false);
  const [chat, setChat] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [contactId, setContactId] = useState<number | null>(null);
  const [directory, setDirectory] = useState("all");
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [sending, setSending] = useState(false);
  const sendLock = useRef(false);
  const [chatError, setChatError] = useState("");
  const [sent, setSent] = useState("");
  const [toast, setToast] = useState<{ id: number; sender: string; content: string } | null>(null);
  const knownMessages = useRef(new Set(messages.map((message) => message.id)));
  const chatEnd = useRef<HTMLDivElement>(null);
  const [classifications, setClassifications] = useState<Record<number, string>>({});
  const [configuring, setConfiguring] = useState(false);
  const [configurationError, setConfigurationError] = useState("");
  const lastSyncRef = useRef<number>(0);

  const admin = role === "admin";
  const isHead = role === "head";
  const isOpsManager = role === "ops_manager";
  const isMarketing = role === "marketing_central";
  const isStaff = role === "user";
  const isLeadership = admin || isHead;
  const canManageOps = admin || isHead || isOpsManager;

  const dashboard = pathname === "/" || pathname.replace(/\/+$/, "") === "/dashboard";
  const workspaceId = admin ? activeWorkspace : activeWorkspace || companyId;
  const company = companies.find((item) => String(item.id) === String(workspaceId));
  const me = employees.find((employee) => employee.id == employeeId || employee.email === user?.email);
  const brandAdmin =
    employees.find((employee) => employee.access_level === "admin" && employee.email === user?.email) ??
    employees.find((employee) => employee.access_level === "admin");
  const brand = isMarketing ? "ZAC Marketing" : company?.name || "Zac Holdings";
  const logo = company?.logo_url || brandAdmin?.profile_image_url;
  const name = me?.name || user?.email?.split("@")[0] || "User";
  const academy = company?.business_type === "academy" || company?.business_type?.includes("education");
  const unclassified = companies.filter((item) => !item.business_type);

  const safeNotifications = notifications || [];
  const unreadNotifs = safeNotifications.filter((n: any) => !n.is_read).length;

  const canShowFinance = useMemo(() => {
    if (admin) return true;
    if (!isHead) return false;
    if (permissions?.canViewFinancials) return true;
    if (workspaceId != null) {
      const subtree = getSubtreeCompanyIds(companies, Number(workspaceId));
      return subtree.some((cid) => {
        const c = companies.find((item) => Number(item.id) === cid);
        return c && c.allow_head_finance !== false;
      });
    }
    return false;
  }, [admin, isHead, permissions, workspaceId, companies]);

  const canShowInvoices = canShowFinance || Boolean(permissions?.canViewGroupInvoices);

  const links: { to: string; label: string; compact?: string; icon: any }[] = useMemo(() => {
    if (isMarketing) {
      return [
        { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { to: "/pipeline", label: "Leads & Ad ROI", compact: "Leads", icon: FolderKanban },
        { to: "/settings", label: "Settings", icon: Settings },
      ];
    }

    if (isStaff) {
      return [
        { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { to: "/projects", label: academy ? "Programs" : "Projects", icon: Briefcase },
        { to: "/tasks", label: "Tasks", compact: "Tasks", icon: ListTodo },
        { to: "/settings", label: "Settings", icon: Settings },
      ];
    }

    return [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { to: "/projects", label: academy ? "Programs" : "Projects", icon: Briefcase },
      { to: "/pipeline", label: "Leads & Projects", compact: "Pipeline", icon: FolderKanban },
      { to: "/tasks", label: "Tasks", compact: "Tasks", icon: ListTodo },
      ...(canManageOps
        ? [{ to: "/customers", label: academy ? "Students" : "Customers", icon: UserSquare2 }]
        : []),
      ...(canShowFinance ? [{ to: "/finance", label: "Finance", icon: Banknote }] : []),
      ...(canShowInvoices ? [{ to: "/invoices", label: "Invoices", icon: FileText }] : []),
      ...(canManageOps ? [{ to: "/agreements", label: "Agreements", icon: FileText }] : []),
      ...(isLeadership ? [{ to: "/employees", label: "Personnel", icon: Users }] : []),
      { to: "/settings", label: "Settings", icon: Settings },
    ];
  }, [isMarketing, isStaff, canManageOps, canShowFinance, canShowInvoices, isLeadership, academy]);

  const myMessages = messages.filter((message) => employeeId != null && message.receiver_id == employeeId);
  const unread = myMessages.filter((message) => !message.is_read).length;
  const directoryCompany = admin ? activeWorkspace || (directory === "all" ? null : directory) : companyId;

  const allowedCompanyIds = useMemo(() => {
    if (admin || isMarketing || workspaceId == null) return null;
    return isHead ? getSubtreeCompanyIds(companies, Number(workspaceId)) : [Number(workspaceId)];
  }, [admin, isMarketing, workspaceId, isHead, companies]);

  const contacts = employees.filter((employee) => {
    if (employee.id == employeeId) return false;
    if (employee.is_active === false) return false;
    if (employee.access_level === "admin" || (admin && !directoryCompany)) return true;

    const targetIds = admin
      ? directoryCompany != null
        ? [Number(directoryCompany)]
        : null
      : allowedCompanyIds;

    if (!targetIds) return true;
    return (
      targetIds.includes(Number(employee.company_id)) ||
      (Array.isArray(employee.company_roles) &&
        employee.company_roles.some((link: { company_id: number }) =>
          targetIds.includes(Number(link.company_id))
        ))
    );
  });

  const contact = contacts.find((employee) => employee.id === contactId);
  const conversation =
    contact && employeeId != null
      ? messages.filter(
          (message) =>
            (message.sender_id == employeeId && message.receiver_id == contact.id) ||
            (message.sender_id == contact.id && message.receiver_id == employeeId)
        )
      : [];
  const text = contact ? drafts[contact.id] || "" : "";
  const canSend = Boolean(contact && employeeId != null && text.trim() && !sending);

  useEffect(() => {
    lastSyncRef.current = Date.now();
    void fetchAllData();
  }, [activeWorkspace, role, companyId, employeeId, fetchAllData]);

  // Live auto-refresh via Supabase Realtime + tab focus / visibility sync
  useEffect(() => {
    if (!user) return;

    let debounceTimer: number | undefined;

    const triggerSync = (force = false) => {
      const now = Date.now();
      if (!force && now - lastSyncRef.current < 4000) return;
      lastSyncRef.current = now;
      void fetchAllData();
      window.dispatchEvent(new Event("zac-data-sync"));
    };

    const scheduleRealtimeSync = () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => triggerSync(true), 600);
    };

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        triggerSync(false);
      }
    };

    window.addEventListener("focus", onVisibilityOrFocus);
    document.addEventListener("visibilitychange", onVisibilityOrFocus);

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        triggerSync(false);
      }
    }, 60000);

    const channel = supabase
      .channel("zac-live-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "client_agreements" },
        scheduleRealtimeSync
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "project_tasks" },
        scheduleRealtimeSync
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "leads" },
        scheduleRealtimeSync
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        scheduleRealtimeSync
      )
      .subscribe();

    return () => {
      if (debounceTimer) window.clearTimeout(debounceTimer);
      window.clearInterval(pollInterval);
      window.removeEventListener("focus", onVisibilityOrFocus);
      document.removeEventListener("visibilitychange", onVisibilityOrFocus);
      void supabase.removeChannel(channel);
    };
  }, [user, fetchAllData]);

  useEffect(() => {
    const incoming = messages.find(
      (message) =>
        employeeId != null &&
        message.receiver_id == employeeId &&
        !message.is_read &&
        !knownMessages.current.has(message.id) &&
        !(chat && message.sender_id == contactId)
    );
    knownMessages.current = new Set(messages.map((message) => message.id));
    if (!incoming) return;
    const sender = employees.find((employee) => employee.id == incoming.sender_id);
    const timer = window.setTimeout(
      () =>
        setToast({
          id: incoming.sender_id,
          sender: sender?.name || "Team member",
          content: incoming.content,
        }),
      0
    );
    return () => window.clearTimeout(timer);
  }, [messages, employeeId, chat, contactId, employees]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (chat && contactId != null) chatEnd.current?.scrollIntoView({ block: "nearest" });
  }, [chat, contactId, conversation.length]);

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || document.querySelector("dialog[open], [role='dialog'][aria-modal='true']")) return;
      if (notifOpen) setNotifOpen(false);
      else if (chat) setChat(false);
      else if (menu) setMenu(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [notifOpen, chat, menu]);

  async function exitWorkspace(redirect = true) {
    await setActiveWorkspace(null);
    setMenu(false);
    if (redirect) navigate("/dashboard");
  }

  async function logOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  function followLink(to: string) {
    setMenu(false);
    if (to === "/dashboard" && admin && activeWorkspace) void exitWorkspace(false);
  }

  function openNotifications() {
    setMenu(false);
    setChat(false);
    setNotifOpen(true);
  }

  function openChat() {
    setNotifOpen(false);
    setChat(true);
  }

  function handleNotificationClick(n: any) {
    if (!n.is_read) void markNotificationRead(n.id);
    setNotifOpen(false);
    const type = String(n.type || "");
    if (n.entity_type === "agreement") {
      navigate(canManageOps ? "/agreements" : "/dashboard");
    } else if (n.entity_type === "lead" || type.includes("lead") || type.startsWith("sla_")) {
      navigate(isStaff ? "/dashboard" : "/pipeline");
    } else if (n.entity_type === "task" || type.startsWith("task_")) {
      navigate(isMarketing ? "/dashboard" : "/tasks");
    } else if (n.entity_type === "project") {
      navigate(isMarketing ? "/dashboard" : "/projects");
    }
  }

  async function selectContact(id: number) {
    setContactId(id);
    setChatError("");
    setSent("");
    if (!myMessages.some((message) => message.sender_id == id && !message.is_read) || employeeId == null) return;
    const { error } = await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("sender_id", id)
      .eq("receiver_id", employeeId);
    if (!error) void fetchAllData();
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend || sendLock.current || !contact || employeeId == null) return;
    const id: number = contact.id;
    sendLock.current = true;
    setSending(true);
    setChatError("");
    setSent("");
    try {
      const { error } = await supabase
        .from("messages")
        .insert([{ sender_id: employeeId, receiver_id: id, content: text.trim() }]);
      if (error) throw error;
      setDrafts((previous) => ({ ...previous, [id]: "" }));
      setSent("Message sent.");
      void fetchAllData();
    } catch {
      setChatError("Message could not be sent. Your draft is still here.");
    } finally {
      sendLock.current = false;
      setSending(false);
    }
  }

  async function saveCompanies() {
    if (configuring || unclassified.some((item) => !classifications[item.id])) return;
    setConfiguring(true);
    setConfigurationError("");
    try {
      for (const item of unclassified) {
        const { error } = await supabase
          .from("companies")
          .update({ business_type: classifications[item.id] })
          .eq("id", item.id);
        if (error) throw error;
      }
    } catch {
      setConfigurationError("Some companies could not be saved. Review the remaining selections and try again.");
    } finally {
      await fetchAllData();
      setConfiguring(false);
    }
  }

  const navigation = links.map(({ to, icon: Icon, label }) => (
    <NavLink
      key={to}
      to={to}
      onClick={() => followLink(to)}
      className={({ isActive }) =>
        `flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition ${
          isActive ? "bg-blue-950 text-white shadow-sm" : "text-slate-600 hover:bg-blue-50 hover:text-blue-900"
        }`
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={18} aria-hidden="true" />
          <LetterWave text={label} active={isActive} />
        </>
      )}
    </NavLink>
  ));

  const account = (
    <div className="mt-auto grid gap-3 border-t border-slate-200 p-4">
      <div className="flex items-center gap-3">
        {me?.profile_image_url && <img src={me.profile_image_url} alt="" className="size-8 rounded-full object-cover" />}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className="truncate text-xs text-slate-500">
            {getRoleLabel(role)}
            {permissions?.isParentHeadRollup ? " · Parent Roll-Up" : ""}
          </p>
        </div>
      </div>
      {admin && activeWorkspace && (
        <button
          type="button"
          onClick={() => void exitWorkspace()}
          className="min-h-11 rounded-xl bg-blue-50 text-sm font-semibold text-blue-900"
        >
          Exit workspace
        </button>
      )}
      <button
        type="button"
        onClick={() => void logOut()}
        className="flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-rose-700 hover:bg-rose-50"
      >
        <LogOut size={17} /> Sign out
      </button>
    </div>
  );

  const brandMark = (
    <div className="flex min-w-0 items-center gap-2">
      <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-blue-950 text-sm font-bold text-white">
        {logo ? <img src={logo} alt="" className="size-full bg-white object-contain" /> : brand.charAt(0)}
      </span>
      <div className="min-w-0">
        <span className="block truncate text-sm font-bold leading-tight">{brand}</span>
        {admin && company?.status === "on_hold" && (
          <span className="inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800">
            On Hold
          </span>
        )}
      </div>
    </div>
  );

  if (admin && unclassified.length) {
    return (
      <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur">
        <section aria-labelledby="setup-title" className="w-full max-w-xl rounded-3xl bg-white p-6 shadow-2xl sm:p-8">
          <h1 id="setup-title" className="text-2xl font-bold">Configure your workspaces</h1>
          <p className="my-3 text-sm text-slate-600">Choose an operating framework for each company.</p>
          <div className={`grid max-h-[45dvh] gap-3 overflow-y-auto ${hideScrollbar}`}>
            {unclassified.map((item) => (
              <label key={item.id} className="grid gap-2 rounded-xl border border-slate-200 p-3 text-sm font-semibold">
                {item.name}
                <select
                  value={classifications[item.id] || ""}
                  disabled={configuring}
                  onChange={(event) =>
                    setClassifications((previous) => ({ ...previous, [item.id]: event.target.value }))
                  }
                  className="min-h-11 rounded-lg border border-slate-200 px-2"
                >
                  <option value="">Choose a framework</option>
                  {businessTypes.map((type: any) => (
                    <option key={type.slug} value={type.slug}>{type.label}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {businessTypes.length === 0 && (
            <p className="mt-3 text-xs text-amber-700">No workspace types found in the database yet.</p>
          )}
          {configurationError && <p role="alert" className="mt-3 text-sm text-rose-700">{configurationError}</p>}
          <button
            type="button"
            disabled={configuring || businessTypes.length === 0 || unclassified.some((item) => !classifications[item.id])}
            onClick={() => void saveCompanies()}
            className="mt-4 min-h-11 w-full rounded-xl bg-blue-950 px-4 font-semibold text-white disabled:opacity-45"
          >
            {configuring ? "Saving…" : "Save configurations"}
          </button>
        </section>
      </div>
    );
  }

  if (!admin && !isMarketing && company && !company.business_type) {
    return (
      <div className="grid min-h-dvh place-items-center bg-slate-950 p-6 text-center text-white">
        <section>
          <h1 className="text-2xl font-bold">Workspace setup in progress</h1>
          <p className="my-3 text-slate-300">Your administrator is configuring this workspace.</p>
          <button type="button" onClick={() => void logOut()} className="rounded-xl bg-white/15 px-5 py-3">
            Sign out
          </button>
        </section>
      </div>
    );
  }

  const showMoreButton = links.length > 4;
  const mobileBarLinks = showMoreButton ? links.slice(0, 4) : links;

  return (
    <MotionConfig reducedMotion="user">
      <AgreementLoginGate />
      <PwaInstallPrompt />
      <div className="flex h-dvh w-full overflow-hidden bg-[#f4f7fc] text-slate-800 sm:p-3 lg:p-5 print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
        {sidebar && (
          <aside className="hidden w-60 shrink-0 flex-col overflow-hidden rounded-l-[1.65rem] border border-r-0 border-slate-200 bg-white sm:flex print:hidden">
            <div className="flex items-center justify-between gap-2 p-4">
              {brandMark}
              <button
                type="button"
                onClick={() => setSidebar(false)}
                aria-label="Collapse sidebar"
                className={iconButton}
              >
                <ArrowLeft size={17} />
              </button>
            </div>
            <nav aria-label="Desktop navigation" className={`grid content-start gap-1 overflow-y-auto px-3 pb-3 ${hideScrollbar}`}>
              {navigation}
            </nav>
            <div className="mt-auto">{account}</div>
          </aside>
        )}

        {!sidebar && !dashboard && (
          <aside
            aria-label="Collapsed sidebar"
            className="hidden w-16 shrink-0 flex-col items-center overflow-hidden rounded-l-[1.65rem] border border-r-0 border-slate-200 bg-white py-3 sm:flex print:hidden"
          >
            <button
              type="button"
              onClick={() => setSidebar(true)}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className={`${iconButton} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700`}
            >
              <Menu size={19} aria-hidden="true" />
            </button>
            <nav
              aria-label="Compact desktop navigation"
              className={`mt-3 flex min-h-0 w-full flex-1 flex-col items-center gap-1 overflow-y-auto px-2 py-1 ${hideScrollbar}`}
            >
              {links.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => followLink(to)}
                  aria-label={label}
                  title={label}
                  className={({ isActive }) =>
                    `grid size-11 shrink-0 place-items-center rounded-xl transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                      isActive ? "bg-blue-950 text-white" : "text-slate-600 hover:bg-blue-50 hover:text-blue-900"
                    }`
                  }
                >
                  <Icon size={19} aria-hidden="true" />
                </NavLink>
              ))}
            </nav>
            <button
              type="button"
              onClick={openNotifications}
              aria-label={unreadNotifs ? `Notifications, ${unreadNotifs} unread` : "Notifications"}
              title="Notifications"
              className={`${iconButton} relative mt-2`}
            >
              <Bell size={18} aria-hidden="true" />
              {unreadNotifs > 0 && <span className="absolute right-1.5 top-1.5 size-2.5 rounded-full bg-rose-500" />}
            </button>
          </aside>
        )}

        <div
          className={`flex min-w-0 flex-1 flex-col overflow-hidden bg-white sm:border sm:border-slate-200 ${
            sidebar || !dashboard ? "sm:rounded-r-[1.65rem]" : "sm:rounded-[1.65rem]"
          } print:block print:overflow-visible print:border-0`}
        >
          {dashboard && (
            <header className="relative flex min-h-[calc(3.7rem+env(safe-area-inset-top))] flex-none items-center border-b border-slate-200 bg-gradient-to-r from-slate-50 via-blue-50 to-white px-3 pt-[env(safe-area-inset-top)] sm:px-5 print:hidden">
              {!sidebar && (
                <button
                  type="button"
                  onClick={() => setSidebar(true)}
                  aria-label="Expand sidebar"
                  className={`${iconButton} hidden sm:inline-grid`}
                >
                  <Menu size={19} />
                </button>
              )}
              <div className="ml-auto flex items-center gap-1.5">
                {isLeadership && (
                  <>
                    <button
                      type="button"
                      aria-label="Announcements"
                      className={iconButton}
                      onClick={() => window.dispatchEvent(new Event("open-announcements"))}
                    >
                      <Megaphone size={18} />
                    </button>
                    <button
                      type="button"
                      aria-label="Activity Pulse"
                      className={iconButton}
                      onClick={() => window.dispatchEvent(new Event("open-activity"))}
                    >
                      <Activity size={18} />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  aria-label={unreadNotifs ? `Notifications, ${unreadNotifs} unread` : "Notifications"}
                  className={`${iconButton} relative`}
                  onClick={openNotifications}
                >
                  <Bell size={18} />
                  {unreadNotifs > 0 && (
                    <span className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-4 tabular-nums text-white">
                      {unreadNotifs > 9 ? "9+" : unreadNotifs}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label={unread ? `Messages, ${unread} unread` : "Messages"}
                  className={`${iconButton} relative`}
                  onClick={openChat}
                >
                  <MessageSquare size={18} />
                  {unread > 0 && <span className="absolute right-1 top-1 size-2.5 rounded-full bg-rose-500" />}
                </button>
              </div>
            </header>
          )}

          <main
            className={`relative min-h-0 flex-1 overflow-y-auto bg-[#fafcff] p-3 sm:p-5 lg:p-7 ${
              dashboard ? "" : "max-sm:pt-[calc(0.75rem+env(safe-area-inset-top))]"
            } print:overflow-visible print:bg-white print:p-0`}
          >
            {isLoading && companies.length === 0 ? (
              <div role="status" className="flex h-full items-center justify-center gap-2 text-slate-600">
                <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" size={22} /> Loading workspace…
              </div>
            ) : (
              <div key={pathname}>
                <Outlet />
              </div>
            )}
          </main>

          <nav
            aria-label="Mobile navigation"
            className="flex shrink-0 gap-1 border-t border-slate-200 bg-white px-1.5 pt-1 pb-[max(.35rem,env(safe-area-inset-bottom))] sm:hidden print:hidden"
          >
            {mobileBarLinks.map(({ to, icon: Icon, label, compact }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => followLink(to)}
                aria-label={label}
                className={({ isActive }) =>
                  `grid min-h-12 min-w-0 flex-1 place-content-center justify-items-center gap-0.5 rounded-xl px-0.5 text-[10px] font-semibold ${
                    isActive ? "bg-blue-50 text-blue-800" : "text-slate-600"
                  }`
                }
              >
                <Icon size={18} />
                <span className="max-w-full truncate">{compact || label}</span>
              </NavLink>
            ))}
            {showMoreButton && (
              <button
                type="button"
                onClick={() => setMenu(true)}
                aria-expanded={menu}
                className="relative grid min-h-12 min-w-0 flex-1 place-content-center justify-items-center gap-0.5 rounded-xl text-[10px] font-semibold text-slate-600"
              >
                <Menu size={18} />
                More
                {unreadNotifs > 0 && <span className="absolute right-3 top-1.5 size-2 rounded-full bg-rose-500" />}
              </button>
            )}
          </nav>
        </div>

        <AnimatePresence>
          {menu && (
            <motion.div
              key="menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 bg-slate-950/35 sm:hidden print:hidden"
              onClick={() => setMenu(false)}
            >
              <motion.aside
                aria-label="More navigation"
                initial={{ y: 18 }}
                animate={{ y: 0 }}
                exit={{ y: 18 }}
                onClick={(event) => event.stopPropagation()}
                className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl"
              >
                <div className="flex items-center justify-between px-4 pt-3">
                  <strong>Navigation</strong>
                  <button
                    type="button"
                    aria-label="Close navigation"
                    onClick={() => setMenu(false)}
                    className={iconButton}
                  >
                    <X size={19} />
                  </button>
                </div>
                <nav aria-label="All pages" className={`grid gap-1 overflow-y-auto p-3 ${hideScrollbar}`}>
                  {navigation}
                </nav>
                {account}
              </motion.aside>
            </motion.div>
          )}

          {notifOpen && (
            <motion.div
              key="notifications"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/35 print:hidden"
              onClick={() => setNotifOpen(false)}
            >
              <motion.aside
                aria-label="Notifications panel"
                initial={{ x: 18 }}
                animate={{ x: 0 }}
                exit={{ x: 18 }}
                onClick={(event) => event.stopPropagation()}
                className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl"
              >
                <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 p-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">Notifications</h2>
                      {unreadNotifs > 0 && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold tabular-nums text-rose-700">
                          {unreadNotifs} unread
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">SLA escalations, handoffs & task alerts</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {unreadNotifs > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        <CheckCheck size={14} /> Mark all
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Close notifications"
                      onClick={() => setNotifOpen(false)}
                      className={iconButton}
                    >
                      <X size={19} />
                    </button>
                  </div>
                </header>

                <div className={`min-h-0 flex-1 overflow-y-auto bg-slate-50 p-3 ${hideScrollbar}`}>
                  {safeNotifications.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                      <div className="mb-3 grid size-12 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-400">
                        <Bell size={20} />
                      </div>
                      <p className="text-sm font-semibold text-slate-800">You're all caught up</p>
                      <p className="mt-1 text-xs text-slate-500">
                        New SLA warnings, re-opened leads, and task reminders will show up here.
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-2">
                      {safeNotifications.map((n: any) => {
                        const style = notifStyle(n.type);
                        const Icon = style.icon;
                        const compName = n.company_id
                          ? companies.find((c) => String(c.id) === String(n.company_id))?.name
                          : null;

                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleNotificationClick(n)}
                            className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition hover:border-blue-300 ${
                              n.is_read
                                ? "border-slate-200 bg-white/80"
                                : "border-blue-200 bg-white shadow-sm ring-1 ring-blue-100"
                            }`}
                          >
                            <div className={`grid size-9 shrink-0 place-items-center rounded-xl border ${style.cls}`}>
                              <Icon size={16} aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p className={`text-sm leading-snug ${n.is_read ? "font-semibold text-slate-700" : "font-bold text-slate-900"}`}>
                                  {n.title}
                                </p>
                                {!n.is_read && (
                                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.message}</p>
                              <div className="mt-2 flex items-center gap-2 text-[11px] font-medium text-slate-400">
                                <span>{formatRelativeTime(n.created_at)}</span>
                                {compName && !activeWorkspace && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="truncate">{compName}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.aside>
            </motion.div>
          )}

          {chat && (
            <motion.div
              key="chat"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/35 print:hidden"
              onClick={() => setChat(false)}
            >
              <motion.aside
                aria-label="Messages panel"
                initial={{ x: 18 }}
                animate={{ x: 0 }}
                exit={{ x: 18 }}
                onClick={(event) => event.stopPropagation()}
                className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl"
              >
                <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 p-3">
                  {contact && (
                    <button
                      type="button"
                      aria-label="Back to contacts"
                      disabled={sending}
                      onClick={() => {
                        setContactId(null);
                        setChatError("");
                        setSent("");
                      }}
                      className={iconButton}
                    >
                      <ArrowLeft size={19} />
                    </button>
                  )}
                  <h2 className="min-w-0 flex-1 truncate text-lg font-bold">{contact?.name || "Messages"}</h2>
                  <button
                    type="button"
                    aria-label="Close messages"
                    onClick={() => setChat(false)}
                    className={iconButton}
                  >
                    <X size={19} />
                  </button>
                </header>

                <div className={`min-h-0 flex-1 overflow-y-auto bg-slate-50 p-4 ${hideScrollbar}`}>
                  {contact ? (
                    <div className="grid gap-2">
                      {conversation.length === 0 && <p className="text-sm text-slate-500">Start a conversation.</p>}
                      {conversation.map((message) => (
                        <div
                          key={message.id}
                          className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 text-sm ${
                            message.sender_id == employeeId
                              ? "justify-self-end bg-blue-950 text-white"
                              : "justify-self-start border border-slate-200 bg-white"
                          }`}
                        >
                          {message.content}
                        </div>
                      ))}
                      <div ref={chatEnd} />
                    </div>
                  ) : (
                    <div className="grid gap-2">
                      {admin && !activeWorkspace && (
                        <label className="grid gap-1 text-sm font-semibold">
                          Directory
                          <select
                            value={directory}
                            onChange={(event) => setDirectory(event.target.value)}
                            className="min-h-11 rounded-xl border border-slate-200 bg-white px-3"
                          >
                            <option value="all">All companies</option>
                            {companies.map((item) => (
                              <option key={item.id} value={item.id}>
                                {item.name}
                                {item.status === "on_hold" ? " (On Hold)" : ""}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                      {contacts.length === 0 && <p className="text-sm text-slate-500">No team members available.</p>}
                      {contacts.map((person) => (
                        <button
                          type="button"
                          key={person.id}
                          onClick={() => void selectContact(person.id)}
                          className="flex min-h-12 items-center justify-between rounded-xl border border-slate-200 bg-white px-3 text-left text-sm font-semibold hover:border-blue-300"
                        >
                          <span className="truncate">{person.name}</span>
                          {myMessages.some((message) => message.sender_id == person.id && !message.is_read) && (
                            <span className="text-xs text-blue-800">Unread</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {contact && (
                  <form onSubmit={sendMessage} className="shrink-0 border-t border-slate-200 p-3">
                    {chatError && (
                      <p role="alert" className="mb-2 text-sm text-rose-700">
                        {chatError}
                      </p>
                    )}
                    <p role="status" className="text-sm text-emerald-700">
                      {sending ? "Sending…" : sent}
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        aria-label="Message"
                        placeholder="Type your message…"
                        value={text}
                        disabled={sending}
                        onChange={(event) => {
                          setDrafts((previous) => ({ ...previous, [contact.id]: event.target.value }));
                          setSent("");
                          setChatError("");
                        }}
                        className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-base outline-none focus:border-blue-600"
                      />
                      <button
                        type="submit"
                        aria-label="Send message"
                        disabled={!canSend}
                        className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-950 text-white transition hover:bg-blue-800 disabled:opacity-40"
                      >
                        {sending ? (
                          <LoaderCircle size={18} className="animate-spin motion-reduce:animate-none" />
                        ) : (
                          <Send size={18} />
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </motion.aside>
            </motion.div>
          )}

          {toast && !chat && (
            <motion.div
              key="toast"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="fixed bottom-20 right-3 z-30 flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-2xl bg-blue-950 p-2 text-white shadow-xl sm:bottom-6 print:hidden"
            >
              <button
                type="button"
                className="min-w-0 px-2 text-left"
                onClick={() => {
                  openChat();
                  void selectContact(toast.id);
                  setToast(null);
                }}
              >
                <strong className="block truncate text-sm">{toast.sender}</strong>
                <span className="block max-w-56 truncate text-xs text-blue-100">{toast.content}</span>
              </button>
              <button
                type="button"
                aria-label="Dismiss message notification"
                onClick={() => setToast(null)}
                className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-white/10"
              >
                <X size={17} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}