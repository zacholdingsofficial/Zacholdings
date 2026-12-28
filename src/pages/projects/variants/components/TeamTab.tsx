import React from "react";
import { Check, User } from "lucide-react";

export default function TeamTab({
  availableEmployees,
  formData,
  setFormData,
}: any) {
  const selectedIds: number[] = Array.isArray(formData.assignee_ids)
    ? formData.assignee_ids
    : [];

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h4 className="text-sm font-bold text-[#0f172a] sm:text-base">
              Assign Team Members
            </h4>
            <p className="mt-0.5 text-xs text-slate-500">
              Tap members to add or remove them from this project.
            </p>
          </div>
          <span className="rounded-full bg-[#eff5ff] px-3 py-1 text-xs font-bold tabular-nums text-[#1d4ed8]">
            {selectedIds.length} Selected
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {availableEmployees.length === 0 ? (
            <p className="col-span-full rounded-xl border border-dashed border-slate-200 bg-[#f8fafc] py-8 text-center text-sm italic text-slate-500">
              No available employees to assign.
            </p>
          ) : (
            availableEmployees.map((emp: any) => {
              const isSelected = selectedIds.includes(emp.id);
              return (
                <button
                  type="button"
                  key={emp.id}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (isSelected) {
                      setFormData({
                        ...formData,
                        assignee_ids: selectedIds.filter(
                          (id: number) => id !== emp.id
                        ),
                      });
                    } else {
                      setFormData({
                        ...formData,
                        assignee_ids: [...selectedIds, emp.id],
                      });
                    }
                  }}
                  className={`flex min-h-[54px] items-center gap-3 rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? "border-[#142352] bg-[#142352] text-white shadow-sm"
                      : "border-slate-200 bg-white text-[#0f172a] hover:border-[#1f2f7a]/40 hover:bg-[#f8fafc]"
                  }`}
                >
                  {emp.profile_image_url ? (
                    <img
                      src={emp.profile_image_url}
                      alt=""
                      className="h-9 w-9 shrink-0 rounded-full bg-white object-cover ring-1 ring-slate-200"
                    />
                  ) : (
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        isSelected
                          ? "bg-white/15 text-white"
                          : "bg-[#eff5ff] text-[#142352]"
                      }`}
                    >
                      {emp?.name ? (
                        emp.name.charAt(0).toUpperCase()
                      ) : (
                        <User className="h-4 w-4" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{emp.name}</p>
                    {emp.role && (
                      <p
                        className={`truncate text-[11px] font-medium ${
                          isSelected ? "text-blue-200" : "text-slate-500"
                        }`}
                      >
                        {emp.role}
                      </p>
                    )}
                  </div>

                  {isSelected && (
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20 text-white">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}