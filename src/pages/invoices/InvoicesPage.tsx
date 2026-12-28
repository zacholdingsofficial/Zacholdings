import { useState, useLayoutEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Search,
  Download,
  Printer,
  X,
  CheckCircle2,
  Building2,
  UserSquare2,
  Trash2,
  AlertCircle,
  ExternalLink,
  Lock,
  ShieldCheck,
  Clock,
  RotateCcw,
  Loader2,
} from "lucide-react";
import { getSubtreeCompanyIds, useAuthStore } from "../../store/authStore";
import { useDataStore } from "../../store/dataStore";
import { supabase } from "../../supabase";

const STATUS_OPTIONS = ["Pending", "Partially Paid", "Paid", "Overdue", "Cancelled"];

type PaymentCategory = "advance" | "milestone" | "final";

const CATEGORY_META: Record<PaymentCategory, { label: string; cls: string }> = {
  advance: {
    label: "Advance",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  milestone: {
    label: "Milestone",
    cls: "bg-blue-50 text-blue-700 border-blue-200",
  },
  final: {
    label: "Final",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

function csvEscape(value: unknown): string {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

export default function InvoicesPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { role, activeWorkspace, companyId, employeeId, permissions } =
    useAuthStore();

  const {
    invoices,
    invoiceItems,
    invoicePayments,
    paymentVerificationQueue,
    projects,
    customers,
    companies,
    employees,
    targetInvoiceId,
    setTargetInvoiceId,
    fetchAllData,
  } = useDataStore();

  const isAdmin = role === "admin";
  const isHead = role === "head";
  const currentCompanyId = isAdmin ? activeWorkspace || "" : companyId;

  const currentEmployee = useMemo(
    () =>
      employees.find((e: any) => Number(e.id) === Number(employeeId)) || null,
    [employees, employeeId]
  );

  // Parent Company 'head' rolls down only to companies with allow_head_finance !== false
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

  // Dynamic reconciliation & verification rights (zero hardcoded company names)
  const canViewGroupInvoices = useMemo(() => {
    if (isAdmin || permissions?.canViewGroupInvoices) return true;
    if (!isHead || !currentEmployee || currentEmployee.is_active === false) {
      return false;
    }

    const verifierCompanyIds = new Set<number>(
      companies
        .filter(
          (c: any) => c.status === "active" && c.can_verify_payments === true
        )
        .map((c: any) => Number(c.id))
    );
    if (verifierCompanyIds.size === 0) return false;

    if (
      currentEmployee.company_id != null &&
      verifierCompanyIds.has(Number(currentEmployee.company_id)) &&
      currentEmployee.access_level === "head"
    ) {
      return true;
    }

    return (currentEmployee.company_roles || []).some(
      (cr: any) =>
        cr.company_id != null &&
        verifierCompanyIds.has(Number(cr.company_id)) &&
        cr.access_level === "head"
    );
  }, [isAdmin, isHead, permissions, currentEmployee, companies]);

  const canVerifyPayments = useMemo(() => {
    if (isAdmin || permissions?.canVerifyPayments) return true;
    if (canViewGroupInvoices) return true;
    return false;
  }, [isAdmin, permissions, canViewGroupInvoices]);

  const writeableCompanies = useMemo(() => {
    if (isAdmin) {
      return activeWorkspace
        ? companies.filter(
            (c: any) => Number(c.id) === Number(activeWorkspace)
          )
        : companies;
    }
    return companies.filter(
      (c: any) =>
        allowedFinanceCompanyIds.includes(Number(c.id)) &&
        c.status === "active"
    );
  }, [isAdmin, activeWorkspace, companies, allowedFinanceCompanyIds]);

  const filterableCompanies = useMemo(() => {
    if (isAdmin) {
      return activeWorkspace
        ? companies.filter(
            (c: any) => Number(c.id) === Number(activeWorkspace)
          )
        : companies;
    }
    if (canViewGroupInvoices) return companies;
    return companies.filter((c: any) =>
      allowedFinanceCompanyIds.includes(Number(c.id))
    );
  }, [
    isAdmin,
    activeWorkspace,
    canViewGroupInvoices,
    companies,
    allowedFinanceCompanyIds,
  ]);

  const canViewInvoices =
    isAdmin || allowedFinanceCompanyIds.length > 0 || canViewGroupInvoices;
  const canCreateInvoices = isAdmin || writeableCompanies.length > 0;
  const canFilterByCompany =
    (isAdmin && !activeWorkspace) || filterableCompanies.length > 1;

  const canEditCompanyInvoice = (compId: number | string | null | undefined) => {
    if (!compId) return false;
    if (isAdmin) return true;
    return isHead && allowedFinanceCompanyIds.includes(Number(compId));
  };

  const defaultCompanyIdStr = isAdmin
    ? currentCompanyId?.toString() || ""
    : writeableCompanies[0]?.id?.toString() ||
      allowedFinanceCompanyIds[0]?.toString() ||
      "";

  const [activeTab, setActiveTab] = useState<"active" | "completed">("active");
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCompanyId, setFilterCompanyId] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("All");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isInstantOpen, setIsInstantOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [paymentFeedback, setPaymentFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [dismissedPopup, setDismissedPopup] = useState(false);

  const today = new Date().toISOString().split("T")[0];

  const [formData, setFormData] = useState({
    company_id: defaultCompanyIdStr,
    customer_id: "",
    project_id: "",
    invoice_number: `INV-${Math.floor(1000 + Math.random() * 9000)}`,
    issue_date: today,
    due_date: "",
    tax_rate: 0,
    discount_amount: 0,
    amount_paid: 0,
    status: "Pending",
  });

  const [lineItems, setLineItems] = useState([
    { description: "", quantity: 1, rate: 0 },
  ]);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [newPayment, setNewPayment] = useState<{
    amount: number;
    payment_date: string;
    payment_method: string;
    payment_category: PaymentCategory;
    reference_note: string;
  }>({
    amount: 0,
    payment_date: today,
    payment_method: "Bank Transfer",
    payment_category: "milestone",
    reference_note: "",
  });

  const [initialFormData, setInitialFormData] = useState<any>(null);
  const [initialLineItems, setInitialLineItems] = useState<any>(null);

  // Fallback lookup for cross-company read-only reconciliation invoices
  // (where customer/project rows outside the head's subtree are hidden by RLS)
  const queueLookupByInvoiceId = useMemo(() => {
    const map = new Map<
      number,
      { project_name?: string; company_name?: string }
    >();
    for (const q of paymentVerificationQueue || []) {
      if (q.invoice_id != null && !map.has(Number(q.invoice_id))) {
        map.set(Number(q.invoice_id), {
          project_name: q.project_name || undefined,
          company_name: q.company_name || undefined,
        });
      }
    }
    return map;
  }, [paymentVerificationQueue]);

  const parsedFormCompanyId = parseInt(formData.company_id, 10);

  const availableCustomers = useMemo(() => {
    if (Number.isNaN(parsedFormCompanyId)) return [];
    return customers.filter(
      (c: any) => Number(c.company_id) === parsedFormCompanyId
    );
  }, [customers, parsedFormCompanyId]);

  const availableProjects = useMemo(() => {
    return projects.filter((p: any) => {
      if (
        p.is_archived &&
        p.id?.toString() !== formData.project_id
      ) {
        return false;
      }
      if (isAdmin && !activeWorkspace) {
        return Number.isNaN(parsedFormCompanyId)
          ? true
          : Number(p.company_id) === parsedFormCompanyId;
      }
      if (!Number.isNaN(parsedFormCompanyId)) {
        return Number(p.company_id) === parsedFormCompanyId;
      }
      return allowedFinanceCompanyIds.includes(Number(p.company_id));
    });
  }, [
    projects,
    isAdmin,
    activeWorkspace,
    parsedFormCompanyId,
    formData.project_id,
    allowedFinanceCompanyIds,
  ]);

  const getDynamicStatus = (inv: any) => {
    if (inv.status === "Paid") return "Paid";
    if (inv.status === "Cancelled") return "Cancelled";
    if (
      inv.due_date &&
      new Date(inv.due_date) < new Date(today) &&
      inv.status !== "Paid"
    ) {
      return "Overdue";
    }
    if (inv.amount_paid > 0 && inv.amount_paid < inv.total_amount) {
      return "Partially Paid";
    }
    return inv.status;
  };

  const getInvoiceCompanyName = (inv: any) =>
    companies.find((c: any) => Number(c.id) === Number(inv.company_id))?.name ||
    queueLookupByInvoiceId.get(Number(inv.id))?.company_name ||
    "Group Company";

  const getInvoiceProjectName = (inv: any) => {
    const proj = projects.find(
      (p: any) => Number(p.id) === Number(inv.project_id)
    );
    if (proj?.name) return proj.name;
    return queueLookupByInvoiceId.get(Number(inv.id))?.project_name || "";
  };

  const visibleInvoices = useMemo(() => {
    const searchStr = searchQuery.trim().toLowerCase();
    return invoices
      .filter((inv: any) => {
        const invCompId = Number(inv.company_id);

        if (isAdmin) {
          if (activeWorkspace && invCompId !== Number(activeWorkspace)) {
            return false;
          }
          if (
            !activeWorkspace &&
            filterCompanyId !== "all" &&
            invCompId !== Number(filterCompanyId)
          ) {
            return false;
          }
        } else {
          if (
            !canViewGroupInvoices &&
            !allowedFinanceCompanyIds.includes(invCompId)
          ) {
            return false;
          }
          if (
            filterCompanyId !== "all" &&
            invCompId !== Number(filterCompanyId)
          ) {
            return false;
          }
        }

        const proj = projects.find((p: any) => p.id === inv.project_id);
        const customer = customers.find((c: any) => c.id === inv.customer_id);
        const internalCompany = proj?.internal_company_id
          ? companies.find((c: any) => c.id === proj.internal_company_id)
          : null;
        const projFallback = queueLookupByInvoiceId.get(Number(inv.id))?.project_name;
        const compName = getInvoiceCompanyName(inv);

        const matchesSearch =
          !searchStr ||
          (inv.invoice_number &&
            inv.invoice_number.toLowerCase().includes(searchStr)) ||
          (customer?.name && customer.name.toLowerCase().includes(searchStr)) ||
          (internalCompany?.name &&
            internalCompany.name.toLowerCase().includes(searchStr)) ||
          (proj?.name && proj.name.toLowerCase().includes(searchStr)) ||
          (projFallback && projFallback.toLowerCase().includes(searchStr)) ||
          compName.toLowerCase().includes(searchStr);

        const dynamicStatus = getDynamicStatus(inv);
        const matchesStatus =
          filterStatus === "All" || dynamicStatus === filterStatus;

        return matchesSearch && matchesStatus;
      })
      .sort(
        (a: any, b: any) =>
          new Date(b.issue_date || b.created_at || 0).getTime() -
          new Date(a.issue_date || a.created_at || 0).getTime()
      );
  }, [
    invoices,
    isAdmin,
    activeWorkspace,
    filterCompanyId,
    canViewGroupInvoices,
    allowedFinanceCompanyIds,
    projects,
    customers,
    companies,
    queueLookupByInvoiceId,
    searchQuery,
    filterStatus,
    today,
  ]);

  const openViewInvoice = (inv: any, instant = false) => {
    setSelectedInvoice(inv);
    setIsInstantOpen(instant);
    setPaymentFeedback(null);

    const standardForm = {
      company_id: inv.company_id?.toString() || "",
      customer_id: inv.customer_id?.toString() || "",
      project_id: inv.project_id?.toString() || "",
      invoice_number: inv.invoice_number,
      issue_date: inv.issue_date || today,
      due_date: inv.due_date || "",
      tax_rate: inv.tax_rate || 0,
      discount_amount: inv.discount_amount || 0,
      status: inv.status || "Pending",
      amount_paid: inv.amount_paid || 0,
    };
    const items = invoiceItems.filter(
      (item: any) => item.invoice_id === inv.id
    );
    const loadedItems =
      items.length > 0 ? items : [{ description: "", quantity: 1, rate: 0 }];

    setFormData(standardForm);
    setInitialFormData(standardForm);
    setLineItems(loadedItems);
    setInitialLineItems(loadedItems);
    setShowPaymentForm(false);
    setIsModalOpen(true);
  };

  useLayoutEffect(() => {
    if (targetInvoiceId && visibleInvoices.length > 0) {
      const invToOpen = visibleInvoices.find(
        (inv: any) => inv.id === targetInvoiceId
      );
      if (invToOpen) {
        openViewInvoice(invToOpen, true);
      }
      setTargetInvoiceId(null);
    }
  }, [targetInvoiceId, visibleInvoices, setTargetInvoiceId]);

  const hasChanges = useMemo(() => {
    if (!initialFormData || !initialLineItems) return true;
    const formChanged =
      JSON.stringify(formData) !== JSON.stringify(initialFormData);
    const itemsChanged =
      JSON.stringify(lineItems) !== JSON.stringify(initialLineItems);
    return formChanged || itemsChanged;
  }, [formData, lineItems, initialFormData, initialLineItems]);

  if (!canViewInvoices) {
    return (
      <div className="max-w-lg mx-auto my-20 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Invoice Access Restricted
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          You do not have permission to view invoices. Contact a Global Admin if
          finance or reconciliation access is needed.
        </p>
      </div>
    );
  }

  const projectsNeedingInvoices = projects.filter((p: any) => {
    if (p.is_archived || p.status === "Cancelled") return false;
    if (invoices.some((inv: any) => inv.project_id === p.id)) return false;
    const cid = Number(p.company_id);
    if (isAdmin && !activeWorkspace) {
      if (filterCompanyId !== "all" && cid !== Number(filterCompanyId)) {
        return false;
      }
      return true;
    }
    if (isAdmin && activeWorkspace) {
      return cid === Number(activeWorkspace);
    }
    // Never prompt a finance-company head to bill projects outside their writable divisions
    return allowedFinanceCompanyIds.includes(cid);
  });

  const showAdminPopup =
    canCreateInvoices &&
    projectsNeedingInvoices.length > 0 &&
    !dismissedPopup &&
    !isModalOpen;

  const activeRecords: any[] = [];
  const completedRecords: any[] = [];

  visibleInvoices.forEach((inv: any) => {
    const proj = projects.find((p: any) => p.id === inv.project_id);
    const isProjectCompleted = Boolean(
      proj && (proj.status === "Completed" || proj.is_archived)
    );
    if (isProjectCompleted) completedRecords.push(inv);
    else activeRecords.push(inv);
  });

  const isReadOnlyModal = Boolean(
    selectedInvoice && !canEditCompanyInvoice(selectedInvoice.company_id)
  );

  const currentInvoicePayments = selectedInvoice
    ? invoicePayments.filter(
        (p: any) => Number(p.invoice_id) === Number(selectedInvoice.id)
      )
    : [];

  const subtotal = lineItems.reduce(
    (sum, item) => sum + item.quantity * item.rate,
    0
  );
  const taxAmount = (subtotal * formData.tax_rate) / 100;
  const grandTotal = subtotal + taxAmount - formData.discount_amount;
  const totalPaid = currentInvoicePayments.reduce(
    (sum: number, p: any) => sum + parseFloat(p.amount || 0),
    0
  );
  const balanceDue = Math.max(0, grandTotal - totalPaid);

  const issuingCompany = companies.find(
    (c: any) =>
      c.id === parseInt(formData.company_id || selectedInvoice?.company_id, 10)
  );
  const selectedCustomer = customers.find(
    (c: any) => c.id === parseInt(formData.customer_id, 10)
  );
  const linkedProject = projects.find(
    (p: any) =>
      p.id === parseInt(formData.project_id || selectedInvoice?.project_id, 10)
  );
  const internalBilledCompany = linkedProject?.internal_company_id
    ? companies.find((c: any) => c.id === linkedProject.internal_company_id)
    : null;

  const fallbackProjectLabel = selectedInvoice
    ? getInvoiceProjectName(selectedInvoice)
    : "";

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setIsInstantOpen(false);
    setPaymentFeedback(null);

    if (location.state?.returnTo) {
      navigate(location.state.returnTo, {
        state: {
          openProject: location.state.keepOpen,
          showLoadingMask: true,
        },
      });
    }
  };

  const openNewInvoice = () => {
    if (!canCreateInvoices) return;
    setSelectedInvoice(null);
    setIsInstantOpen(false);
    setPaymentFeedback(null);

    const prefillCompId =
      filterCompanyId !== "all" &&
      writeableCompanies.some(
        (c: any) => c.id?.toString() === filterCompanyId
      )
        ? filterCompanyId
        : writeableCompanies.some(
            (c: any) => c.id?.toString() === defaultCompanyIdStr
          )
        ? defaultCompanyIdStr
        : writeableCompanies[0]?.id?.toString() || "";

    const newForm = {
      company_id: prefillCompId,
      customer_id: "",
      project_id: "",
      invoice_number: `INV-${Math.floor(10000 + Math.random() * 90000)}`,
      issue_date: today,
      due_date: "",
      tax_rate: 0,
      discount_amount: 0,
      amount_paid: 0,
      status: "Pending",
    };
    const newItems = [{ description: "", quantity: 1, rate: 0 }];

    setFormData(newForm);
    setInitialFormData(newForm);
    setLineItems(newItems);
    setInitialLineItems(newItems);

    setShowPaymentForm(false);
    setIsModalOpen(true);
  };

  const handleReviewPending = () => {
    navigate("/projects", {
      state: { view: "pending_billing", showLoadingMask: true },
    });
  };

  const handleProjectSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const pid = e.target.value;
    if (!pid) {
      setFormData({ ...formData, project_id: "" });
      return;
    }
    const proj = projects.find((p: any) => p.id.toString() === pid);
    if (proj) {
      setFormData({
        ...formData,
        project_id: pid,
        company_id: proj.company_id.toString(),
        customer_id: proj.customer_id?.toString() || "",
      });
    }
  };

  const handleSaveInvoice = async () => {
    if (isReadOnlyModal) return;

    if (!formData.company_id) return alert("Select a company.");
    const compNum = parseInt(formData.company_id, 10);
    if (!canEditCompanyInvoice(compNum)) {
      return alert("You do not have write access for the selected company.");
    }
    if (!formData.customer_id && !linkedProject?.internal_company_id) {
      return alert("Select a customer or an internal project.");
    }
    if (!formData.due_date) return alert("Select a due date.");
    if (lineItems.some((i) => !i.description.trim())) {
      return alert("All line items must have a description.");
    }

    setIsSaving(true);
    try {
      let computedStatus = formData.status;
      if (totalPaid >= grandTotal && grandTotal > 0) computedStatus = "Paid";
      else if (totalPaid > 0 && totalPaid < grandTotal) {
        computedStatus = "Partially Paid";
      }

      const payload = {
        company_id: compNum,
        customer_id: formData.customer_id
          ? parseInt(formData.customer_id, 10)
          : null,
        project_id: formData.project_id
          ? parseInt(formData.project_id, 10)
          : null,
        invoice_number: formData.invoice_number,
        issue_date: formData.issue_date,
        due_date: formData.due_date,
        subtotal,
        tax_rate: formData.tax_rate,
        discount_amount: formData.discount_amount,
        total_amount: grandTotal,
        amount_paid: totalPaid,
        status: computedStatus,
      };

      let newInvoiceId = selectedInvoice?.id;

      if (!selectedInvoice) {
        const { data, error } = await supabase
          .from("invoices")
          .insert([payload])
          .select()
          .single();
        if (error) throw error;
        newInvoiceId = data.id;
      } else {
        const { error } = await supabase
          .from("invoices")
          .update(payload)
          .eq("id", selectedInvoice.id);
        if (error) throw error;
        await supabase
          .from("invoice_items")
          .delete()
          .eq("invoice_id", selectedInvoice.id);
      }

      const itemsToInsert = lineItems.map((item) => ({
        invoice_id: newInvoiceId,
        description: item.description,
        quantity: item.quantity,
        rate: item.rate,
        total: item.quantity * item.rate,
      }));
      await supabase.from("invoice_items").insert(itemsToInsert);

      await fetchAllData();
      handleCloseModal();
    } catch (error: any) {
      alert(`Error saving invoice: ${error.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleRecordPayment = async () => {
    if (isReadOnlyModal || !selectedInvoice) return;
    if (newPayment.amount <= 0) return alert("Enter a valid amount.");

    setIsSaving(true);
    setPaymentFeedback(null);
    try {
      const { error: paymentError } = await supabase
        .from("invoice_payments")
        .insert([
          {
            invoice_id: selectedInvoice.id,
            company_id: parseInt(formData.company_id, 10),
            project_id: formData.project_id
              ? parseInt(formData.project_id, 10)
              : null,
            amount: newPayment.amount,
            payment_date: newPayment.payment_date || today,
            payment_method: newPayment.payment_method,
            payment_category: newPayment.payment_category,
            reference_note: newPayment.reference_note.trim() || null,
            is_verified: false,
          },
        ]);
      if (paymentError) throw paymentError;

      const newTotalPaid = totalPaid + newPayment.amount;
      let newStatus = formData.status;
      if (newTotalPaid >= grandTotal && grandTotal > 0) newStatus = "Paid";
      else if (newTotalPaid > 0) newStatus = "Partially Paid";

      await supabase
        .from("invoices")
        .update({ amount_paid: newTotalPaid, status: newStatus })
        .eq("id", selectedInvoice.id);

      await fetchAllData();
      setShowPaymentForm(false);
      setNewPayment({
        amount: 0,
        payment_date: today,
        payment_method: "Bank Transfer",
        payment_category: "milestone",
        reference_note: "",
      });

      setFormData((prev) => ({ ...prev, status: newStatus }));
      setInitialFormData((prev: any) => ({ ...prev, status: newStatus }));
      setPaymentFeedback({
        type: "success",
        text: "Payment logged and queued for verification by Global Admin or Authorized Finance Team.",
      });
    } catch (error: any) {
      setPaymentFeedback({
        type: "error",
        text: error.message || "Error recording payment.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerifyPayment = async (paymentId: number, verify: boolean) => {
    if (!canVerifyPayments || !employeeId) return;
    setVerifyingId(paymentId);
    setPaymentFeedback(null);
    try {
      const { error } = await supabase.rpc("verify_project_payment", {
        p_payment_id: paymentId,
        p_actor_id: Number(employeeId),
        p_verified: verify,
      });
      if (error) throw error;
      await fetchAllData();
      setPaymentFeedback({
        type: "success",
        text: verify
          ? "Payment verified and revenue summary updated."
          : "Payment marked unverified.",
      });
    } catch (err: any) {
      setPaymentFeedback({
        type: "error",
        text: err.message || "Verification failed.",
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDeletePayment = async (paymentId: number) => {
    if (!isAdmin || !selectedInvoice) return;
    if (!window.confirm("Remove this payment record permanently?")) return;
    setIsSaving(true);
    setPaymentFeedback(null);
    try {
      const { error } = await supabase
        .from("invoice_payments")
        .delete()
        .eq("id", paymentId);
      if (error) throw error;

      const paymentToRemove = currentInvoicePayments.find(
        (p: any) => p.id === paymentId
      );
      const newTotalPaid = Math.max(
        0,
        totalPaid - (paymentToRemove ? parseFloat(paymentToRemove.amount || 0) : 0)
      );
      let newStatus = formData.status;
      if (newTotalPaid <= 0) newStatus = "Pending";
      else if (newTotalPaid < grandTotal) newStatus = "Partially Paid";

      await supabase
        .from("invoices")
        .update({ amount_paid: newTotalPaid, status: newStatus })
        .eq("id", selectedInvoice.id);
      await fetchAllData();

      setFormData((prev) => ({ ...prev, status: newStatus }));
      setInitialFormData((prev: any) => ({ ...prev, status: newStatus }));
    } catch (error: any) {
      setPaymentFeedback({
        type: "error",
        text: error.message || "Could not delete payment.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteInvoice = async () => {
    if (!isAdmin || !selectedInvoice) return;
    if (!window.confirm(`Delete invoice ${selectedInvoice.invoice_number}?`)) {
      return;
    }
    const { error } = await supabase
      .from("invoices")
      .delete()
      .eq("id", selectedInvoice.id);
    if (error) {
      alert(error.message);
      return;
    }
    await fetchAllData();
    handleCloseModal();
  };

  const handlePrint = () => window.print();

  const exportCSV = () => {
    const headers = [
      "Invoice Number",
      "Company",
      "Customer",
      "Project",
      "Issue Date",
      "Due Date",
      "Total Amount",
      "Amount Paid",
      "Status",
    ];

    const rows = visibleInvoices.map((inv: any) => {
      const custName =
        customers.find((c: any) => c.id === inv.customer_id)?.name ||
        (projects.find((p: any) => p.id === inv.project_id)
          ?.internal_company_id
          ? "Internal Transfer"
          : "Client");
      return [
        inv.invoice_number,
        getInvoiceCompanyName(inv),
        custName,
        getInvoiceProjectName(inv) || "None",
        inv.issue_date || "",
        inv.due_date || "",
        inv.total_amount || 0,
        inv.amount_paid || 0,
        getDynamicStatus(inv),
      ];
    });

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.map(csvEscape).join(","), ...rows.map((r) => r.map(csvEscape).join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Client_Invoices_${today}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "Paid":
        return "bg-emerald-50 text-emerald-600 border-emerald-200";
      case "Partially Paid":
        return "bg-blue-50 text-blue-600 border-blue-200";
      case "Overdue":
        return "bg-rose-50 text-rose-600 border-rose-200 shadow-sm";
      case "Pending":
        return "bg-amber-50 text-amber-600 border-amber-200";
      case "Cancelled":
        return "bg-slate-50 text-slate-500 border-slate-200";
      default:
        return "bg-slate-50 text-slate-500 border-slate-200";
    }
  };

  const renderCard = (inv: any) => {
    const status = getDynamicStatus(inv);
    const proj = projects.find((p: any) => p.id === inv.project_id);
    const projStatus = proj?.status || "Active";
    const projName = getInvoiceProjectName(inv);
    const compName = getInvoiceCompanyName(inv);
    const readOnlyCard = !canEditCompanyInvoice(inv.company_id);

    const gridClientName = inv.customer_id
      ? customers.find((c: any) => c.id === inv.customer_id)?.name || compName
      : proj?.internal_company_id
      ? `${
          companies.find((c: any) => c.id === proj.internal_company_id)?.name ||
          "Subsidiary"
        } (Internal)`
      : compName;

    return (
      <motion.div
        key={inv.id}
        layout
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        onClick={() => openViewInvoice(inv, false)}
        className="bg-white rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm hover:shadow-md hover:border-blue-200 transition-all flex flex-col relative overflow-hidden group cursor-pointer p-4 sm:p-6"
      >
        <div className="flex justify-between items-start mb-3 sm:mb-4 gap-2">
          <div className="flex flex-col min-w-0 pr-2">
            <div className="flex items-center gap-2">
              <span className="text-[13px] sm:text-[14px] font-black text-slate-900 truncate">
                {inv.invoice_number}
              </span>
              {readOnlyCard && (
                <span className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-500">
                  <Lock className="h-2.5 w-2.5" /> Read-Only
                </span>
              )}
            </div>
            {proj && (
              <div className="flex items-center gap-1.5 mt-1.5 print:hidden">
                <div
                  className={`h-1.5 w-1.5 rounded-full ${
                    projStatus === "Completed" || proj.is_archived
                      ? "bg-slate-400"
                      : "bg-emerald-500"
                  }`}
                ></div>
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                  {proj.is_archived ? "Archived" : `${projStatus} Project`}
                </span>
              </div>
            )}
          </div>
          <span
            className={`px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md sm:rounded-lg text-[8px] sm:text-[9px] font-bold uppercase tracking-widest shrink-0 border shadow-sm ${getStatusStyle(
              status
            )}`}
          >
            {status}
          </span>
        </div>
        <div className="space-y-1 sm:space-y-1.5 mb-4 sm:mb-6">
          <p className="text-[11px] sm:text-[12px] font-medium text-slate-600 flex items-center gap-1.5 sm:gap-2 truncate">
            <UserSquare2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{gridClientName}</span>
          </p>
          {projName && (
            <p className="text-[11px] sm:text-[12px] font-medium text-slate-600 flex items-center gap-1.5 sm:gap-2 truncate">
              <Building2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{projName}</span>
            </p>
          )}
          {canFilterByCompany && (
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
              {compName}
            </p>
          )}
        </div>
        <div className="mt-auto pt-3 sm:pt-4 border-t border-slate-50 flex justify-between items-end">
          <div>
            <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
              Due Date
            </p>
            <p
              className={`text-[11px] sm:text-[12px] font-bold ${
                status === "Overdue" ? "text-rose-500" : "text-slate-800"
              }`}
            >
              {inv.due_date
                ? new Date(inv.due_date).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                  })
                : "TBD"}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[8px] sm:text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
              Total
            </p>
            <p className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
              ₹{(inv.total_amount || 0).toLocaleString()}
            </p>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <>
      <div className="max-w-[1200px] mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-700 pb-8 relative z-0 print:p-0 print:m-0">
        <div className="absolute inset-0 pointer-events-none z-[-1] overflow-hidden print:hidden">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCI+PGNpcmNsZSBjeD0iMiIgY3k9IjIiIHI9IjEiIGZpbGw9InJnYmEoMTQ4LCAxNjMsIDE4NCwgMC4wOCkiLz48L3N2Zz4=')] [mask-image:linear-gradient(to_bottom,white,transparent)]" />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6 print:hidden">
          <div>
            <p className="text-[9px] sm:text-[11px] font-bold text-blue-600 uppercase tracking-[0.2em] mb-1.5 sm:mb-2 bg-blue-50 inline-block px-2.5 sm:px-3 py-1 rounded-full">
              {canViewGroupInvoices && !isAdmin
                ? "Billing & Reconciliation"
                : "Billing & Ledger"}
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-slate-900 mt-1 sm:mt-2">
              Invoices.
            </h1>
          </div>
          <div className="flex gap-2 sm:gap-3">
            <button
              onClick={exportCSV}
              className="flex-1 sm:flex-none bg-white border border-slate-200 text-slate-700 shadow-sm hover:shadow-md hover:-translate-y-0.5 px-3 sm:px-5 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-[13px] font-bold transition-all flex items-center justify-center shrink-0"
            >
              <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />{" "}
              Export CSV
            </button>
            {canCreateInvoices && (
              <button
                onClick={openNewInvoice}
                className="flex-1 sm:flex-none bg-gradient-to-r from-blue-900 to-indigo-800 text-white shadow-lg shadow-blue-900/20 hover:shadow-xl hover:-translate-y-0.5 px-3 sm:px-6 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-[13px] font-bold transition-all flex items-center justify-center shrink-0"
              >
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />{" "}
                Create <span className="hidden sm:inline ml-1">Invoice</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex gap-3 sm:gap-4 border-b border-slate-200 overflow-x-auto max-sm:[&::-webkit-scrollbar]:hidden mb-4 print:hidden">
          <button
            onClick={() => setActiveTab("active")}
            className={`pb-2.5 sm:pb-3 text-[12px] sm:text-sm font-bold tracking-wide transition-all border-b-2 whitespace-nowrap ${
              activeTab === "active"
                ? "border-blue-900 text-blue-900"
                : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            Active Financials
          </button>
          <button
            onClick={() => setActiveTab("completed")}
            className={`pb-2.5 sm:pb-3 text-[12px] sm:text-sm font-bold tracking-wide transition-all border-b-2 whitespace-nowrap ${
              activeTab === "completed"
                ? "border-blue-900 text-blue-900"
                : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            Completed & Archived
          </button>
        </div>

        <div className="bg-white p-2 rounded-xl sm:rounded-2xl border border-slate-100 shadow-sm print:hidden flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 h-3.5 sm:h-4 w-3.5 sm:w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by invoice ID, company, client, or project..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 sm:h-11 pl-9 sm:pl-11 pr-4 rounded-lg sm:rounded-xl border-none text-[13px] sm:text-sm font-medium outline-none bg-transparent focus:ring-0 placeholder:text-slate-400"
            />
          </div>

          {canFilterByCompany && (
            <div className="sm:w-64 shrink-0 border-t sm:border-t-0 sm:border-l border-slate-100 pt-2 sm:pt-0 sm:pl-2">
              <select
                value={filterCompanyId}
                onChange={(e) => setFilterCompanyId(e.target.value)}
                className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl bg-slate-50 border-none px-3 sm:px-4 text-[12px] sm:text-sm font-bold text-slate-700 outline-none cursor-pointer hover:bg-slate-100 transition-colors focus:ring-4 focus:ring-blue-500/10 appearance-none"
              >
                <option value="all">
                  {isAdmin || canViewGroupInvoices
                    ? "All Companies"
                    : "All Authorized Divisions"}
                </option>
                {filterableCompanies.map((c: any) => (
                  <option key={c.id} value={c.id.toString()}>
                    {c.name}
                    {c.status === "on_hold" ? " (On Hold)" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="sm:w-48 shrink-0 border-t sm:border-t-0 sm:border-l border-slate-100 pt-2 sm:pt-0 sm:pl-2">
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full h-10 sm:h-11 rounded-lg sm:rounded-xl bg-slate-50 border-none px-3 sm:px-4 text-[12px] sm:text-sm font-bold text-slate-700 outline-none cursor-pointer appearance-none"
            >
              <option value="All">All Statuses</option>
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        {activeTab === "active" && (
          <div className="space-y-8 print:hidden">
            {activeRecords.length === 0 ? (
              <div className="h-32 sm:h-48 border border-slate-200 border-dashed rounded-2xl sm:rounded-3xl flex items-center justify-center text-slate-400 bg-slate-50/50">
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest">
                  No active records found
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {activeRecords.map((inv) => renderCard(inv))}
              </div>
            )}
          </div>
        )}

        {activeTab === "completed" && (
          <div className="space-y-8 print:hidden">
            {completedRecords.length === 0 ? (
              <div className="h-32 sm:h-48 border border-slate-200 border-dashed rounded-2xl sm:rounded-3xl flex items-center justify-center text-slate-400 bg-slate-50/50">
                <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest">
                  No completed records found
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {completedRecords.map((inv) => renderCard(inv))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* PENDING INVOICE POPUP */}
      {createPortal(
        <AnimatePresence>
          {showAdminPopup && (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 50, scale: 0.95 }}
              transition={{
                delay: 0.4,
                type: "spring",
                damping: 20,
                stiffness: 200,
              }}
              className="fixed bottom-6 right-6 z-[100000] bg-white border border-amber-200 shadow-2xl shadow-amber-900/10 rounded-2xl p-5 w-[340px] max-w-[calc(100vw-3rem)] print:hidden"
            >
              <button
                onClick={() => setDismissedPopup(true)}
                className="absolute top-3 right-3 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-start gap-3 mb-4">
                <div className="h-10 w-10 bg-amber-50 rounded-full flex items-center justify-center shrink-0">
                  <AlertCircle className="h-5 w-5 text-amber-600" />
                </div>
                <div className="pt-1">
                  <h4 className="text-[13px] font-black text-slate-900 tracking-tight leading-tight">
                    Action Required
                  </h4>
                  <p className="text-[11px] font-medium text-slate-500 mt-1 leading-relaxed">
                    <strong>{projectsNeedingInvoices.length}</strong> project
                    {projectsNeedingInvoices.length > 1 ? "s are" : " is"}{" "}
                    awaiting initial invoice approval.
                  </p>
                </div>
              </div>

              <button
                onClick={handleReviewPending}
                className="w-full h-10 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs rounded-xl shadow-md transition-colors flex items-center justify-center gap-2"
              >
                Review Project Workspace <ExternalLink className="h-3 w-3" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* INVOICE MODAL */}
      {createPortal(
        <AnimatePresence>
          {isModalOpen && (
            <div className="fixed inset-0 z-[10000] flex flex-col items-center justify-center max-sm:px-4 max-sm:pt-20 max-sm:pb-[110px] sm:p-4 bg-slate-900/40 backdrop-blur-sm print:relative print:inset-auto print:p-0 print:bg-transparent">
              <motion.div
                initial={
                  isInstantOpen
                    ? { opacity: 1, y: 0, scale: 1 }
                    : { opacity: 0, y: 40, scale: 0.95 }
                }
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 40, scale: 0.95 }}
                transition={isInstantOpen ? { duration: 0 } : undefined}
                className="bg-white rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl w-full max-w-4xl max-h-full sm:max-h-[85svh] flex flex-col overflow-hidden border border-slate-100 mt-auto sm:mt-0 print:shadow-none print:border-none print:rounded-none print:max-h-none print:h-auto print:overflow-visible"
              >
                <div className="px-5 sm:px-8 pt-5 sm:pt-7 border-b border-slate-100 bg-[#FAFCFF] shrink-0 print:hidden">
                  <div className="flex items-center justify-between mb-4 sm:mb-5">
                    <div>
                      <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest px-2 sm:px-2.5 py-1 rounded-full text-blue-600 bg-blue-50">
                        {isReadOnlyModal
                          ? "Reconciliation View (Read-Only)"
                          : "Ledger Document"}
                      </span>
                      <h3 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight mt-1.5">
                        {selectedInvoice
                          ? `Invoice ${formData.invoice_number}`
                          : "Generate Invoice"}
                      </h3>
                    </div>
                    <div className="flex gap-2 sm:gap-3">
                      {selectedInvoice && (
                        <button
                          onClick={handlePrint}
                          className="h-8 w-8 sm:h-10 sm:w-10 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-500 hover:text-blue-600 shadow-sm transition-colors"
                        >
                          <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        </button>
                      )}
                      <button
                        onClick={handleCloseModal}
                        className="h-8 w-8 sm:h-10 sm:w-10 bg-white border border-slate-200 rounded-full flex items-center justify-center text-slate-400 hover:text-rose-600 shadow-sm transition-colors"
                      >
                        <X className="h-4 w-4 sm:h-5 sm:w-5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* PDF Print Canvas / Scrollable Body */}
                <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-8 lg:p-12 max-sm:[&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] sm:[&::-webkit-scrollbar]:w-1.5 sm:[&::-webkit-scrollbar-thumb]:bg-slate-200 sm:[&::-webkit-scrollbar-thumb]:rounded-full bg-white print:p-6 print:overflow-visible print:h-auto">
                  {isReadOnlyModal && (
                    <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-medium text-slate-600 print:hidden">
                      <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                      <span>
                        Read-only reconciliation view for{" "}
                        <strong className="text-slate-900">
                          {issuingCompany?.name ||
                            (selectedInvoice
                              ? getInvoiceCompanyName(selectedInvoice)
                              : "this company")}
                        </strong>
                        . Invoice line items cannot be modified here
                        {canVerifyPayments
                          ? ", but you can verify or unverify recorded payments below."
                          : "."}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row justify-between items-start mb-8 sm:mb-12 print:mb-6 gap-6 sm:gap-0">
                    <div>
                      {issuingCompany?.logo_url ? (
                        <img
                          src={issuingCompany.logo_url}
                          alt="Logo"
                          className="h-12 sm:h-16 w-auto object-contain mb-3 sm:mb-5 print:mb-2 print:h-12"
                        />
                      ) : (
                        <div className="h-10 w-10 sm:h-14 sm:w-14 rounded-xl sm:rounded-2xl bg-gradient-to-br from-slate-900 via-blue-900 to-blue-800 flex items-center justify-center text-white text-[16px] sm:text-[20px] font-black tracking-tighter mb-3 sm:mb-4 shadow-sm print:h-10 print:w-10 print:text-sm print:rounded-lg print:mb-2">
                          {issuingCompany?.name
                            ? issuingCompany.name.charAt(0)
                            : "Z"}
                        </div>
                      )}
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight print:text-lg">
                        {issuingCompany?.name ||
                          (selectedInvoice
                            ? getInvoiceCompanyName(selectedInvoice)
                            : "Zac Holdings")}
                      </h2>
                    </div>
                    <div className="text-left sm:text-right">
                      <h1 className="text-2xl sm:text-4xl font-light tracking-tight text-slate-300 uppercase print:text-2xl">
                        INVOICE
                      </h1>
                      <div className="mt-3 sm:mt-5 space-y-1 sm:space-y-1.5 print:mt-2 print:space-y-0.5">
                        <p className="text-[12px] sm:text-sm text-slate-800 font-bold print:text-xs">
                          <span className="text-slate-400 font-medium mr-2">
                            No:
                          </span>
                          {formData.invoice_number}
                        </p>
                        <p className="text-[12px] sm:text-sm text-slate-800 font-bold flex flex-row sm:items-center sm:justify-end print:text-xs">
                          <span className="text-slate-400 font-medium mr-2 w-10 sm:w-auto">
                            Date:
                          </span>
                          {isReadOnlyModal ? (
                            <span>
                              {formData.issue_date
                                ? new Date(
                                    formData.issue_date
                                  ).toLocaleDateString()
                                : "N/A"}
                            </span>
                          ) : (
                            <>
                              <input
                                type="date"
                                value={formData.issue_date}
                                onChange={(e) =>
                                  setFormData({
                                    ...formData,
                                    issue_date: e.target.value,
                                  })
                                }
                                className="border-none bg-transparent outline-none cursor-pointer sm:text-right w-32 print:hidden"
                              />
                              <span className="hidden print:inline">
                                {formData.issue_date
                                  ? new Date(
                                      formData.issue_date
                                    ).toLocaleDateString()
                                  : ""}
                              </span>
                            </>
                          )}
                        </p>
                        <p className="text-[12px] sm:text-sm text-slate-800 font-bold flex flex-row sm:items-center sm:justify-end print:text-xs">
                          <span className="text-slate-400 font-medium mr-2 w-10 sm:w-auto">
                            Due:
                          </span>
                          {isReadOnlyModal ? (
                            <span className="text-rose-500">
                              {formData.due_date
                                ? new Date(
                                    formData.due_date
                                  ).toLocaleDateString()
                                : "N/A"}
                            </span>
                          ) : (
                            <>
                              <input
                                type="date"
                                value={formData.due_date}
                                onChange={(e) =>
                                  setFormData({
                                    ...formData,
                                    due_date: e.target.value,
                                  })
                                }
                                className="border-none bg-transparent outline-none cursor-pointer text-rose-500 sm:text-right w-32 print:hidden"
                              />
                              <span className="hidden print:inline text-rose-500">
                                {formData.due_date
                                  ? new Date(
                                      formData.due_date
                                    ).toLocaleDateString()
                                  : "N/A"}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-8 mb-6 sm:mb-10 p-4 sm:p-6 bg-slate-50 rounded-2xl sm:rounded-3xl border border-slate-100 print:bg-transparent print:border-none print:p-0 print:mb-6 print:gap-4">
                    {!isReadOnlyModal &&
                      ((isAdmin && !activeWorkspace) ||
                        writeableCompanies.length > 1) && (
                        <div className="print:hidden">
                          <p className="text-[9px] sm:text-[10px] font-bold text-blue-500 uppercase tracking-widest mb-1.5 sm:mb-2">
                            Issuing Subsidiary
                          </p>
                          <select
                            value={formData.company_id}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                company_id: e.target.value,
                                customer_id: "",
                                project_id: "",
                              })
                            }
                            className="w-full bg-transparent text-[14px] sm:text-lg font-bold text-slate-900 outline-none cursor-pointer border-b border-slate-200 pb-1"
                          >
                            <option value="" disabled>
                              -- Select Company --
                            </option>
                            {writeableCompanies.map((c: any) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                                {c.status === "on_hold" ? " (On Hold)" : ""}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                    <div className="sm:col-span-1 md:col-span-1 print:col-span-2">
                      <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 sm:mb-2 print:text-[8px] print:mb-1">
                        Billed To{" "}
                        {!isReadOnlyModal && (
                          <span className="text-rose-500 print:hidden">*</span>
                        )}
                      </p>

                      {isReadOnlyModal ? (
                        <div className="text-slate-800">
                          <h3 className="text-sm sm:text-lg font-bold">
                            {selectedCustomer?.name ||
                              internalBilledCompany?.name ||
                              "External Client"}
                          </h3>
                        </div>
                      ) : linkedProject?.internal_company_id ? (
                        <>
                          <div className="w-full bg-blue-50/50 text-[14px] sm:text-lg font-bold text-blue-900 border-b border-slate-200 pb-1 print:hidden px-2 rounded-t-lg truncate">
                            {internalBilledCompany?.name || "Internal Company"}{" "}
                            (In-House)
                          </div>
                          <div className="hidden print:block text-slate-800">
                            <h3 className="text-sm font-bold">
                              {internalBilledCompany?.name ||
                                "Internal Company"}
                            </h3>
                            <p className="text-xs mt-1 text-slate-500 leading-relaxed max-w-xs">
                              Internal Sub-Contract / Operations Transfer
                            </p>
                          </div>
                        </>
                      ) : (
                        <>
                          <select
                            value={formData.customer_id}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                customer_id: e.target.value,
                              })
                            }
                            disabled={
                              !formData.company_id &&
                              isAdmin &&
                              !activeWorkspace
                            }
                            className="w-full bg-transparent text-[14px] sm:text-lg font-bold text-slate-900 outline-none cursor-pointer border-b border-slate-200 pb-1 disabled:opacity-50 print:hidden truncate"
                          >
                            <option value="">-- Select Client --</option>
                            {availableCustomers.map((c: any) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <div className="hidden print:block text-slate-800">
                            <h3 className="text-sm font-bold">
                              {selectedCustomer?.name || "Client Name"}
                            </h3>
                            {selectedCustomer?.phone && (
                              <p className="text-xs mt-0.5 font-medium">
                                {selectedCustomer.phone}
                              </p>
                            )}
                            <p className="text-xs mt-1 text-slate-500 leading-relaxed max-w-xs">
                              {selectedCustomer?.address ||
                                "Address details pending update..."}
                            </p>
                          </div>
                        </>
                      )}
                    </div>

                    <div
                      className={`${
                        !isReadOnlyModal &&
                        ((isAdmin && !activeWorkspace) ||
                          writeableCompanies.length > 1)
                          ? ""
                          : "sm:col-span-1 md:col-span-2"
                      } print:col-span-1 print:text-right`}
                    >
                      <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5 sm:mb-2 print:text-[8px] print:mb-1">
                        Linked Project{" "}
                        {!isReadOnlyModal && (
                          <span className="print:hidden">(Optional)</span>
                        )}
                      </p>
                      {isReadOnlyModal ? (
                        <h3 className="text-sm sm:text-lg font-bold text-blue-800">
                          {linkedProject?.name ||
                            fallbackProjectLabel ||
                            "Standalone Services"}
                        </h3>
                      ) : (
                        <>
                          <select
                            value={formData.project_id}
                            onChange={handleProjectSelect}
                            className="w-full bg-transparent text-[14px] sm:text-lg font-bold text-blue-800 outline-none cursor-pointer border-b border-slate-200 pb-1 disabled:opacity-50 print:hidden truncate"
                          >
                            <option value="">-- Standalone Invoice --</option>
                            {availableProjects.map((p: any) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                                {p.is_archived ? " (Archived)" : ""}
                              </option>
                            ))}
                          </select>
                          <div className="hidden print:block text-slate-800">
                            <h3 className="text-sm font-bold text-blue-800">
                              {linkedProject?.name || "Standalone Services"}
                            </h3>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Line Items Table */}
                  <div className="mb-8 sm:mb-10 print:mb-4">
                    <div className="overflow-x-auto max-sm:[&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                      <div className="min-w-[500px]">
                        <div className="grid grid-cols-12 gap-2 sm:gap-4 pb-2 sm:pb-3 border-b border-slate-200 text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest px-2 print:pb-1 print:text-[8px]">
                          <div className="col-span-6">Description</div>
                          <div className="col-span-2 text-center">Qty</div>
                          <div className="col-span-2 text-right">Rate</div>
                          <div className="col-span-2 text-right">Amount</div>
                        </div>

                        <div className="space-y-2 mt-2 sm:mt-3 print:mt-2 print:space-y-0 text-slate-800">
                          {lineItems.map((item, index) => (
                            <div
                              key={index}
                              className="grid grid-cols-12 gap-2 sm:gap-4 items-center group print:break-inside-avoid print:py-1"
                            >
                              <div className="col-span-6 relative">
                                {isReadOnlyModal ? (
                                  <span className="block text-[13px] font-medium pl-2 py-2">
                                    {item.description || "-"}
                                  </span>
                                ) : (
                                  <>
                                    <input
                                      type="text"
                                      placeholder="Item description..."
                                      value={item.description}
                                      onChange={(e) => {
                                        const newItems = [...lineItems];
                                        newItems[index].description =
                                          e.target.value;
                                        setLineItems(newItems);
                                      }}
                                      className="w-full h-10 sm:h-11 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-500 outline-none text-[12px] sm:text-[14px] font-medium transition-all px-2 print:hidden"
                                    />
                                    <span className="hidden print:block text-xs font-bold pl-2">
                                      {item.description || "-"}
                                    </span>
                                    {index > 0 && (
                                      <button
                                        onClick={() =>
                                          setLineItems(
                                            lineItems.filter(
                                              (_, i) => i !== index
                                            )
                                          )
                                        }
                                        className="absolute -left-6 top-2 sm:top-3 text-rose-300 hover:text-rose-500 opacity-100 sm:opacity-0 group-hover:opacity-100 transition-opacity print:hidden"
                                      >
                                        <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                              <div className="col-span-2">
                                {isReadOnlyModal ? (
                                  <span className="block text-[13px] font-medium text-center">
                                    {item.quantity}
                                  </span>
                                ) : (
                                  <>
                                    <input
                                      type="number"
                                      value={item.quantity}
                                      onChange={(e) => {
                                        const newItems = [...lineItems];
                                        newItems[index].quantity =
                                          parseFloat(e.target.value) || 0;
                                        setLineItems(newItems);
                                      }}
                                      className="w-full h-10 sm:h-11 bg-transparent text-center border-b border-transparent hover:border-slate-200 focus:border-blue-500 outline-none text-[12px] sm:text-[14px] font-bold transition-all print:hidden"
                                    />
                                    <span className="hidden print:block text-xs font-medium text-center">
                                      {item.quantity}
                                    </span>
                                  </>
                                )}
                              </div>
                              <div className="col-span-2">
                                {isReadOnlyModal ? (
                                  <span className="block text-[13px] font-medium text-right">
                                    ₹{item.rate.toLocaleString()}
                                  </span>
                                ) : (
                                  <>
                                    <input
                                      type="number"
                                      value={item.rate}
                                      onChange={(e) => {
                                        const newItems = [...lineItems];
                                        newItems[index].rate =
                                          parseFloat(e.target.value) || 0;
                                        setLineItems(newItems);
                                      }}
                                      className="w-full h-10 sm:h-11 bg-transparent text-right border-b border-transparent hover:border-slate-200 focus:border-blue-500 outline-none text-[12px] sm:text-[14px] font-bold transition-all print:hidden"
                                    />
                                    <span className="hidden print:block text-xs font-medium text-right">
                                      ₹{item.rate.toLocaleString()}
                                    </span>
                                  </>
                                )}
                              </div>
                              <div className="col-span-2 text-right px-2 font-bold text-[12px] sm:text-[14px] print:text-xs">
                                ₹{(item.quantity * item.rate).toLocaleString()}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    {!isReadOnlyModal && (
                      <button
                        onClick={() =>
                          setLineItems([
                            ...lineItems,
                            { description: "", quantity: 1, rate: 0 },
                          ])
                        }
                        className="mt-3 sm:mt-4 text-[10px] sm:text-[11px] font-bold text-blue-600 uppercase tracking-widest hover:bg-blue-50 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg transition-colors print:hidden flex items-center"
                      >
                        <Plus className="h-3 sm:h-3.5 w-3 sm:w-3.5 mr-1" /> Add
                        Item
                      </button>
                    )}
                  </div>

                  {/* Totals */}
                  <div className="flex justify-end border-t border-slate-100 pt-5 sm:pt-6 print:pt-4 print:break-inside-avoid">
                    <div className="w-full max-w-sm space-y-3 sm:space-y-4 print:space-y-1.5">
                      <div className="flex justify-between items-center text-[12px] sm:text-sm font-bold text-slate-600 px-2 sm:px-4 print:px-2 print:text-xs">
                        <span className="uppercase tracking-widest text-[9px] sm:text-[10px] print:text-[8px]">
                          Subtotal
                        </span>
                        <span>₹{subtotal.toLocaleString()}</span>
                      </div>

                      <div className="flex justify-between items-center text-[12px] sm:text-sm font-bold text-slate-600 px-2 sm:px-4 print:px-2 print:text-xs">
                        <span className="uppercase tracking-widest text-[9px] sm:text-[10px] print:text-[8px] flex items-center gap-2">
                          Tax (%)
                          {isReadOnlyModal ? (
                            <span className="text-slate-800">
                              {formData.tax_rate}%
                            </span>
                          ) : (
                            <>
                              <input
                                type="number"
                                value={formData.tax_rate}
                                onChange={(e) =>
                                  setFormData({
                                    ...formData,
                                    tax_rate: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-12 sm:w-16 bg-slate-50 border border-slate-200 rounded p-1 text-center outline-none print:hidden"
                              />
                              <span className="hidden print:inline text-slate-800">
                                {formData.tax_rate}%
                              </span>
                            </>
                          )}
                        </span>
                        <span>₹{taxAmount.toLocaleString()}</span>
                      </div>

                      <div className="flex justify-between items-center text-[12px] sm:text-sm font-bold text-slate-600 px-2 sm:px-4 print:px-2 print:text-xs">
                        <span className="uppercase tracking-widest text-[9px] sm:text-[10px] print:text-[8px] flex items-center gap-2">
                          Discount (₹)
                          {isReadOnlyModal ? (
                            <span className="text-rose-500">
                              ₹{formData.discount_amount.toLocaleString()}
                            </span>
                          ) : (
                            <>
                              <input
                                type="number"
                                value={formData.discount_amount}
                                onChange={(e) =>
                                  setFormData({
                                    ...formData,
                                    discount_amount:
                                      parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 sm:w-24 bg-slate-50 border border-slate-200 rounded p-1 text-center outline-none text-rose-500 print:hidden"
                              />
                              <span className="hidden print:inline text-rose-500">
                                ₹{formData.discount_amount.toLocaleString()}
                              </span>
                            </>
                          )}
                        </span>
                        <span className="text-rose-500">
                          - ₹{formData.discount_amount.toLocaleString()}
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-[14px] sm:text-sm font-bold text-slate-600 px-2 sm:px-4 pt-3 sm:pt-4 border-t border-slate-100 print:px-2 print:pt-2 print:text-xs">
                        <span className="uppercase tracking-widest text-[10px] print:text-[8px] text-slate-800">
                          Grand Total
                        </span>
                        <span className="text-slate-900 text-[16px] sm:text-base font-black">
                          ₹{grandTotal.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Transaction Ledger & Dynamic Payment Verification */}
                  {selectedInvoice && (
                    <div className="mt-8 sm:mt-12 border-t border-slate-100 pt-6 sm:pt-8 print:mt-6 print:pt-4 print:break-inside-avoid">
                      {paymentFeedback && (
                        <div
                          className={`mb-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold print:hidden ${
                            paymentFeedback.type === "error"
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}
                        >
                          {paymentFeedback.type === "error" ? (
                            <AlertCircle className="h-4 w-4 shrink-0" />
                          ) : (
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                          )}
                          <span>{paymentFeedback.text}</span>
                        </div>
                      )}

                      {!isReadOnlyModal &&
                        (!showPaymentForm ? (
                          <button
                            onClick={() => setShowPaymentForm(true)}
                            className="mb-4 sm:mb-5 text-[10px] sm:text-[11px] font-bold text-emerald-600 uppercase tracking-widest hover:bg-emerald-50 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg transition-colors print:hidden flex items-center"
                          >
                            <Plus className="h-3 sm:h-3.5 w-3 sm:w-3.5 mr-1" />{" "}
                            Record New Payment
                          </button>
                        ) : (
                          <div className="mb-4 sm:mb-5 p-4 sm:p-5 bg-white border border-emerald-100 rounded-xl sm:rounded-2xl shadow-sm print:hidden">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-4">
                              <div>
                                <label className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase block mb-1">
                                  Category
                                </label>
                                <select
                                  value={newPayment.payment_category}
                                  onChange={(e) =>
                                    setNewPayment({
                                      ...newPayment,
                                      payment_category: e.target
                                        .value as PaymentCategory,
                                    })
                                  }
                                  className="w-full h-10 border border-slate-200 rounded-lg px-3 outline-none focus:border-emerald-500 font-medium text-[12px] sm:text-sm cursor-pointer"
                                >
                                  <option value="advance">Advance</option>
                                  <option value="milestone">Milestone</option>
                                  <option value="final">Final</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase block mb-1">
                                  Amount (₹)
                                </label>
                                <input
                                  type="number"
                                  value={newPayment.amount}
                                  onChange={(e) =>
                                    setNewPayment({
                                      ...newPayment,
                                      amount: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full h-10 border border-slate-200 rounded-lg px-3 outline-none focus:border-emerald-500 font-bold text-[12px] sm:text-sm"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase block mb-1">
                                  Date
                                </label>
                                <input
                                  type="date"
                                  value={newPayment.payment_date}
                                  onChange={(e) =>
                                    setNewPayment({
                                      ...newPayment,
                                      payment_date: e.target.value,
                                    })
                                  }
                                  className="w-full h-10 border border-slate-200 rounded-lg px-3 outline-none focus:border-emerald-500 font-medium text-[12px] sm:text-sm"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase block mb-1">
                                  Method
                                </label>
                                <select
                                  value={newPayment.payment_method}
                                  onChange={(e) =>
                                    setNewPayment({
                                      ...newPayment,
                                      payment_method: e.target.value,
                                    })
                                  }
                                  className="w-full h-10 border border-slate-200 rounded-lg px-3 outline-none focus:border-emerald-500 font-medium text-[12px] sm:text-sm cursor-pointer"
                                >
                                  <option>Bank Transfer</option>
                                  <option>Cash</option>
                                  <option>Credit Card</option>
                                  <option>UPI / Online</option>
                                </select>
                              </div>
                              <div>
                                <label className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase block mb-1">
                                  Reference (Opt)
                                </label>
                                <input
                                  type="text"
                                  value={newPayment.reference_note}
                                  onChange={(e) =>
                                    setNewPayment({
                                      ...newPayment,
                                      reference_note: e.target.value,
                                    })
                                  }
                                  placeholder="Txn ID..."
                                  className="w-full h-10 border border-slate-200 rounded-lg px-3 outline-none focus:border-emerald-500 font-medium text-[12px] sm:text-sm"
                                />
                              </div>
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => setShowPaymentForm(false)}
                                className="h-9 px-4 text-[11px] sm:text-xs font-bold text-slate-500 hover:bg-slate-50 rounded-lg border border-slate-200"
                              >
                                Cancel
                              </button>
                              <button
                                onClick={handleRecordPayment}
                                disabled={isSaving}
                                className="h-9 px-6 text-[11px] sm:text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm disabled:opacity-50"
                              >
                                {isSaving ? "Saving..." : "Submit Payment"}
                              </button>
                            </div>
                          </div>
                        ))}

                      <h3 className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3 sm:mb-4 print:text-[8px] print:mb-2">
                        Transaction Ledger
                      </h3>

                      <div className="space-y-2 sm:space-y-3 print:space-y-1">
                        {currentInvoicePayments.length === 0 ? (
                          <p className="text-[12px] sm:text-sm text-slate-400 italic print:text-xs">
                            No payments recorded.
                          </p>
                        ) : (
                          currentInvoicePayments.map((payment: any) => {
                            const catKey = (payment.payment_category ||
                              "milestone") as PaymentCategory;
                            const catMeta =
                              CATEGORY_META[catKey] || CATEGORY_META.milestone;
                            const isBusy = verifyingId === payment.id;

                            return (
                              <div
                                key={payment.id}
                                className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 bg-slate-50 p-3 sm:p-4 rounded-lg sm:rounded-xl border border-slate-100 print:bg-transparent print:border-none print:p-0 print:border-b print:border-slate-50 print:pb-1"
                              >
                                <div className="flex items-center gap-2 sm:gap-3 print:gap-2 min-w-0 pr-2">
                                  <div
                                    className={`h-6 w-6 sm:h-8 sm:w-8 rounded-full flex items-center justify-center shrink-0 print:hidden ${
                                      payment.is_verified
                                        ? "bg-emerald-100 text-emerald-600"
                                        : "bg-amber-100 text-amber-700"
                                    }`}
                                  >
                                    {payment.is_verified ? (
                                      <ShieldCheck className="h-3 w-3 sm:h-4 sm:w-4" />
                                    ) : (
                                      <Clock className="h-3 w-3 sm:h-4 sm:w-4" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <p className="text-[12px] sm:text-sm font-bold text-slate-900 print:text-xs truncate">
                                        {payment.payment_method}
                                      </p>
                                      <span
                                        className={`rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider print:hidden ${catMeta.cls}`}
                                      >
                                        {catMeta.label}
                                      </span>
                                      {payment.is_verified ? (
                                        <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-700 print:hidden">
                                          Verified
                                        </span>
                                      ) : (
                                        <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800 print:hidden">
                                          Pending Verification
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[9px] sm:text-[10px] text-slate-500 uppercase tracking-widest mt-0.5 print:text-[8px] truncate">
                                      {payment.payment_date
                                        ? new Date(
                                            payment.payment_date
                                          ).toLocaleDateString()
                                        : "—"}{" "}
                                      {payment.reference_note &&
                                        `• Ref: ${payment.reference_note}`}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center justify-end gap-2 sm:gap-3 shrink-0">
                                  <p className="text-[13px] sm:text-base font-bold text-emerald-600 print:text-xs">
                                    ₹{parseFloat(payment.amount || 0).toLocaleString()}
                                  </p>
                                  {canVerifyPayments && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleVerifyPayment(
                                          payment.id,
                                          !payment.is_verified
                                        )
                                      }
                                      className={`print:hidden inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                                        payment.is_verified
                                          ? "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                          : "bg-emerald-600 text-white hover:bg-emerald-700"
                                      }`}
                                    >
                                      {isBusy ? (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      ) : payment.is_verified ? (
                                        <RotateCcw className="h-3 w-3" />
                                      ) : (
                                        <ShieldCheck className="h-3 w-3" />
                                      )}
                                      {payment.is_verified
                                        ? "Unverify"
                                        : "Verify"}
                                    </button>
                                  )}
                                  {isAdmin && (
                                    <button
                                      onClick={() =>
                                        handleDeletePayment(payment.id)
                                      }
                                      className="text-rose-400 hover:text-rose-600 print:hidden bg-rose-50 p-1.5 rounded-lg"
                                      title="Delete payment"
                                    >
                                      <Trash2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <div
                        className={`flex justify-between items-center text-xl sm:text-2xl font-black text-slate-900 bg-slate-50 p-4 sm:p-6 rounded-2xl sm:rounded-3xl mt-5 sm:mt-6 border border-slate-100 print:bg-transparent print:border-none print:px-2 print:py-2 print:mt-4 print:text-lg ${
                          balanceDue <= 0 ? "print:hidden" : ""
                        }`}
                      >
                        <span className="uppercase tracking-widest text-[10px] sm:text-[12px] print:text-[10px] text-slate-400">
                          Balance Due
                        </span>
                        <span>₹{balanceDue.toLocaleString()}</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="p-4 sm:p-6 border-t border-slate-100 bg-[#FAFCFF] flex justify-between items-center shrink-0 print:hidden pb-[max(1rem,env(safe-area-inset-bottom))]">
                  {selectedInvoice && isAdmin ? (
                    <div className="flex gap-2 sm:gap-3">
                      <button
                        onClick={handleDeleteInvoice}
                        className="border border-rose-200 text-rose-600 bg-white hover:bg-rose-50 rounded-xl h-10 sm:h-12 px-4 sm:px-5 flex items-center justify-center shadow-sm transition-colors"
                        title="Delete invoice"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div></div>
                  )}

                  <div className="flex gap-2 sm:gap-3">
                    <button
                      onClick={handleCloseModal}
                      className="rounded-xl border border-slate-200 bg-white h-10 sm:h-12 px-4 sm:px-8 font-bold text-[12px] sm:text-sm text-slate-600 hover:bg-slate-50 shadow-sm transition-colors"
                    >
                      Close
                    </button>
                    {!isReadOnlyModal && (
                      <button
                        onClick={handleSaveInvoice}
                        disabled={isSaving || !hasChanges}
                        className={`text-white rounded-xl h-10 sm:h-12 px-6 sm:px-10 font-bold text-[12px] sm:text-sm transition-all ${
                          isSaving || !hasChanges
                            ? "bg-slate-300 opacity-50 cursor-not-allowed shadow-none"
                            : "bg-gradient-to-r from-blue-900 to-indigo-800 shadow-md shadow-blue-900/20 hover:shadow-lg hover:-translate-y-0.5"
                        }`}
                      >
                        {isSaving ? "Saving..." : "Save Invoice"}
                      </button>
                    )}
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