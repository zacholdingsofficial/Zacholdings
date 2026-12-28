import { useState, useRef, useLayoutEffect, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  FolderKanban,
  CheckCircle2,
  AlertCircle,
  X,
  Check,
  Trash2,
  Clock,
  Loader2,
  ExternalLink,
  UploadCloud,
  Calendar,
  Info,
  Layers,
  ListTodo,
  MessageSquare,
  LayoutGrid,
  List,
  FileText,
  Edit2,
  ThumbsUp,
  ThumbsDown,
  Eye,
  MessageCircle,
  CornerDownRight,
  Code,
  FileVideo,
  Globe,
  Lock,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import { getSubtreeCompanyIds, useAuthStore } from "../../../store/authStore";
import { useDataStore } from "../../../store/dataStore";
import { supabase } from "../../../supabase";
import ProjectList from "./components/ProjectList";
import EditProjectDrawer from "./components/EditProjectDrawer";
import TasksTab from "./components/TasksTab";
import DetailsTab from "./components/DetailsTab";
import TeamTab from "./components/TeamTab";
import ProgressTab from "./components/ProgressTab";
import OpexTab from "./components/OpexTab";
import FinanceTab from "./components/FinanceTab";

const STATUS_OPTIONS = ["Planning", "In Progress", "Review", "Completed"];

const DEFAULT_MILESTONES = {
  in_progress: {
    drive_created: false,
    team_briefed: false,
    budget_cleared: false,
  },
  review: { all_tasks_done: false, internal_qa: false },
  completed: { client_approved: false, final_handover: false },
};

const RESOURCE_TYPES = [
  {
    id: "drive",
    label: "Google Drive",
    icon: FolderKanban,
    color: "text-green-600",
    bg: "bg-green-50 border-green-200",
  },
  {
    id: "figma",
    label: "Figma / Design",
    icon: Edit2,
    color: "text-purple-600",
    bg: "bg-purple-50 border-purple-200",
  },
  {
    id: "github",
    label: "GitHub / Code",
    icon: Code,
    color: "text-gray-800",
    bg: "bg-gray-100 border-gray-300",
  },
  {
    id: "video",
    label: "Video / Media",
    icon: FileVideo,
    color: "text-red-600",
    bg: "bg-red-50 border-red-200",
  },
  {
    id: "website",
    label: "Website / Link",
    icon: Globe,
    color: "text-blue-600",
    bg: "bg-blue-50 border-blue-200",
  },
];

const selectPillCls =
  "min-h-[42px] lg:min-h-[40px] w-full rounded-xl border border-slate-200/80 bg-[#f8fafc] px-3 py-2 text-sm font-semibold text-slate-700 outline-none transition hover:bg-slate-100/80 focus:border-[#1f2f7a] focus:bg-white cursor-pointer";

const hideScrollbar =
  "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const normalizeTaskStatus = (
  rawStatus: any,
  isCompleted: boolean
): "todo" | "in_progress" | "pending_review" | "approved" => {
  if (
    rawStatus === "todo" ||
    rawStatus === "in_progress" ||
    rawStatus === "pending_review" ||
    rawStatus === "approved"
  ) {
    return rawStatus;
  }
  const normalized = String(rawStatus || "")
    .trim()
    .toLowerCase();
  if (normalized === "in progress" || normalized === "in_progress")
    return "in_progress";
  if (normalized === "pending review" || normalized === "pending_review")
    return "pending_review";
  if (
    normalized === "approved" ||
    normalized === "completed" ||
    normalized === "done" ||
    isCompleted
  ) {
    return "approved";
  }
  return "todo";
};

const sortTasksConsistent = (taskList: any[]) =>
  [...taskList].sort((a: any, b: any) => {
    if (a.id && b.id) return a.id - b.id;
    if (a.id) return -1;
    if (b.id) return 1;
    return 0;
  });

const buildTaskSnapshot = (stagedTasks: any[]) =>
  sortTasksConsistent(stagedTasks).map((t: any) => ({
    id: t.id ?? null,
    tempId: t.id ? null : t.tempId ?? null,
    title: t.title ?? "",
    assignee_id: t.assignee_id ? Number(t.assignee_id) : null,
    deadline: t.deadline || null,
    is_completed: !!t.is_completed,
  }));

