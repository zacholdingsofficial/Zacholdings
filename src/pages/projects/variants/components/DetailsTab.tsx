import React from "react";
import { Plus, X, ExternalLink, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const fieldCls =
  "block w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 text-base font-medium text-[#0f172a] outline-none transition sm:text-sm focus:border-[#1f2f7a] focus:ring-4 focus:ring-blue-900/10 disabled:bg-slate-50 disabled:text-slate-500";

export default function DetailsTab({
  isUserView,
  isGlobalAdmin,
  formData,
  setFormData,
  customerType,
  setCustomerType,
  customers,
  availableCustomers,
  newCustomer,
  setNewCustomer,
  companies,
  showFinance,
  selectedProject,
  invoices,
  handleGenerateInvoice,
  isSaving,
  showDescription,
  setShowDescription,
  showResourceForm,
  setShowResourceForm,
  newResource,
  setNewResource,
  RESOURCE_TYPES,
  setCustomAlert,
}: any) {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 sm:space-y-6">
      {isUserView ? (
        <div className="space-y-6 rounded-2xl border border-slate-200/90 bg-[#f8fafc] p-5 sm:p-7">
          <div>
            <h2 className="text-xl font-bold text-[#0f172a] sm:text-2xl">
              {formData.name}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              {formData.description ||
                "No detailed description provided for this project."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-3 sm:gap-6">
            <div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Client
              </p>
              <p className="truncate text-sm font-semibold text-[#0f172a]">
                {customerType === "existing"
                  ? customers.find(
                      (c: any) =>
                        c.id?.toString() === formData.customer_id?.toString()
                    )?.name || "—"
                  : "Internal Node"}
              </p>
            </div>
            <div>
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Due Date
              </p>
              <p className="text-sm font-semibold tabular-nums text-[#0f172a]">
                {formData.due_date
                  ? new Date(formData.due_date).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })
                  : "TBD"}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Priority
              </p>
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    formData.priority === "High"
                      ? "bg-rose-500"
                      : formData.priority === "Medium"
                      ? "bg-amber-500"
                      : "bg-slate-400"
                  }`}
                />
                <p className="text-sm font-semibold text-[#0f172a]">
                  {formData.priority}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h4 className="mb-3.5 text-sm font-bold text-[#0f172a]">
              Resource Hub
            </h4>
            {(formData.resource_links || []).length === 0 ? (
              <p className="text-sm italic text-slate-500">
                No resources added.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(formData.resource_links || []).map((link: any) => {
                  const rType =
                    RESOURCE_TYPES.find((r: any) => r.id === link.type) ||
                    RESOURCE_TYPES[4];
                  return (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex items-center gap-3.5 rounded-xl border p-3.5 transition hover:shadow-sm ${rType.bg}`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white shadow-xs ${rType.color}`}
                      >
                        <rType.icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-[#0f172a]">
                          {link.title}
                        </p>
                        <p
                          className={`mt-0.5 text-[10px] font-bold uppercase tracking-wider ${rType.color}`}
                        >
                          {rType.label}
                        </p>
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-slate-400" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Client Integration */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
            <div className="mb-5 flex flex-col justify-between gap-3.5 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div>
                <h4 className="text-sm font-bold text-[#0f172a] sm:text-base">
                  Client Integration
                </h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  Link project to a customer or internal subsidiary.
                </p>
              </div>
              <div className="grid w-full grid-cols-3 rounded-full border border-slate-200 bg-[#f8fafc] p-1 sm:w-auto">
                {(
                  [
                    { id: "existing", label: "Existing" },
                    { id: "new", label: "New" },
                    { id: "in_house", label: "In-House" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCustomerType(item.id)}
                    className={`min-h-[34px] rounded-full px-3.5 text-xs font-bold transition ${
                      customerType === item.id
                        ? "bg-[#142352] text-white shadow-xs"
                        : "text-slate-600 hover:text-[#0f172a]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Owning Subsidiary <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.company_id}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      company_id: e.target.value,
                      customer_id: "",
                      internal_company_id: "",
                      assignee_ids: [],
                    })
                  }
                  disabled={!isGlobalAdmin}
                  className={fieldCls}
                >
                  <option value="" disabled>
                    Select Company...
                  </option>
                  {companies.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                {customerType === "existing" && (
                  <>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Customer / Client <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.customer_id}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          customer_id: e.target.value,
                          internal_company_id: "",
                        })
                      }
                      disabled={!formData.company_id}
                      className={fieldCls}
                    >
                      <option value="">-- Select Client --</option>
                      {availableCustomers.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {customerType === "new" && (
                  <>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      New Client <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Client Name *"
                        value={newCustomer.name}
                        onChange={(e) =>
                          setNewCustomer({
                            ...newCustomer,
                            name: e.target.value,
                          })
                        }
                        className={fieldCls}
                      />
                      <input
                        type="tel"
                        placeholder="Phone (Optional)"
                        value={newCustomer.phone}
                        onChange={(e) =>
                          setNewCustomer({
                            ...newCustomer,
                            phone: e.target.value,
                          })
                        }
                        className={fieldCls}
                      />
                    </div>
                  </>
                )}

                {customerType === "in_house" && (
                  <>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                      Internal Target <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.internal_company_id}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          internal_company_id: e.target.value,
                          customer_id: "",
                        })
                      }
                      className={`${fieldCls} !bg-[#eff5ff] !text-[#142352]`}
                    >
                      <option value="">-- Select Subsidiary --</option>
                      {companies.map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Core Details & Schedule */}
          <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:gap-5">
              <div className="flex-1">
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Project Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  className={fieldCls}
                />
              </div>

              {showFinance && !isUserView && (
                <div className="w-full shrink-0 xl:w-[400px]">
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                    Expected Value (₹)
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500">
                        ₹
                      </span>
                      <input
                        type="number"
                        value={formData.expected_amount}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            expected_amount: parseFloat(e.target.value) || 0,
                          })
                        }
                        className={`${fieldCls} !bg-[#f8fafc] !pl-8 font-bold tabular-nums`}
                      />
                    </div>

                    {selectedProject &&
                      Array.isArray(invoices) &&
                      !invoices.some(
                        (inv: any) =>
                          String(inv.project_id) === String(selectedProject.id)
                      ) && (
                        <button
                          type="button"
                          onClick={handleGenerateInvoice}
                          disabled={isSaving}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[#142352] px-5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0f172a] disabled:opacity-50"
                        >
                          Approve Invoice
                        </button>
                      )}
                  </div>
                </div>
              )}
            </div>

            <div>
              {!showDescription && !formData.description ? (
                <button
                  type="button"
                  onClick={() => setShowDescription(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-bold text-[#1f2f7a] transition hover:text-[#142352]"
                >
                  <Plus className="h-4 w-4" /> Add Project Description
                </button>
              ) : (
                <div className="animate-in fade-in slide-in-from-top-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-600">
                      Description
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDescription(false);
                        setFormData({ ...formData, description: "" });
                      }}
                      className="rounded-lg p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      title="Remove Description"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    className="block h-24 w-full resize-none rounded-xl border border-slate-200 bg-white p-3.5 text-base outline-none transition sm:text-sm focus:border-[#1f2f7a] focus:ring-4 focus:ring-blue-900/10"
                    placeholder="Briefly describe the project goals or scope..."
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Priority
                </label>
                <select
                  value={formData.priority}
                  onChange={(e) =>
                    setFormData({ ...formData, priority: e.target.value })
                  }
                  className={fieldCls}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Approval Date
                </label>
                <input
                  type="date"
                  value={formData.approval_date}
                  onChange={(e) =>
                    setFormData({ ...formData, approval_date: e.target.value })
                  }
                  className={fieldCls}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Due Date
                </label>
                <input
                  type="date"
                  value={formData.due_date}
                  onChange={(e) =>
                    setFormData({ ...formData, due_date: e.target.value })
                  }
                  className={fieldCls}
                />
              </div>
            </div>
          </div>

          {/* Resource Hub */}
          <div className="rounded-2xl border border-slate-200/90 bg-[#f8fafc] p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-bold text-[#0f172a] sm:text-base">
                  Resource Hub
                </h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  Attach Drive folders, GitHub repos, Figma files, and links.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowResourceForm(!showResourceForm)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-[#142352] shadow-xs transition hover:border-blue-200 hover:bg-[#eff5ff]"
              >
                {showResourceForm ? (
                  "Cancel"
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" /> Add Link
                  </>
                )}
              </button>
            </div>

            <AnimatePresence>
              {showResourceForm && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="mb-4 overflow-hidden"
                >
                  <div className="flex flex-col gap-2.5 rounded-xl border border-[#dbeafe] bg-white p-3.5 shadow-xs md:flex-row">
                    <select
                      value={newResource.type}
                      onChange={(e) =>
                        setNewResource({ ...newResource, type: e.target.value })
                      }
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-base outline-none sm:text-sm focus:border-[#1f2f7a] md:w-40"
                    >
                      {RESOURCE_TYPES.map((r: any) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Title (e.g., Marketing Assets)"
                      value={newResource.title}
                      onChange={(e) =>
                        setNewResource({
                          ...newResource,
                          title: e.target.value,
                        })
                      }
                      className="min-h-[42px] flex-1 rounded-xl border border-slate-200 px-3 text-base outline-none sm:text-sm focus:border-[#1f2f7a]"
                    />
                    <input
                      type="url"
                      placeholder="https://..."
                      value={newResource.url}
                      onChange={(e) =>
                        setNewResource({ ...newResource, url: e.target.value })
                      }
                      className="min-h-[42px] flex-1 rounded-xl border border-slate-200 px-3 text-base outline-none sm:text-sm focus:border-[#1f2f7a]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newResource.title || !newResource.url)
                          return setCustomAlert({
                            title: "Missing Info",
                            message: "Title and URL are required.",
                            type: "error",
                          });
                        setFormData({
                          ...formData,
                          resource_links: [
                            ...(formData.resource_links || []),
                            { ...newResource, id: crypto.randomUUID() },
                          ],
                        });
                        setNewResource({ title: "", url: "", type: "website" });
                        setShowResourceForm(false);
                      }}
                      className="min-h-[42px] w-full rounded-full bg-[#1f2f7a] px-5 text-sm font-semibold text-white transition hover:bg-[#17245e] md:w-auto"
                    >
                      Add
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {(formData.resource_links || []).length === 0 &&
                !showResourceForm && (
                  <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white py-6 text-center text-xs italic text-slate-500">
                    No external resources added.
                  </div>
                )}
              {(formData.resource_links || []).map((link: any) => {
                const rType =
                  RESOURCE_TYPES.find((r: any) => r.id === link.type) ||
                  RESOURCE_TYPES[4];
                return (
                  <div
                    key={link.id}
                    className={`group relative flex items-center gap-3 rounded-xl border p-3 ${rType.bg}`}
                  >
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white shadow-xs transition-transform hover:scale-105 ${rType.color}`}
                    >
                      <rType.icon className="h-5 w-5" />
                    </a>
                    <div className="min-w-0 flex-1 pr-8">
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block truncate text-sm font-bold text-[#0f172a] hover:underline"
                      >
                        {link.title}
                      </a>
                      <p
                        className={`mt-0.5 text-[10px] font-bold uppercase tracking-wider ${rType.color}`}
                      >
                        {rType.label}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${link.title}`}
                      onClick={() =>
                        setFormData({
                          ...formData,
                          resource_links: formData.resource_links.filter(
                            (l: any) => l.id !== link.id
                          ),
                        })
                      }
                      className="absolute right-2 top-2 rounded-lg bg-white p-1.5 text-slate-400 opacity-100 shadow-xs transition hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}