import React, { useState } from "react";
import {
  Plus,
  Check,
  Edit2,
  Trash2,
  Play,
  Send,
  CheckCircle2,
  RotateCcw,
  ExternalLink,
  Link2,
  X,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "../../../../supabase";
import { useDataStore } from "../../../../store/dataStore";

type TaskStatus = "todo" | "in_progress" | "pending_review" | "approved";

const STATUS_BADGE: Record<TaskStatus, { label: string; cls: string }> = {
  todo: {
    label: "To Do",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  },
  in_progress: {
    label: "In Progress",
    cls: "bg-[#eff5ff] text-[#1d4ed8] border-[#dbeafe]",
  },
  pending_review: {
    label: "Pending Review",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
  },
  approved: {
    label: "Approved",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

export default function TasksTab({
  isAdminView,
  newTaskTitle,
  setNewTaskTitle,
  newTaskDeadline,
  setNewTaskDeadline,
  newTaskAssignee,
  setNewTaskAssignee,
  handleAddTask,
  formData,
  setCustomAlert,
  getAvatar,
  displayTasks,
  employeeId,
  editingTaskKey,
  setEditingTaskKey,
  editTaskForm,
  setEditTaskForm,
  handleSaveTaskEdit,
  isSaving,
  handleDeleteTask,
  setPendingTasks,
  getDueDateStatus,
}: any) {
  const { fetchAllData } = useDataStore() as any;

  const [actionBusyId, setActionBusyId] = useState<number | null>(null);

  const [proofTask, setProofTask] = useState<any>(null);
  const [proofLink, setProofLink] = useState("");
  const [proofNote, setProofNote] = useState("");

  const [revisionTask, setRevisionTask] = useState<any>(null);
  const [revisionNote, setRevisionNote] = useState("");

  const canAddTask = newTaskTitle.trim() !== "" && newTaskAssignee !== "";

  const handleDeadlineChange = (
    value: string,
    onValidChange: (val: string) => void
  ) => {
    if (
      value &&
      formData.due_date &&
      new Date(value) > new Date(formData.due_date)
    ) {
      setCustomAlert({
        title: "Invalid Deadline",
        message: `Task deadline cannot exceed the project's main due date (${formData.due_date}).`,
        type: "error",
      });
      return;
    }
    onValidChange(value);
  };

  const resolveStatus = (task: any): TaskStatus => {
    if (
      task.status === "todo" ||
      task.status === "in_progress" ||
      task.status === "pending_review" ||
      task.status === "approved"
    ) {
      return task.status;
    }
    return task.is_completed ? "approved" : "todo";
  };

  const updateSavedTask = async (task: any, patch: Record<string, any>) => {
    if (!task.id) {
      setPendingTasks?.((prev: any[]) =>
        prev.map((t: any) =>
          t.tempId === task.tempId ? { ...t, ...patch } : t
        )
      );
      return;
    }

    setActionBusyId(task.id);
    try {
      const { error } = await supabase
        .from("project_tasks")
        .update(patch)
        .eq("id", task.id);
      if (error) throw error;

      setPendingTasks?.((prev: any[]) =>
        prev.map((t: any) => (t.id === task.id ? { ...t, ...patch } : t))
      );
      await fetchAllData?.();
    } catch (err: any) {
      setCustomAlert?.({
        title: "Update Failed",
        message: err.message || "Could not update task status.",
        type: "error",
      });
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!proofTask) return;
    if (!proofLink.trim() && !proofNote.trim()) {
      return setCustomAlert?.({
        title: "Proof Required",
        message:
          "Attach a Proof Link (Drive/Figma/URL) or a completion note before submitting for review.",
        type: "error",
      });
    }

    await updateSavedTask(proofTask, {
      status: "pending_review",
      is_completed: false,
      proof_link: proofLink.trim() || null,
      proof_note: proofNote.trim() || null,
    });

    setProofTask(null);
    setProofLink("");
    setProofNote("");
  };

  const handleRequestRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionTask || !revisionNote.trim()) return;

    await updateSavedTask(revisionTask, {
      status: "in_progress",
      is_completed: false,
      reviewed_by: employeeId || null,
      reviewed_at: new Date().toISOString(),
      revision_note: revisionNote.trim(),
    });

    if (revisionTask.assignee_id && revisionTask.id) {
      await supabase.from("notifications").insert({
        employee_id: revisionTask.assignee_id,
        company_id: formData?.company_id ? Number(formData.company_id) : null,
        type: "task_revision",
        title: "Revision Requested",
        message: `"${revisionTask.title}" sent back to In Progress: ${revisionNote.trim()}`,
        entity_type: "task",
        entity_id: revisionTask.id,
      });
    }

    setRevisionTask(null);
    setRevisionNote("");
  };

  const handleApproveTask = async (task: any) => {
    await updateSavedTask(task, {
      status: "approved",
      is_completed: true,
      reviewed_by: employeeId || null,
      reviewed_at: new Date().toISOString(),
      revision_note: null,
    });

    if (task.assignee_id && task.id) {
      await supabase.from("notifications").insert({
        employee_id: task.assignee_id,
        company_id: formData?.company_id ? Number(formData.company_id) : null,
        type: "task_approved",
        title: "Task Approved & Closed",
        message: `Your deliverable "${task.title}" has been approved.`,
        entity_type: "task",
        entity_id: task.id,
      });
    }
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-4 sm:gap-5">
      {isAdminView && (
        <div className="flex shrink-0 flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5 xl:flex-row">
          <input
            type="text"
            placeholder="New operations milestone / task title..."
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (canAddTask) handleAddTask();
              }
            }}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-base font-medium text-[#0f172a] outline-none transition sm:text-sm focus:border-[#1f2f7a]"
          />
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:flex xl:w-auto">
            <input
              type="date"
              title="Optional Task Deadline"
              value={newTaskDeadline}
              max={formData.due_date || undefined}
              onChange={(e) =>
                handleDeadlineChange(e.target.value, setNewTaskDeadline)
              }
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base font-medium text-slate-700 outline-none transition sm:text-sm focus:border-[#1f2f7a] xl:w-40"
            />
            <select
              value={newTaskAssignee}
              onChange={(e) =>
                setNewTaskAssignee(
                  e.target.value ? parseInt(e.target.value, 10) : ""
                )
              }
              className="min-h-[44px] w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 text-base font-medium text-slate-700 outline-none transition sm:text-sm focus:border-[#1f2f7a] xl:w-48"
            >
              <option value="" disabled>
                -- Select Assignee --
              </option>
              {(formData.assignee_ids || []).map((id: number) => (
                <option key={id} value={id}>
                  {getAvatar(id)?.name || "Unknown"}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!canAddTask}
              onClick={handleAddTask}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-[#1f2f7a] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#17245e] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none sm:col-span-2 xl:w-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h4 className="text-sm font-bold text-[#0f172a] sm:text-base">
            Operations Milestones
          </h4>
          <span className="text-[11px] font-medium text-slate-500">
            To Do → In Progress → Pending Review → Approved
          </span>
        </div>

        {displayTasks.length === 0 ? (
          <div className="flex h-32 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#f8fafc] text-slate-500">
            <p className="text-sm font-medium">No operational tasks added yet</p>
          </div>
        ) : (
          displayTasks.map((task: any, index: number) => {
            const status = resolveStatus(task);
            const badge = STATUS_BADGE[status];
            const deadlineStat =
              status !== "approved" ? getDueDateStatus(task.deadline) : null;
            const isMyTask =
              Number(task.assignee_id) === Number(employeeId) ||
              !task.assignee_id;
            const taskKey = task.id || task.tempId || index;
            const isEditingTask = editingTaskKey === taskKey;
            const isBusy = actionBusyId === task.id;

            const hasWorkflowActions =
              (status === "todo" && (isMyTask || isAdminView) && task.id) ||
              ((status === "todo" || status === "in_progress") &&
                (isMyTask || isAdminView) &&
                task.id) ||
              (status === "pending_review" && isAdminView);

            return isEditingTask ? (
              <div
                key={taskKey}
                className="flex flex-col gap-2.5 rounded-2xl border border-[#dbeafe] bg-[#eff5ff]/50 p-4 sm:flex-row sm:flex-wrap"
              >
                <input
                  type="text"
                  value={editTaskForm.title}
                  onChange={(e) =>
                    setEditTaskForm({ ...editTaskForm, title: e.target.value })
                  }
                  className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-base font-semibold outline-none sm:text-sm focus:border-[#1f2f7a]"
                  placeholder="Task title..."
                />
                <select
                  value={editTaskForm.assignee_id}
                  onChange={(e) =>
                    setEditTaskForm({
                      ...editTaskForm,
                      assignee_id: e.target.value
                        ? parseInt(e.target.value, 10)
                        : "",
                    })
                  }
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base font-semibold outline-none sm:w-44 sm:text-sm focus:border-[#1f2f7a]"
                >
                  <option value="" disabled>
                    -- Assignee --
                  </option>
                  {(formData.assignee_ids || []).map((id: number) => (
                    <option key={id} value={id}>
                      {getAvatar(id)?.name || "Unknown"}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={editTaskForm.deadline}
                  max={formData.due_date || undefined}
                  onChange={(e) =>
                    handleDeadlineChange(e.target.value, (val) =>
                      setEditTaskForm({ ...editTaskForm, deadline: val })
                    )
                  }
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-3 text-base font-semibold outline-none sm:w-40 sm:text-sm focus:border-[#1f2f7a]"
                />
                <div className="flex w-full gap-2 sm:w-auto sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setEditingTaskKey(null)}
                    className="min-h-[40px] flex-1 rounded-full border border-slate-200 bg-white px-4 text-xs font-bold text-slate-600 transition hover:bg-slate-50 sm:flex-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveTaskEdit(task)}
                    disabled={isSaving || !editTaskForm.title?.trim()}
                    className="min-h-[40px] flex-1 rounded-full bg-[#1f2f7a] px-5 text-xs font-bold text-white transition hover:bg-[#17245e] disabled:opacity-50 sm:flex-none"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <div
                key={taskKey}
                className={`flex flex-col gap-3 rounded-2xl border p-4 transition ${
                  status === "pending_review"
                    ? "border-amber-300 bg-amber-50/20"
                    : "border-slate-200/90 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                        status === "approved"
                          ? "bg-emerald-600 text-white"
                          : "border border-slate-300 bg-slate-50 text-slate-400"
                      }`}
                    >
                      {status === "approved" && <Check className="h-3.5 w-3.5" />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-sm font-bold text-[#0f172a]">
                          {task.title}
                        </p>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {task.assignee_id && (
                          <span className="rounded-full border border-[#dbeafe] bg-[#eff5ff] px-2.5 py-0.5 text-[11px] font-bold text-[#1d4ed8]">
                            {getAvatar(task.assignee_id)?.name}
                          </span>
                        )}

                        {deadlineStat && (
                          <span
                            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${deadlineStat.style}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${deadlineStat.dot}`}
                            />
                            {deadlineStat.label}
                          </span>
                        )}

                        {status === "approved" && task.reviewed_by && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Approved by{" "}
                            {getAvatar(task.reviewed_by)?.name || "Lead"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {(hasWorkflowActions || isAdminView) && (
                    <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between lg:shrink-0 lg:border-t-0 lg:pt-0">
                      {hasWorkflowActions && (
                        <div className="flex w-full items-center gap-2 sm:w-auto">
                          {status === "todo" &&
                            (isMyTask || isAdminView) &&
                            task.id && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  void updateSavedTask(task, {
                                    status: "in_progress",
                                    is_completed: false,
                                  })
                                }
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:min-h-[36px] sm:flex-none"
                              >
                                <Play className="h-3.5 w-3.5" /> Start
                              </button>
                            )}

                          {(status === "todo" || status === "in_progress") &&
                            (isMyTask || isAdminView) &&
                            task.id && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setProofTask(task);
                                  setProofLink(task.proof_link || "");
                                  setProofNote(task.proof_note || "");
                                }}
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#1f2f7a] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#17245e] sm:min-h-[36px] sm:flex-none"
                              >
                                <Send className="h-3.5 w-3.5" /> Submit Proof
                              </button>
                            )}

                          {status === "pending_review" && isAdminView && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRevisionTask(task);
                                  setRevisionNote("");
                                }}
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 sm:min-h-[36px] sm:flex-none"
                              >
                                <RotateCcw className="h-3.5 w-3.5" /> Revision
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleApproveTask(task)}
                                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 sm:min-h-[36px] sm:flex-none"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                              </button>
                            </>
                          )}
                        </div>
                      )}

                      {isAdminView && (
                        <div className="flex items-center justify-end gap-1.5 sm:ml-auto lg:ml-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTaskKey(taskKey);
                              setEditTaskForm({
                                title: task.title,
                                assignee_id: task.assignee_id
                                  ? Number(task.assignee_id)
                                  : "",
                                deadline: task.deadline || "",
                              });
                            }}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-[#1f2f7a]"
                            title="Edit task"
                          >
                            <Edit2 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task)}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete task"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {(task.proof_link || task.proof_note) && (
                  <div className="rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2.5 text-xs sm:ml-9">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Submitted Proof
                    </p>
                    {task.proof_note && (
                      <p className="mt-1 break-words text-slate-700">
                        {task.proof_note}
                      </p>
                    )}
                    {task.proof_link && (
                      <a
                        href={task.proof_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex min-h-[30px] items-center gap-1 font-semibold text-[#1f2f7a] hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Open Proof Link
                      </a>
                    )}
                  </div>
                )}

                {task.revision_note && status === "in_progress" && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 sm:ml-9">
                    <strong>Revision Requested:</strong> {task.revision_note}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Proof Submission Bottom-Sheet Modal */}
      {proofTask && (
        <div
          onClick={() => setProofTask(null)}
          className="fixed inset-0 z-[10030] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleSubmitProof}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-t-3xl border border-slate-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="mx-auto -mt-1 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-base font-bold text-[#0f172a]">
                  Submit Proof for Review
                </h4>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {proofTask.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setProofTask(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <Link2 className="h-3.5 w-3.5" /> Proof Link (Drive / Figma /
                URL)
              </label>
              <input
                type="url"
                placeholder="https://drive.google.com/..."
                value={proofLink}
                onChange={(e) => setProofLink(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3.5 text-base outline-none sm:text-sm focus:border-[#1f2f7a]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Proof Note
              </label>
              <textarea
                rows={3}
                placeholder="Describe what was completed..."
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                className="w-full resize-none rounded-xl border border-slate-200 p-3 text-base outline-none sm:text-sm focus:border-[#1f2f7a]"
              />
            </div>

            <div className="flex gap-2 border-t border-slate-100 pt-3 sm:justify-end">
              <button
                type="button"
                onClick={() => setProofTask(null)}
                className="min-h-[42px] flex-1 rounded-full border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:flex-none"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === proofTask.id}
                className="min-h-[42px] flex-1 rounded-full bg-[#1f2f7a] px-5 text-xs font-semibold text-white hover:bg-[#17245e] disabled:opacity-50 sm:flex-none"
              >
                Mark Pending Review
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Revision Request Bottom-Sheet Modal */}
      {revisionTask && (
        <div
          onClick={() => setRevisionTask(null)}
          className="fixed inset-0 z-[10030] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        >
          <form
            onSubmit={handleRequestRevision}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-t-3xl border border-slate-200 bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="mx-auto -mt-1 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h4 className="text-base font-bold text-[#0f172a]">
                  Request Revision
                </h4>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  Moves "{revisionTask.title}" back to In Progress.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setRevisionTask(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Revision Feedback *
              </label>
              <textarea
                required
                rows={3}
                placeholder="Explain what needs to be updated..."
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                className="w-full resize-none rounded-xl border border-slate-200 p-3 text-base outline-none sm:text-sm focus:border-rose-500"
              />
            </div>

            <div className="flex gap-2 border-t border-slate-100 pt-3 sm:justify-end">
              <button
                type="button"
                onClick={() => setRevisionTask(null)}
                className="min-h-[42px] flex-1 rounded-full border border-slate-200 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:flex-none"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === revisionTask.id}
                className="min-h-[42px] flex-1 rounded-full bg-rose-600 px-5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50 sm:flex-none"
              >
                Send Back
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}