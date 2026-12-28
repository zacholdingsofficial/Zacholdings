import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit2,
  Loader2,
  Lock,
  Plus,
  Receipt,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "../../../../supabase";
import { useAuthStore } from "../../../../store/authStore";
import { useDataStore } from "../../../../store/dataStore";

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

const todayISO = () => new Date().toLocaleDateString("en-CA");
const money = (n: number) => "₹" + Number(n || 0).toLocaleString("en-IN");

export default function FinanceTab({
  formData,
  selectedProject,
  invoices,
  grossMargin,
  marginPercent,
  totalCosts,
  totalAllocations,
  totalOpEx,
  hasAllocationChanges,
  handleSaveAllocations,
  isSaving,
  allocationsForm,
  setAllocationsForm,
  getAvatar,
  paymentForm,
  setPaymentForm,
  salaryPayments,
  handleRecordProjectPayment,
  expandedFinanceEmpId,
  setExpandedFinanceEmpId,
  editingPaymentId,
  setEditingPaymentId,
  editPaymentForm,
  setEditPaymentForm,
  handleUpdateProjectPayment,
  handleDeleteProjectPayment,
}: any) {
  const { role, employeeId, permissions } = useAuthStore() as any;
  const {
    companies,
    employees,
    invoicePayments,
    projectRevenueSummary,
    fetchAllData,
  } = useDataStore() as any;

  // Mini Revenue Tracker local state
  const [showClientPayForm, setShowClientPayForm] = useState(false);
  const [trackerBusy, setTrackerBusy] = useState(false);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [trackerFeedback, setTrackerFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [clientPayForm, setClientPayForm] = useState({
    payment_category: "milestone" as PaymentCategory,
    amount: "",
    payment_date: todayISO(),
    payment_method: "Bank Transfer",
    reference_note: "",
  });

  const isGlobalAdmin = useMemo(() => {
    const me = (employees || []).find(
      (e: any) => Number(e.id) === Number(employeeId)
    );
    return (
      role === "admin" ||
      me?.access_level === "admin" ||
      (me?.company_roles || []).some((cr: any) => cr.access_level === "admin")
    );
  }, [role, employeeId, employees]);

  // Dynamic payment verification authority: Global Admin or direct head/ops_manager
  // of an active company with can_verify_payments = true
  const canVerifyPayments = useMemo(() => {
    if (isGlobalAdmin || permissions?.canVerifyPayments) return true;
    const me = (employees || []).find(
      (e: any) => Number(e.id) === Number(employeeId)
    );
    if (!me || me.is_active === false) return false;

    const verifierCompanyIds = new Set<number>(
      (companies || [])
        .filter(
          (c: any) => c.status === "active" && c.can_verify_payments === true
        )
        .map((c: any) => Number(c.id))
    );
    if (verifierCompanyIds.size === 0) return false;

    if (
      me.company_id != null &&
      verifierCompanyIds.has(Number(me.company_id)) &&
      (me.access_level === "head" || me.access_level === "ops_manager")
    ) {
      return true;
    }

    return (me.company_roles || []).some(
      (cr: any) =>
        cr.company_id != null &&
        verifierCompanyIds.has(Number(cr.company_id)) &&
        (cr.access_level === "head" || cr.access_level === "ops_manager")
    );
  }, [isGlobalAdmin, permissions, employeeId, employees, companies]);

  // All incoming client payments linked to this project (direct project_id or via invoice_id)
  const projectInvoiceIds = useMemo(() => {
    const set = new Set<number>();
    if (!selectedProject?.id) return set;
    (invoices || []).forEach((inv: any) => {
      if (String(inv.project_id) === String(selectedProject.id)) {
        set.add(Number(inv.id));
      }
    });
    return set;
  }, [invoices, selectedProject?.id]);

  const projectClientPayments = useMemo(() => {
    if (!selectedProject?.id) return [];
    const seen = new Set<number>();
    return (invoicePayments || [])
      .filter((ip: any) => {
        const directMatch =
          ip.project_id !== null &&
          ip.project_id !== undefined &&
          String(ip.project_id) === String(selectedProject.id);
        const invoiceMatch =
          ip.invoice_id !== null &&
          ip.invoice_id !== undefined &&
          projectInvoiceIds.has(Number(ip.invoice_id));
        if (!directMatch && !invoiceMatch) return false;
        if (seen.has(Number(ip.id))) return false;
        seen.add(Number(ip.id));
        return true;
      })
      .sort(
        (a: any, b: any) =>
          new Date(b.payment_date || b.created_at || 0).getTime() -
          new Date(a.payment_date || a.created_at || 0).getTime()
      );
  }, [invoicePayments, selectedProject?.id, projectInvoiceIds]);

  // Revenue summary metrics (prefer DB view, fallback to live calculation)
  const revenueMetrics = useMemo(() => {
    const summaryRow = selectedProject?.id
      ? (projectRevenueSummary || []).find(
          (row: any) => String(row.project_id) === String(selectedProject.id)
        )
      : null;

    const fallbackContractValue = Number(
      selectedProject?.total_value ||
        selectedProject?.expected_amount ||
        formData?.expected_amount ||
        0
    );

    if (summaryRow && projectClientPayments.every((ip: any) => ip.project_id)) {
      const totalContractValue = Number(
        summaryRow.total_contract_value ?? fallbackContractValue
      );
      const advanceReceived = Number(summaryRow.advance_received || 0);
      const milestonesPaid = Number(summaryRow.milestones_paid || 0);
      const pendingVerification = Number(summaryRow.pending_verification || 0);
      const balanceDue = Number(
        summaryRow.balance_due ??
          Math.max(0, totalContractValue - advanceReceived - milestonesPaid)
      );
      return {
        totalContractValue,
        advanceReceived,
        milestonesPaid,
        pendingVerification,
        balanceDue,
      };
    }

    const hasAdvanceRows = projectClientPayments.some(
      (ip: any) => (ip.payment_category || "milestone") === "advance"
    );
    const verifiedAdvanceRows = projectClientPayments
      .filter(
        (ip: any) =>
          ip.is_verified && (ip.payment_category || "milestone") === "advance"
      )
      .reduce((sum: number, ip: any) => sum + Number(ip.amount || 0), 0);
    const advanceReceived = hasAdvanceRows
      ? verifiedAdvanceRows
      : Number(selectedProject?.advance_paid || 0);

    const milestonesPaid = projectClientPayments
      .filter(
        (ip: any) =>
          ip.is_verified && (ip.payment_category || "milestone") !== "advance"
      )
      .reduce((sum: number, ip: any) => sum + Number(ip.amount || 0), 0);

    const pendingVerification = projectClientPayments
      .filter((ip: any) => !ip.is_verified)
      .reduce((sum: number, ip: any) => sum + Number(ip.amount || 0), 0);

    const balanceDue = Math.max(
      0,
      fallbackContractValue - advanceReceived - milestonesPaid
    );

    return {
      totalContractValue: fallbackContractValue,
      advanceReceived,
      milestonesPaid,
      pendingVerification,
      balanceDue,
    };
  }, [
    projectRevenueSummary,
    selectedProject,
    formData?.expected_amount,
    projectClientPayments,
  ]);

  const collectedTotal =
    revenueMetrics.advanceReceived + revenueMetrics.milestonesPaid;
  const collectedPct =
    revenueMetrics.totalContractValue > 0
      ? Math.min(100, (collectedTotal / revenueMetrics.totalContractValue) * 100)
      : 0;
  const pendingPct =
    revenueMetrics.totalContractValue > 0
      ? Math.min(
          100 - collectedPct,
          (revenueMetrics.pendingVerification /
            revenueMetrics.totalContractValue) *
            100
        )
      : 0;

  const handleAddClientPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject?.id) return;
    const amt = parseFloat(clientPayForm.amount);
    if (Number.isNaN(amt) || amt <= 0) {
      setTrackerFeedback({
        type: "error",
        text: "Enter a valid payment amount greater than 0.",
      });
      return;
    }

    setTrackerBusy(true);
    setTrackerFeedback(null);
    try {
      const linkedInvoice = (invoices || []).find(
        (inv: any) => String(inv.project_id) === String(selectedProject.id)
      );

      const { error } = await supabase.from("invoice_payments").insert({
        invoice_id: linkedInvoice?.id || null,
        company_id: selectedProject.company_id,
        project_id: selectedProject.id,
        amount: amt,
        payment_date: clientPayForm.payment_date || todayISO(),
        payment_method: clientPayForm.payment_method,
        payment_category: clientPayForm.payment_category,
        reference_note: clientPayForm.reference_note.trim() || null,
        is_verified: false,
      });

      if (error) throw error;

      setClientPayForm({
        payment_category: "milestone",
        amount: "",
        payment_date: todayISO(),
        payment_method: "Bank Transfer",
        reference_note: "",
      });
      setShowClientPayForm(false);
      await fetchAllData?.();
      setTrackerFeedback({
        type: "success",
        text: "Payment logged and queued for verification by Global Admin or Authorized Finance Team.",
      });
    } catch (err: any) {
      setTrackerFeedback({
        type: "error",
        text: err.message || "Could not record payment.",
      });
    } finally {
      setTrackerBusy(false);
    }
  };

  const handleVerifyPayment = async (paymentId: number, verify: boolean) => {
    if (!canVerifyPayments || !employeeId) return;
    setVerifyingId(paymentId);
    setTrackerFeedback(null);
    try {
      const { error } = await supabase.rpc("verify_project_payment", {
        p_payment_id: paymentId,
        p_actor_id: Number(employeeId),
        p_verified: verify,
      });
      if (error) throw error;
      await fetchAllData?.();
      setTrackerFeedback({
        type: "success",
        text: verify
          ? "Payment verified and revenue summary updated."
          : "Payment marked unverified.",
      });
    } catch (err: any) {
      setTrackerFeedback({
        type: "error",
        text: err.message || "Verification failed.",
      });
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDeleteClientPayment = async (paymentId: number) => {
    if (!isGlobalAdmin) return;
    if (!window.confirm("Delete this unverified payment entry?")) return;
    setVerifyingId(paymentId);
    setTrackerFeedback(null);
    try {
      const { error } = await supabase
        .from("invoice_payments")
        .delete()
        .eq("id", paymentId);
      if (error) throw error;
      await fetchAllData?.();
      setTrackerFeedback({
        type: "success",
        text: "Unverified payment entry deleted.",
      });
    } catch (err: any) {
      setTrackerFeedback({
        type: "error",
        text: err.message || "Could not delete payment.",
      });
    } finally {
      setVerifyingId(null);
    }
  };

  // Real-time cap limits for outgoing team salary disbursement
  let selectedEmpRemaining = 0;
  let selectedEmpMaxAllowed = 0;
  if (paymentForm.employee_id) {
    const empId = parseInt(paymentForm.employee_id, 10);
    const alloc = allocationsForm[empId] || { allocated: 0, incentive: 0 };
    selectedEmpMaxAllowed = Number(alloc.allocated) + Number(alloc.incentive);

    const existingPayments = salaryPayments.filter(
      (sp: any) =>
        sp.project_id?.toString() === selectedProject?.id?.toString() &&
        sp.employee_id?.toString() === empId.toString()
    );
    const alreadyPaid = existingPayments.reduce(
      (sum: number, p: any) => sum + parseFloat(p.amount),
      0
    );

    selectedEmpRemaining = Math.max(0, selectedEmpMaxAllowed - alreadyPaid);
  }

  const isPaymentReady =
    Boolean(paymentForm.employee_id) && Number(paymentForm.amount) > 0;

  return (
    <div className="w-full flex flex-col h-full gap-8 max-w-5xl mx-auto pb-8">
      {formData.milestones?.completed?.client_approved &&
        invoices.filter(
          (i: any) => i.project_id === selectedProject?.id && i.status === "Paid"
        ).length > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 flex items-center gap-4 shadow-sm animate-in fade-in slide-in-from-top-4">
            <div className="h-10 w-10 bg-blue-600 text-white rounded-full flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-blue-900">
                Milestone Reached: Client Approved
              </h4>
              <p className="text-xs font-medium text-blue-700 mt-1">
                The client has approved this project and invoices are cleared.
                You can disburse the final payment tranches to your team below.
              </p>
            </div>
          </div>
        )}

      {/* ===================================================================== */}
      {/* MINI REVENUE TRACKER (PROJECT -> REVENUE BRIDGE)                      */}
      {/* ===================================================================== */}
      {selectedProject && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Receipt className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-slate-900">
                  Mini Revenue Tracker
                </h4>
                <p className="text-xs text-slate-500 mt-0.5 font-medium">
                  Client contract value, verified collections, and pending
                  verification status.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider ${
                  canVerifyPayments
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-600"
                }`}
              >
                {canVerifyPayments ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" /> Verification Enabled
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" /> View Only (Authorized Finance Team Verifies)
                  </>
                )}
              </span>

              <button
                type="button"
                onClick={() => {
                  setShowClientPayForm((v) => !v);
                  setTrackerFeedback(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold transition-colors shadow-sm"
              >
                {showClientPayForm ? (
                  <>
                    <X className="h-3.5 w-3.5" /> Close Form
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" /> Log Client Payment
                  </>
                )}
              </button>
            </div>
          </div>

          {trackerFeedback && (
            <div
              className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-xs font-semibold ${
                trackerFeedback.type === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {trackerFeedback.type === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{trackerFeedback.text}</span>
            </div>
          )}

          {/* 4-Card Revenue Bridge */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total Contract Value
              </p>
              <p className="mt-2 text-2xl font-black tracking-tight tabular-nums text-slate-900">
                {money(revenueMetrics.totalContractValue)}
              </p>
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                Advance Received
              </p>
              <p className="mt-2 text-2xl font-black tracking-tight tabular-nums text-indigo-900">
                {money(revenueMetrics.advanceReceived)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-indigo-600">
                Verified advance
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                Milestones Paid
              </p>
              <p className="mt-2 text-2xl font-black tracking-tight tabular-nums text-emerald-900">
                {money(revenueMetrics.milestonesPaid)}
              </p>
              <p className="mt-1 text-[11px] font-medium text-emerald-600">
                Verified tranches
              </p>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-700">
                Balance Due
              </p>
              <p className="mt-2 text-2xl font-black tracking-tight tabular-nums text-rose-700">
                {money(revenueMetrics.balanceDue)}
              </p>
              {revenueMetrics.pendingVerification > 0 ? (
                <p className="mt-1 text-[11px] font-semibold text-amber-700">
                  {money(revenueMetrics.pendingVerification)} awaiting verification
                </p>
              ) : (
                <p className="mt-1 text-[11px] font-medium text-slate-500">
                  Remaining to collect
                </p>
              )}
            </div>
          </div>

          {/* Collection Progress Bar */}
          <div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex border border-slate-200">
              <div
                className="h-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${collectedPct}%` }}
                title={`Verified Collected: ${money(collectedTotal)}`}
              />
              <div
                className="h-full bg-amber-400 transition-all duration-500"
                style={{ width: `${pendingPct}%` }}
                title={`Pending Verification: ${money(revenueMetrics.pendingVerification)}`}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11px] font-semibold text-slate-500">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  Verified: {money(collectedTotal)} ({Math.round(collectedPct)}%)
                </span>
                {revenueMetrics.pendingVerification > 0 && (
                  <span className="inline-flex items-center gap-1.5 text-amber-700">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    Pending Verification: {money(revenueMetrics.pendingVerification)}
                  </span>
                )}
              </div>
              <span>
                Contract: {money(revenueMetrics.totalContractValue)}
              </span>
            </div>
          </div>

          {/* Add Client Payment Form */}
          <AnimatePresence>
            {showClientPayForm && (
              <motion.form
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                onSubmit={handleAddClientPayment}
                className="overflow-hidden"
              >
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <label className="grid gap-1.5 text-xs font-bold text-slate-600">
                      Category
                      <select
                        value={clientPayForm.payment_category}
                        onChange={(e) =>
                          setClientPayForm({
                            ...clientPayForm,
                            payment_category: e.target.value as PaymentCategory,
                          })
                        }
                        className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-slate-900"
                      >
                        <option value="advance">Advance</option>
                        <option value="milestone">Milestone</option>
                        <option value="final">Final Payment</option>
                      </select>
                    </label>

                    <label className="grid gap-1.5 text-xs font-bold text-slate-600">
                      Amount (₹) *
                      <input
                        type="number"
                        min="1"
                        step="0.01"
                        required
                        placeholder="0"
                        value={clientPayForm.amount}
                        onChange={(e) =>
                          setClientPayForm({
                            ...clientPayForm,
                            amount: e.target.value,
                          })
                        }
                        className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 outline-none focus:border-slate-900"
                      />
                    </label>

                    <label className="grid gap-1.5 text-xs font-bold text-slate-600">
                      Payment Date
                      <input
                        type="date"
                        value={clientPayForm.payment_date}
                        onChange={(e) =>
                          setClientPayForm({
                            ...clientPayForm,
                            payment_date: e.target.value,
                          })
                        }
                        className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-slate-900"
                      />
                    </label>

                    <label className="grid gap-1.5 text-xs font-bold text-slate-600">
                      Method
                      <select
                        value={clientPayForm.payment_method}
                        onChange={(e) =>
                          setClientPayForm({
                            ...clientPayForm,
                            payment_method: e.target.value,
                          })
                        }
                        className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-slate-900"
                      >
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="UPI">UPI</option>
                        <option value="Cash">Cash</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Card">Card</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                    <label className="flex-1 grid gap-1.5 text-xs font-bold text-slate-600">
                      Reference Note (UTR / Transaction ID)
                      <input
                        type="text"
                        placeholder="e.g., UPI Ref 4321987654 or Receipt #12"
                        value={clientPayForm.reference_note}
                        onChange={(e) =>
                          setClientPayForm({
                            ...clientPayForm,
                            reference_note: e.target.value,
                          })
                        }
                        className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-slate-900"
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={trackerBusy}
                      className="h-10 px-6 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {trackerBusy ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                        </>
                      ) : (
                        "Record as Pending Verification"
                      )}
                    </button>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Client Receipts Verification Ledger */}
          <div className="space-y-2.5">
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Incoming Client Receipts ({projectClientPayments.length})
            </h5>

            {projectClientPayments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-xs font-medium text-slate-500">
                No client payments recorded for this project yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                {projectClientPayments.map((p: any) => {
                  const catKey = (p.payment_category || "milestone") as PaymentCategory;
                  const catMeta = CATEGORY_META[catKey] || CATEGORY_META.milestone;
                  const verifier = p.verified_by ? getAvatar(p.verified_by) : null;
                  const isBusy = verifyingId === p.id;

                  return (
                    <div
                      key={p.id}
                      className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white px-4 py-3.5 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-black tabular-nums text-slate-900">
                            {money(Number(p.amount || 0))}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${catMeta.cls}`}
                          >
                            {catMeta.label}
                          </span>
                          {p.is_verified ? (
                            <span className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                              <ShieldCheck className="h-3 w-3" /> Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                              <Clock className="h-3 w-3" /> Pending Verification
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                          <span>
                            {p.payment_date
                              ? new Date(p.payment_date).toLocaleDateString("en-IN", {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                })
                              : "No date"}
                          </span>
                          <span>{p.payment_method || "Bank Transfer"}</span>
                          {p.reference_note && (
                            <span className="text-slate-700 font-medium truncate">
                              Ref: {p.reference_note}
                            </span>
                          )}
                          {p.is_verified && (
                            <span className="text-emerald-700 font-medium">
                              Verified by {verifier?.name || "Authorized Finance Team"}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {canVerifyPayments ? (
                          p.is_verified ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleVerifyPayment(p.id, false)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="h-3.5 w-3.5" />
                              )}
                              Unverify
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleVerifyPayment(p.id, true)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <ShieldCheck className="h-3.5 w-3.5" />
                                )}
                                Verify
                              </button>
                              {isGlobalAdmin && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleDeleteClientPayment(p.id)}
                                  title="Delete unverified entry"
                                  className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </>
                          )
                        ) : (
                          !p.is_verified && (
                            <span className="text-[11px] font-medium text-slate-400">
                              Awaiting Finance Verification
                            </span>
                          )
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* EXISTING MARGIN, TEAM ALLOCATION & OUTGOING DISBURSEMENT SECTIONS     */}
      {/* ===================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col justify-center">
          <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2">
            Project Expected Value
          </h4>
          <p className="text-4xl font-black text-slate-900 tracking-tight">
            {money(formData.expected_amount || 0)}
          </p>
        </div>

        <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
          <div className="flex justify-between items-end mb-4">
            <div>
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">
                Profit Margin & Burn
              </h4>
              <div className="flex items-center gap-3 mt-2">
                <span
                  className={`text-2xl font-black ${
                    grossMargin < 0 ? "text-red-600" : "text-green-600"
                  }`}
                >
                  {money(grossMargin)}
                </span>
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider border ${
                    grossMargin < 0
                      ? "bg-red-50 text-red-700 border-red-200"
                      : "bg-green-50 text-green-700 border-green-200"
                  }`}
                >
                  {marginPercent}% Margin
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1">
                Total Costs (Team + OpEx)
              </p>
              <p className="text-lg font-bold text-slate-800">
                {money(totalCosts)}
              </p>
            </div>
          </div>

          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex border border-slate-200">
            <div
              className="h-full bg-blue-600 transition-all"
              style={{
                width: `${
                  formData.expected_amount > 0
                    ? Math.min(
                        (totalAllocations / formData.expected_amount) * 100,
                        100
                      )
                    : 0
                }%`,
              }}
              title="Team Allocations"
            />
            <div
              className="h-full bg-slate-600 transition-all"
              style={{
                width: `${
                  formData.expected_amount > 0
                    ? Math.min((totalOpEx / formData.expected_amount) * 100, 100)
                    : 0
                }%`,
              }}
              title="Operational Expenses"
            />
          </div>
          <div className="flex gap-4 mt-3 text-[10px] font-bold uppercase tracking-widest text-slate-600">
            <div className="flex items-center gap-1.5">
              <div className="h-2 w-2 rounded-full bg-blue-600" /> Team (
              {money(totalAllocations)})
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-2 w-2 rounded-full bg-slate-600" /> OpEx (
              {money(totalOpEx)})
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-5 border-b border-slate-100">
          <div>
            <h4 className="text-xl font-bold text-slate-900">
              Resource Allocation
            </h4>
            <p className="text-sm text-slate-500 mt-1 font-medium">
              Set fixed budgets and performance incentives for assigned members.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveAllocations}
            disabled={isSaving || !hasAllocationChanges}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg text-sm font-semibold disabled:opacity-50 transition-all shadow-md hover:bg-blue-700 w-full sm:w-auto"
          >
            {isSaving ? "Saving..." : "Save Allocations"}
          </button>
        </div>

        {(formData.assignee_ids || []).length === 0 ? (
          <p className="text-sm text-slate-500 italic text-center py-8 border border-dashed border-slate-300 rounded-xl bg-slate-50">
            Assign team members in the "Team" tab to establish their budgets.
          </p>
        ) : (
          <div className="space-y-5">
            {(formData.assignee_ids || []).map((empId: number) => {
              const emp = getAvatar(empId);
              const alloc = allocationsForm[empId] || {
                allocated: 0,
                incentive: 0,
              };
              const total = Number(alloc.allocated) + Number(alloc.incentive);
              return (
                <div
                  key={empId}
                  className="flex flex-col md:flex-row md:items-center gap-6 p-5 bg-slate-50 border border-slate-200 rounded-xl shadow-sm"
                >
                  <div className="flex items-center gap-4 w-full md:w-1/3 shrink-0">
                    <div className="h-12 w-12 rounded-full bg-white flex items-center justify-center text-sm font-bold text-slate-600 overflow-hidden ring-1 ring-slate-200 shadow-sm">
                      {emp?.profile_image_url ? (
                        <img
                          src={emp.profile_image_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        (emp?.name || "U").charAt(0)
                      )}
                    </div>
                    <div>
                      <span className="text-sm font-bold text-slate-900 block truncate">
                        {emp?.name || "Unknown"}
                      </span>
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mt-1">
                        Assigned Resource
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row flex-1 items-center gap-5">
                    <div className="flex-1 w-full">
                      <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-2">
                        Base Package
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-semibold">
                          ₹
                        </span>
                        <input
                          type="number"
                          value={alloc.allocated || ""}
                          onChange={(e) =>
                            setAllocationsForm({
                              ...allocationsForm,
                              [empId]: {
                                ...alloc,
                                allocated: parseFloat(e.target.value) || 0,
                              },
                            })
                          }
                          className="block w-full h-11 pl-8 pr-3 rounded-lg border-slate-300 text-sm font-semibold text-slate-900 outline-none focus:border-blue-600 border bg-white shadow-sm transition-all"
                          placeholder="0"
                        />
                      </div>
                    </div>
                    <div className="flex-1 w-full">
                      <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-2">
                        Incentive
                      </label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-semibold">
                          ₹
                        </span>
                        <input
                          type="number"
                          value={alloc.incentive || ""}
                          onChange={(e) =>
                            setAllocationsForm({
                              ...allocationsForm,
                              [empId]: {
                                ...alloc,
                                incentive: parseFloat(e.target.value) || 0,
                              },
                            })
                          }
                          className="block w-full h-11 pl-8 pr-3 rounded-lg border-slate-300 text-sm font-semibold text-slate-900 outline-none focus:border-blue-600 border bg-white shadow-sm transition-all"
                          placeholder="0"
                        />
                      </div>
                    </div>
                    <div className="w-full sm:w-32 sm:text-right pt-4 shrink-0 sm:border-l sm:border-slate-200 sm:pl-5">
                      <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                        Max Cap
                      </label>
                      <span className="text-base font-black text-slate-900">
                        {money(total)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-8 shadow-sm">
        <div className="mb-6 pb-5 border-b border-slate-100">
          <h4 className="text-xl font-bold text-slate-900">Disburse Payment</h4>
          <p className="text-sm text-slate-500 mt-1 font-medium">
            Record outgoing payments against a user's allocation cap.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-5 items-start mb-10 bg-slate-50 p-6 rounded-xl border border-slate-200">
          <div className="flex-1 w-full">
            <label className="text-sm font-semibold text-slate-700 block mb-2 whitespace-nowrap">
              Select Employee
            </label>
            <select
              value={paymentForm.employee_id}
              onChange={(e) => {
                const selectedEmpId = e.target.value;
                let currentAmount: any = paymentForm.amount;

                if (selectedEmpId) {
                  const empId = parseInt(selectedEmpId, 10);
                  const alloc = allocationsForm[empId] || {
                    allocated: 0,
                    incentive: 0,
                  };
                  const maxAllowed =
                    Number(alloc.allocated) + Number(alloc.incentive);
                  const existingPayments = salaryPayments.filter(
                    (sp: any) =>
                      sp.project_id?.toString() ===
                        selectedProject?.id?.toString() &&
                      sp.employee_id?.toString() === empId.toString()
                  );
                  const alreadyPaid = existingPayments.reduce(
                    (sum: number, p: any) => sum + parseFloat(p.amount),
                    0
                  );
                  const remaining = Math.max(0, maxAllowed - alreadyPaid);

                  if (Number(currentAmount) > remaining)
                    currentAmount = remaining;
                }
                setPaymentForm({
                  ...paymentForm,
                  employee_id: selectedEmpId,
                  amount: currentAmount,
                });
              }}
              className="block w-full h-11 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-900 outline-none bg-white shadow-sm focus:border-blue-600 transition-all"
            >
              <option value="">-- Choose Member --</option>
              {(formData.assignee_ids || []).map((id: number) => (
                <option key={id} value={id}>
                  {getAvatar(id)?.name || "Unknown"}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full md:w-40 shrink-0">
            <label className="text-sm font-semibold text-slate-700 block mb-2 whitespace-nowrap">
              Amount (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 text-sm font-medium">
                ₹
              </span>
              <input
                type="number"
                value={
                  String(paymentForm.amount) === "" ? "" : paymentForm.amount
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "") {
                    setPaymentForm({ ...paymentForm, amount: "" });
                    return;
                  }

                  let numVal = parseFloat(val);
                  if (Number.isNaN(numVal) || numVal < 0) numVal = 0;

                  if (
                    paymentForm.employee_id &&
                    numVal > selectedEmpRemaining
                  ) {
                    numVal = selectedEmpRemaining;
                  }

                  setPaymentForm({ ...paymentForm, amount: numVal });
                }}
                disabled={
                  !paymentForm.employee_id ||
                  selectedEmpMaxAllowed === 0 ||
                  selectedEmpRemaining === 0
                }
                className="block w-full h-11 rounded-lg border border-slate-300 pl-8 pr-3 text-sm font-medium text-slate-900 outline-none bg-white shadow-sm focus:border-blue-600 transition-all disabled:opacity-50 disabled:bg-slate-100 disabled:cursor-not-allowed"
                placeholder="0"
              />

              {paymentForm.employee_id && selectedEmpMaxAllowed === 0 && (
                <p className="absolute left-0 top-full mt-1.5 text-[9px] text-red-500 font-bold uppercase tracking-wider leading-tight whitespace-nowrap">
                  No allocation set
                </p>
              )}
              {paymentForm.employee_id &&
                selectedEmpMaxAllowed > 0 &&
                selectedEmpRemaining === 0 && (
                  <p className="absolute left-0 top-full mt-1.5 text-[9px] text-emerald-600 font-bold uppercase tracking-wider leading-tight whitespace-nowrap">
                    Allocation paid
                  </p>
                )}
            </div>
          </div>

          <div className="w-full md:w-40 shrink-0">
            <label className="text-sm font-semibold text-slate-700 block mb-2 whitespace-nowrap">
              Tranche Type
            </label>
            <select
              value={paymentForm.payment_type}
              onChange={(e) =>
                setPaymentForm({ ...paymentForm, payment_type: e.target.value })
              }
              className="block w-full h-11 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-900 outline-none bg-white shadow-sm focus:border-blue-600 transition-all"
            >
              <option value="Advance">Advance</option>
              <option value="Standard">Standard</option>
              <option value="Final">Final</option>
            </select>
          </div>

          <div className="w-full md:w-12 shrink-0">
            <label className="text-sm block mb-2 invisible">Add</label>
            <div className="relative h-11 w-full">
              <AnimatePresence>
                {isPaymentReady && (
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="absolute inset-0"
                  >
                    <button
                      type="button"
                      onClick={handleRecordProjectPayment}
                      disabled={isSaving}
                      title="Record Payment"
                      className="w-full h-full bg-blue-600 hover:bg-blue-700 text-white rounded-lg flex items-center justify-center transition-colors shadow-md disabled:opacity-50"
                    >
                      <Plus className="h-5 w-5" />
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-lg font-bold text-slate-900 mb-5">
            Payment Ledger
          </h4>
          <div className="space-y-4">
            {(formData.assignee_ids || []).map((empId: number) => {
              const emp = getAvatar(empId);
              const empPayments = salaryPayments.filter(
                (sp: any) =>
                  sp.project_id?.toString() ===
                    selectedProject?.id?.toString() &&
                  sp.employee_id?.toString() === empId.toString()
              );
              const totalPaid = empPayments.reduce(
                (sum: number, p: any) => sum + parseFloat(p.amount),
                0
              );

              const alloc = allocationsForm[empId] || {
                allocated: 0,
                incentive: 0,
              };
              const totalAlloc =
                Number(alloc.allocated) + Number(alloc.incentive);

              const isExpanded = expandedFinanceEmpId === empId;

              if (empPayments.length === 0) return null;

              return (
                <div
                  key={empId}
                  className="border border-slate-200 rounded-xl overflow-hidden shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedFinanceEmpId(isExpanded ? null : empId)
                    }
                    className="w-full flex items-center justify-between p-5 bg-white hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-full bg-slate-100 flex items-center justify-center text-sm font-bold text-slate-600 ring-1 ring-slate-200 overflow-hidden shadow-sm">
                        {emp?.profile_image_url ? (
                          <img
                            src={emp.profile_image_url}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          (emp?.name || "U").charAt(0)
                        )}
                      </div>
                      <div className="text-left">
                        <span className="text-sm font-bold text-slate-900 block">
                          {emp?.name || "Unknown"}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-1 block">
                          {empPayments.length} Transactions
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end mr-4">
                      <span className="text-sm font-black text-slate-900">
                        {money(totalPaid)} Paid
                      </span>
                      <span
                        className={`text-xs font-bold uppercase tracking-wider mt-1 ${
                          totalPaid > totalAlloc
                            ? "text-red-500"
                            : "text-slate-500"
                        }`}
                      >
                        of {money(totalAlloc)} Cap
                      </span>
                    </div>
                    <ChevronDown
                      className={`h-5 w-5 text-slate-400 transition-transform ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        className="overflow-hidden bg-slate-50 border-t border-slate-200"
                      >
                        <div className="p-5 space-y-3">
                          {empPayments.map((p: any) => {
                            const isEditingPayment = editingPaymentId === p.id;

                            return isEditingPayment ? (
                              <div
                                key={p.id}
                                className="flex flex-col sm:flex-row gap-3 text-sm p-4 bg-white border border-blue-200 rounded-lg shadow-sm"
                              >
                                <input
                                  type="number"
                                  value={
                                    String(editPaymentForm.amount) === ""
                                      ? ""
                                      : editPaymentForm.amount
                                  }
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === "") {
                                      setEditPaymentForm({
                                        ...editPaymentForm,
                                        amount: "",
                                      });
                                      return;
                                    }

                                    let numVal = parseFloat(val);
                                    if (Number.isNaN(numVal) || numVal < 0)
                                      numVal = 0;

                                    const existingPaymentsOther =
                                      salaryPayments.filter(
                                        (sp: any) =>
                                          sp.project_id?.toString() ===
                                            selectedProject?.id?.toString() &&
                                          sp.employee_id?.toString() ===
                                            empId.toString() &&
                                          sp.id !== p.id
                                      );
                                    const alreadyPaidOther =
                                      existingPaymentsOther.reduce(
                                        (sum: number, pay: any) =>
                                          sum + parseFloat(pay.amount),
                                        0
                                      );
                                    const remainingForEdit = Math.max(
                                      0,
                                      totalAlloc - alreadyPaidOther
                                    );

                                    if (numVal > remainingForEdit) {
                                      numVal = remainingForEdit;
                                    }

                                    setEditPaymentForm({
                                      ...editPaymentForm,
                                      amount: numVal,
                                    });
                                  }}
                                  className="w-full sm:w-40 h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-900 outline-none focus:border-blue-600 transition-all"
                                  placeholder="Amount"
                                />
                                <select
                                  value={editPaymentForm.payment_type}
                                  onChange={(e) =>
                                    setEditPaymentForm({
                                      ...editPaymentForm,
                                      payment_type: e.target.value,
                                    })
                                  }
                                  className="w-full sm:w-40 h-10 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-900 outline-none focus:border-blue-600 transition-all"
                                >
                                  <option value="Advance">Advance</option>
                                  <option value="Standard">Standard</option>
                                  <option value="Final">Final</option>
                                </select>
                                <div className="flex items-center gap-2 sm:ml-auto">
                                  <button
                                    type="button"
                                    onClick={() => setEditingPaymentId(null)}
                                    className="h-10 px-4 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-600 border border-slate-300 bg-white hover:bg-slate-50 transition-colors shadow-sm"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateProjectPayment(p.id, empId)
                                    }
                                    disabled={
                                      isSaving || !Number(editPaymentForm.amount)
                                    }
                                    className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 shadow-md"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div
                                key={p.id}
                                className="flex items-center justify-between text-sm p-4 bg-white border border-slate-200 rounded-lg shadow-sm group hover:border-slate-300 transition-all"
                              >
                                <div className="flex items-center gap-4">
                                  <span className="font-semibold text-slate-900">
                                    {new Date(
                                      p.payment_date
                                    ).toLocaleDateString()}
                                  </span>
                                  <span className="text-xs px-3 py-1 bg-slate-100 text-slate-700 font-bold uppercase tracking-wider rounded-md">
                                    {p.payment_type}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900 mr-3">
                                    {money(parseFloat(p.amount))}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingPaymentId(p.id);
                                      setEditPaymentForm({
                                        amount: parseFloat(p.amount),
                                        payment_type: p.payment_type,
                                      });
                                    }}
                                    className="text-slate-400 hover:text-blue-600 transition-colors p-2 opacity-0 group-hover:opacity-100"
                                  >
                                    <Edit2 className="h-4 w-4" />
                                  </button>
                                  {isGlobalAdmin && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleDeleteProjectPayment(p.id)
                                      }
                                      className="text-slate-400 hover:text-red-600 transition-colors p-2 opacity-0 group-hover:opacity-100"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}