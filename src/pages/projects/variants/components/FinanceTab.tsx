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
    cls: "bg-[#eff5ff] text-[#1d4ed8] border-[#dbeafe]",
  },
  final: {
    label: "Final",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

const fieldCls =
  "block w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-base font-medium text-[#0f172a] outline-none transition sm:text-sm focus:border-[#1f2f7a] focus:ring-4 focus:ring-blue-900/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-60";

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
        text: "Payment logged and queued for verification.",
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
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-5 pb-6 sm:gap-6">
      {formData.milestones?.completed?.client_approved &&
        invoices.filter(
          (i: any) => i.project_id === selectedProject?.id && i.status === "Paid"
        ).length > 0 && (
          <div className="flex items-start gap-3.5 rounded-2xl border border-[#dbeafe] bg-[#eff5ff] p-4 sm:items-center sm:p-5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1f2f7a] text-white">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-[#142352]">
                Milestone Reached: Client Approved
              </h4>
              <p className="mt-0.5 text-xs font-medium text-slate-600">
                Invoices are cleared. You can disburse final payment tranches to
                your team below.
              </p>
            </div>
          </div>
        )}

      {/* MINI REVENUE TRACKER */}
      {selectedProject && (
        <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
          <div className="flex flex-col justify-between gap-3.5 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#142352] text-white">
                <Receipt className="h-5 w-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-[#0f172a]">
                  Mini Revenue Tracker
                </h4>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  Contract value, verified collections, and pending receipts.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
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
                    <Lock className="h-3.5 w-3.5" /> Finance Verifies
                  </>
                )}
              </span>

              <button
                type="button"
                onClick={() => {
                  setShowClientPayForm((v) => !v);
                  setTrackerFeedback(null);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#142352] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0f172a]"
              >
                {showClientPayForm ? (
                  <>
                    <X className="h-3.5 w-3.5" /> Close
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
              className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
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

          {/* 2x2 Mobile / 4-col Desktop Revenue Bridge */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-3.5 sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-[11px]">
                Contract Value
              </p>
              <p className="mt-1.5 truncate text-lg font-black tabular-nums text-[#0f172a] sm:text-xl">
                {money(revenueMetrics.totalContractValue)}
              </p>
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5 sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 sm:text-[11px]">
                Advance
              </p>
              <p className="mt-1.5 truncate text-lg font-black tabular-nums text-indigo-900 sm:text-xl">
                {money(revenueMetrics.advanceReceived)}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 sm:text-[11px]">
                Milestones
              </p>
              <p className="mt-1.5 truncate text-lg font-black tabular-nums text-emerald-900 sm:text-xl">
                {money(revenueMetrics.milestonesPaid)}
              </p>
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3.5 sm:p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700 sm:text-[11px]">
                Balance Due
              </p>
              <p className="mt-1.5 truncate text-lg font-black tabular-nums text-rose-700 sm:text-xl">
                {money(revenueMetrics.balanceDue)}
              </p>
              {revenueMetrics.pendingVerification > 0 && (
                <p className="mt-1 truncate text-[10px] font-semibold text-amber-800">
                  {money(revenueMetrics.pendingVerification)} pending
                </p>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-slate-200 bg-slate-100">
              <div
                className="h-full bg-emerald-600 transition-all duration-500"
                style={{ width: `${collectedPct}%` }}
              />
              <div
                className="h-full bg-amber-400 transition-all duration-500"
                style={{ width: `${pendingPct}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  Verified {money(collectedTotal)} ({Math.round(collectedPct)}%)
                </span>
                {revenueMetrics.pendingVerification > 0 && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums text-amber-800">
                    <span className="h-2 w-2 rounded-full bg-amber-400" />
                    Pending {money(revenueMetrics.pendingVerification)}
                  </span>
                )}
              </div>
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
                <div className="space-y-3.5 rounded-xl border border-slate-200 bg-[#f8fafc] p-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="grid gap-1.5 text-xs font-semibold text-slate-600">
                      Category
                      <select
                        value={clientPayForm.payment_category}
                        onChange={(e) =>
                          setClientPayForm({
                            ...clientPayForm,
                            payment_category: e.target.value as PaymentCategory,
                          })
                        }
                        className={fieldCls}
                      >
                        <option value="advance">Advance</option>
                        <option value="milestone">Milestone</option>
                        <option value="final">Final Payment</option>
                      </select>
                    </label>

                    <label className="grid gap-1.5 text-xs font-semibold text-slate-600">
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
                        className={`${fieldCls} font-bold tabular-nums`}
                      />
                    </label>

                    <label className="grid gap-1.5 text-xs font-semibold text-slate-600">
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
                        className={fieldCls}
                      />
                    </label>

                    <label className="grid gap-1.5 text-xs font-semibold text-slate-600">
                      Method
                      <select
                        value={clientPayForm.payment_method}
                        onChange={(e) =>
                          setClientPayForm({
                            ...clientPayForm,
                            payment_method: e.target.value,
                          })
                        }
                        className={fieldCls}
                      >
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="UPI">UPI</option>
                        <option value="Cash">Cash</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Card">Card</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-end">
                    <label className="grid flex-1 gap-1.5 text-xs font-semibold text-slate-600">
                      Reference Note (UTR / Transaction ID)
                      <input
                        type="text"
                        placeholder="e.g., UPI Ref 4321987654"
                        value={clientPayForm.reference_note}
                        onChange={(e) =>
                          setClientPayForm({
                            ...clientPayForm,
                            reference_note: e.target.value,
                          })
                        }
                        className={fieldCls}
                      />
                    </label>

                    <button
                      type="submit"
                      disabled={trackerBusy}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-[#1f2f7a] px-6 text-xs font-bold text-white transition hover:bg-[#17245e] disabled:opacity-50"
                    >
                      {trackerBusy ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" /> Saving...
                        </>
                      ) : (
                        "Record Payment"
                      )}
                    </button>
                  </div>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Client Receipts Ledger */}
          <div className="space-y-2.5">
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Incoming Client Receipts ({projectClientPayments.length})
            </h5>

            {projectClientPayments.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-[#f8fafc] py-6 text-center text-xs font-medium text-slate-500">
                No client payments recorded for this project yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
                {projectClientPayments.map((p: any) => {
                  const catKey = (p.payment_category ||
                    "milestone") as PaymentCategory;
                  const catMeta =
                    CATEGORY_META[catKey] || CATEGORY_META.milestone;
                  const verifier = p.verified_by
                    ? getAvatar(p.verified_by)
                    : null;
                  const isBusy = verifyingId === p.id;

                  return (
                    <div
                      key={p.id}
                      className="flex flex-col justify-between gap-3 bg-white p-3.5 transition hover:bg-[#f8fafc] md:flex-row md:items-center"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-black tabular-nums text-[#0f172a]">
                            {money(Number(p.amount || 0))}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${catMeta.cls}`}
                          >
                            {catMeta.label}
                          </span>
                          {p.is_verified ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                              <ShieldCheck className="h-3 w-3" /> Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                              <Clock className="h-3 w-3" /> Pending
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                          <span>
                            {p.payment_date
                              ? new Date(p.payment_date).toLocaleDateString(
                                  "en-IN",
                                  {
                                    day: "numeric",
                                    month: "short",
                                    year: "numeric",
                                  }
                                )
                              : "No date"}
                          </span>
                          <span>· {p.payment_method || "Bank Transfer"}</span>
                          {p.reference_note && (
                            <span className="truncate font-medium text-slate-700">
                              · Ref: {p.reference_note}
                            </span>
                          )}
                          {p.is_verified && (
                            <span className="font-medium text-emerald-700">
                              · By {verifier?.name || "Finance Team"}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {canVerifyPayments ? (
                          p.is_verified ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handleVerifyPayment(p.id, false)
                              }
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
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
                                onClick={() =>
                                  void handleVerifyPayment(p.id, true)
                                }
                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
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
                                  onClick={() =>
                                    void handleDeleteClientPayment(p.id)
                                  }
                                  title="Delete unverified entry"
                                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </>
                          )
                        ) : (
                          !p.is_verified && (
                            <span className="text-[11px] font-medium text-slate-400">
                              Awaiting Verification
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

      {/* PROFIT MARGIN & BURN */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex flex-col justify-center rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <h4 className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Expected Value
          </h4>
          <p className="text-2xl font-black tracking-tight tabular-nums text-[#0f172a] sm:text-3xl">
            {money(formData.expected_amount || 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:col-span-2">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h4 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Profit Margin & Burn
              </h4>
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`text-xl font-black tabular-nums sm:text-2xl ${
                    grossMargin < 0 ? "text-rose-600" : "text-emerald-600"
                  }`}
                >
                  {money(grossMargin)}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                    grossMargin < 0
                      ? "border-rose-200 bg-rose-50 text-rose-700"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700"
                  }`}
                >
                  {marginPercent}% Margin
                </span>
              </div>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total Costs
              </p>
              <p className="text-base font-bold tabular-nums text-[#0f172a]">
                {money(totalCosts)}
              </p>
            </div>
          </div>

          <div className="flex h-2.5 w-full overflow-hidden rounded-full border border-slate-200 bg-slate-100">
            <div
              className="h-full bg-[#1f2f7a] transition-all"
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
            />
            <div
              className="h-full bg-slate-500 transition-all"
              style={{
                width: `${
                  formData.expected_amount > 0
                    ? Math.min((totalOpEx / formData.expected_amount) * 100, 100)
                    : 0
                }%`,
              }}
            />
          </div>
          <div className="mt-2.5 flex flex-wrap gap-4 text-[11px] font-bold uppercase tracking-wider text-slate-600">
            <span className="flex items-center gap-1.5 tabular-nums">
              <span className="h-2 w-2 rounded-full bg-[#1f2f7a]" /> Team (
              {money(totalAllocations)})
            </span>
            <span className="flex items-center gap-1.5 tabular-nums">
              <span className="h-2 w-2 rounded-full bg-slate-500" /> OpEx (
              {money(totalOpEx)})
            </span>
          </div>
        </div>
      </div>

      {/* RESOURCE ALLOCATION */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="mb-5 flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div>
            <h4 className="text-base font-bold text-[#0f172a]">
              Resource Allocation
            </h4>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              Set fixed budgets and incentives for assigned team members.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveAllocations}
            disabled={isSaving || !hasAllocationChanges}
            className="min-h-[42px] w-full rounded-full bg-[#1f2f7a] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none sm:w-auto"
          >
            {isSaving ? "Saving..." : "Save Allocations"}
          </button>
        </div>

        {(formData.assignee_ids || []).length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-[#f8fafc] py-8 text-center text-xs italic text-slate-500">
            Assign team members in the "Team" tab to establish their budgets.
          </p>
        ) : (
          <div className="space-y-3.5">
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
                  className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-[#f8fafc] p-4 md:flex-row md:items-center"
                >
                  <div className="flex shrink-0 items-center gap-3 md:w-1/3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-sm font-bold text-[#142352] ring-1 ring-slate-200">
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
                    <div className="min-w-0">
                      <span className="block truncate text-sm font-bold text-[#0f172a]">
                        {emp?.name || "Unknown"}
                      </span>
                      <span className="block text-[11px] font-medium text-slate-500">
                        Max Cap: <strong className="tabular-nums text-[#0f172a]">{money(total)}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="grid flex-1 grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Base Package (₹)
                      </label>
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
                        className={`${fieldCls} font-semibold tabular-nums`}
                        placeholder="0"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Incentive (₹)
                      </label>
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
                        className={`${fieldCls} font-semibold tabular-nums`}
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* DISBURSE PAYMENT & LEDGER */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="mb-5 border-b border-slate-100 pb-4">
          <h4 className="text-base font-bold text-[#0f172a]">
            Disburse Payment
          </h4>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Record outgoing payments against a member's allocation cap.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-3.5 rounded-xl border border-slate-200 bg-[#f8fafc] p-4 sm:grid-cols-2 md:grid-cols-12 md:items-end">
          <div className="sm:col-span-2 md:col-span-4">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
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
              className={fieldCls}
            >
              <option value="">-- Choose Member --</option>
              {(formData.assignee_ids || []).map((id: number) => (
                <option key={id} value={id}>
                  {getAvatar(id)?.name || "Unknown"}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Amount (₹)
            </label>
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
                if (paymentForm.employee_id && numVal > selectedEmpRemaining) {
                  numVal = selectedEmpRemaining;
                }
                setPaymentForm({ ...paymentForm, amount: numVal });
              }}
              disabled={
                !paymentForm.employee_id ||
                selectedEmpMaxAllowed === 0 ||
                selectedEmpRemaining === 0
              }
              className={`${fieldCls} font-bold tabular-nums`}
              placeholder="0"
            />
            {paymentForm.employee_id && selectedEmpMaxAllowed === 0 && (
              <p className="mt-1 text-[10px] font-bold text-rose-600">
                No allocation set
              </p>
            )}
            {paymentForm.employee_id &&
              selectedEmpMaxAllowed > 0 &&
              selectedEmpRemaining === 0 && (
                <p className="mt-1 text-[10px] font-bold text-emerald-600">
                  Allocation fully paid
                </p>
              )}
          </div>

          <div className="md:col-span-3">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Tranche Type
            </label>
            <select
              value={paymentForm.payment_type}
              onChange={(e) =>
                setPaymentForm({ ...paymentForm, payment_type: e.target.value })
              }
              className={fieldCls}
            >
              <option value="Advance">Advance</option>
              <option value="Standard">Standard</option>
              <option value="Final">Final</option>
            </select>
          </div>

          <div className="sm:col-span-2 md:col-span-2">
            <button
              type="button"
              onClick={handleRecordProjectPayment}
              disabled={isSaving || !isPaymentReady}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#1f2f7a] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
            >
              <Plus className="h-4 w-4" /> Pay
            </button>
          </div>
        </div>

        <div>
          <h4 className="mb-3.5 text-sm font-bold text-[#0f172a] sm:text-base">
            Payment Ledger
          </h4>
          <div className="space-y-3">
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
                  className="overflow-hidden rounded-xl border border-slate-200"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedFinanceEmpId(isExpanded ? null : empId)
                    }
                    className="flex w-full items-center justify-between gap-3 bg-white p-4 transition hover:bg-[#f8fafc]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eff5ff] text-xs font-bold text-[#142352] ring-1 ring-slate-200">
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
                      <div className="min-w-0 text-left">
                        <span className="block truncate text-sm font-bold text-[#0f172a]">
                          {emp?.name || "Unknown"}
                        </span>
                        <span className="block text-[11px] font-medium text-slate-500">
                          {empPayments.length} Transaction
                          {empPayments.length === 1 ? "" : "s"}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="text-right">
                        <span className="block text-sm font-black tabular-nums text-[#0f172a]">
                          {money(totalPaid)}
                        </span>
                        <span
                          className={`block text-[10px] font-bold uppercase tracking-wider tabular-nums ${
                            totalPaid > totalAlloc
                              ? "text-rose-600"
                              : "text-slate-500"
                          }`}
                        >
                          of {money(totalAlloc)}
                        </span>
                      </div>
                      <ChevronDown
                        className={`h-4 w-4 text-slate-400 transition-transform ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        className="overflow-hidden border-t border-slate-200 bg-[#f8fafc]"
                      >
                        <div className="space-y-2.5 p-3.5 sm:p-4">
                          {empPayments.map((p: any) => {
                            const isEditingPayment = editingPaymentId === p.id;

                            return isEditingPayment ? (
                              <div
                                key={p.id}
                                className="flex flex-col gap-2.5 rounded-xl border border-[#dbeafe] bg-white p-3.5 sm:flex-row sm:items-center"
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
                                  className="min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-base font-semibold outline-none sm:w-36 sm:text-sm focus:border-[#1f2f7a]"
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
                                  className="min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-base font-medium outline-none sm:w-36 sm:text-sm focus:border-[#1f2f7a]"
                                >
                                  <option value="Advance">Advance</option>
                                  <option value="Standard">Standard</option>
                                  <option value="Final">Final</option>
                                </select>
                                <div className="flex gap-2 sm:ml-auto">
                                  <button
                                    type="button"
                                    onClick={() => setEditingPaymentId(null)}
                                    className="min-h-[38px] flex-1 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 sm:flex-none"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateProjectPayment(p.id, empId)
                                    }
                                    disabled={
                                      isSaving ||
                                      !Number(editPaymentForm.amount)
                                    }
                                    className="min-h-[38px] flex-1 rounded-full bg-[#1f2f7a] px-4 text-xs font-bold text-white hover:bg-[#17245e] disabled:opacity-50 sm:flex-none"
                                  >
                                    Save
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div
                                key={p.id}
                                className="group flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-sm"
                              >
                                <div className="flex items-center gap-2.5">
                                  <span className="text-xs font-semibold tabular-nums text-[#0f172a]">
                                    {new Date(
                                      p.payment_date
                                    ).toLocaleDateString("en-IN", {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                    })}
                                  </span>
                                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                                    {p.payment_type}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <span className="mr-1.5 font-bold tabular-nums text-[#0f172a]">
                                    {money(parseFloat(p.amount))}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label="Edit payment"
                                    onClick={() => {
                                      setEditingPaymentId(p.id);
                                      setEditPaymentForm({
                                        amount: parseFloat(p.amount),
                                        payment_type: p.payment_type,
                                      });
                                    }}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 opacity-100 transition hover:bg-slate-100 hover:text-[#1f2f7a] sm:opacity-0 sm:group-hover:opacity-100"
                                  >
                                    <Edit2 className="h-3.5 w-3.5" />
                                  </button>
                                  {isGlobalAdmin && handleDeleteProjectPayment && (
                                    <button
                                      type="button"
                                      aria-label="Delete payment"
                                      onClick={() =>
                                        handleDeleteProjectPayment(p.id)
                                      }
                                      className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 opacity-100 transition hover:bg-rose-50 hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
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