import { useState, useMemo, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Search,
  TrendingUp,
  Wallet,
  Building2,
  Plus,
  X,
  Receipt,
  FileText,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  Download,
  BarChart3,
  Calendar,
  Clock,
  Edit2,
  Trash2,
  PieChart,
  Activity,
  ExternalLink,
  Briefcase,
  Lock,
  SlidersHorizontal,
  RotateCcw,
} from "lucide-react";
import { getSubtreeCompanyIds, useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

const inputCls =
  "w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-base font-medium text-[#0f172a] outline-none transition sm:text-sm focus:border-[#1f2f7a] focus:ring-4 focus:ring-blue-900/10";
const selectPillCls =
  "min-h-[42px] sm:min-h-[40px] rounded-xl border border-slate-200/80 bg-[#f8fafc] px-3 py-2 text-sm font-semibold text-slate-700 outline-none transition hover:bg-slate-100/80 focus:border-[#1f2f7a] focus:bg-white cursor-pointer";
const btnPrimary =
  "inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full bg-[#1f2f7a] px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none";
const btnSecondary =
  "inline-flex min-h-[44px] sm:min-h-[42px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-50";
const hideScrollbar =
  "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN");

export default function FinancePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role, activeWorkspace, companyId } = useAuthStore();
  const {
    projects,
    invoices,
    salaryPayments,
    expenses,
    companies,
    employees,
    customers,
    fetchAllData,
    setTargetProjectId,
    setTargetInvoiceId,
  } = useDataStore();

  const isAdmin = role === "admin";
  const isHead = role === "head";

  const currentCompanyId = isAdmin ? activeWorkspace || "" : companyId;

  const headSubtreeIds = useMemo<number[]>(() => {
    if (!isHead || !currentCompanyId) return [];
    return getSubtreeCompanyIds(companies, Number(currentCompanyId));
  }, [isHead, currentCompanyId, companies]);

  const allowedFinanceCompanyIds = useMemo<number[]>(() => {
    if (isAdmin) return companies.map((c: any) => Number(c.id));
    if (!isHead) return [];
    return headSubtreeIds.filter((cid) => {
      const comp = companies.find((item: any) => Number(item.id) === cid);
      return comp && comp.allow_head_finance !== false;
    });
  }, [isAdmin, isHead, headSubtreeIds, companies]);

  const financeCompanies = useMemo(() => {
    if (isAdmin) {
      return activeWorkspace
        ? companies.filter(
            (c: any) => Number(c.id) === Number(activeWorkspace)
          )
        : companies;
    }
    return companies.filter((c: any) =>
      allowedFinanceCompanyIds.includes(Number(c.id))
    );
  }, [isAdmin, activeWorkspace, companies, allowedFinanceCompanyIds]);

  const expenseTargetCompanies = useMemo(() => {
    if (isAdmin) return companies;
    return companies.filter(
      (c: any) =>
        allowedFinanceCompanyIds.includes(Number(c.id)) &&
        c.status === "active"
    );
  }, [isAdmin, companies, allowedFinanceCompanyIds]);

  const canViewFinance =
    isAdmin || (isHead && allowedFinanceCompanyIds.length > 0);
  const canFilterByCompany =
    (isAdmin && !activeWorkspace) || (isHead && financeCompanies.length > 1);

  const defaultFinanceCompId = isAdmin
    ? currentCompanyId?.toString() || ""
    : allowedFinanceCompanyIds.includes(Number(currentCompanyId))
    ? currentCompanyId?.toString() || ""
    : allowedFinanceCompanyIds[0]?.toString() || "";

  const today = new Date().toISOString().split("T")[0];

  const [activeTab, setActiveTab] = useState<
    "active_projects" | "completed_projects" | "expenses"
  >("active_projects");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCompanyId, setFilterCompanyId] = useState<string>("all");
  const [expenseStatusFilter, setExpenseStatusFilter] = useState<string>("all");
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [selectedProjectDetails, setSelectedProjectDetails] =
    useState<any>(null);

  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [completingExpense, setCompletingExpense] = useState<any>(null);
  const [completionDate, setCompletionDate] = useState(today);

  const [reportConfig, setReportConfig] = useState({
    companyId:
      isAdmin && !activeWorkspace
        ? filterCompanyId
        : defaultFinanceCompId || "all",
    datePreset: "this_month",
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      .toISOString()
      .split("T")[0],
    endDate: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)
      .toISOString()
      .split("T")[0],
  });

  const [expenseForm, setExpenseForm] = useState({
    company_id: defaultFinanceCompId,
    project_id: "",
    category: "Software & Tools",
    description: "",
    amount: 0,
    expense_date: today,
    status: "Completed",
    due_date: "",
  });

  const getFilteredData = (dataArray: any[]) => {
    const allowedSet = new Set(allowedFinanceCompanyIds);
    return dataArray.filter((item) => {
      const cid = Number(item.company_id);
      if (isAdmin) {
        if (activeWorkspace) return cid === Number(activeWorkspace);
        if (filterCompanyId !== "all") return cid === Number(filterCompanyId);
        return true;
      }
      if (!allowedSet.has(cid)) return false;
      if (filterCompanyId !== "all") return cid === Number(filterCompanyId);
      return true;
    });
  };

  const globalInvoices = getFilteredData(invoices);
  const globalPayments = getFilteredData(salaryPayments);
  const globalExpenses = getFilteredData(expenses);
  const globalProjects = getFilteredData(projects);

  useLayoutEffect(() => {
    if (location.state?.openProject && globalProjects.length > 0) {
      const projToOpen = globalProjects.find(
        (p) => p.id === location.state.openProject
      );
      if (projToOpen) {
        setSelectedProjectDetails(projToOpen);
      }
      window.history.replaceState({}, document.title);
    }
  }, [location.state, globalProjects]);

  const reportStats = useMemo(() => {
    const allowedSet = new Set(allowedFinanceCompanyIds);

    let rInvoices = invoices.filter((i: any) =>
      isAdmin ? true : allowedSet.has(Number(i.company_id))
    );
    let rExpenses = expenses.filter((e: any) =>
      isAdmin ? true : allowedSet.has(Number(e.company_id))
    );
    let rPayments = salaryPayments.filter((p: any) =>
      isAdmin ? true : allowedSet.has(Number(p.company_id))
    );

    if (reportConfig.companyId !== "all") {
      rInvoices = rInvoices.filter(
        (i: any) => i.company_id?.toString() === reportConfig.companyId
      );
      rExpenses = rExpenses.filter(
        (e: any) => e.company_id?.toString() === reportConfig.companyId
      );
      rPayments = rPayments.filter(
        (p: any) => p.company_id?.toString() === reportConfig.companyId
      );
    }

    if (reportConfig.startDate) {
      const startMs = new Date(reportConfig.startDate).getTime();
      rInvoices = rInvoices.filter(
        (i: any) => i.issue_date && new Date(i.issue_date).getTime() >= startMs
      );
      rExpenses = rExpenses.filter(
        (e: any) =>
          e.expense_date && new Date(e.expense_date).getTime() >= startMs
      );
      rPayments = rPayments.filter(
        (p: any) =>
          p.payment_date && new Date(p.payment_date).getTime() >= startMs
      );
    }
    if (reportConfig.endDate) {
      const endMs = new Date(reportConfig.endDate).getTime();
      rInvoices = rInvoices.filter(
        (i: any) => i.issue_date && new Date(i.issue_date).getTime() <= endMs
      );
      rExpenses = rExpenses.filter(
        (e: any) =>
          e.expense_date && new Date(e.expense_date).getTime() <= endMs
      );
      rPayments = rPayments.filter(
        (p: any) =>
          p.payment_date && new Date(p.payment_date).getTime() <= endMs
      );
    }

    const inc = rInvoices.reduce(
      (acc: number, i: any) => acc + parseFloat(i.amount_paid || 0),
      0
    );
    const expOverhead = rExpenses.reduce(
      (acc: number, e: any) => acc + parseFloat(e.amount || 0),
      0
    );
    const expPayroll = rPayments.reduce(
      (acc: number, p: any) => acc + parseFloat(p.amount || 0),
      0
    );
    const exp = expOverhead + expPayroll;
    const prof = inc - exp;
    const margin = inc > 0 ? ((prof / inc) * 100).toFixed(1) : "0.0";

    const incList = rInvoices
      .filter((i: any) => parseFloat(i.amount_paid || 0) > 0)
      .map((i: any) => ({
        date: i.issue_date,
        ref: i.invoice_number,
        client:
          customers.find((c: any) => c.id === i.customer_id)?.name ||
          companies.find(
            (c: any) =>
              c.id ===
              projects.find((p: any) => p.id === i.project_id)
                ?.internal_company_id
          )?.name ||
          "Unknown",
        amount: parseFloat(i.amount_paid || 0),
      }))
      .sort(
        (a: any, b: any) =>
          new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime()
      );

    const expList = [
      ...rExpenses.map((e: any) => ({
        date: e.expense_date,
        cat: e.category || "Other",
        desc: e.description,
        amount: parseFloat(e.amount || 0),
      })),
      ...rPayments.map((p: any) => ({
        date: p.payment_date,
        cat: "Payroll",
        desc: `Salary/Payout to ${
          employees.find((emp: any) => emp.id === p.employee_id)?.name ||
          "Employee"
        }`,
        amount: parseFloat(p.amount || 0),
      })),
    ].sort(
      (a: any, b: any) =>
        new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime()
    );

    const categoryData: Record<string, number> = { Payroll: expPayroll };
    rExpenses.forEach((e: any) => {
      const cat = e.category || "Other";
      categoryData[cat] = (categoryData[cat] || 0) + parseFloat(e.amount || 0);
    });

    const sortedCategories = Object.keys(categoryData)
      .map((k) => ({ category: k, amount: categoryData[k] }))
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);

    const monthlyData: Record<string, { inc: number; exp: number }> = {};
    rInvoices.forEach((i: any) => {
      const m = i.issue_date ? i.issue_date.substring(0, 7) : "Unknown";
      if (!monthlyData[m]) monthlyData[m] = { inc: 0, exp: 0 };
      monthlyData[m].inc += parseFloat(i.amount_paid || 0);
    });
    rExpenses.forEach((e: any) => {
      const m = e.expense_date ? e.expense_date.substring(0, 7) : "Unknown";
      if (!monthlyData[m]) monthlyData[m] = { inc: 0, exp: 0 };
      monthlyData[m].exp += parseFloat(e.amount || 0);
    });
    rPayments.forEach((p: any) => {
      const m = p.payment_date ? p.payment_date.substring(0, 7) : "Unknown";
      if (!monthlyData[m]) monthlyData[m] = { inc: 0, exp: 0 };
      monthlyData[m].exp += parseFloat(p.amount || 0);
    });

    const chartData = Object.keys(monthlyData)
      .sort()
      .map((key) => ({
        month:
          key === "Unknown"
            ? "Unknown"
            : new Date(key + "-01").toLocaleDateString("en-US", {
                month: "short",
                year: "2-digit",
              }),
        ...monthlyData[key],
      }));

    const maxChartVal = Math.max(
      ...chartData.map((d) => Math.max(d.inc, d.exp)),
      1
    );

    return {
      inc,
      exp,
      prof,
      margin,
      chartData,
      maxChartVal,
      sortedCategories,
      incList,
      expList,
    };
  }, [
    reportConfig,
    isAdmin,
    allowedFinanceCompanyIds,
    invoices,
    expenses,
    salaryPayments,
    customers,
    companies,
    projects,
    employees,
  ]);

  if (!canViewFinance) {
    return (
      <div className="mx-auto my-12 max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:my-20 sm:p-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eff5ff] text-[#1f2f7a]">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-[#0f172a]">
          Financial Access Restricted
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          You do not have permission to view company invoices, expenses, or
          payroll ledgers. Contact a Global Admin if this access is needed.
        </p>
      </div>
    );
  }

  const totalMoneyIn = globalInvoices.reduce(
    (sum: number, inv: any) => sum + parseFloat(inv.amount_paid || 0),
    0
  );
  const totalEmployeePayouts = globalPayments.reduce(
    (sum: number, p: any) => sum + parseFloat(p.amount || 0),
    0
  );
  const totalOverhead = globalExpenses.reduce(
    (sum: number, e: any) => sum + parseFloat(e.amount || 0),
    0
  );
  const netProfit = totalMoneyIn - totalEmployeePayouts - totalOverhead;

  const activeScopeCompany =
    filterCompanyId !== "all"
      ? companies.find((c: any) => c.id?.toString() === filterCompanyId)
      : activeWorkspace
      ? companies.find((c: any) => c.id?.toString() === String(activeWorkspace))
      : null;

  const scopeEyebrow = activeScopeCompany?.name
    ? activeScopeCompany.name.toUpperCase()
    : isAdmin
    ? "ZAC HOLDINGS · FINANCE"
    : "AUTHORIZED FINANCE";

  const handleViewInvoice = (invoiceId: number) => {
    const currentProjectId = selectedProjectDetails?.id;
    setTargetInvoiceId(invoiceId);
    navigate("/invoices", {
      state: {
        showLoadingMask: true,
        returnTo: "/finance",
        keepOpen: currentProjectId,
      },
    });
  };

  const handleViewProjectWorkspace = (projectId: number) => {
    setTargetProjectId(projectId);
    navigate("/projects", {
      state: {
        showLoadingMask: true,
        returnTo: "/finance",
        keepOpen: projectId,
      },
    });
  };

  const handleOpenNewExpense = () => {
    setEditingExpenseId(null);
    const prefillComp =
      filterCompanyId !== "all" &&
      expenseTargetCompanies.some(
        (c: any) => c.id?.toString() === filterCompanyId
      )
        ? filterCompanyId
        : expenseTargetCompanies.some(
            (c: any) => c.id?.toString() === defaultFinanceCompId
          )
        ? defaultFinanceCompId
        : expenseTargetCompanies[0]?.id?.toString() || "";
    setExpenseForm({
      company_id: prefillComp,
      project_id: "",
      category: "Software & Tools",
      description: "",
      amount: 0,
      expense_date: today,
      status: "Completed",
      due_date: "",
    });
    setIsExpenseModalOpen(true);
  };

  const handleEditExpense = (exp: any) => {
    setEditingExpenseId(exp.id);
    setExpenseForm({
      company_id: exp.company_id?.toString() || defaultFinanceCompId,
      project_id: exp.project_id?.toString() || "",
      category: exp.category || "Other",
      description: exp.description || "",
      amount: exp.amount || 0,
      expense_date: exp.expense_date || today,
      status: exp.status || "Completed",
      due_date: exp.due_date || "",
    });
    setIsExpenseModalOpen(true);
  };

  const handleDeleteExpense = async (id: number) => {
    if (!isAdmin) return;
    if (
      !window.confirm(
        "Are you sure you want to delete this expense? This action cannot be undone."
      )
    ) {
      return;
    }
    setIsSaving(true);
    try {
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw error;
      await fetchAllData();
    } catch (error: any) {
      alert(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveExpense = async () => {
    if (
      !expenseForm.company_id ||
      expenseForm.amount <= 0 ||
      !expenseForm.description.trim()
    ) {
      return alert("Fill required fields.");
    }
    const targetCompId = parseInt(expenseForm.company_id, 10);
    if (!isAdmin && !allowedFinanceCompanyIds.includes(targetCompId)) {
      return alert("You do not have finance access for the selected company.");
    }
    setIsSaving(true);
    try {
      const payload = {
        company_id: targetCompId,
        project_id: expenseForm.project_id
          ? parseInt(expenseForm.project_id, 10)
          : null,
        category: expenseForm.category,
        description: expenseForm.description.trim(),
        amount: expenseForm.amount,
        expense_date: expenseForm.expense_date || today,
        status: expenseForm.status,
        due_date: expenseForm.due_date || null,
      };

      if (editingExpenseId) {
        const { error } = await supabase
          .from("expenses")
          .update(payload)
          .eq("id", editingExpenseId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("expenses").insert([payload]);
        if (error) throw error;
      }

      await fetchAllData();
      setIsExpenseModalOpen(false);
      setEditingExpenseId(null);
    } catch (error: any) {
      alert(`Error saving expense: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkCompleted = async () => {
    if (!completionDate || !completingExpense) {
      return alert("Completion date is required.");
    }
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("expenses")
        .update({
          status: "Completed",
          expense_date: completionDate,
        })
        .eq("id", completingExpense.id);

      if (error) throw error;
      await fetchAllData();
      setCompletingExpense(null);
    } catch (error: any) {
      alert(error.message);
    } finally {
      setIsSaving(false);
    }
  };

  const visibleProjects = globalProjects.filter((p: any) =>
    p.name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activeProjects = visibleProjects.filter(
    (p: any) => p.status !== "Completed" && !p.is_archived
  );
  const completedProjects = visibleProjects.filter(
    (p: any) => p.status === "Completed" || p.is_archived
  );

  let visibleExpenses = [...globalExpenses]
    .sort(
      (a: any, b: any) =>
        new Date(b.expense_date || 0).getTime() -
        new Date(a.expense_date || 0).getTime()
    )
    .filter(
      (e: any) =>
        e.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        e.category?.toLowerCase().includes(searchQuery.toLowerCase())
    );

  if (expenseStatusFilter !== "all") {
    visibleExpenses = visibleExpenses.filter(
      (e: any) => e.status?.toLowerCase() === expenseStatusFilter.toLowerCase()
    );
  }

  const activeFilterCount =
    Number(canFilterByCompany && filterCompanyId !== "all") +
    Number(activeTab === "expenses" && expenseStatusFilter !== "all");

  const getProjectClientInfo = (proj: any) => {
    if (proj.customer_id) {
      return {
        name:
          customers.find((c: any) => c.id === proj.customer_id)?.name ||
          "Unknown",
        type: "External Client",
      };
    }
    if (proj.internal_company_id) {
      return {
        name:
          companies.find((c: any) => c.id === proj.internal_company_id)?.name ||
          "Unknown",
        type: "Internal Subsidiary Transfer",
      };
    }
    return { name: "Unassigned", type: "No Client" };
  };

  const handleOpenReport = () => {
    setReportConfig((prev) => ({
      ...prev,
      companyId: canFilterByCompany
        ? filterCompanyId
        : defaultFinanceCompId || "all",
    }));
    setIsReportModalOpen(true);
  };

  const handlePresetChange = (preset: string) => {
    const d = new Date();
    let start = "";
    let end = "";

    if (preset === "this_month") {
      start = new Date(d.getFullYear(), d.getMonth(), 1)
        .toISOString()
        .split("T")[0];
      end = new Date(d.getFullYear(), d.getMonth() + 1, 0)
        .toISOString()
        .split("T")[0];
    } else if (preset === "last_month") {
      start = new Date(d.getFullYear(), d.getMonth() - 1, 1)
        .toISOString()
        .split("T")[0];
      end = new Date(d.getFullYear(), d.getMonth(), 0)
        .toISOString()
        .split("T")[0];
    } else if (preset === "ytd") {
      start = new Date(d.getFullYear(), 0, 1).toISOString().split("T")[0];
      end = d.toISOString().split("T")[0];
    } else if (preset === "all_time") {
      start = "";
      end = "";
    }

    setReportConfig({
      ...reportConfig,
      datePreset: preset,
      startDate: start,
      endDate: end,
    });
  };

  const masterAdmin = employees.find((e: any) => e.access_level === "admin");
  const parentCompanyDef = companies.find(
    (c: any) => c.business_type === "parent"
  );

  const parentLogoUrl =
    parentCompanyDef?.logo_url || masterAdmin?.profile_image_url;
  const parentName = parentCompanyDef?.name || "Zac Holdings";

  const selectedCompany =
    reportConfig.companyId !== "all"
      ? companies.find((c: any) => c.id.toString() === reportConfig.companyId)
      : null;
  const showSubjectEntity =
    selectedCompany && selectedCompany.name !== parentName;

  const lineChartIncPoints = reportStats.chartData
    .map((d, i) => {
      const x =
        reportStats.chartData.length > 1
          ? (i / (reportStats.chartData.length - 1)) * 100
          : 50;
      const y = 100 - (d.inc / (reportStats.maxChartVal || 1)) * 100;
      return `${x},${y}`;
    })
    .join(" ");

  const lineChartExpPoints = reportStats.chartData
    .map((d, i) => {
      const x =
        reportStats.chartData.length > 1
          ? (i / (reportStats.chartData.length - 1)) * 100
          : 50;
      const y = 100 - (d.exp / (reportStats.maxChartVal || 1)) * 100;
      return `${x},${y}`;
    })
    .join(" ");

  const renderProjectCard = (project: any) => {
    const pInvoices = globalInvoices.filter(
      (i: any) => i.project_id === project.id
    );
    const pPayments = globalPayments.filter(
      (p: any) => p.project_id === project.id
    );
    const pExpenses = globalExpenses.filter(
      (e: any) => e.project_id === project.id
    );

    const pMoneyIn = pInvoices.reduce(
      (sum: number, inv: any) => sum + parseFloat(inv.amount_paid || 0),
      0
    );
    const pMoneyOut =
      pPayments.reduce(
        (sum: number, p: any) => sum + parseFloat(p.amount || 0),
        0
      ) +
      pExpenses.reduce(
        (sum: number, e: any) => sum + parseFloat(e.amount || 0),
        0
      );
    const pProfit = pMoneyIn - pMoneyOut;
    const clientInfo = getProjectClientInfo(project);

    return (
      <article
        key={project.id}
        onClick={() => setSelectedProjectDetails(project)}
        className="group cursor-pointer rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:shadow-md sm:p-5"
      >
        <div className="mb-3.5 flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-1.5 print:hidden">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  project.status === "Completed" || project.is_archived
                    ? "bg-slate-400"
                    : "bg-emerald-500"
                }`}
              />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {project.status}
              </span>
              {project.is_archived && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-600">
                  Archived
                </span>
              )}
            </div>
            <h3 className="truncate text-base font-bold text-[#0f172a] transition-colors group-hover:text-[#1f2f7a]">
              {project.name}
            </h3>
            <p className="mt-1 truncate text-[11px] font-semibold text-slate-500">
              {companies.find((c: any) => c.id === project.company_id)?.name} ·{" "}
              {clientInfo.name}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              pProfit >= 0
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {pProfit >= 0 ? "Profit" : "Deficit"}
          </span>
        </div>

        <div className="grid grid-cols-3 divide-x divide-slate-100 tabular-nums">
          <div className="min-w-0 pr-2.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Income
            </p>
            <p className="mt-1 truncate text-sm font-bold text-[#0f172a] sm:text-base">
              {money(pMoneyIn)}
            </p>
          </div>
          <div className="min-w-0 px-2.5 sm:px-3.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Expenses
            </p>
            <p className="mt-1 truncate text-sm font-bold text-[#0f172a] sm:text-base">
              {money(pMoneyOut)}
            </p>
          </div>
          <div
            className={`min-w-0 pl-2.5 sm:pl-3.5 ${
              pProfit >= 0 ? "text-emerald-700" : "text-rose-700"
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-75">
              Profit
            </p>
            <p className="mt-1 truncate text-sm font-bold sm:text-base">
              {money(pProfit)}
            </p>
          </div>
        </div>
      </article>
    );
  };

  return (
    <>
      <div className="relative z-0 mx-auto max-w-[1400px] space-y-5 pb-20 text-[#0f172a] animate-in fade-in duration-500 sm:space-y-6 sm:pb-12 print:hidden">
        {/* Header */}
        <header className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-block rounded-full bg-[#eff5ff] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb] sm:text-[11px]">
              {scopeEyebrow}
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0f172a] sm:mt-2.5 sm:text-[38px] sm:leading-none">
              Finance.
            </h1>
            <p className="mt-1 hidden text-sm font-medium text-slate-500 sm:block">
              Track project income, team payroll, operational expenses, and P&amp;L.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenReport}
              className={`${btnPrimary} w-full sm:w-auto`}
            >
              <BarChart3 className="h-4 w-4" /> Financial Report
            </button>
            {canFilterByCompany && (
              <select
                aria-label="Filter finance by subsidiary"
                value={filterCompanyId}
                onChange={(e) => setFilterCompanyId(e.target.value)}
                className={`${selectPillCls} hidden lg:block lg:w-60 !bg-white`}
              >
                <option value="all">
                  {isAdmin
                    ? "Global (All Subsidiaries)"
                    : "All Authorized Divisions"}
                </option>
                {financeCompanies.map((c: any) => (
                  <option key={c.id} value={c.id.toString()}>
                    {c.name}
                    {c.status === "on_hold" ? " (On Hold)" : ""}
                  </option>
                ))}
              </select>
            )}
          </div>
        </header>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50">
              <TrendingUp className="h-5 w-5 text-emerald-700" />
            </div>
            <p className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:text-[11px]">
              Total Income
            </p>
            <p className="mt-1 truncate text-xl font-bold tabular-nums text-[#0f172a] sm:text-2xl">
              {money(totalMoneyIn)}
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#dbeafe] bg-[#eff5ff]">
              <Wallet className="h-5 w-5 text-[#1f2f7a]" />
            </div>
            <p className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:text-[11px]">
              Total Payroll
            </p>
            <p className="mt-1 truncate text-xl font-bold tabular-nums text-[#0f172a] sm:text-2xl">
              {money(totalEmployeePayouts)}
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-[#f8fafc]">
              <Receipt className="h-5 w-5 text-slate-600" />
            </div>
            <p className="truncate text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:text-[11px]">
              Operational OpEx
            </p>
            <p className="mt-1 truncate text-xl font-bold tabular-nums text-[#0f172a] sm:text-2xl">
              {money(totalOverhead)}
            </p>
          </div>

          <div
            className={`flex flex-col justify-between rounded-2xl border p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5 ${
              netProfit >= 0
                ? "border-[#142352] bg-[#142352]"
                : "border-rose-200 bg-rose-50"
            }`}
          >
            <div
              className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${
                netProfit >= 0 ? "bg-white/10" : "bg-rose-100"
              }`}
            >
              <Building2
                className={`h-5 w-5 ${
                  netProfit >= 0 ? "text-white" : "text-rose-700"
                }`}
              />
            </div>
            <p
              className={`truncate text-[10px] font-bold uppercase tracking-wider sm:text-[11px] ${
                netProfit >= 0 ? "text-blue-200" : "text-rose-700"
              }`}
            >
              Net Profit
            </p>
            <p
              className={`mt-1 truncate text-xl font-bold tabular-nums sm:text-2xl ${
                netProfit >= 0 ? "text-white" : "text-rose-800"
              }`}
            >
              {money(netProfit)}
            </p>
          </div>
        </div>

        {/* Underline Tabs */}
        <div
          className={`flex gap-6 overflow-x-auto border-b border-slate-200 ${hideScrollbar}`}
        >
          {(
            [
              {
                id: "active_projects",
                label: "Active Projects",
                count: activeProjects.length,
              },
              {
                id: "completed_projects",
                label: "Completed & Archived",
                count: completedProjects.length,
              },
              {
                id: "expenses",
                label: "Operational Expenses",
                count: globalExpenses.length,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap pb-3 text-sm font-bold transition ${
                  active
                    ? "text-[#142352]"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    active
                      ? "bg-[#eff5ff] text-[#1d4ed8]"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {tab.count}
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

        {/* Search & Mobile Filter Bar */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-2">
            <div className="relative flex min-w-0 flex-1 items-center">
              <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                aria-label="Search finance records"
                placeholder={
                  activeTab === "expenses"
                    ? "Search expenses by description or category..."
                    : "Search projects..."
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-[42px] w-full rounded-xl bg-transparent pl-9 pr-9 text-base font-medium text-[#0f172a] placeholder:text-slate-400 outline-none sm:text-sm"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {(canFilterByCompany || activeTab === "expenses") && (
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
                <span>Filters</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#1f2f7a] px-1 text-[10px] font-bold text-white tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {showFiltersMobile && (canFilterByCompany || activeTab === "expenses") && (
            <div className="mt-2 grid grid-cols-1 gap-2 border-t border-slate-100 pt-2.5 sm:grid-cols-2 lg:hidden">
              {canFilterByCompany && (
                <select
                  aria-label="Filter by subsidiary"
                  value={filterCompanyId}
                  onChange={(e) => setFilterCompanyId(e.target.value)}
                  className={selectPillCls}
                >
                  <option value="all">
                    {isAdmin ? "All Subsidiaries" : "All Divisions"}
                  </option>
                  {financeCompanies.map((c: any) => (
                    <option key={c.id} value={c.id.toString()}>
                      {c.name}
                      {c.status === "on_hold" ? " (On Hold)" : ""}
                    </option>
                  ))}
                </select>
              )}

              {activeTab === "expenses" && (
                <select
                  aria-label="Filter expenses by status"
                  value={expenseStatusFilter}
                  onChange={(e) => setExpenseStatusFilter(e.target.value)}
                  className={selectPillCls}
                >
                  <option value="all">All Statuses</option>
                  <option value="completed">Completed</option>
                  <option value="pending">Pending</option>
                  <option value="due">Due</option>
                </select>
              )}

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterCompanyId("all");
                    setExpenseStatusFilter("all");
                  }}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 sm:col-span-2"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset filters
                </button>
              )}
            </div>
          )}
        </div>

        {/* Active Projects */}
        {activeTab === "active_projects" && (
          <div className="space-y-4">
            {activeProjects.length === 0 ? (
              <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white text-slate-500">
                <p className="text-xs font-bold uppercase tracking-wider">
                  No Active Projects Found
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {activeProjects.map((project: any) =>
                  renderProjectCard(project)
                )}
              </div>
            )}
          </div>
        )}

        {/* Completed & Archived Projects */}
        {activeTab === "completed_projects" && (
          <div className="space-y-4">
            {completedProjects.length === 0 ? (
              <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white text-slate-500">
                <p className="text-xs font-bold uppercase tracking-wider">
                  No Completed or Archived Projects Found
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {completedProjects.map((project: any) =>
                  renderProjectCard(project)
                )}
              </div>
            )}
          </div>
        )}

        {/* Operational Expenses */}
        {activeTab === "expenses" && (
          <div className="space-y-4">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="hidden items-center gap-2.5 lg:flex">
                <select
                  aria-label="Filter expenses by status"
                  value={expenseStatusFilter}
                  onChange={(e) => setExpenseStatusFilter(e.target.value)}
                  className={`${selectPillCls} !bg-white`}
                >
                  <option value="all">All Statuses</option>
                  <option value="completed">Completed</option>
                  <option value="pending">Pending</option>
                  <option value="due">Due</option>
                </select>
              </div>

              {expenseTargetCompanies.length > 0 && (
                <button
                  type="button"
                  onClick={handleOpenNewExpense}
                  className={`${btnPrimary} w-full sm:w-auto sm:ml-auto`}
                >
                  <Plus className="h-4 w-4" /> Add Expense
                </button>
              )}
            </div>

            {/* Mobile Expense Cards */}
            <div className="space-y-3 md:hidden">
              {visibleExpenses.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-sm italic text-slate-500">
                  No expenses match your filters.
                </div>
              ) : (
                visibleExpenses.map((exp: any) => {
                  const statusLower = (exp.status || "completed").toLowerCase();
                  const projName = exp.project_id
                    ? projects.find((p: any) => p.id === exp.project_id)?.name
                    : "General Overhead";
                  return (
                    <article
                      key={exp.id}
                      className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="break-words text-sm font-bold text-[#0f172a]">
                            {exp.description}
                          </h3>
                          <p className="mt-1 text-xs font-medium text-slate-500">
                            {exp.category} · {projName}
                          </p>
                        </div>
                        <span className="shrink-0 text-base font-black tabular-nums text-[#0f172a]">
                          {money(parseFloat(exp.amount || 0))}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                              statusLower === "completed"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : statusLower === "due"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                            }`}
                          >
                            {exp.status || "Completed"}
                          </span>
                          <span className="text-[11px] font-medium tabular-nums text-slate-500">
                            {exp.expense_date
                              ? new Date(exp.expense_date).toLocaleDateString(
                                  "en-IN",
                                  { day: "numeric", month: "short" }
                                )
                              : ""}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {statusLower !== "completed" && (
                            <button
                              type="button"
                              onClick={() => {
                                setCompletingExpense(exp);
                                setCompletionDate(today);
                              }}
                              className="min-h-[34px] rounded-full border border-slate-200 bg-[#f8fafc] px-3 text-[11px] font-bold text-[#142352] hover:bg-slate-100"
                            >
                              Mark Paid
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleEditExpense(exp)}
                            aria-label="Edit expense"
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-[#1f2f7a]"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteExpense(exp.id)}
                              aria-label="Delete expense"
                              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {/* Desktop Expense Table */}
            <div className="hidden overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[650px] text-left text-sm">
                  <thead className="border-b border-slate-200 bg-[#f8fafc]">
                    <tr>
                      <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Date &amp; Details
                      </th>
                      <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Category / Project
                      </th>
                      <th className="px-6 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Status &amp; Due
                      </th>
                      <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Amount
                      </th>
                      <th className="px-6 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleExpenses.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-6 py-10 text-center italic text-slate-500"
                        >
                          No expenses match your filters.
                        </td>
                      </tr>
                    ) : (
                      visibleExpenses.map((exp: any) => (
                        <tr
                          key={exp.id}
                          className="group transition-colors hover:bg-[#f8fafc]"
                        >
                          <td className="px-6 py-4">
                            <p className="max-w-[220px] truncate font-bold text-[#0f172a]">
                              {exp.description}
                            </p>
                            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 tabular-nums">
                              {exp.expense_date
                                ? new Date(exp.expense_date).toLocaleDateString(
                                    "en-IN",
                                    {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                    }
                                  )
                                : ""}
                            </p>
                          </td>
                          <td className="px-6 py-4">
                            <span className="mb-1.5 block w-max rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                              {exp.category}
                            </span>
                            <span className="text-xs font-medium text-slate-500">
                              {exp.project_id
                                ? projects.find(
                                    (p: any) => p.id === exp.project_id
                                  )?.name
                                : "General Overhead"}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                  exp.status?.toLowerCase() === "completed"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                    : exp.status?.toLowerCase() === "due"
                                    ? "border-rose-200 bg-rose-50 text-rose-700"
                                    : "border-amber-200 bg-amber-50 text-amber-800"
                                }`}
                              >
                                {exp.status || "Completed"}
                              </span>
                              {exp.status?.toLowerCase() !== "completed" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCompletingExpense(exp);
                                    setCompletionDate(today);
                                  }}
                                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-[#142352] shadow-xs transition hover:bg-slate-50"
                                >
                                  Mark Paid
                                </button>
                              )}
                            </div>
                            {exp.due_date && (
                              <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-500 tabular-nums">
                                <Clock className="h-3 w-3" /> Due:{" "}
                                {new Date(exp.due_date).toLocaleDateString(
                                  "en-IN",
                                  {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )}
                              </p>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right text-base font-bold tabular-nums text-[#0f172a]">
                            {money(parseFloat(exp.amount || 0))}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEditExpense(exp)}
                                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#1f2f7a]"
                                title="Edit expense"
                              >
                                <Edit2 className="h-4 w-4" />
                              </button>
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteExpense(exp.id)}
                                  className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                  title="Delete expense"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* EXPENSE ADD/EDIT MODAL */}
      {createPortal(
        <AnimatePresence>
          {isExpenseModalOpen && (
            <div
              onClick={() => !isSaving && setIsExpenseModalOpen(false)}
              className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 print:hidden"
            >
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
              >
                <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
                <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6 sm:py-5">
                  <h3 className="text-lg font-bold text-[#0f172a]">
                    {editingExpenseId ? "Edit Expense" : "Add New Expense"}
                  </h3>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setIsExpenseModalOpen(false)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="max-h-[70dvh] space-y-4 overflow-y-auto p-5 sm:p-6">
                  {(isAdmin && !activeWorkspace) ||
                  expenseTargetCompanies.length > 1 ? (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                        Company
                      </label>
                      <select
                        value={expenseForm.company_id}
                        onChange={(e) =>
                          setExpenseForm({
                            ...expenseForm,
                            company_id: e.target.value,
                            project_id: "",
                          })
                        }
                        className={inputCls}
                      >
                        <option value="" disabled>
                          Select Company...
                        </option>
                        {expenseTargetCompanies.map((c: any) => (
                          <option key={c.id} value={c.id.toString()}>
                            {c.name}
                            {c.status === "on_hold" ? " (On Hold)" : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Project (Optional)
                    </label>
                    <select
                      value={expenseForm.project_id}
                      onChange={(e) =>
                        setExpenseForm({
                          ...expenseForm,
                          project_id: e.target.value,
                        })
                      }
                      className={inputCls}
                    >
                      <option value="">General / Overhead</option>
                      {projects
                        .filter(
                          (p: any) =>
                            (!expenseForm.company_id ||
                              p.company_id?.toString() ===
                                expenseForm.company_id) &&
                            (!p.is_archived ||
                              p.id?.toString() === expenseForm.project_id)
                        )
                        .map((p: any) => (
                          <option key={p.id} value={p.id.toString()}>
                            {p.name}
                            {p.is_archived ? " (Archived)" : ""}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Category
                    </label>
                    <select
                      value={expenseForm.category}
                      onChange={(e) =>
                        setExpenseForm({
                          ...expenseForm,
                          category: e.target.value,
                        })
                      }
                      className={inputCls}
                    >
                      <option value="Software & Tools">Software &amp; Tools</option>
                      <option value="Marketing & Ads">Marketing &amp; Ads</option>
                      <option value="Office & Rent">Office &amp; Rent</option>
                      <option value="Travel & Logistics">
                        Travel &amp; Logistics
                      </option>
                      <option value="Hardware & Equipment">
                        Hardware &amp; Equipment
                      </option>
                      <option value="Consulting/External">
                        Consulting/External
                      </option>
                      <option value="Other">Other Expenses</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Description *
                    </label>
                    <input
                      type="text"
                      value={expenseForm.description}
                      onChange={(e) =>
                        setExpenseForm({
                          ...expenseForm,
                          description: e.target.value,
                        })
                      }
                      placeholder="What was this expense for?"
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Amount (₹) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                        ₹
                      </span>
                      <input
                        type="number"
                        value={expenseForm.amount || ""}
                        onChange={(e) =>
                          setExpenseForm({
                            ...expenseForm,
                            amount: parseFloat(e.target.value) || 0,
                          })
                        }
                        className={`${inputCls} !pl-8 font-bold tabular-nums`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                        Status
                      </label>
                      <select
                        value={expenseForm.status}
                        onChange={(e) =>
                          setExpenseForm({
                            ...expenseForm,
                            status: e.target.value,
                          })
                        }
                        className={inputCls}
                      >
                        <option value="Completed">Completed</option>
                        <option value="Pending">Pending</option>
                        <option value="Due">Due</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                        Date / Due Date
                      </label>
                      <input
                        type="date"
                        value={
                          expenseForm.status === "Completed"
                            ? expenseForm.expense_date
                            : expenseForm.due_date
                        }
                        onChange={(e) => {
                          if (expenseForm.status === "Completed") {
                            setExpenseForm({
                              ...expenseForm,
                              expense_date: e.target.value,
                              due_date: "",
                            });
                          } else {
                            setExpenseForm({
                              ...expenseForm,
                              due_date: e.target.value,
                            });
                          }
                        }}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 gap-2.5 border-t border-slate-200 bg-[#f8fafc] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:justify-end sm:px-6">
                  <button
                    type="button"
                    onClick={() => setIsExpenseModalOpen(false)}
                    className={`${btnSecondary} flex-1 sm:flex-none`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveExpense()}
                    disabled={isSaving}
                    className={`${btnPrimary} flex-1 sm:flex-none`}
                  >
                    {isSaving ? "Saving..." : "Save Expense"}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* MARK AS PAID MODAL */}
      {createPortal(
        <AnimatePresence>
          {completingExpense && (
            <div
              onClick={() => !isSaving && setCompletingExpense(null)}
              className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 print:hidden"
            >
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
                className="flex w-full max-w-sm flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl"
              >
                <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
                <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6 sm:py-5">
                  <h3 className="text-lg font-bold text-[#0f172a]">
                    Mark as Paid
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCompletingExpense(null)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="space-y-4 p-5 sm:p-6">
                  <p className="text-sm text-slate-600">
                    Confirm the exact date this expense was cleared.
                  </p>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Completion Date *
                    </label>
                    <input
                      type="date"
                      value={completionDate}
                      onChange={(e) => setCompletionDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="flex gap-2.5 border-t border-slate-200 bg-[#f8fafc] px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:justify-end sm:px-6">
                  <button
                    type="button"
                    onClick={() => setCompletingExpense(null)}
                    className={`${btnSecondary} flex-1 sm:flex-none`}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleMarkCompleted()}
                    disabled={isSaving || !completionDate}
                    className={`${btnPrimary} flex-1 sm:flex-none`}
                  >
                    {isSaving ? "Saving..." : "Confirm"}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* PROJECT DETAILS FINANCIAL MODAL */}
      {createPortal(
        <AnimatePresence>
          {selectedProjectDetails && (
            <div
              onClick={() => setSelectedProjectDetails(null)}
              className="fixed inset-0 z-[9999] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 print:hidden"
            >
              <motion.div
                initial={{ opacity: 0, y: 24, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 24, scale: 0.98 }}
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-3xl"
              >
                <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
                <div className="shrink-0 border-b border-slate-200 bg-white px-5 py-4 sm:px-8 sm:py-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="inline-block rounded-full bg-[#eff5ff] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
                        Financial Details
                      </span>
                      <h3 className="mt-1.5 truncate text-xl font-bold text-[#0f172a] sm:text-2xl">
                        {selectedProjectDetails.name}
                      </h3>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleViewProjectWorkspace(selectedProjectDetails.id)
                        }
                        className="inline-flex min-h-[38px] items-center justify-center rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-[#142352] shadow-xs transition hover:bg-slate-50"
                      >
                        <span className="hidden sm:inline">Workspace</span>
                        <ExternalLink className="h-4 w-4 sm:ml-1.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Close details"
                        onClick={() => setSelectedProjectDetails(null)}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex-1 space-y-6 overflow-y-auto bg-[#f8fafc] p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:space-y-8 sm:p-8">
                  {(() => {
                    const pInvoices = globalInvoices.filter(
                      (i: any) => i.project_id === selectedProjectDetails.id
                    );
                    const pPayments = globalPayments.filter(
                      (p: any) => p.project_id === selectedProjectDetails.id
                    );
                    const pExpenses = globalExpenses.filter(
                      (e: any) => e.project_id === selectedProjectDetails.id
                    );

                    const pExpected = parseFloat(
                      selectedProjectDetails.expected_amount || 0
                    );
                    const pPayroll = pPayments.reduce(
                      (sum: number, p: any) => sum + parseFloat(p.amount || 0),
                      0
                    );
                    const pOpEx = pExpenses.reduce(
                      (sum: number, e: any) => sum + parseFloat(e.amount || 0),
                      0
                    );
                    const pTotalOut = pPayroll + pOpEx;

                    const pGrossMargin = pExpected - pTotalOut;
                    const pMarginPercent =
                      pExpected > 0
                        ? Math.round((pGrossMargin / pExpected) * 100)
                        : 0;

                    return (
                      <>
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:gap-6">
                          <div className="flex flex-col justify-center rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
                            <h4 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                              Project Expected Value
                            </h4>
                            <p className="text-3xl font-bold tracking-tight tabular-nums text-[#0f172a] sm:text-4xl">
                              {money(pExpected)}
                            </p>
                          </div>

                          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] lg:col-span-2 sm:p-6">
                            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                              <div>
                                <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                  Profit Margin &amp; Projected Burn
                                </h4>
                                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                                  <span
                                    className={`text-2xl font-bold tabular-nums sm:text-3xl ${
                                      pGrossMargin < 0
                                        ? "text-rose-700"
                                        : "text-emerald-700"
                                    }`}
                                  >
                                    {money(pGrossMargin)}
                                  </span>
                                  <span
                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                                      pGrossMargin < 0
                                        ? "border-rose-200 bg-rose-50 text-rose-700"
                                        : "border-emerald-200 bg-emerald-50 text-emerald-700"
                                    }`}
                                  >
                                    {pMarginPercent}% Margin
                                  </span>
                                </div>
                              </div>
                              <div className="sm:text-right">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                  Total Costs
                                </p>
                                <p className="text-lg font-bold tabular-nums text-[#0f172a]">
                                  {money(pTotalOut)}
                                </p>
                              </div>
                            </div>

                            <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                              <div
                                className="h-full bg-[#1f2f7a] transition-all"
                                style={{
                                  width: `${
                                    pExpected > 0
                                      ? Math.min(
                                          (pPayroll / pExpected) * 100,
                                          100
                                        )
                                      : 0
                                  }%`,
                                }}
                              />
                              <div
                                className="h-full bg-slate-500 transition-all"
                                style={{
                                  width: `${
                                    pExpected > 0
                                      ? Math.min(
                                          (pOpEx / pExpected) * 100,
                                          100
                                        )
                                      : 0
                                  }%`,
                                }}
                              />
                            </div>
                            <div className="mt-3 flex flex-wrap gap-5 text-[11px] font-bold uppercase tracking-wider text-slate-600 tabular-nums">
                              <span className="flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-[#1f2f7a]" />
                                Team ({money(pPayroll)})
                              </span>
                              <span className="flex items-center gap-1.5">
                                <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
                                OpEx ({money(pOpEx)})
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 sm:gap-6">
                          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
                            <h4 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0f172a]">
                              <FileText className="h-4 w-4 text-[#1f2f7a]" />{" "}
                              Invoices
                            </h4>
                            {pInvoices.length === 0 ? (
                              <p className="text-sm italic text-slate-500">
                                No invoices generated.
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {pInvoices.map((inv: any) => (
                                  <div
                                    key={inv.id}
                                    className="group rounded-xl border border-slate-200 bg-[#f8fafc] p-4"
                                  >
                                    <div className="mb-2 flex items-center justify-between">
                                      <p className="text-sm font-bold text-[#0f172a]">
                                        {inv.invoice_number}
                                      </p>
                                      <span
                                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                          inv.status === "Paid"
                                            ? "bg-emerald-100 text-emerald-700"
                                            : "bg-slate-200 text-slate-700"
                                        }`}
                                      >
                                        {inv.status}
                                      </span>
                                    </div>
                                    <div className="mt-2.5 flex items-end justify-between tabular-nums">
                                      <div>
                                        <div className="text-xs font-semibold text-slate-500">
                                          Total:{" "}
                                          {money(
                                            parseFloat(inv.total_amount || 0)
                                          )}
                                        </div>
                                        <div className="text-sm font-bold text-emerald-700">
                                          Paid:{" "}
                                          {money(
                                            parseFloat(inv.amount_paid || 0)
                                          )}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleViewInvoice(inv.id)}
                                        className="flex items-center gap-1 rounded-full border border-[#dbeafe] bg-white px-3 py-1.5 text-xs font-bold text-[#1f2f7a] shadow-xs transition hover:bg-[#eff5ff]"
                                      >
                                        View{" "}
                                        <ExternalLink className="h-3 w-3" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
                            <h4 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0f172a]">
                              <Users className="h-4 w-4 text-[#1f2f7a]" />{" "}
                              Project Payroll
                            </h4>
                            {pPayments.length === 0 ? (
                              <p className="text-sm italic text-slate-500">
                                No employee payments recorded.
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {pPayments.map((p: any) => {
                                  const emp = employees.find(
                                    (e: any) => e.id === p.employee_id
                                  );
                                  return (
                                    <div
                                      key={p.id}
                                      className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5"
                                    >
                                      <div>
                                        <p className="text-sm font-bold text-[#0f172a]">
                                          {emp?.name || "Unknown"}
                                        </p>
                                        <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 tabular-nums">
                                          {p.payment_date
                                            ? new Date(
                                                p.payment_date
                                              ).toLocaleDateString("en-IN", {
                                                day: "numeric",
                                                month: "short",
                                                year: "numeric",
                                              })
                                            : ""}
                                        </p>
                                      </div>
                                      <p className="text-sm font-bold tabular-nums text-[#0f172a]">
                                        {money(parseFloat(p.amount || 0))}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
                            <h4 className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-[#0f172a]">
                              <Briefcase className="h-4 w-4 text-[#1f2f7a]" />{" "}
                              OpEx (Expenses)
                            </h4>
                            {pExpenses.length === 0 ? (
                              <p className="text-sm italic text-slate-500">
                                No operational expenses logged.
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {pExpenses.map((e: any) => (
                                  <div
                                    key={e.id}
                                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5"
                                  >
                                    <div className="min-w-0 flex-1 pr-3">
                                      <p className="truncate text-sm font-bold text-[#0f172a]">
                                        {e.description}
                                      </p>
                                      <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                                        {e.expense_date
                                          ? new Date(
                                              e.expense_date
                                            ).toLocaleDateString("en-IN", {
                                              day: "numeric",
                                              month: "short",
                                            })
                                          : ""}{" "}
                                        · {e.category}
                                      </p>
                                    </div>
                                    <p className="shrink-0 text-sm font-bold tabular-nums text-[#0f172a]">
                                      {money(parseFloat(e.amount || 0))}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* FINANCIAL REPORT MODAL */}
      {createPortal(
        <AnimatePresence>
          {isReportModalOpen && (
            <div className="fixed inset-0 z-[10000] flex flex-col overflow-y-auto bg-slate-950/50 backdrop-blur-sm sm:p-4 print:static print:inset-auto print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 24 }}
                className="relative mx-auto flex min-h-full w-full max-w-5xl flex-col border border-slate-200 bg-white shadow-2xl sm:min-h-[90vh] sm:rounded-3xl print:static print:m-0 print:block print:h-auto print:min-h-0 print:w-full print:overflow-visible print:rounded-none print:border-none print:shadow-none"
              >
                <div className="relative flex shrink-0 flex-col gap-4 border-b border-slate-200 bg-white p-5 sm:p-6 print:hidden">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#dbeafe] bg-[#eff5ff]">
                        <BarChart3 className="h-5 w-5 text-[#1f2f7a]" />
                      </div>
                      <h2 className="text-xl font-bold tracking-tight text-[#0f172a] sm:text-2xl">
                        Financial Report
                      </h2>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className={btnPrimary}
                      >
                        <Download className="h-4 w-4" />{" "}
                        <span className="hidden sm:inline">Save PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsReportModalOpen(false)}
                        className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50"
                      >
                        <X className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-[#f8fafc] p-3.5">
                    {canFilterByCompany ? (
                      <select
                        value={reportConfig.companyId}
                        onChange={(e) =>
                          setReportConfig({
                            ...reportConfig,
                            companyId: e.target.value,
                          })
                        }
                        className="h-10 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-[#0f172a] outline-none"
                      >
                        <option value="all">
                          {isAdmin
                            ? "All Companies"
                            : "All Authorized Divisions"}
                        </option>
                        {financeCompanies.map((c: any) => (
                          <option key={c.id} value={c.id.toString()}>
                            {c.name}
                            {c.status === "on_hold" ? " (On Hold)" : ""}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-[#0f172a]">
                        {companies.find(
                          (c: any) =>
                            c.id.toString() === reportConfig.companyId
                        )?.name || "Your Division"}
                      </div>
                    )}
                    <select
                      value={reportConfig.datePreset}
                      onChange={(e) => handlePresetChange(e.target.value)}
                      className="h-10 cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-[#0f172a] outline-none"
                    >
                      <option value="custom">Custom Range</option>
                      <option value="this_month">This Month</option>
                      <option value="last_month">Last Month</option>
                      <option value="ytd">Year to Date</option>
                      <option value="all_time">All Time</option>
                    </select>
                    <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 h-10">
                      <Calendar className="h-4 w-4 text-slate-500" />
                      <input
                        type="date"
                        value={reportConfig.startDate}
                        onChange={(e) =>
                          setReportConfig({
                            ...reportConfig,
                            startDate: e.target.value,
                            datePreset: "custom",
                          })
                        }
                        className="w-[120px] bg-transparent text-sm font-medium text-[#0f172a] outline-none"
                      />
                      <span className="font-bold text-slate-400">-</span>
                      <input
                        type="date"
                        value={reportConfig.endDate}
                        onChange={(e) =>
                          setReportConfig({
                            ...reportConfig,
                            endDate: e.target.value,
                            datePreset: "custom",
                          })
                        }
                        className="w-[120px] bg-transparent text-sm font-medium text-[#0f172a] outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div
                  className="flex-1 bg-white p-6 sm:p-12 print:block print:h-auto print:overflow-visible print:p-8"
                  style={{
                    WebkitPrintColorAdjust: "exact",
                    printColorAdjust: "exact",
                  }}
                >
                  <div className="mb-10 flex items-start justify-between border-b border-slate-200 pb-8 print:break-inside-avoid">
                    <div className="flex w-1/3 flex-col items-start">
                      {parentLogoUrl ? (
                        <img
                          src={parentLogoUrl}
                          alt="Parent Logo"
                          className="mb-3 h-16 object-contain mix-blend-multiply print:h-12"
                        />
                      ) : (
                        <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-xl bg-[#142352] text-2xl font-bold text-white print:h-12 print:w-12">
                          {parentName.charAt(0)}
                        </div>
                      )}
                      <p className="text-xs font-bold uppercase tracking-widest text-slate-600">
                        {parentName}
                      </p>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        Parent Entity
                      </p>
                    </div>
                    <div className="w-1/3 text-center">
                      <h1 className="mb-2 text-2xl font-bold uppercase tracking-tight text-[#0f172a] print:text-xl">
                        Financial Report
                      </h1>
                      <p className="mb-3 text-sm font-bold uppercase tracking-widest text-slate-500">
                        {reportConfig.companyId === "all"
                          ? "Consolidated Overview"
                          : selectedCompany?.name}
                      </p>
                      <p className="inline-block rounded-md border border-slate-200 bg-slate-100 px-4 py-1.5 text-[11px] font-semibold text-slate-600">
                        {reportConfig.startDate
                          ? new Date(
                              reportConfig.startDate
                            ).toLocaleDateString()
                          : "Beginning"}{" "}
                        —{" "}
                        {reportConfig.endDate
                          ? new Date(reportConfig.endDate).toLocaleDateString()
                          : "Present"}
                      </p>
                    </div>
                    <div className="flex w-1/3 flex-col items-end text-right">
                      {showSubjectEntity && selectedCompany && (
                        <>
                          {selectedCompany.logo_url ? (
                            <img
                              src={selectedCompany.logo_url}
                              alt="Sub Logo"
                              className="mb-3 h-16 object-contain mix-blend-multiply print:h-12"
                            />
                          ) : (
                            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-2xl font-bold text-slate-500 print:h-12 print:w-12">
                              {selectedCompany.name.charAt(0)}
                            </div>
                          )}
                          <p className="text-xs font-bold uppercase tracking-widest text-slate-600">
                            {selectedCompany.name}
                          </p>
                          <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                            Subject Entity
                          </p>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4 print:mb-8 print:grid-cols-4 print:gap-4 print:break-inside-avoid">
                    <div className="rounded-r-xl border-y border-r border-l-4 border-slate-200 border-l-emerald-500 bg-slate-50 p-5 print:p-4">
                      <p className="mb-1 flex items-center gap-1.5 whitespace-nowrap text-[11px] font-bold uppercase tracking-widest text-slate-500">
                        <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-600" />{" "}
                        Income
                      </p>
                      <p className="break-words text-2xl font-bold tabular-nums text-[#0f172a] print:text-xl">
                        {money(reportStats.inc)}
                      </p>
                    </div>
                    <div className="rounded-r-xl border-y border-r border-l-4 border-slate-200 border-l-rose-500 bg-slate-50 p-5 print:p-4">
                      <p className="mb-1 flex items-center gap-1.5 whitespace-nowrap text-[11px] font-bold uppercase tracking-widest text-slate-500">
                        <ArrowUpRight className="h-3.5 w-3.5 text-rose-600" />{" "}
                        Expenses
                      </p>
                      <p className="break-words text-2xl font-bold tabular-nums text-[#0f172a] print:text-xl">
                        {money(reportStats.exp)}
                      </p>
                    </div>
                    <div
                      className={`rounded-r-xl border-y border-r border-l-4 p-5 print:p-4 ${
                        reportStats.prof >= 0
                          ? "border-y-[#dbeafe] border-r-[#dbeafe] border-l-[#1f2f7a] bg-[#eff5ff]"
                          : "border-y-rose-100 border-r-rose-100 border-l-rose-500 bg-rose-50"
                      }`}
                    >
                      <p
                        className={`mb-1 whitespace-nowrap text-[11px] font-bold uppercase tracking-widest ${
                          reportStats.prof >= 0
                            ? "text-[#1d4ed8]"
                            : "text-rose-700"
                        }`}
                      >
                        Net Profit
                      </p>
                      <p
                        className={`break-words text-2xl font-bold tabular-nums print:text-xl ${
                          reportStats.prof >= 0
                            ? "text-[#142352]"
                            : "text-rose-900"
                        }`}
                      >
                        {money(reportStats.prof)}
                      </p>
                    </div>
                    <div className="rounded-r-xl border-y border-r border-l-4 border-slate-200 border-l-slate-400 bg-slate-50 p-5 print:p-4">
                      <p className="mb-1 whitespace-nowrap text-[11px] font-bold uppercase tracking-widest text-slate-500">
                        Margin
                      </p>
                      <p className="break-words text-2xl font-bold tabular-nums text-[#0f172a] print:text-xl">
                        {reportStats.margin}%
                      </p>
                    </div>
                  </div>

                  <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2 print:mb-8 print:grid print:grid-cols-2 print:gap-6 print:break-inside-avoid">
                    <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xs print:break-inside-avoid print:border-slate-300 print:p-5 print:shadow-none">
                      <h3 className="mb-6 flex items-center text-sm font-bold text-[#0f172a] print:text-xs">
                        <BarChart3 className="mr-2 h-4 w-4 text-[#1f2f7a] print:h-3 print:w-3" />{" "}
                        Monthly Cash Flow
                      </h3>
                      <div className="flex min-h-[200px] flex-1 items-end gap-2 border-b border-slate-200 pb-2 sm:gap-4 print:min-h-[160px]">
                        {reportStats.chartData.length === 0 ? (
                          <p className="mb-10 flex w-full items-center justify-center text-sm font-medium italic text-slate-400">
                            No monthly data available.
                          </p>
                        ) : null}
                        {reportStats.chartData.map((data, idx) => {
                          const incHeight = Math.max(
                            (data.inc / (reportStats.maxChartVal || 1)) * 100,
                            2
                          );
                          const expHeight = Math.max(
                            (data.exp / (reportStats.maxChartVal || 1)) * 100,
                            2
                          );
                          return (
                            <div
                              key={idx}
                              className="group relative flex h-full flex-1 shrink-0 flex-col items-center justify-end"
                            >
                              <div className="z-10 flex h-full w-full items-end justify-center gap-1.5">
                                <div
                                  style={{ height: `${incHeight}%` }}
                                  className="relative w-full max-w-[24px] rounded-t-sm bg-emerald-500 transition-all"
                                >
                                  <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] font-bold text-emerald-700 opacity-0 transition-opacity group-hover:opacity-100 print:text-[7px] print:opacity-100">
                                    ₹{(data.inc / 1000).toFixed(0)}k
                                  </span>
                                </div>
                                <div
                                  style={{ height: `${expHeight}%` }}
                                  className="relative w-full max-w-[24px] rounded-t-sm bg-rose-500 transition-all"
                                >
                                  <span className="absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[9px] font-bold text-rose-700 opacity-0 transition-opacity group-hover:opacity-100 print:text-[7px] print:opacity-100">
                                    ₹{(data.exp / 1000).toFixed(0)}k
                                  </span>
                                </div>
                              </div>
                              <span className="mt-3 w-full truncate text-center text-[10px] font-bold text-slate-500 print:text-[8px]">
                                {data.month}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="mt-8 flex justify-center gap-6 text-[10px] font-bold uppercase tracking-widest text-slate-600 print:mt-6 print:text-[8px]">
                        <div className="flex items-center gap-2">
                          <div className="h-3 w-3 rounded-sm bg-emerald-500" />{" "}
                          Income
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-3 w-3 rounded-sm bg-rose-500" />{" "}
                          Expense
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xs print:break-inside-avoid print:border-slate-300 print:p-5 print:shadow-none">
                      <h3 className="mb-6 flex items-center text-sm font-bold text-[#0f172a] print:text-xs">
                        <Activity className="mr-2 h-4 w-4 text-[#1f2f7a] print:h-3 print:w-3" />{" "}
                        Cash Flow Trend
                      </h3>
                      <div className="flex min-h-[200px] w-full flex-1 flex-col justify-end print:min-h-[160px]">
                        {reportStats.chartData.length === 0 ? (
                          <p className="flex flex-1 items-center justify-center pb-10 text-sm font-medium italic text-slate-400">
                            No monthly data available.
                          </p>
                        ) : (
                          <>
                            <div className="relative mb-2 h-full w-full flex-1">
                              <svg
                                viewBox="0 0 100 100"
                                preserveAspectRatio="none"
                                className="absolute inset-0 h-full w-full overflow-visible"
                              >
                                <line
                                  x1="0"
                                  y1="25"
                                  x2="100"
                                  y2="25"
                                  stroke="#f1f5f9"
                                  strokeWidth="0.5"
                                />
                                <line
                                  x1="0"
                                  y1="50"
                                  x2="100"
                                  y2="50"
                                  stroke="#f1f5f9"
                                  strokeWidth="0.5"
                                />
                                <line
                                  x1="0"
                                  y1="75"
                                  x2="100"
                                  y2="75"
                                  stroke="#f1f5f9"
                                  strokeWidth="0.5"
                                />
                                <line
                                  x1="0"
                                  y1="100"
                                  x2="100"
                                  y2="100"
                                  stroke="#e2e8f0"
                                  strokeWidth="1"
                                />
                                {reportStats.chartData.length > 1 && (
                                  <>
                                    <polyline
                                      points={lineChartIncPoints}
                                      fill="none"
                                      stroke="#22c55e"
                                      strokeWidth="2.5"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                    <polyline
                                      points={lineChartExpPoints}
                                      fill="none"
                                      stroke="#ef4444"
                                      strokeWidth="2.5"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                  </>
                                )}
                                {reportStats.chartData.map((d, i) => {
                                  const x =
                                    reportStats.chartData.length > 1
                                      ? (i /
                                          (reportStats.chartData.length - 1)) *
                                        100
                                      : 50;
                                  const incY =
                                    100 -
                                    (d.inc / (reportStats.maxChartVal || 1)) *
                                      100;
                                  const expY =
                                    100 -
                                    (d.exp / (reportStats.maxChartVal || 1)) *
                                      100;
                                  return (
                                    <g key={i}>
                                      <circle
                                        cx={x}
                                        cy={incY}
                                        r="2"
                                        fill="#22c55e"
                                      />
                                      <circle
                                        cx={x}
                                        cy={expY}
                                        r="2"
                                        fill="#ef4444"
                                      />
                                    </g>
                                  );
                                })}
                              </svg>
                            </div>
                            <div className="relative mt-2 h-4 w-full">
                              {reportStats.chartData.map((d, i) => {
                                const leftPos =
                                  reportStats.chartData.length > 1
                                    ? (i / (reportStats.chartData.length - 1)) *
                                      100
                                    : 50;
                                return (
                                  <span
                                    key={i}
                                    className="absolute top-0 whitespace-nowrap text-[10px] font-bold text-slate-500 print:text-[8px]"
                                    style={{
                                      left: `${leftPos}%`,
                                      transform: "translateX(-50%)",
                                    }}
                                  >
                                    {d.month}
                                  </span>
                                );
                              })}
                            </div>
                          </>
                        )}
                      </div>
                      <div className="mt-6 flex justify-center gap-6 text-[10px] font-bold uppercase tracking-widest text-slate-600 print:mt-4 print:text-[8px]">
                        <div className="flex items-center gap-2">
                          <div className="h-3 w-3 rounded-sm bg-emerald-500" />{" "}
                          Income Trend
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-3 w-3 rounded-sm bg-rose-500" />{" "}
                          Expense Trend
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mb-12 rounded-xl border border-slate-200 bg-white p-6 shadow-xs print:mb-8 print:break-inside-avoid print:border-slate-300 print:p-5 print:shadow-none">
                    <h3 className="mb-6 flex items-center text-sm font-bold text-[#0f172a] print:text-xs">
                      <PieChart className="mr-2 h-4 w-4 text-slate-500 print:h-3 print:w-3" />{" "}
                      Expense Distribution
                    </h3>
                    <div className="space-y-5 print:space-y-4">
                      {reportStats.sortedCategories.length === 0 ? (
                        <p className="text-sm font-medium italic text-slate-400">
                          No expenses logged.
                        </p>
                      ) : null}
                      {reportStats.sortedCategories.map((item, idx) => {
                        const percentage = (
                          (item.amount / (reportStats.exp || 1)) *
                          100
                        ).toFixed(1);
                        return (
                          <div key={idx} className="print:break-inside-avoid">
                            <div className="mb-1.5 flex items-end justify-between text-xs font-bold print:text-[10px]">
                              <span className="text-slate-700">
                                {item.category}
                              </span>
                              <span className="tabular-nums text-[#0f172a]">
                                {money(item.amount)}{" "}
                                <span className="ml-1.5 font-medium text-slate-400">
                                  ({percentage}%)
                                </span>
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-100 print:h-1.5">
                              <div
                                className="h-2 rounded-full bg-slate-500 print:h-1.5"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="print:break-inside-avoid">
                    <h3 className="mb-5 rounded-t-lg border-b border-slate-200 bg-slate-50/50 px-3 pt-3 pb-3 text-sm font-bold text-[#0f172a] print:bg-slate-50 print:text-xs">
                      Income Ledger
                    </h3>
                    <table className="mb-12 w-full text-left text-xs print:text-[10px]">
                      <thead className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-widest text-slate-500 print:text-[8px]">
                        <tr>
                          <th className="px-3 pb-3 font-bold">Date</th>
                          <th className="px-3 pb-3 font-bold">
                            Ref / Invoice No
                          </th>
                          <th className="px-3 pb-3 font-bold">
                            Client / Entity
                          </th>
                          <th className="px-3 pb-3 text-right font-bold">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportStats.incList.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-5 text-center font-medium italic text-slate-500"
                            >
                              No income recorded.
                            </td>
                          </tr>
                        ) : (
                          reportStats.incList.map((inc: any, i: number) => (
                            <tr key={i} className="print:break-inside-avoid">
                              <td className="px-3 py-3 font-medium text-slate-600">
                                {inc.date
                                  ? new Date(inc.date).toLocaleDateString()
                                  : "-"}
                              </td>
                              <td className="px-3 py-3 font-bold text-[#0f172a]">
                                {inc.ref}
                              </td>
                              <td className="px-3 py-3 font-medium text-slate-700">
                                {inc.client}
                              </td>
                              <td className="px-3 py-3 text-right font-bold tabular-nums text-emerald-700">
                                {money(inc.amount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="print:break-inside-avoid">
                    <h3 className="mb-5 rounded-t-lg border-b border-slate-200 bg-slate-50/50 px-3 pt-3 pb-3 text-sm font-bold text-[#0f172a] print:bg-slate-50 print:text-xs">
                      Expense Ledger
                    </h3>
                    <table className="w-full text-left text-xs print:text-[10px]">
                      <thead className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-widest text-slate-500 print:text-[8px]">
                        <tr>
                          <th className="w-28 px-3 pb-3 font-bold">Date</th>
                          <th className="w-40 px-3 pb-3 font-bold">Category</th>
                          <th className="px-3 pb-3 font-bold">Description</th>
                          <th className="px-3 pb-3 text-right font-bold">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportStats.expList.length === 0 ? (
                          <tr>
                            <td
                              colSpan={4}
                              className="py-5 text-center font-medium italic text-slate-500"
                            >
                              No expenses recorded.
                            </td>
                          </tr>
                        ) : (
                          reportStats.expList.map((exp: any, i: number) => (
                            <tr key={i} className="print:break-inside-avoid">
                              <td className="px-3 py-3 align-top font-medium text-slate-600">
                                {exp.date
                                  ? new Date(exp.date).toLocaleDateString()
                                  : "-"}
                              </td>
                              <td className="px-3 py-3 align-top">
                                <span className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-700">
                                  {exp.cat}
                                </span>
                              </td>
                              <td className="px-3 py-3 pr-4 font-medium text-[#0f172a]">
                                {exp.desc}
                              </td>
                              <td className="px-3 py-3 text-right align-top font-bold tabular-nums text-rose-700">
                                {money(exp.amount)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-16 border-t border-slate-200 pt-8 text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 print:mt-12 print:break-inside-avoid print:pt-6 print:text-[8px]">
                    End of Report · Generated on {new Date().toLocaleString()}
                  </div>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}