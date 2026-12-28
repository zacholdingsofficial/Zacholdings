import React from "react";
import {
  Check,
  Edit2,
  Trash2,
  UploadCloud,
  CornerDownRight,
  FileText,
} from "lucide-react";

export default function ProgressTab({
  isAdminView,
  isUserView,
  formData,
  getStatusStyle,
  handleMilestoneToggle,
  myReportText,
  setMyReportText,
  setCustomAlert,
  setTaskToUpload,
  setIsUploadModalOpen,
  handleSaveMyReport,
  isSaving,
  myEntries,
  editingEntryId,
  setEditingEntryId,
  editingEntryText,
  setEditingEntryText,
  handleEditUserEntry,
  handleDeleteEntry,
  employeeId,
  getReactionVisuals,
  myReport,
  getAvatar,
  reports,
  selectedProject,
  setTimelineModalEmpId,
}: any) {
  const milestoneGroups = [
    {
      phase: "in_progress" as const,
      title: 'To "In Progress"',
      items: [
        { key: "drive_created", label: "Drive Folder Created" },
        { key: "team_briefed", label: "Team Briefed" },
        { key: "budget_cleared", label: "Budget Cleared" },
      ],
    },
    {
      phase: "review" as const,
      title: 'To "Review"',
      items: [
        { key: "all_tasks_done", label: "All Tasks Completed" },
        { key: "internal_qa", label: "Internal QA Passed" },
      ],
    },
    {
      phase: "completed" as const,
      title: 'To "Completed"',
      items: [
        { key: "client_approved", label: "Client Approved" },
        { key: "final_handover", label: "Final Handover" },
      ],
    },
  ];

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-5 sm:gap-6">
      {isAdminView && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h4 className="text-sm font-bold text-[#0f172a] sm:text-base">
                Project Milestones
              </h4>
              <p className="mt-0.5 text-xs text-slate-500">
                Check prerequisites to automatically update project status.
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${getStatusStyle(
                formData.status
              )}`}
            >
              {formData.status}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {milestoneGroups.map((group) => (
              <div
                key={group.phase}
                className="rounded-xl border border-slate-200 bg-[#f8fafc] p-4"
              >
                <h5 className="mb-3 border-b border-slate-200 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {group.title}
                </h5>
                <div className="space-y-2.5">
                  {group.items.map(({ key, label }) => {
                    const checked = Boolean(
                      formData.milestones?.[group.phase]?.[key]
                    );
                    return (
                      <label
                        key={key}
                        className="group flex min-h-[36px] cursor-pointer items-center gap-3"
                      >
                        <div
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            checked
                              ? "border-emerald-600 bg-emerald-600"
                              : "border-slate-300 bg-white group-hover:border-[#1f2f7a]"
                          }`}
                        >
                          {checked && (
                            <Check className="h-3.5 w-3.5 text-white" />
                          )}
                        </div>
                        <span className="text-sm font-semibold text-[#0f172a]">
                          {label}
                        </span>
                        <input
                          type="checkbox"
                          className="hidden"
                          checked={checked}
                          onChange={() =>
                            handleMilestoneToggle(group.phase, key)
                          }
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isUserView ? (
        <>
          <div className="flex shrink-0 flex-col rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
            <p className="mb-3 text-sm font-bold text-[#0f172a] sm:text-base">
              Add New Log Entry
            </p>
            <textarea
              value={myReportText}
              onChange={(e) => setMyReportText(e.target.value)}
              placeholder="Type your latest progress update here..."
              className="mb-4 h-24 w-full resize-none rounded-xl border border-slate-200 bg-white p-3.5 text-base outline-none transition sm:text-sm focus:border-[#1f2f7a] focus:ring-4 focus:ring-blue-900/10"
            />
            <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => {
                  if ((formData.resource_links || []).length === 0) {
                    setCustomAlert({
                      title: "No Drive Link",
                      message:
                        "There are no resource links for this project. Please contact your administrator.",
                      type: "error",
                    });
                    return;
                  }
                  setTaskToUpload({
                    title: "General Document Upload",
                    id: "general",
                  });
                  setIsUploadModalOpen(true);
                }}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
              >
                <UploadCloud className="h-4 w-4" /> Upload Document
              </button>
              <button
                type="button"
                onClick={handleSaveMyReport}
                disabled={isSaving || !myReportText.trim()}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#1f2f7a] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none sm:w-auto"
              >
                {isSaving ? "Saving..." : "Submit Update"}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="border-b border-slate-200 pb-2.5 text-sm font-bold text-[#0f172a] sm:text-base">
              My Previous Updates
            </h4>

            <div className="space-y-4">
              {myEntries.map((entry: any) => {
                const isEditing = editingEntryId === entry.id;
                const hasReaction = !!entry.reaction;
                const visual = getReactionVisuals(entry.reaction?.status);

                return (
                  <div key={entry.id} className="relative">
                    <div className="group relative z-10 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
                      {!isEditing && (
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-slate-400">
                            {new Date(entry.timestamp).toLocaleString()}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="Edit entry"
                              onClick={() => {
                                setEditingEntryId(entry.id);
                                setEditingEntryText(entry.text);
                              }}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#f8fafc] text-slate-500 transition hover:text-[#1f2f7a]"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Delete entry"
                              onClick={() =>
                                handleDeleteEntry(employeeId, entry.id)
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-[#f8fafc] text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {entry.type === "upload" && (
                        <span className="mb-3 inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#dbeafe] bg-[#eff5ff] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#1d4ed8]">
                          <FileText className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">
                            Attached: {entry.task_title}
                          </span>
                        </span>
                      )}

                      {isEditing ? (
                        <div>
                          <textarea
                            value={editingEntryText}
                            onChange={(e) =>
                              setEditingEntryText(e.target.value)
                            }
                            className="mb-3 h-24 w-full resize-none rounded-xl border border-[#dbeafe] bg-[#eff5ff]/40 p-3.5 text-base outline-none sm:text-sm focus:border-[#1f2f7a]"
                          />
                          <div className="flex gap-2 sm:justify-end">
                            <button
                              type="button"
                              onClick={() => setEditingEntryId(null)}
                              className="min-h-[40px] flex-1 rounded-full border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 sm:flex-none"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditUserEntry(entry.id)}
                              disabled={isSaving}
                              className="min-h-[40px] flex-1 rounded-full bg-[#1f2f7a] px-5 text-xs font-semibold text-white hover:bg-[#17245e] disabled:opacity-50 sm:flex-none"
                            >
                              {isSaving ? "Saving..." : "Save"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800">
                          {entry.text}
                        </p>
                      )}
                    </div>

                    {hasReaction && (
                      <div className="relative ml-5 mt-2 sm:ml-9">
                        <CornerDownRight className="absolute -left-5 top-3.5 h-4 w-4 text-slate-300" />
                        <div
                          className={`rounded-xl border p-3.5 ${visual.bg} ${visual.border}`}
                        >
                          <span
                            className={`mb-1 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider ${visual.text}`}
                          >
                            <visual.icon className="h-3.5 w-3.5" />{" "}
                            {entry.reaction.status}
                          </span>
                          {entry.reaction.text && (
                            <p
                              className={`text-sm leading-relaxed opacity-90 ${visual.text}`}
                            >
                              {entry.reaction.text}
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {myReport?.report_text && myEntries.length === 0 && (
                <pre className="whitespace-pre-wrap rounded-2xl border border-slate-200 bg-white p-5 font-sans text-sm leading-relaxed text-slate-800">
                  {myReport.report_text}
                </pre>
              )}

              {myEntries.length === 0 && !myReport?.report_text && (
                <p className="py-6 text-center text-sm italic text-slate-500">
                  No updates submitted yet.
                </p>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {(formData.assignee_ids || []).length === 0 && (
            <p className="col-span-full rounded-xl border border-dashed border-slate-200 bg-[#f8fafc] py-8 text-center text-sm italic text-slate-500">
              No team members assigned.
            </p>
          )}

          {(formData.assignee_ids || []).map((empId: number) => {
            const emp = getAvatar(empId);
            const empReport = reports.find(
              (r: any) =>
                r.project_id?.toString() === selectedProject?.id?.toString() &&
                r.employee_id?.toString() === empId?.toString()
            );
            const noteCount = Array.isArray(empReport?.entries)
              ? empReport.entries.length
              : 0;

            return (
              <div
                key={empId}
                className="flex flex-col items-center rounded-2xl border border-slate-200/90 bg-white p-5 text-center shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 sm:p-6"
              >
                <div className="mb-3.5 flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#eff5ff] text-xl font-bold text-[#142352]">
                  {emp?.profile_image_url ? (
                    <img
                      src={emp.profile_image_url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    (emp?.name || "U").charAt(0).toUpperCase()
                  )}
                </div>
                <p className="truncate text-base font-bold text-[#0f172a]">
                  {emp?.name}
                </p>
                <p className="mb-4 mt-1 text-xs font-semibold tabular-nums text-slate-500">
                  {noteCount} Update{noteCount === 1 ? "" : "s"} Logged
                </p>

                <button
                  type="button"
                  onClick={() => setTimelineModalEmpId(empId)}
                  className="min-h-[42px] w-full rounded-full border border-[#dbeafe] bg-[#eff5ff] text-xs font-bold text-[#1f2f7a] transition hover:bg-blue-100"
                >
                  View Timeline
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}