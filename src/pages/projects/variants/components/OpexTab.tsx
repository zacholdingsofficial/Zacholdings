import React from "react";
import {
  Briefcase,
  Trash2,
  Plus,
  Receipt,
  Calendar,
  Pencil,
} from "lucide-react";

const fieldCls =
  "block w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-base font-medium text-[#0f172a] outline-none transition sm:text-sm focus:border-[#1f2f7a] focus:ring-4 focus:ring-blue-900/10";

export default function OpexTab({
  totalOpEx,
  newExpense,
  setNewExpense,
  handleAddExpense,
  isSaving,
  selectedProject,
  projectExpenses,
  handleDeleteExpense,
}: any) {
  const isFormValid =
    newExpense.description?.trim().length > 0 && Number(newExpense.amount) > 0;

  const handleEdit = (expense: any) => {
    setNewExpense({
      category: expense.category,
      description: expense.description,
      amount: parseFloat(expense.amount),
    });
    handleDeleteExpense?.(expense.id);
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-5 pb-6 sm:gap-6">
      {/* Header & Total */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#0f172a] sm:text-xl">
            Operational Expenses
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-500 sm:text-sm">
            Track non-team project costs (software, travel, materials).
          </p>
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-[#f8fafc] px-5 py-3.5 sm:min-w-[200px] sm:flex-col sm:items-end">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Total OpEx
          </p>
          <p className="text-2xl font-black tracking-tight tabular-nums text-[#0f172a]">
            ₹{Number(totalOpEx || 0).toLocaleString("en-IN")}
          </p>
        </div>
      </div>

      {/* Add Expense Form */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#eff5ff] text-[#1f2f7a]">
            <Plus className="h-4 w-4" />
          </div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
            Add New Expense
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12 md:items-end">
          <div className="md:col-span-3">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Category
            </label>
            <select
              value={newExpense.category}
              onChange={(e) =>
                setNewExpense({ ...newExpense, category: e.target.value })
              }
              className={fieldCls}
            >
              <option value="Software & Tools">Software & Tools</option>
              <option value="Travel & Logistics">Travel & Logistics</option>
              <option value="Materials & Assets">Materials & Assets</option>
              <option value="Consulting/External">Consulting/External</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="md:col-span-5">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Description
            </label>
            <input
              type="text"
              placeholder="e.g., Vercel Hosting..."
              value={newExpense.description}
              onChange={(e) =>
                setNewExpense({ ...newExpense, description: e.target.value })
              }
              className={fieldCls}
            />
          </div>

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Amount (₹)
            </label>
            <input
              type="number"
              placeholder="0"
              value={newExpense.amount || ""}
              onChange={(e) =>
                setNewExpense({
                  ...newExpense,
                  amount: parseFloat(e.target.value) || 0,
                })
              }
              className={`${fieldCls} font-bold tabular-nums`}
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="button"
              onClick={handleAddExpense}
              disabled={isSaving || !selectedProject || !isFormValid}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#1f2f7a] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
        </div>
      </div>

      {/* Expense Ledger */}
      {projectExpenses && projectExpenses.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center justify-between border-b border-slate-100 bg-[#f8fafc] px-4 py-3.5 sm:px-5">
            <div className="flex items-center gap-2 text-[#0f172a]">
              <Receipt className="h-4 w-4 text-slate-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider">
                Expense Ledger
              </h3>
            </div>
            <span className="rounded-full bg-slate-200/70 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-slate-700">
              {projectExpenses.length}{" "}
              {projectExpenses.length === 1 ? "Record" : "Records"}
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {projectExpenses.map((expense: any) => (
              <div
                key={expense.id}
                className="flex flex-col justify-between gap-3 p-4 transition hover:bg-[#f8fafc] sm:flex-row sm:items-center sm:px-5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-[#f8fafc] text-slate-500">
                    <Briefcase className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="break-words text-sm font-bold text-[#0f172a]">
                      {expense.description}
                    </h4>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                        {expense.category}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Calendar className="h-3 w-3" />
                        {expense.expense_date
                          ? new Date(expense.expense_date).toLocaleDateString(
                              "en-IN",
                              { day: "numeric", month: "short", year: "numeric" }
                            )
                          : "N/A"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2.5 sm:w-auto sm:justify-end sm:border-t-0 sm:pt-0">
                  <span className="text-base font-bold tabular-nums text-[#0f172a]">
                    ₹{parseFloat(expense.amount).toLocaleString("en-IN")}
                  </span>

                  {handleDeleteExpense && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEdit(expense)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-[#1f2f7a]"
                        title="Edit Expense"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(expense.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete Expense"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}