export default function StandardProjects({
  autoOpenProjectId,
  forcedCompanyId,
  onClearOverride,
  onCrossHandoff,
}: {
  autoOpenProjectId?: number | null;
  forcedCompanyId?: number | null;
  onClearOverride?: () => void;
  onCrossHandoff?: (projectId: number, compId: number) => void;
}) {
  const { role, employeeId, activeWorkspace, companyId } = useAuthStore();
  const store = useDataStore();
  const {
    projects,
    tasks,
    reports,
    employees,
    companies,
    customers,
    salaryPayments,
    projectAllocations,
    invoices,
    fetchAllData,
    targetProjectId,
    setTargetProjectId,
  } = store;
  const location = useLocation();
  const navigate = useNavigate();

  const isSavingRef = useRef(false);
  const lastAutoOpenedIdRef = useRef<number | null>(null);

  const [projectTab, setProjectTab] = useState<"all" | "pending_billing">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("All");
  const [filterCompanyId, setFilterCompanyId] = useState<string>("all");
  const [sortOption, setSortOption] = useState<
    "newest" | "due_date_asc" | "due_date_desc"
  >("newest");
  const [layoutView, setLayoutView] = useState<"grid" | "list">("list");
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isInstantOpen, setIsInstantOpen] = useState(false);
  const [modalTab, setModalTab] = useState<
    "details" | "team" | "tasks" | "progress" | "opex" | "finance"
  >("details");
  const [selectedProject, setSelectedProject] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [initialSnapshot, setInitialSnapshot] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"admin" | "user">("admin");
  const [roleSelectProject, setRoleSelectProject] = useState<any>(null);

  const isAdmin = role === "admin";
  const isHead = role === "head";
  const isOpsManager = role === "ops_manager";
  const isMarketing = role === "marketing_central";
  const canManageProjects = isAdmin || isHead || isOpsManager;

  const isImpersonating = isAdmin && activeWorkspace !== null;
  const isGlobalAdmin = isAdmin && !isImpersonating;
  const isUserView = role === "user" || viewMode === "user";
  const isAdminView = canManageProjects && viewMode === "admin";

  const currentCompanyId = forcedCompanyId
    ? forcedCompanyId.toString()
    : isGlobalAdmin
    ? ""
    : (activeWorkspace || companyId)?.toString() || "";

  const scopeCompanyIds = useMemo<number[]>(() => {
    if (isGlobalAdmin && !forcedCompanyId) {
      return companies.map((c: any) => Number(c.id));
    }
    if (!currentCompanyId) return [];
    const rootId = Number(currentCompanyId);
    return isHead ? getSubtreeCompanyIds(companies, rootId) : [rootId];
  }, [isGlobalAdmin, forcedCompanyId, companies, currentCompanyId, isHead]);

  const allowedFinanceCompanyIds = useMemo<number[]>(() => {
    if (isAdmin) return companies.map((c: any) => Number(c.id));
    if (!isHead) return [];
    return scopeCompanyIds.filter((cid) => {
      const comp = companies.find((item: any) => Number(item.id) === cid);
      return comp && comp.allow_head_finance !== false;
    });
  }, [isAdmin, isHead, companies, scopeCompanyIds]);

  const showFinanceForCompany = (compId?: number | string | null) => {
    if (isAdmin) return true;
    if (!isHead || compId == null) return false;
    return allowedFinanceCompanyIds.includes(Number(compId));
  };

  const selectableCompanies = useMemo(() => {
    if (isAdmin) return companies;
    return companies.filter(
      (c: any) =>
        scopeCompanyIds.includes(Number(c.id)) && c.status === "active"
    );
  }, [isAdmin, companies, scopeCompanyIds]);

  const [expandedFinanceEmpId, setExpandedFinanceEmpId] = useState<
    number | null
  >(null);
  const [showDescription, setShowDescription] = useState(false);

  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [taskToUpload, setTaskToUpload] = useState<any>(null);
  const [uploadNote, setUploadNote] = useState("");

  const [timelineModalEmpId, setTimelineModalEmpId] = useState<number | null>(
    null
  );
  const [taskRedirectPrompt, setTaskRedirectPrompt] = useState<any>(null);

  const [customAlert, setCustomAlert] = useState<{
    title: string;
    message: string;
    type: "error" | "success" | "info";
  } | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    action: () => void;
  } | null>(null);
  const [showDiscardPrompt, setShowDiscardPrompt] = useState(false);

  const [reactionFormId, setReactionFormId] = useState<string | null>(null);
  const [reactionText, setReactionText] = useState("");
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingEntryText, setEditingEntryText] = useState("");

  const today = new Date().toISOString().split("T")[0];

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    priority: "Medium",
    status: "Planning",
    expected_amount: 0,
    approval_date: today,
    due_date: "",
    company_id: currentCompanyId,
    customer_id: "",
    internal_company_id: "",
    resource_links: [] as {
      id: string;
      title: string;
      url: string;
      type: string;
    }[],
    assignee_ids: [] as number[],
    milestones: DEFAULT_MILESTONES,
  });

  const [customerType, setCustomerType] = useState<
    "existing" | "new" | "in_house"
  >("existing");
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "" });
  const [newResource, setNewResource] = useState({
    title: "",
    url: "",
    type: "website",
  });
  const [showResourceForm, setShowResourceForm] = useState(false);

  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskAssignee, setNewTaskAssignee] = useState<number | "">("");
  const [newTaskDeadline, setNewTaskDeadline] = useState("");
  const [pendingTasks, setPendingTasks] = useState<any[]>([]);
  const [editingTaskKey, setEditingTaskKey] = useState<string | number | null>(
    null
  );
  const [editTaskForm, setEditTaskForm] = useState<{
    title: string;
    assignee_id: number | string;
    deadline: string;
  }>({ title: "", assignee_id: "", deadline: "" });

  const [myReportText, setMyReportText] = useState("");
  const [isPrintingPayslip, setIsPrintingPayslip] = useState(false);

  const [allocationsForm, setAllocationsForm] = useState<{
    [empId: number]: { allocated: number; incentive: number };
  }>({});
  const [paymentForm, setPaymentForm] = useState({
    employee_id: "",
    amount: 0,
    payment_type: "Advance",
    notes: "",
  });
  const [editingPaymentId, setEditingPaymentId] = useState<number | null>(null);
  const [editPaymentForm, setEditPaymentForm] = useState({
    amount: 0,
    payment_type: "Standard",
  });

  const [projectExpenses, setProjectExpenses] = useState<any[]>([]);
  const [newExpense, setNewExpense] = useState({
    category: "Software & Tools",
    description: "",
    amount: 0,
  });

  const showFinance = selectedProject
    ? showFinanceForCompany(selectedProject.company_id)
    : isAdmin || (isHead && allowedFinanceCompanyIds.length > 0);

  const myReport = selectedProject
    ? reports.find(
        (r: any) =>
          r.project_id?.toString() === selectedProject.id?.toString() &&
          r.employee_id?.toString() === employeeId?.toString()
      )
    : null;
  const myEntries = Array.isArray(myReport?.entries) ? myReport.entries : [];
  const adminTimelineReport =
    selectedProject && timelineModalEmpId
      ? reports.find(
          (r: any) =>
            r.project_id?.toString() === selectedProject.id?.toString() &&
            r.employee_id?.toString() === timelineModalEmpId?.toString()
        )
      : null;
  const adminTimelineEntries = Array.isArray(adminTimelineReport?.entries)
    ? adminTimelineReport.entries
    : [];

  const currentSnapshot = JSON.stringify({
    formData,
    taskSnapshot: buildTaskSnapshot(pendingTasks),
    customerType,
    newCustomer,
  });
  const hasUnsavedChanges =
    initialSnapshot !== null && initialSnapshot !== currentSnapshot;

  useEffect(() => {
    if (location.state?.view === "pending_billing") {
      setProjectTab("pending_billing");
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  useLayoutEffect(() => {
    if (
      autoOpenProjectId &&
      projects.length > 0 &&
      lastAutoOpenedIdRef.current !== autoOpenProjectId
    ) {
      const projToOpen = projects.find((p: any) => p.id === autoOpenProjectId);
      if (projToOpen) {
        lastAutoOpenedIdRef.current = autoOpenProjectId;
        openProjectDetails(
          projToOpen,
          canManageProjects ? "admin" : "user",
          false
        );
      }
    }
    if (!autoOpenProjectId) {
      lastAutoOpenedIdRef.current = null;
    }
    if (targetProjectId && projects.length > 0) {
      const projToOpen = projects.find((p: any) => p.id === targetProjectId);
      if (projToOpen) {
        openProjectDetails(
          projToOpen,
          canManageProjects ? "admin" : "user",
          true
        );
        setTargetProjectId(null);
      }
    }
  }, [
    autoOpenProjectId,
    targetProjectId,
    projects,
    canManageProjects,
    setTargetProjectId,
  ]);

  const loadProjectExpenses = async (projectId: number) => {
    try {
      const { data, error } = await supabase
        .from("expenses")
        .select("*")
        .eq("project_id", projectId);
      if (error) throw error;
      setProjectExpenses(data || []);
    } catch (err) {
      console.error("Failed to load OpEx", err);
    }
  };

  const pendingBillingProjects = projects.filter((p: any) => {
    if (p.is_archived || p.status === "Cancelled") return false;
    if (!showFinanceForCompany(p.company_id)) return false;
    if (invoices.some((inv: any) => inv.project_id === p.id)) return false;
    if (isGlobalAdmin) {
      if (
        filterCompanyId !== "all" &&
        p.company_id?.toString() !== filterCompanyId
      ) {
        return false;
      }
      return true;
    }
    return scopeCompanyIds.includes(Number(p.company_id));
  });

  const baseProjects =
    projectTab === "pending_billing" ? pendingBillingProjects : projects;

  const visibleProjects = baseProjects
    .filter((p: any) => {
      if (!p.name || p.is_archived) return false;
      const projComp = companies.find(
        (c: any) => c.id?.toString() === p.company_id?.toString()
      );
      const customer = customers.find(
        (c: any) => c.id?.toString() === p.customer_id?.toString()
      );
      const searchTarget = `${p.name} ${projComp?.name || ""} ${
        customer?.name || ""
      }`.toLowerCase();
      const matchesSearch = searchTarget.includes(searchQuery.toLowerCase());
      const matchesStatus =
        filterStatus === "All" || p.status === filterStatus;

      if (isGlobalAdmin) {
        const matchesCompany =
          filterCompanyId === "all" ||
          p.company_id?.toString() === filterCompanyId;
        return matchesSearch && matchesStatus && matchesCompany;
      }

      const inScope = scopeCompanyIds.includes(Number(p.company_id));
      const isAssigned =
        canManageProjects ||
        (Array.isArray(p.assignee_ids) ? p.assignee_ids : []).includes(
          employeeId
        );
      return matchesSearch && matchesStatus && inScope && isAssigned;
    })
    .sort((a: any, b: any) => {
      if (sortOption === "newest") {
        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      } else if (sortOption === "due_date_asc") {
        const dateA = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const dateB = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return dateA - dateB;
      } else if (sortOption === "due_date_desc") {
        const dateA = a.due_date ? new Date(a.due_date).getTime() : -Infinity;
        const dateB = b.due_date ? new Date(b.due_date).getTime() : -Infinity;
        return dateB - dateA;
      }
      return 0;
    });

  const activeFilterCount =
    Number(filterStatus !== "All") +
    Number(isGlobalAdmin && filterCompanyId !== "all") +
    Number(sortOption !== "newest");
  const hasFilters = Boolean(activeFilterCount || searchQuery.trim());

  const resetFilters = () => {
    setSearchQuery("");
    setFilterStatus("All");
    setFilterCompanyId("all");
    setSortOption("newest");
    setCurrentPage(1);
  };

  const totalPages = Math.ceil(visibleProjects.length / itemsPerPage) || 1;
  const paginatedProjects = visibleProjects.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const availableCustomers = customers.filter(
    (c: any) => Number(c.company_id) === parseInt(formData.company_id || "0", 10)
  );

  const availableEmployees = employees.filter((emp: any) => {
    if (emp.is_active === false) return false;
    const assignments =
      Array.isArray(emp.company_roles) && emp.company_roles.length > 0
        ? emp.company_roles
        : [{ company_id: emp.company_id, access_level: emp.access_level }];
    const hasGlobalAdmin = assignments.some(
      (cr: any) => cr.access_level === "admin"
    );
    if (hasGlobalAdmin) return false;
    return assignments.some(
      (cr: any) => cr.company_id?.toString() === formData.company_id?.toString()
    );
  });

  const handleCloseModal = () => {
    if (isSavingRef.current || isSaving) return;
    if (hasUnsavedChanges) {
      setShowDiscardPrompt(true);
      return;
    }
    executeClose();
  };

  const executeClose = () => {
    setIsModalOpen(false);
    setIsInstantOpen(false);
    setInitialSnapshot(null);
    setShowDiscardPrompt(false);
    setEditingPaymentId(null);
    setEditingTaskKey(null);
    if (onClearOverride) onClearOverride();
    if (location.state?.returnTo) {
      navigate(location.state.returnTo, {
        state: {
          openProject: location.state.keepOpen,
          showLoadingMask: true,
        },
      });
    }
  };

  const handleProjectClick = (project: any) => {
    const projComp = companies.find((c: any) => c.id === project.company_id);
    const isAcademyProj =
      projComp?.business_type === "academy" ||
      ["Course", "Workshop", "Internship"].includes(project.metadata?.type);
    if (isGlobalAdmin && isAcademyProj) {
      if (onCrossHandoff) onCrossHandoff(project.id, project.company_id);
      return;
    }
    if (
      canManageProjects &&
      (Array.isArray(project.assignee_ids) ? project.assignee_ids : []).includes(
        employeeId
      )
    ) {
      setRoleSelectProject(project);
    } else {
      openProjectDetails(project, canManageProjects ? "admin" : "user");
    }
  };

  const openNewProject = () => {
    setViewMode("admin");
    setSelectedProject(null);
    setIsInstantOpen(false);
    const defaultComp =
      currentCompanyId || selectableCompanies[0]?.id?.toString() || "";
    const defaultFormData = {
      name: "",
      description: "",
      priority: "Medium",
      status: "Planning",
      expected_amount: 0,
      approval_date: today,
      due_date: "",
      company_id: defaultComp,
      customer_id: "",
      internal_company_id: "",
      resource_links: [],
      assignee_ids: [],
      milestones: DEFAULT_MILESTONES,
    };
    setFormData(defaultFormData);
    setCustomerType("existing");
    setNewCustomer({ name: "", phone: "" });
    setPendingTasks([]);
    setProjectExpenses([]);
    setNewTaskTitle("");
    setNewTaskAssignee("");
    setNewTaskDeadline("");
    setAllocationsForm({});
    setExpandedFinanceEmpId(null);
    setShowResourceForm(false);
    setShowDescription(false);
    setModalTab("details");
    setEditingPaymentId(null);
    setEditingTaskKey(null);
    setShowDiscardPrompt(false);
    setInitialSnapshot(
      JSON.stringify({
        formData: defaultFormData,
        taskSnapshot: [],
        customerType: "existing",
        newCustomer: { name: "", phone: "" },
      })
    );
    setIsModalOpen(true);
  };

  const openProjectDetails = (
    project: any,
    mode: "admin" | "user",
    instant = false
  ) => {
    setViewMode(mode);
    setRoleSelectProject(null);
    setSelectedProject(project);
    setIsInstantOpen(instant);
    const safeMilestones = {
      in_progress: {
        ...DEFAULT_MILESTONES.in_progress,
        ...(project.milestones?.in_progress || {}),
      },
      review: {
        ...DEFAULT_MILESTONES.review,
        ...(project.milestones?.review || {}),
      },
      completed: {
        ...DEFAULT_MILESTONES.completed,
        ...(project.milestones?.completed || {}),
      },
    };
    let mappedLinks = Array.isArray(project.resource_links)
      ? project.resource_links
      : [];
    if (project.drive_folder_url && mappedLinks.length === 0) {
      mappedLinks = [
        {
          id: crypto.randomUUID(),
          title: "Primary Workspace",
          url: project.drive_folder_url,
          type: "drive",
        },
      ];
    }
    const loadedFormData = {
      name: project.name || "",
      description: project.description || "",
      priority: project.priority || "Medium",
      status: project.status || "Planning",
      expected_amount: project.expected_amount || project.total_value || 0,
      approval_date: project.approval_date || today,
      due_date: project.due_date || "",
      company_id: project.company_id?.toString() || "",
      customer_id: project.customer_id?.toString() || "",
      internal_company_id: project.internal_company_id?.toString() || "",
      resource_links: mappedLinks,
      assignee_ids: Array.isArray(project.assignee_ids)
        ? project.assignee_ids
        : [],
      milestones: safeMilestones,
    };
    const loadedCustomerType = project.internal_company_id
      ? "in_house"
      : project.customer_id
      ? "existing"
      : "in_house";
    const freshTasks = useDataStore.getState().tasks;
    const loadedTasks = sortTasksConsistent(
      freshTasks.filter(
        (t: any) => t.project_id?.toString() === project.id?.toString()
      )
    );
    setFormData(loadedFormData);
    setCustomerType(loadedCustomerType);
    setNewCustomer({ name: "", phone: "" });
    setPendingTasks(loadedTasks);
    void loadProjectExpenses(project.id);
    setNewTaskTitle("");
    setNewTaskAssignee("");
    setNewTaskDeadline("");
    setExpandedFinanceEmpId(null);
    setShowResourceForm(false);
    setTimelineModalEmpId(null);
    setReactionFormId(null);
    setShowDescription(!!project.description);
    setEditingPaymentId(null);
    setEditingTaskKey(null);
    setShowDiscardPrompt(false);
    setInitialSnapshot(
      JSON.stringify({
        formData: loadedFormData,
        taskSnapshot: buildTaskSnapshot(loadedTasks),
        customerType: loadedCustomerType,
        newCustomer: { name: "", phone: "" },
      })
    );
    const currentAlloc: any = {};
    if (Array.isArray(project.assignee_ids)) {
      project.assignee_ids.forEach((id: number) => {
        const a = projectAllocations.find(
          (pa: any) =>
            pa.project_id?.toString() === project.id?.toString() &&
            pa.employee_id?.toString() === id.toString()
        );
        currentAlloc[id] = {
          allocated: a?.allocated_amount || 0,
          incentive: a?.incentive_amount || 0,
        };
      });
    }
    setAllocationsForm(currentAlloc);
    setModalTab("details");
    setIsModalOpen(true);
  };

  const handleMilestoneToggle = (
    phase: keyof typeof DEFAULT_MILESTONES,
    key: string
  ) => {
    if (isUserView) return;
    const newMilestones = { ...formData.milestones };
    if (!newMilestones[phase])
      newMilestones[phase] = { ...DEFAULT_MILESTONES[phase] };
    newMilestones[phase] = {
      ...newMilestones[phase],
      [key]:
        !newMilestones[phase][key as keyof (typeof newMilestones)[typeof phase]],
    };
    let newStatus = formData.status;
    const inProgressReqs = Object.values(
      newMilestones.in_progress || {}
    ).every(Boolean);
    const reviewReqs = Object.values(newMilestones.review || {}).every(Boolean);
    const completedReqs = Object.values(newMilestones.completed || {}).every(
      Boolean
    );
    if (completedReqs && reviewReqs && inProgressReqs) newStatus = "Completed";
    else if (reviewReqs && inProgressReqs) newStatus = "Review";
    else if (inProgressReqs) newStatus = "In Progress";
    else newStatus = "Planning";
    setFormData({ ...formData, milestones: newMilestones, status: newStatus });
  };

  const handleSaveProject = async () => {
    if (!formData.name.trim()) {
      setModalTab("details");
      return setCustomAlert({
        title: "Validation Error",
        message: "Project Name is mandatory.",
        type: "error",
      });
    }
    if (!formData.company_id) {
      setModalTab("details");
      return setCustomAlert({
        title: "Validation Error",
        message: "Owning Subsidiary is mandatory.",
        type: "error",
      });
    }
    if (customerType === "existing" && !formData.customer_id) {
      setModalTab("details");
      return setCustomAlert({
        title: "Validation Error",
        message: "Customer / Client is mandatory.",
        type: "error",
      });
    }
    if (customerType === "new" && !newCustomer.name.trim()) {
      setModalTab("details");
      return setCustomAlert({
        title: "Validation Error",
        message: "New Client Name is mandatory.",
        type: "error",
      });
    }
    if (customerType === "in_house" && !formData.internal_company_id) {
      setModalTab("details");
      return setCustomAlert({
        title: "Validation Error",
        message: "Internal Target is mandatory.",
        type: "error",
      });
    }

    const parsedCompanyId = parseInt(formData.company_id, 10);
    let finalCustomerId: number | null = formData.customer_id
      ? parseInt(formData.customer_id, 10)
      : null;
    let finalInternalId: number | null = null;
    isSavingRef.current = true;
    setIsSaving(true);
    try {
      if (customerType === "new") {
        const { data: cData, error: cError } = await supabase
          .from("customers")
          .insert([
            {
              company_id: parsedCompanyId,
              name: newCustomer.name,
              phone: newCustomer.phone,
            },
          ])
          .select()
          .single();
        if (cError) throw cError;
        finalCustomerId = cData.id;
      } else if (customerType === "in_house") {
        finalCustomerId = null;
        finalInternalId = formData.internal_company_id
          ? parseInt(formData.internal_company_id, 10)
          : null;
      }
      const payload = {
        ...formData,
        company_id: parsedCompanyId,
        customer_id: finalCustomerId,
        internal_company_id: finalInternalId,
        total_value: Number(formData.expected_amount) || 0,
        approval_date: formData.approval_date || null,
        due_date: formData.due_date || null,
        drive_folder_url: null,
        resource_links: formData.resource_links,
        milestones: formData.milestones,
      };

      let savedProjectId = selectedProject?.id;
      if (!selectedProject) {
        const { data, error } = await supabase
          .from("projects")
          .insert([payload])
          .select()
          .single();
        if (error) throw new Error(error.message);
        savedProjectId = data.id;
      } else {
        const { error } = await supabase
          .from("projects")
          .update(payload)
          .eq("id", selectedProject.id);
        if (error) throw new Error(error.message);
      }

      const originalTasks = selectedProject
        ? useDataStore
            .getState()
            .tasks.filter(
              (t: any) =>
                t.project_id?.toString() === selectedProject.id?.toString()
            )
        : [];

      const tasksToInsert = pendingTasks
        .filter((t) => !t.id)
        .map((t) => {
          const normalizedStatus = normalizeTaskStatus(
            t.status,
            !!t.is_completed
          );
          return {
            project_id: savedProjectId,
            company_id: parsedCompanyId,
            bucket: "operations",
            title: t.title,
            assignee_id: t.assignee_id ? Number(t.assignee_id) : null,
            created_by: employeeId || null,
            is_completed: normalizedStatus === "approved",
            deadline: t.deadline || null,
            status: normalizedStatus,
          };
        });

      const tasksToUpdate = pendingTasks.filter((st) => {
        if (!st.id) return false;
        const ot = originalTasks.find((o: any) => o.id === st.id);
        if (!ot) return false;
        const nextStatus = normalizeTaskStatus(st.status, !!st.is_completed);
        const origStatus = normalizeTaskStatus(ot.status, !!ot.is_completed);
        return (
          st.title !== ot.title ||
          Number(st.assignee_id || 0) !== Number(ot.assignee_id || 0) ||
          (st.deadline || null) !== (ot.deadline || null) ||
          !!st.is_completed !== !!ot.is_completed ||
          nextStatus !== origStatus
        );
      });

      const tasksToDelete = originalTasks
        .filter((ot: any) => !pendingTasks.some((st) => st.id === ot.id))
        .map((t: any) => t.id);

      if (tasksToInsert.length > 0) {
        const { data: insertedTasks, error } = await supabase
          .from("project_tasks")
          .insert(tasksToInsert)
          .select("id, title, assignee_id, deadline");
        if (error) throw new Error(`Failed to insert tasks: ${error.message}`);

        const assignmentNotifications = (insertedTasks || [])
          .filter((t: any) => t.assignee_id)
          .map((t: any) => ({
            employee_id: Number(t.assignee_id),
            company_id: parsedCompanyId,
            type: "task_assigned",
            title: "New Operations Task Assigned",
            message: `"${t.title}"${t.deadline ? ` · Due ${t.deadline}` : ""}`,
            entity_type: "task",
            entity_id: t.id,
          }));

        if (assignmentNotifications.length > 0) {
          await supabase.from("notifications").insert(assignmentNotifications);
        }
      }

      if (tasksToDelete.length > 0) {
        const { error } = await supabase
          .from("project_tasks")
          .delete()
          .in("id", tasksToDelete);
        if (error) throw new Error(`Failed to delete tasks: ${error.message}`);
      }

      for (const tu of tasksToUpdate) {
        const normalizedStatus = normalizeTaskStatus(
          tu.status,
          !!tu.is_completed
        );
        const { error } = await supabase
          .from("project_tasks")
          .update({
            company_id: parsedCompanyId,
            bucket: tu.bucket || "operations",
            title: tu.title,
            assignee_id: tu.assignee_id ? Number(tu.assignee_id) : null,
            is_completed: normalizedStatus === "approved",
            deadline: tu.deadline || null,
            status: normalizedStatus,
          })
          .eq("id", tu.id);
        if (error) throw new Error(`Failed to update task: ${error.message}`);
      }

      await fetchAllData();

      const freshStore = useDataStore.getState();
      const finalTasks = sortTasksConsistent(
        freshStore.tasks.filter(
          (t: any) => t.project_id?.toString() === savedProjectId?.toString()
        )
      );
      const freshProject = freshStore.projects.find(
        (p: any) => p.id?.toString() === savedProjectId?.toString()
      );
      if (freshProject) setSelectedProject(freshProject);

      setPendingTasks(finalTasks);
      setShowDiscardPrompt(false);
      setInitialSnapshot(
        JSON.stringify({
          formData,
          taskSnapshot: buildTaskSnapshot(finalTasks),
          customerType,
          newCustomer,
        })
      );

      if (modalTab === "details" || modalTab === "tasks") {
        executeClose();
      } else {
        setCustomAlert({
          title: "Success",
          message: "Project updated successfully.",
          type: "success",
        });
      }
    } catch (error: any) {
      setCustomAlert({
        title: "Error",
        message: error.message,
        type: "error",
      });
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleGenerateInvoice = async () => {
    if (!selectedProject || !showFinance) return;
    if (formData.expected_amount <= 0)
      return setCustomAlert({
        title: "Invalid Amount",
        message:
          "Expected Value must be greater than 0 to generate an invoice.",
        type: "error",
      });
    setIsSaving(true);
    try {
      const { data: existingInvoices, error: checkError } = await supabase
        .from("invoices")
        .select("id")
        .eq("project_id", selectedProject.id);
      if (checkError) throw checkError;
      if (existingInvoices && existingInvoices.length > 0)
        return setCustomAlert({
          title: "Duplicate Invoice",
          message: "An invoice has already been generated for this project.",
          type: "error",
        });
      const invPayload = {
        company_id: selectedProject.company_id,
        customer_id: selectedProject.customer_id,
        project_id: selectedProject.id,
        invoice_number: `INV-${Math.floor(10000 + Math.random() * 90000)}`,
        issue_date: today,
        due_date: selectedProject.due_date || today,
        subtotal: formData.expected_amount,
        total_amount: formData.expected_amount,
        status: "Pending",
      };
      const { data: invData, error: invError } = await supabase
        .from("invoices")
        .insert([invPayload])
        .select()
        .single();
      if (invError) throw new Error(invError.message);
      if (invData) {
        const { error: itemError } = await supabase
          .from("invoice_items")
          .insert([
            {
              invoice_id: invData.id,
              description: `Project Milestone: ${selectedProject.name}`,
              quantity: 1,
              rate: formData.expected_amount,
              total: formData.expected_amount,
            },
          ]);
        if (itemError) throw new Error(itemError.message);
      }
      await fetchAllData();
      setCustomAlert({
        title: "Invoice Generated",
        message: "Invoice generated successfully.",
        type: "success",
      });
      if (projectTab === "pending_billing" && pendingBillingProjects.length <= 1)
        setProjectTab("all");
    } catch (error: any) {
      setCustomAlert({
        title: "Error",
        message: error.message,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAllocations = async () => {
    if (!selectedProject || !showFinance) return;
    setIsSaving(true);
    try {
      for (const empId of Object.keys(allocationsForm)) {
        const alloc = allocationsForm[parseInt(empId, 10)];
        const existing = projectAllocations.find(
          (pa: any) =>
            pa.project_id?.toString() === selectedProject.id?.toString() &&
            pa.employee_id?.toString() === empId.toString()
        );
        if (existing) {
          const { error } = await supabase
            .from("project_allocations")
            .update({
              allocated_amount: alloc.allocated,
              incentive_amount: alloc.incentive,
            })
            .eq("id", existing.id);
          if (error) throw new Error(error.message);
        } else {
          const { error } = await supabase.from("project_allocations").insert([
            {
              project_id: selectedProject.id,
              employee_id: parseInt(empId, 10),
              allocated_amount: alloc.allocated,
              incentive_amount: alloc.incentive,
            },
          ]);
          if (error) throw new Error(error.message);
        }
      }
      setCustomAlert({
        title: "Allocations Saved",
        message: "Team allocations have been successfully updated.",
        type: "success",
      });
      await fetchAllData();
    } catch (error: any) {
      setCustomAlert({
        title: "Error",
        message: error.message,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRecordProjectPayment = async () => {
    if (!showFinance) return;
    if (!paymentForm.employee_id || paymentForm.amount <= 0)
      return setCustomAlert({
        title: "Invalid Input",
        message: "Select an employee and enter an amount greater than 0.",
        type: "error",
      });
    setIsSaving(true);
    try {
      const { error } = await supabase.from("salary_payments").insert([
        {
          employee_id: parseInt(paymentForm.employee_id, 10),
          company_id: selectedProject.company_id,
          project_id: selectedProject.id,
          amount: paymentForm.amount,
          payment_type: paymentForm.payment_type,
          payment_date: today,
          payment_month: today.substring(0, 7),
          notes: paymentForm.notes,
        },
      ]);
      if (error) throw new Error(error.message);
      setPaymentForm({
        employee_id: "",
        amount: 0,
        payment_type: "Advance",
        notes: "",
      });
      setExpandedFinanceEmpId(parseInt(paymentForm.employee_id, 10));
      await fetchAllData();
    } catch (error: any) {
      setCustomAlert({
        title: "Error",
        message: error.message,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddExpense = async () => {
    if (!selectedProject || !showFinance) return;
    if (!newExpense.description.trim() || newExpense.amount <= 0)
      return setCustomAlert({
        title: "Invalid Input",
        message: "Description and amount are required.",
        type: "error",
      });
    setIsSaving(true);
    try {
      const { data, error } = await supabase
        .from("expenses")
        .insert([
          {
            company_id: selectedProject.company_id,
            project_id: selectedProject.id,
            category: newExpense.category,
            description: newExpense.description,
            amount: newExpense.amount,
            created_by: employeeId,
            expense_date: today,
            status: "Completed",
          },
        ])
        .select()
        .single();
      if (error) throw new Error(error.message);
      setProjectExpenses([data, ...projectExpenses]);
      setNewExpense({
        category: "Software & Tools",
        description: "",
        amount: 0,
      });
    } catch (err: any) {
      setCustomAlert({
        title: "Error",
        message: err.message,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteExpense = async (expenseId: number) => {
    if (!isAdmin) return;
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("expenses")
        .delete()
        .eq("id", expenseId);
      if (error) throw error;
      setProjectExpenses(projectExpenses.filter((e) => e.id !== expenseId));
    } catch (err: any) {
      setCustomAlert({
        title: "Error",
        message: err.message,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProjectPayment = (paymentId: number) => {
    if (!isAdmin) return;
    setConfirmAction({
      title: "Remove Payment",
      message:
        "Are you sure you want to remove this payment record? This action cannot be undone.",
      action: async () => {
        setIsSaving(true);
        try {
          const { error } = await supabase
            .from("salary_payments")
            .delete()
            .eq("id", paymentId);
          if (error) throw new Error(error.message);
          await fetchAllData();
        } catch (error: any) {
          setCustomAlert({
            title: "Error",
            message: error.message,
            type: "error",
          });
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const handleUpdateProjectPayment = async (
    paymentId: number,
    _empId: number
  ) => {
    if (!showFinance || editPaymentForm.amount <= 0) return;
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("salary_payments")
        .update({
          amount: editPaymentForm.amount,
          payment_type: editPaymentForm.payment_type,
        })
        .eq("id", paymentId);
      if (error) throw new Error(error.message);
      setEditingPaymentId(null);
      await fetchAllData();
    } catch (error: any) {
      setCustomAlert({
        title: "Error",
        message: error.message,
        type: "error",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveMyReport = async () => {
    if (!selectedProject || !myReportText.trim()) return;
    setIsSaving(true);
    try {
      const existingReport = reports.find(
        (r: any) =>
          r.project_id?.toString() === selectedProject.id?.toString() &&
          r.employee_id?.toString() === employeeId?.toString()
      );
      const newEntry = {
        id: crypto.randomUUID(),
        type: "note",
        text: myReportText.trim(),
        timestamp: new Date().toISOString(),
      };
      const currentEntries = Array.isArray(existingReport?.entries)
        ? existingReport.entries
        : [];
      const updatedEntries = [...currentEntries, newEntry];

      if (existingReport) {
        const { error } = await supabase
          .from("project_reports")
          .update({ entries: updatedEntries })
          .eq("id", existingReport.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await supabase.from("project_reports").insert([
          {
            project_id: selectedProject.id,
            employee_id: employeeId,
            entries: updatedEntries,
          },
        ]);
        if (error) throw new Error(error.message);
      }

      setMyReportText("");
      await fetchAllData();
    } catch (e: any) {
      setCustomAlert({ title: "Error", message: e.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditUserEntry = async (entryId: string) => {
    if (!selectedProject || !editingEntryText.trim()) return;
    setIsSaving(true);
    try {
      const existingReport = reports.find(
        (r: any) =>
          r.project_id?.toString() === selectedProject.id?.toString() &&
          r.employee_id?.toString() === employeeId?.toString()
      );
      if (!existingReport) return;
      const currentEntries = Array.isArray(existingReport?.entries)
        ? existingReport.entries
        : [];
      const updatedEntries = currentEntries.map((e: any) =>
        e.id === entryId ? { ...e, text: editingEntryText.trim() } : e
      );
      const { error } = await supabase
        .from("project_reports")
        .update({ entries: updatedEntries })
        .eq("id", existingReport.id);
      if (error) throw new Error(error.message);
      setEditingEntryId(null);
      setEditingEntryText("");
      await fetchAllData();
    } catch (e: any) {
      setCustomAlert({ title: "Error", message: e.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteEntry = (empId: number, entryId: string) => {
    setConfirmAction({
      title: "Delete Log",
      message: "Are you sure you want to delete this log entry?",
      action: async () => {
        setIsSaving(true);
        try {
          const existingReport = reports.find(
            (r: any) =>
              r.project_id?.toString() === selectedProject.id?.toString() &&
              r.employee_id?.toString() === empId?.toString()
          );
          if (!existingReport) return;
          const currentEntries = Array.isArray(existingReport?.entries)
            ? existingReport.entries
            : [];
          const updatedEntries = currentEntries.filter(
            (e: any) => e.id !== entryId
          );
          const { error } = await supabase
            .from("project_reports")
            .update({ entries: updatedEntries })
            .eq("id", existingReport.id);
          if (error) throw new Error(error.message);
          await fetchAllData();
        } catch (e: any) {
          setCustomAlert({
            title: "Error",
            message: e.message,
            type: "error",
          });
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const handleAdminReact = async (
    empId: number,
    entryId: string,
    status: string,
    customText: string = ""
  ) => {
    setIsSaving(true);
    try {
      const existingReport = reports.find(
        (r: any) =>
          r.project_id?.toString() === selectedProject.id?.toString() &&
          r.employee_id?.toString() === empId?.toString()
      );
      if (!existingReport) return;
      const currentEntries = Array.isArray(existingReport?.entries)
        ? existingReport.entries
        : [];
      const updatedEntries = currentEntries.map((e: any) => {
        if (e.id === entryId) {
          return {
            ...e,
            reaction: {
              status,
              text: customText.trim(),
              timestamp: new Date().toISOString(),
            },
          };
        }
        return e;
      });
      const { error } = await supabase
        .from("project_reports")
        .update({ entries: updatedEntries })
        .eq("id", existingReport.id);
      if (error) throw new Error(error.message);
      setReactionFormId(null);
      setReactionText("");
      await fetchAllData();
    } catch (e: any) {
      setCustomAlert({ title: "Error", message: e.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteReaction = (empId: number, entryId: string) => {
    setConfirmAction({
      title: "Remove Feedback",
      message: "Are you sure you want to remove this feedback?",
      action: async () => {
        setIsSaving(true);
        try {
          const existingReport = reports.find(
            (r: any) =>
              r.project_id?.toString() === selectedProject.id?.toString() &&
              r.employee_id?.toString() === empId?.toString()
          );
          if (!existingReport) return;
          const currentEntries = Array.isArray(existingReport?.entries)
            ? existingReport.entries
            : [];
          const updatedEntries = currentEntries.map((e: any) => {
            if (e.id === entryId) {
              const { reaction, ...rest } = e;
              return rest;
            }
            return e;
          });
          const { error } = await supabase
            .from("project_reports")
            .update({ entries: updatedEntries })
            .eq("id", existingReport.id);
          if (error) throw new Error(error.message);
          await fetchAllData();
        } catch (e: any) {
          setCustomAlert({
            title: "Error",
            message: e.message,
            type: "error",
          });
        } finally {
          setIsSaving(false);
        }
      },
    });
  };

  const handleDeleteProject = () => {
    if (!isAdmin || !selectedProject) return;
    setConfirmAction({
      title: "Delete Project",
      message: `Are you sure you want to delete "${selectedProject.name}"? This action cannot be undone.`,
      action: async () => {
        setIsSaving(true);
        const { error } = await supabase
          .from("projects")
          .delete()
          .eq("id", selectedProject.id);
        if (error)
          setCustomAlert({
            title: "Error",
            message: error.message,
            type: "error",
          });
        await fetchAllData();
        executeClose();
        setIsSaving(false);
      },
    });
  };

  const handleAddTask = () => {
    if (!newTaskTitle.trim() || newTaskAssignee === "") return;
    if (
      newTaskDeadline &&
      formData.due_date &&
      new Date(newTaskDeadline) > new Date(formData.due_date)
    ) {
      return setCustomAlert({
        title: "Invalid Deadline",
        message: `Task deadline cannot exceed the project's main due date (${formData.due_date}).`,
        type: "error",
      });
    }
    setPendingTasks((prev) => [
      ...prev,
      {
        tempId: crypto.randomUUID(),
        title: newTaskTitle.trim(),
        assignee_id: Number(newTaskAssignee),
        is_completed: false,
        status: "todo",
        bucket: "operations",
        company_id: formData.company_id
          ? parseInt(formData.company_id, 10)
          : null,
        created_by: employeeId || null,
        deadline: newTaskDeadline || null,
      },
    ]);
    setNewTaskTitle("");
    setNewTaskAssignee("");
    setNewTaskDeadline("");
  };

  const handleDeleteTask = (task: any) => {
    setConfirmAction({
      title: "Delete Task",
      message: `Are you sure you want to remove "${task.title}"?`,
      action: () => {
        setPendingTasks((prev) =>
          prev.filter((t) =>
            t.id ? t.id !== task.id : t.tempId !== task.tempId
          )
        );
      },
    });
  };

  const handleSaveTaskEdit = (task: any) => {
    if (!editTaskForm.title.trim() || !editTaskForm.assignee_id)
      return setCustomAlert({
        title: "Missing Information",
        message: "Title and Assignee are required.",
        type: "error",
      });
    setPendingTasks((prev) =>
      prev.map((t) =>
        (t.id ? t.id === task.id : t.tempId === task.tempId)
          ? {
              ...t,
              title: editTaskForm.title.trim(),
              assignee_id: Number(editTaskForm.assignee_id),
              deadline: editTaskForm.deadline || null,
            }
          : t
      )
    );
    setEditingTaskKey(null);
  };

  const handleAdminToggleTask = (task: any) => {
    if (!canManageProjects) return;
    setPendingTasks((prev) =>
      prev.map((t) =>
        (t.id ? t.id === task.id : t.tempId === task.tempId)
          ? {
              ...t,
              is_completed: !t.is_completed,
              status: !t.is_completed ? "approved" : "todo",
            }
          : t
      )
    );
  };

  const handleEmployeeUploadComplete = async () => {
    if (!taskToUpload || !selectedProject) return;
    if (!uploadNote.trim())
      return setCustomAlert({
        title: "Missing Note",
        message:
          "Please provide a brief note detailing what you uploaded or updated.",
        type: "error",
      });

    setIsSaving(true);
    try {
      const proofLink =
        selectedProject?.drive_folder_url ||
        formData.resource_links?.[0]?.url ||
        null;

      if (taskToUpload.id !== "general") {
        const { error: taskError } = await supabase
          .from("project_tasks")
          .update({
            status: "pending_review",
            is_completed: false,
            proof_note: uploadNote.trim(),
            proof_link: proofLink,
          })
          .eq("id", taskToUpload.id);
        if (taskError) throw new Error(taskError.message);
      }

      const existingReport = reports.find(
        (r: any) =>
          r.project_id?.toString() === selectedProject.id?.toString() &&
          r.employee_id?.toString() === employeeId?.toString()
      );
      const newEntry = {
        id: crypto.randomUUID(),
        type: "upload",
        task_title: taskToUpload.title,
        text: uploadNote.trim(),
        timestamp: new Date().toISOString(),
      };
      const currentEntries = Array.isArray(existingReport?.entries)
        ? existingReport.entries
        : [];
      const updatedEntries = [...currentEntries, newEntry];

      if (existingReport) {
        const { error: reportError } = await supabase
          .from("project_reports")
          .update({ entries: updatedEntries })
          .eq("id", existingReport.id);
        if (reportError) throw new Error(reportError.message);
      } else {
        const { error: reportError } = await supabase
          .from("project_reports")
          .insert([
            {
              project_id: selectedProject.id,
              employee_id: employeeId,
              entries: updatedEntries,
            },
          ]);
        if (reportError) throw new Error(reportError.message);
      }

      if (taskToUpload.id !== "general") {
        setPendingTasks((prev) =>
          prev.map((t) =>
            t.id === taskToUpload.id
              ? {
                  ...t,
                  status: "pending_review",
                  is_completed: false,
                  proof_note: uploadNote.trim(),
                  proof_link: proofLink,
                }
              : t
          )
        );
      }

      await fetchAllData();
      setIsUploadModalOpen(false);
      setTaskToUpload(null);
      setUploadNote("");
    } catch (e: any) {
      setCustomAlert({ title: "Error", message: e.message, type: "error" });
    } finally {
      setIsSaving(false);
    }
  };

  const getAvatar = (id: number) =>
    employees.find((e: any) => e.id?.toString() === id?.toString());

  const displayTasks = selectedProject
    ? sortTasksConsistent(pendingTasks)
    : pendingTasks;

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "Planning":
        return "bg-slate-100 text-slate-700 border-slate-200";
      case "In Progress":
        return "bg-[#eff5ff] text-[#1d4ed8] border-[#dbeafe]";
      case "Review":
        return "bg-amber-50 text-amber-800 border-amber-200";
      case "Completed":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      default:
        return "bg-slate-50 text-slate-700 border-slate-200";
    }
  };

  const getDueDateStatus = (dateString: string) => {
    if (!dateString) return null;
    const due = new Date(dateString);
    const now = new Date(today);
    const diffTime = due.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0)
      return {
        label: "Overdue",
        style: "text-rose-700 bg-rose-50 border-rose-200",
        icon: AlertCircle,
        dot: "bg-rose-500",
      };
    if (diffDays === 0)
      return {
        label: "Due Today",
        style: "text-amber-800 bg-amber-50 border-amber-200",
        icon: Clock,
        dot: "bg-amber-500",
      };
    if (diffDays <= 7)
      return {
        label: `Due in ${diffDays}d`,
        style: "text-emerald-700 bg-emerald-50 border-emerald-200",
        icon: Clock,
        dot: "bg-emerald-500",
      };
    return {
      label: `Due in ${diffDays}d`,
      style: "text-slate-600 bg-slate-50 border-slate-200",
      icon: Calendar,
      dot: "bg-slate-400",
    };
  };

  const getReactionVisuals = (status: string) => {
    switch (status) {
      case "Approved":
        return {
          bg: "bg-emerald-50",
          text: "text-emerald-700",
          border: "border-emerald-200",
          icon: ThumbsUp,
        };
      case "Rejected":
        return {
          bg: "bg-rose-50",
          text: "text-rose-700",
          border: "border-rose-200",
          icon: ThumbsDown,
        };
      case "Reviewed":
        return {
          bg: "bg-[#eff5ff]",
          text: "text-[#1d4ed8]",
          border: "border-[#dbeafe]",
          icon: Eye,
        };
      default:
        return {
          bg: "bg-slate-50",
          text: "text-slate-700",
          border: "border-slate-200",
          icon: MessageCircle,
        };
    }
  };

  const userAllocation = selectedProject
    ? projectAllocations.find(
        (pa: any) =>
          pa.project_id?.toString() === selectedProject.id?.toString() &&
          pa.employee_id?.toString() === employeeId?.toString()
      )
    : null;
  const userProjectPayments = selectedProject
    ? salaryPayments.filter(
        (sp: any) =>
          sp.project_id?.toString() === selectedProject.id?.toString() &&
          sp.employee_id?.toString() === employeeId?.toString()
      )
    : [];
  const userTotalEarned = userProjectPayments.reduce(
    (sum: number, p: any) => sum + parseFloat(p.amount),
    0
  );
  const userTotalAllocated =
    (userAllocation?.allocated_amount || 0) +
    (userAllocation?.incentive_amount || 0);
  const userBalanceDue = Math.max(0, userTotalAllocated - userTotalEarned);

  const totalOpEx = projectExpenses.reduce(
    (sum, e) => sum + Number(e.amount),
    0
  );
  const totalAllocations = Object.values(allocationsForm).reduce(
    (acc: any, val: any) =>
      acc + Number(val.allocated) + Number(val.incentive),
    0
  );
  const totalCosts = totalOpEx + totalAllocations;
  const grossMargin = formData.expected_amount - totalCosts;
  const marginPercent =
    formData.expected_amount > 0
      ? Math.round((grossMargin / formData.expected_amount) * 100)
      : 0;

  const hasAllocationChanges =
    selectedProject &&
    (Array.isArray(formData.assignee_ids) ? formData.assignee_ids : []).some(
      (empId) => {
        const formAlloc = allocationsForm[empId] || {
          allocated: 0,
          incentive: 0,
        };
        const originalAlloc = projectAllocations.find(
          (pa: any) =>
            pa.project_id?.toString() === selectedProject.id?.toString() &&
            pa.employee_id?.toString() === empId.toString()
        );
        return (
          Number(formAlloc.allocated) !==
            Number(originalAlloc?.allocated_amount || 0) ||
          Number(formAlloc.incentive) !==
            Number(originalAlloc?.incentive_amount || 0)
        );
      }
    );

  const allRelevantProjects = projects.filter((p: any) => {
    if (!p.name || p.is_archived) return false;
    if (isGlobalAdmin)
      return (
        filterCompanyId === "all" ||
        p.company_id?.toString() === filterCompanyId
      );
    const inScope = scopeCompanyIds.includes(Number(p.company_id));
    const isAssigned =
      canManageProjects ||
      (Array.isArray(p.assignee_ids) ? p.assignee_ids : []).includes(
        employeeId
      );
    return inScope && isAssigned;
  });

  const activeProjectsCount = allRelevantProjects.filter(
    (p: any) => p.status !== "Completed"
  ).length;
  const completedProjectsCount = allRelevantProjects.filter(
    (p: any) => p.status === "Completed"
  ).length;
  const overdueProjectsCount = allRelevantProjects.filter((p: any) => {
    if (p.status === "Completed" || !p.due_date) return false;
    return new Date(p.due_date).getTime() < new Date(today).getTime();
  }).length;
  const totalTasksCount = tasks.filter((t: any) =>
    allRelevantProjects.some(
      (p: any) => p.id?.toString() === t.project_id?.toString()
    )
  ).length;

  const activeScopeCompany = currentCompanyId
    ? companies.find((c: any) => c.id?.toString() === currentCompanyId)
    : filterCompanyId !== "all"
    ? companies.find((c: any) => c.id?.toString() === filterCompanyId)
    : null;
  const scopeEyebrow = activeScopeCompany?.name
    ? activeScopeCompany.name.toUpperCase()
    : isGlobalAdmin
    ? "ALL SUBSIDIARIES"
    : "PROJECTS WORKSPACE";

  if (isMarketing) {
    return (
      <div className="mx-auto my-12 max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:my-20 sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Projects Access Restricted
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Central Marketing accounts have access to Leads & Ad ROI only.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="relative z-0 mx-auto max-w-[1400px] space-y-4 pb-20 text-[#0f172a] animate-in fade-in duration-500 sm:space-y-6 sm:pb-10 print:m-0 print:p-0">
        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
          <div>
            <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb] sm:text-[11px]">
              {scopeEyebrow}
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0f172a] sm:mt-2.5 sm:text-[38px] sm:leading-none">
              Projects.
            </h1>
            <p className="mt-1 hidden text-sm font-medium text-slate-500 sm:block">
              Manage project assignments, timelines, deliverables, and budgets.
            </p>
          </div>
          {canManageProjects && (
            <button
              type="button"
              onClick={openNewProject}
              className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[#1f2f7a] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] sm:min-h-[42px] sm:w-auto"
            >
              <Plus className="h-4 w-4" /> New Project
            </button>
          )}
        </header>

        {/* Responsive 2x2 Mobile / 4-col Desktop KPI Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4 print:hidden">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:gap-4 sm:p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#dbeafe] bg-[#eff5ff] text-[#1f2f7a] sm:h-11 sm:w-11">
              <Layers className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold leading-none tabular-nums text-[#0f172a] sm:text-2xl">
                {activeProjectsCount}
              </p>
              <p className="mt-1 truncate text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-[11px]">
                Active
              </p>
            </div>
          </div>

          <div
            className={`flex items-center gap-3 rounded-2xl border p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:gap-4 sm:p-5 ${
              overdueProjectsCount > 0
                ? "border-rose-200 bg-rose-50/40"
                : "border-slate-200/90 bg-white"
            }`}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 sm:h-11 sm:w-11">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold leading-none tabular-nums text-[#0f172a] sm:text-2xl">
                {overdueProjectsCount}
              </p>
              <p className="mt-1 truncate text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-[11px]">
                Overdue
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:gap-4 sm:p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#dbeafe] bg-[#eff5ff] text-[#2563eb] sm:h-11 sm:w-11">
              <ListTodo className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold leading-none tabular-nums text-[#0f172a] sm:text-2xl">
                {totalTasksCount}
              </p>
              <p className="mt-1 truncate text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-[11px]">
                Tasks
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:gap-4 sm:p-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600 sm:h-11 sm:w-11">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-bold leading-none tabular-nums text-[#0f172a] sm:text-2xl">
                {completedProjectsCount}
              </p>
              <p className="mt-1 truncate text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-[11px]">
                Completed
              </p>
            </div>
          </div>
        </div>

        {/* Workflow Tabs */}
        <div
          className={`flex gap-6 overflow-x-auto border-b border-slate-200 ${hideScrollbar} print:hidden`}
        >
          <button
            type="button"
            onClick={() => {
              setProjectTab("all");
              setCurrentPage(1);
            }}
            className={`relative inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap pb-3 text-sm font-bold transition ${
              projectTab === "all"
                ? "text-[#142352]"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <span>All Workflows</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                projectTab === "all"
                  ? "bg-[#eff5ff] text-[#1d4ed8]"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {allRelevantProjects.length}
            </span>
            {projectTab === "all" && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#1f2f7a]"
              />
            )}
          </button>

          {(isAdmin || (isHead && allowedFinanceCompanyIds.length > 0)) &&
            pendingBillingProjects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setProjectTab("pending_billing");
                  setCurrentPage(1);
                }}
                className={`relative inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap pb-3 text-sm font-bold transition ${
                  projectTab === "pending_billing"
                    ? "text-amber-800"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span>Awaiting Billing</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    projectTab === "pending_billing"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {pendingBillingProjects.length}
                </span>
                {projectTab === "pending_billing" && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-amber-500"
                  />
                )}
              </button>
            )}
        </div>

        {/* Compact Single-Row Mobile / Inline Desktop Search & Filters */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)] print:hidden">
          <div className="flex items-center gap-2">
            <div className="relative flex min-w-0 flex-1 items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                aria-label="Search projects"
                placeholder="Search project, client, or team..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="min-h-[42px] w-full rounded-xl bg-transparent pl-9 pr-9 text-base font-medium text-slate-900 placeholder:text-slate-400 outline-none sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery("");
                    setCurrentPage(1);
                  }}
                  className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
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
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden xs:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1f2f7a] px-1 text-[10px] font-bold text-white tabular-nums">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <div className="hidden items-center gap-2 lg:flex">
              <select
                aria-label="Sort projects"
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as any)}
                className={`${selectPillCls} !w-44`}
              >
                <option value="newest">Newest First</option>
                <option value="due_date_asc">Due Date (Earliest)</option>
                <option value="due_date_desc">Due Date (Latest)</option>
              </select>

              {isGlobalAdmin && (
                <select
                  aria-label="Filter by subsidiary"
                  value={filterCompanyId}
                  onChange={(e) => {
                    setFilterCompanyId(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={`${selectPillCls} !w-52`}
                >
                  <option value="all">All Subsidiaries</option>
                  {companies.map((c: any) => (
                    <option key={c.id} value={c.id.toString()}>
                      {c.name}
                      {c.status === "on_hold" ? " (On Hold)" : ""}
                    </option>
                  ))}
                </select>
              )}

              <select
                aria-label="Filter by status"
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setCurrentPage(1);
                }}
                className={`${selectPillCls} !w-40`}
              >
                <option value="All">All Statuses</option>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  title="Reset filters"
                  aria-label="Reset filters"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setLayoutView("grid")}
                title="Grid View"
                aria-label="Grid View"
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition-all ${
                  layoutView === "grid"
                    ? "bg-white text-[#1f2f7a] shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setLayoutView("list")}
                title="List View"
                aria-label="List View"
                className={`flex h-8 w-8 items-center justify-center rounded-lg transition-all ${
                  layoutView === "list"
                    ? "bg-white text-[#1f2f7a] shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
          </div>

          {showFiltersMobile && (
            <div className="mt-2 grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 sm:grid-cols-2 lg:hidden">
              <select
                aria-label="Sort projects"
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as any)}
                className={selectPillCls}
              >
                <option value="newest">Sort: Newest First</option>
                <option value="due_date_asc">Sort: Due Date (Earliest)</option>
                <option value="due_date_desc">Sort: Due Date (Latest)</option>
              </select>

              <select
                aria-label="Filter by status"
                value={filterStatus}
                onChange={(e) => {
                  setFilterStatus(e.target.value);
                  setCurrentPage(1);
                }}
                className={selectPillCls}
              >
                <option value="All">All Statuses</option>
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>

              {isGlobalAdmin && (
                <select
                  aria-label="Filter by subsidiary"
                  value={filterCompanyId}
                  onChange={(e) => {
                    setFilterCompanyId(e.target.value);
                    setCurrentPage(1);
                  }}
                  className={`${selectPillCls} sm:col-span-2`}
                >
                  <option value="all">All Subsidiaries</option>
                  {companies.map((c: any) => (
                    <option key={c.id} value={c.id.toString()}>
                      {c.name}
                      {c.status === "on_hold" ? " (On Hold)" : ""}
                    </option>
                  ))}
                </select>
              )}

              {hasFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 sm:col-span-2"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Clear filters
                </button>
              )}
            </div>
          )}
        </div>

        <ProjectList
          visibleProjects={visibleProjects}
          paginatedProjects={paginatedProjects}
          layoutView={layoutView}
          projectTab={projectTab}
          currentPage={currentPage}
          totalPages={totalPages}
          itemsPerPage={itemsPerPage}
          setCurrentPage={setCurrentPage}
          handleProjectClick={handleProjectClick}
          isGlobalAdmin={isGlobalAdmin}
          companies={companies}
          customers={customers}
          tasks={tasks}
          showFinance={
            isAdmin || (isHead && allowedFinanceCompanyIds.length > 0)
          }
          getAvatar={getAvatar}
          getStatusStyle={getStatusStyle}
          getDueDateStatus={getDueDateStatus}
          today={today}
        />

        {isPrintingPayslip && selectedProject && isUserView && (
          <div className="absolute inset-0 z-[100] hidden bg-white p-10 print:block">
            <div className="mb-10 border-b border-slate-200 pb-6 text-center">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                Project Payment Remittance
              </h1>
              <p className="mt-2 text-sm font-semibold uppercase tracking-widest text-slate-500">
                {selectedProject.name}
              </p>
            </div>

            <div className="mb-10 grid grid-cols-2 gap-10 text-sm">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Prepared For
                </p>
                <p className="text-lg font-bold text-slate-900">
                  {getAvatar(employeeId)?.name}
                </p>
                <p className="font-medium text-slate-600">
                  {getAvatar(employeeId)?.role}
                </p>
              </div>
              <div className="text-right">
                <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Date Issued
                </p>
                <p className="font-bold text-slate-900">
                  {new Date().toLocaleDateString()}
                </p>
              </div>
            </div>

            <div className="mb-10 overflow-hidden rounded-xl border border-slate-200">
              <div className="flex justify-between border-b border-slate-200 bg-slate-50 px-6 py-4 text-xs font-semibold uppercase tracking-widest text-slate-900">
                <span>Compensation Breakdown</span>
                <span>Amount</span>
              </div>
              <div className="flex justify-between border-b border-slate-200 px-6 py-5">
                <span className="font-medium text-slate-700">
                  Project Allocation
                </span>
                <span className="font-semibold">
                  ₹{(userAllocation?.allocated_amount || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 px-6 py-5">
                <span className="font-medium text-slate-700">
                  Performance Incentive
                </span>
                <span className="font-semibold text-slate-700">
                  + ₹{(userAllocation?.incentive_amount || 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between bg-slate-50 px-6 py-5">
                <span className="text-lg font-bold text-slate-900">
                  Total Earnings
                </span>
                <span className="text-lg font-bold text-slate-900">
                  ₹{userTotalAllocated.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="mb-10">
              <h3 className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">
                Payment History
              </h3>
              {userProjectPayments.length === 0 ? (
                <p className="text-sm italic text-slate-500">
                  No payments disbursed yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {userProjectPayments.map((p: any) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm"
                    >
                      <span className="text-slate-600">
                        {new Date(p.payment_date).toLocaleDateString()} -{" "}
                        {p.payment_type}
                      </span>
                      <span className="font-semibold text-slate-900">
                        ₹{parseFloat(p.amount).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-6">
              <div className="text-right">
                <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-slate-500">
                  Current Balance Due
                </p>
                <p className="text-2xl font-bold text-slate-900">
                  ₹{userBalanceDue.toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ROLE SELECT PORTAL */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {roleSelectProject && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setRoleSelectProject(null)}
                className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ scale: 0.96, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.96, y: 20 }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex w-full max-w-sm flex-col rounded-t-3xl border border-slate-200 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-7"
                >
                  <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
                  <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-[#dbeafe] bg-[#eff5ff] text-[#1f2f7a]">
                    <Layers className="h-6 w-6" />
                  </div>
                  <h3 className="mb-1.5 text-lg font-bold text-[#0f172a]">
                    Open Workspace As
                  </h3>
                  <p className="mb-6 text-sm font-medium text-slate-500">
                    You are assigned to tasks on{" "}
                    <strong className="text-[#0f172a]">
                      {roleSelectProject.name}
                    </strong>
                    . How would you like to view it?
                  </p>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        openProjectDetails(roleSelectProject, "admin")
                      }
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#1f2f7a] text-sm font-semibold text-white shadow-sm transition hover:bg-[#17245e]"
                    >
                      Manage Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openProjectDetails(roleSelectProject, "user")
                      }
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white text-sm font-semibold text-[#0f172a] transition hover:bg-slate-50"
                    >
                      My Tasks
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setRoleSelectProject(null)}
                    className="mt-4 min-h-[40px] w-full text-sm font-semibold text-slate-500 transition hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* MAIN PROJECT CREATION / MANAGEMENT MODAL */}
      <EditProjectDrawer
        isModalOpen={isModalOpen}
        isInstantOpen={isInstantOpen}
        isPrintingPayslip={isPrintingPayslip}
        handleCloseModal={handleCloseModal}
        selectedProject={selectedProject}
        isAdminView={isAdminView}
        isUserView={isUserView}
        formData={formData}
        modalTab={modalTab}
        setModalTab={setModalTab as any}
        showFinance={showFinance}
        handleDeleteProject={isAdmin ? handleDeleteProject : undefined}
        isSaving={isSaving}
        hasUnsavedChanges={hasUnsavedChanges}
        handleSaveProject={handleSaveProject}
        getStatusStyle={getStatusStyle}
      >
        {modalTab === "details" && (
          <DetailsTab
            isUserView={isUserView}
            isAdminView={isAdminView}
            isGlobalAdmin={isGlobalAdmin}
            formData={formData}
            setFormData={setFormData}
            customerType={customerType}
            setCustomerType={setCustomerType}
            customers={customers}
            availableCustomers={availableCustomers}
            newCustomer={newCustomer}
            setNewCustomer={setNewCustomer}
            companies={selectableCompanies}
            showFinance={showFinance}
            selectedProject={selectedProject}
            invoices={invoices}
            handleGenerateInvoice={handleGenerateInvoice}
            isSaving={isSaving}
            showDescription={showDescription}
            setShowDescription={setShowDescription}
            showResourceForm={showResourceForm}
            setShowResourceForm={setShowResourceForm}
            newResource={newResource}
            setNewResource={setNewResource}
            RESOURCE_TYPES={RESOURCE_TYPES}
            setCustomAlert={setCustomAlert}
          />
        )}

        {modalTab === "team" && (
          <TeamTab
            availableEmployees={availableEmployees}
            formData={formData}
            setFormData={setFormData}
          />
        )}

        {modalTab === "tasks" && (
          <TasksTab
            isAdminView={isAdminView}
            isUserView={isUserView}
            newTaskTitle={newTaskTitle}
            setNewTaskTitle={setNewTaskTitle}
            newTaskDeadline={newTaskDeadline}
            setNewTaskDeadline={setNewTaskDeadline}
            newTaskAssignee={newTaskAssignee}
            setNewTaskAssignee={setNewTaskAssignee}
            handleAddTask={handleAddTask}
            formData={formData}
            setCustomAlert={setCustomAlert}
            getAvatar={getAvatar}
            displayTasks={displayTasks}
            employeeId={employeeId}
            editingTaskKey={editingTaskKey}
            setEditingTaskKey={setEditingTaskKey}
            editTaskForm={editTaskForm}
            setEditTaskForm={setEditTaskForm}
            handleSaveTaskEdit={handleSaveTaskEdit}
            isSaving={isSaving}
            handleDeleteTask={handleDeleteTask}
            setPendingTasks={setPendingTasks}
            getDueDateStatus={getDueDateStatus}
          />
        )}

        {modalTab === "progress" && (
          <ProgressTab
            isAdminView={isAdminView}
            isUserView={isUserView}
            formData={formData}
            getStatusStyle={getStatusStyle}
            handleMilestoneToggle={handleMilestoneToggle}
            myReportText={myReportText}
            setMyReportText={setMyReportText}
            setCustomAlert={setCustomAlert}
            setTaskToUpload={setTaskToUpload}
            setIsUploadModalOpen={setIsUploadModalOpen}
            handleSaveMyReport={handleSaveMyReport}
            isSaving={isSaving}
            myEntries={myEntries}
            editingEntryId={editingEntryId}
            setEditingEntryId={setEditingEntryId}
            editingEntryText={editingEntryText}
            setEditingEntryText={setEditingEntryText}
            handleEditUserEntry={handleEditUserEntry}
            handleDeleteEntry={handleDeleteEntry}
            employeeId={employeeId}
            getReactionVisuals={getReactionVisuals}
            myReport={myReport}
            getAvatar={getAvatar}
            reports={reports}
            selectedProject={selectedProject}
            setTimelineModalEmpId={setTimelineModalEmpId}
          />
        )}

        {showFinance && modalTab === "opex" && (
          <OpexTab
            totalOpEx={totalOpEx}
            newExpense={newExpense}
            setNewExpense={setNewExpense}
            handleAddExpense={handleAddExpense}
            isSaving={isSaving}
            selectedProject={selectedProject}
            projectExpenses={projectExpenses}
            handleDeleteExpense={isAdmin ? handleDeleteExpense : undefined}
          />
        )}

        {showFinance && modalTab === "finance" && (
          <FinanceTab
            formData={formData}
            selectedProject={selectedProject}
            invoices={invoices}
            grossMargin={grossMargin}
            marginPercent={marginPercent}
            totalCosts={totalCosts}
            totalAllocations={totalAllocations}
            totalOpEx={totalOpEx}
            hasAllocationChanges={hasAllocationChanges}
            handleSaveAllocations={handleSaveAllocations}
            isSaving={isSaving}
            allocationsForm={allocationsForm}
            setAllocationsForm={setAllocationsForm}
            getAvatar={getAvatar}
            paymentForm={paymentForm}
            setPaymentForm={setPaymentForm}
            salaryPayments={salaryPayments}
            handleRecordProjectPayment={handleRecordProjectPayment}
            expandedFinanceEmpId={expandedFinanceEmpId}
            setExpandedFinanceEmpId={setExpandedFinanceEmpId}
            editingPaymentId={editingPaymentId}
            setEditingPaymentId={setEditingPaymentId}
            editPaymentForm={editPaymentForm}
            setEditPaymentForm={setEditPaymentForm}
            handleUpdateProjectPayment={handleUpdateProjectPayment}
            handleDeleteProjectPayment={
              isAdmin ? handleDeleteProjectPayment : undefined
            }
          />
        )}
      </EditProjectDrawer>

      {/* TIMELINE MODAL */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {timelineModalEmpId && isAdminView && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => {
                  setTimelineModalEmpId(null);
                  setReactionFormId(null);
                }}
                className="fixed inset-0 z-[10005] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ scale: 0.96, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.96, y: 20 }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-slate-50 shadow-2xl sm:max-h-[85vh] sm:rounded-3xl"
                >
                  <div className="bg-white pt-2.5 sm:hidden">
                    <div className="mx-auto h-1.5 w-10 rounded-full bg-slate-200" />
                  </div>
                  <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6 sm:py-5">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100 text-sm font-bold text-slate-600">
                        {getAvatar(timelineModalEmpId)?.profile_image_url ? (
                          <img
                            src={
                              getAvatar(timelineModalEmpId)?.profile_image_url
                            }
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          (getAvatar(timelineModalEmpId)?.name || "U")
                            .charAt(0)
                            .toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold leading-none text-[#0f172a] sm:text-lg">
                          {getAvatar(timelineModalEmpId)?.name ||
                            "Unknown User"}
                        </h3>
                        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Timeline & Updates
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label="Close timeline"
                      onClick={() => {
                        setTimelineModalEmpId(null);
                        setReactionFormId(null);
                      }}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 transition hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex-1 space-y-6 overflow-y-auto p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:space-y-8 sm:p-6">
                    <div>
                      <h4 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                        <ListTodo className="h-4 w-4 text-[#1f2f7a]" /> Assigned
                        Tasks
                      </h4>
                      {displayTasks.filter(
                        (t) =>
                          t.assignee_id?.toString() ===
                          timelineModalEmpId?.toString()
                      ).length === 0 ? (
                        <p className="text-sm italic text-slate-500">
                          No tasks assigned to this member.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {displayTasks
                            .filter(
                              (t) =>
                                t.assignee_id?.toString() ===
                                timelineModalEmpId?.toString()
                            )
                            .map((task, idx) => {
                              const taskKey = task.id || task.tempId || idx;
                              return (
                                <div
                                  key={taskKey}
                                  className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-slate-300 sm:p-4"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleAdminToggleTask(task)}
                                    className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border transition-colors ${
                                      task.is_completed
                                        ? "border-emerald-600 bg-emerald-600"
                                        : "border-slate-300 bg-white hover:border-slate-400"
                                    }`}
                                  >
                                    {task.is_completed && (
                                      <Check className="h-3.5 w-3.5 text-white" />
                                    )}
                                  </button>
                                  <span className="min-w-0 flex-1 break-words text-sm font-semibold text-[#0f172a]">
                                    {task.title}
                                  </span>
                                  {task.is_completed && (
                                    <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                                      Done
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      )}
                    </div>

                    <div>
                      <h4 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                        <MessageSquare className="h-4 w-4 text-[#1f2f7a]" />{" "}
                        Activity Log
                      </h4>

                      {adminTimelineEntries.filter(
                        (e: any) => e && typeof e === "object"
                      ).length > 0 ? (
                        <div className="space-y-5">
                          {adminTimelineEntries
                            .filter((e: any) => e && typeof e === "object")
                            .map((entry: any) => {
                              const hasReaction = !!entry?.reaction;
                              const visual = getReactionVisuals(
                                entry?.reaction?.status
                              );
                              const VisualIcon = visual.icon || MessageCircle;

                              return (
                                <div
                                  key={entry.id}
                                  className="group relative flex flex-col"
                                >
                                  <div className="relative z-10 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                                    {entry.type === "upload" && (
                                      <span className="mb-3 inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#dbeafe] bg-[#eff5ff] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8]">
                                        <FileText className="h-3.5 w-3.5 shrink-0" />
                                        <span className="truncate">
                                          Attached:{" "}
                                          {entry.task_title || "Unknown"}
                                        </span>
                                      </span>
                                    )}
                                    <p className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800">
                                      {entry.text || ""}
                                    </p>
                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                                      <span className="text-[11px] font-medium text-slate-500">
                                        {entry.timestamp
                                          ? new Date(
                                              entry.timestamp
                                            ).toLocaleString()
                                          : "Just now"}
                                      </span>
                                      {!hasReaction &&
                                        reactionFormId !== entry.id && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setReactionFormId(entry.id)
                                            }
                                            className="inline-flex min-h-[32px] items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#1f2f7a] transition hover:text-[#142352]"
                                          >
                                            <Plus className="h-3.5 w-3.5" /> Add
                                            Feedback
                                          </button>
                                        )}
                                    </div>
                                  </div>

                                  {hasReaction &&
                                    reactionFormId !== entry.id && (
                                      <div className="relative ml-5 mt-2 sm:ml-9">
                                        <CornerDownRight className="absolute -left-5 top-4 h-4 w-4 text-slate-300" />
                                        <div
                                          className={`rounded-xl border p-3.5 sm:p-4 ${
                                            visual.bg || "bg-slate-50"
                                          } ${
                                            visual.border || "border-slate-200"
                                          }`}
                                        >
                                          <div className="mb-1.5 flex items-center justify-between">
                                            <span
                                              className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${
                                                visual.text || "text-slate-900"
                                              }`}
                                            >
                                              <VisualIcon className="h-3.5 w-3.5" />{" "}
                                              {entry.reaction?.status}
                                            </span>
                                            <div className="flex gap-2">
                                              <button
                                                type="button"
                                                aria-label="Edit feedback"
                                                onClick={() =>
                                                  setReactionFormId(entry.id)
                                                }
                                                className={`p-1 opacity-100 transition-opacity hover:opacity-70 sm:opacity-0 sm:group-hover:opacity-100 ${
                                                  visual.text ||
                                                  "text-slate-700"
                                                }`}
                                              >
                                                <Edit2 className="h-3.5 w-3.5" />
                                              </button>
                                              <button
                                                type="button"
                                                aria-label="Delete feedback"
                                                onClick={() =>
                                                  handleDeleteReaction(
                                                    timelineModalEmpId,
                                                    entry.id
                                                  )
                                                }
                                                className="p-1 text-rose-600 opacity-100 transition-opacity hover:opacity-70 sm:opacity-0 sm:group-hover:opacity-100"
                                              >
                                                <Trash2 className="h-3.5 w-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                          {entry.reaction?.text && (
                                            <p
                                              className={`mt-1 text-sm ${
                                                visual.text || "text-slate-800"
                                              } opacity-90`}
                                            >
                                              {entry.reaction.text}
                                            </p>
                                          )}
                                        </div>
                                      </div>
                                    )}

                                  {reactionFormId === entry.id && (
                                    <div className="relative ml-5 mt-3 animate-in fade-in slide-in-from-top-2 sm:ml-9">
                                      <CornerDownRight className="absolute -left-5 top-4 h-4 w-4 text-slate-300" />
                                      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-lg sm:p-5">
                                        <div className="mb-3 flex items-center justify-between">
                                          <span className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
                                            Provide Feedback
                                          </span>
                                          <button
                                            type="button"
                                            aria-label="Cancel feedback"
                                            onClick={() =>
                                              setReactionFormId(null)
                                            }
                                            className="p-1 text-slate-400 hover:text-slate-600"
                                          >
                                            <X className="h-4 w-4" />
                                          </button>
                                        </div>
                                        <div className="mb-3 grid grid-cols-3 gap-2">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleAdminReact(
                                                timelineModalEmpId,
                                                entry.id,
                                                "Approved",
                                                reactionText
                                              )
                                            }
                                            disabled={isSaving}
                                            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-emerald-700 transition hover:bg-emerald-100"
                                          >
                                            <ThumbsUp className="h-3.5 w-3.5" />{" "}
                                            Approve
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleAdminReact(
                                                timelineModalEmpId,
                                                entry.id,
                                                "Rejected",
                                                reactionText
                                              )
                                            }
                                            disabled={isSaving}
                                            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                                          >
                                            <ThumbsDown className="h-3.5 w-3.5" />{" "}
                                            Reject
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              void handleAdminReact(
                                                timelineModalEmpId,
                                                entry.id,
                                                "Reviewed",
                                                reactionText
                                              )
                                            }
                                            disabled={isSaving}
                                            className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#dbeafe] bg-[#eff5ff] text-xs font-bold text-[#1d4ed8] transition hover:bg-blue-100"
                                          >
                                            <Eye className="h-3.5 w-3.5" /> Seen
                                          </button>
                                        </div>
                                        <textarea
                                          value={reactionText}
                                          onChange={(e) =>
                                            setReactionText(e.target.value)
                                          }
                                          placeholder="Optional detailed comment..."
                                          className="mb-3 h-20 w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-base outline-none focus:border-[#1f2f7a] sm:text-sm"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            void handleAdminReact(
                                              timelineModalEmpId,
                                              entry.id,
                                              "Comment",
                                              reactionText
                                            )
                                          }
                                          disabled={
                                            isSaving || !reactionText.trim()
                                          }
                                          className="min-h-[42px] w-full rounded-full bg-[#142352] text-sm font-semibold text-white transition hover:bg-[#0f172a] disabled:opacity-50"
                                        >
                                          Submit Note
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
                          <Clock className="mb-3 h-8 w-8 text-slate-300" />
                          <p className="text-sm font-medium text-slate-500">
                            No entries yet.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* UPLOAD MODAL */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isUploadModalOpen && taskToUpload && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsUploadModalOpen(false)}
                className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ scale: 0.96, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.96, y: 20 }}
                  onClick={(e) => e.stopPropagation()}
                  className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
                >
                  <div className="relative shrink-0 border-b border-blue-900 bg-[#142352] p-5 text-center sm:p-7">
                    <button
                      type="button"
                      aria-label="Close upload modal"
                      onClick={() => setIsUploadModalOpen(false)}
                      className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm">
                      <UploadCloud className="h-6 w-6 text-[#1f2f7a]" />
                    </div>
                    <h3 className="text-lg font-bold text-white">
                      Project Drive
                    </h3>
                    <p className="mt-1 truncate px-6 text-xs font-medium text-blue-100">
                      {taskToUpload.title}
                    </p>
                  </div>
                  <div className="flex-1 space-y-5 overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
                    <div className="space-y-5">
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#eff5ff] text-xs font-bold text-[#1f2f7a]">
                          1
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-bold text-[#0f172a]">
                            Upload to Secure Workspace
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-slate-500">
                            Open the project drive folder and upload your
                            deliverable files.
                          </p>
                          <a
                            href={
                              selectedProject?.drive_folder_url ||
                              formData.resource_links?.[0]?.url ||
                              "#"
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full text-xs font-bold transition ${
                              selectedProject?.drive_folder_url ||
                              formData.resource_links?.length > 0
                                ? "border border-[#dbeafe] bg-[#eff5ff] text-[#1f2f7a] hover:bg-blue-100"
                                : "cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400"
                            }`}
                          >
                            {selectedProject?.drive_folder_url ||
                            formData.resource_links?.length > 0 ? (
                              <>
                                <ExternalLink className="h-4 w-4" /> Open
                                Project Drive
                              </>
                            ) : (
                              "No Drive Link Provided"
                            )}
                          </a>
                        </div>
                      </div>
                      <div className="h-px w-full bg-slate-100" />
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#eff5ff] text-xs font-bold text-[#1f2f7a]">
                          2
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-bold text-[#0f172a]">
                            Add an Update Note{" "}
                            <span className="text-rose-500">*</span>
                          </p>
                          <p className="mb-3 mt-1 text-xs leading-relaxed text-slate-500">
                            Briefly describe the files you uploaded.
                          </p>
                          <textarea
                            value={uploadNote}
                            onChange={(e) => setUploadNote(e.target.value)}
                            placeholder="e.g., Uploaded the revised V2 floorplans in PDF format..."
                            className="h-24 w-full resize-none rounded-xl border border-slate-200 p-3 text-base outline-none focus:border-[#1f2f7a] sm:text-sm"
                          />
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleEmployeeUploadComplete()}
                      disabled={
                        isSaving ||
                        (!selectedProject?.drive_folder_url &&
                          formData.resource_links.length === 0)
                      }
                      className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#1f2f7a] text-sm font-semibold text-white shadow-sm transition hover:bg-[#17245e] disabled:opacity-50"
                    >
                      {isSaving ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : taskToUpload.id === "general" ? (
                        "Log Document Upload"
                      ) : (
                        "Submit for Review"
                      )}
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* CUSTOM ALERT MODAL */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {customAlert && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[10020] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ scale: 0.96, y: 12 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.96, y: 12 }}
                  className="relative flex w-full max-w-sm flex-col items-center rounded-t-3xl border border-slate-200 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center shadow-2xl sm:rounded-3xl sm:p-7"
                >
                  <div
                    className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border ${
                      customAlert.type === "error"
                        ? "border-rose-100 bg-rose-50 text-rose-600"
                        : customAlert.type === "success"
                        ? "border-emerald-100 bg-emerald-50 text-emerald-600"
                        : "border-[#dbeafe] bg-[#eff5ff] text-[#1f2f7a]"
                    }`}
                  >
                    {customAlert.type === "error" ? (
                      <AlertCircle className="h-6 w-6" />
                    ) : customAlert.type === "success" ? (
                      <CheckCircle2 className="h-6 w-6" />
                    ) : (
                      <Info className="h-6 w-6" />
                    )}
                  </div>
                  <h3 className="mb-1.5 text-lg font-bold text-[#0f172a]">
                    {customAlert.title}
                  </h3>
                  <p className="mb-6 text-sm font-medium leading-relaxed text-slate-500">
                    {customAlert.message}
                  </p>
                  <button
                    type="button"
                    onClick={() => setCustomAlert(null)}
                    className="min-h-[44px] w-full rounded-full bg-[#1f2f7a] text-sm font-semibold text-white shadow-sm transition hover:bg-[#17245e]"
                  >
                    OK
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* CONFIRM ACTION MODAL */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {confirmAction && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[10020] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ scale: 0.96, y: 12 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.96, y: 12 }}
                  className="relative flex w-full max-w-sm flex-col items-center rounded-t-3xl border border-slate-200 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center shadow-2xl sm:rounded-3xl sm:p-7"
                >
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50 text-rose-600">
                    <AlertCircle className="h-6 w-6" />
                  </div>
                  <h3 className="mb-1.5 text-lg font-bold text-[#0f172a]">
                    {confirmAction.title}
                  </h3>
                  <p className="mb-6 text-sm font-medium leading-relaxed text-slate-500">
                    {confirmAction.message}
                  </p>
                  <div className="flex w-full gap-2.5">
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="min-h-[44px] flex-1 rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        confirmAction.action();
                        setConfirmAction(null);
                      }}
                      className="min-h-[44px] flex-1 rounded-full bg-rose-600 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
                    >
                      Confirm
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* UNSAVED CHANGES DISCARD PROMPT */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {showDiscardPrompt && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[10010] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ scale: 0.96, y: 12 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.96, y: 12 }}
                  className="relative flex w-full max-w-sm flex-col items-center rounded-t-3xl border border-slate-200 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center shadow-2xl sm:rounded-3xl sm:p-7"
                >
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-100 bg-rose-50 text-rose-600">
                    <AlertCircle className="h-6 w-6" />
                  </div>
                  <h3 className="mb-1.5 text-lg font-bold text-[#0f172a]">
                    Unsaved Changes
                  </h3>
                  <p className="mb-6 text-sm font-medium leading-relaxed text-slate-500">
                    You have unsaved changes. Are you sure you want to discard
                    them and close?
                  </p>
                  <div className="flex w-full gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowDiscardPrompt(false)}
                      className="min-h-[44px] flex-1 rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={executeClose}
                      className="min-h-[44px] flex-1 rounded-full bg-rose-600 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
                    >
                      Discard
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* TASK REDIRECT PROMPT */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {taskRedirectPrompt && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[10010] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
              >
                <motion.div
                  initial={{ scale: 0.96, y: 12 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.96, y: 12 }}
                  className="relative flex w-full max-w-sm flex-col items-center rounded-t-3xl border border-slate-200 bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center shadow-2xl sm:rounded-3xl sm:p-7"
                >
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#dbeafe] bg-[#eff5ff] text-[#1f2f7a]">
                    <ListTodo className="h-6 w-6" />
                  </div>
                  <h3 className="mb-1.5 text-lg font-bold text-[#0f172a]">
                    Update via Timeline
                  </h3>
                  <p className="mb-6 text-sm font-medium leading-relaxed text-slate-500">
                    Task completion must be recorded directly in{" "}
                    <strong className="text-[#0f172a]">
                      {getAvatar(taskRedirectPrompt.assignee_id)?.name}
                    </strong>
                    's personal timeline to ensure accurate activity logging.
                  </p>
                  <div className="flex w-full gap-2.5">
                    <button
                      type="button"
                      onClick={() => setTaskRedirectPrompt(null)}
                      className="min-h-[44px] flex-1 rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModalTab("progress");
                        setTimelineModalEmpId(taskRedirectPrompt.assignee_id);
                        setTaskRedirectPrompt(null);
                      }}
                      className="min-h-[44px] flex-1 rounded-full bg-[#1f2f7a] text-sm font-semibold text-white shadow-sm transition hover:bg-[#17245e]"
                    >
                      Go To Timeline
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}