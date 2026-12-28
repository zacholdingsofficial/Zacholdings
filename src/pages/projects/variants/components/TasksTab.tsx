import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
    cls: "bg-blue-50 text-blue-700 border-blue-200",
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
  isUserView,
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

  // Proof Submission Modal state
  const [proofTask, setProofTask] = useState<any>(null);
  const [proofLink, setProofLink] = useState("");
  const [proofNote, setProofNote] = useState("");

  // Revision Request Modal state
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
      // Unsaved draft task in memory
      setPendingTasks?.((prev: any[]) =>
        prev.map((t: any) => (t.tempId === task.tempId ? { ...t, ...patch } : t))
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
        message: "Attach a Proof Link (Drive/Figma/URL) or a completion note before submitting for review.",
        type: "error",
      });
    }

    await updateSavedTask(proofTask, {
      status: "pending_review",
      is_completed: false,
      proof_link: proofLink.trim() || null,
      proof_note: proofNote.trim() || null,
      revision_note: null,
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
    <div className="w-full flex flex-col h-full gap-6 max-w-5xl mx-auto">
      {isAdminView && (
        <div className="flex flex-col xl:flex-row gap-4 shrink-0 bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
          <input
            type="text"
            placeholder="New Operations milestone / task title..."
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (canAddTask) handleAddTask();
              }
            }}
            className="flex-1 h-11 rounded-lg border border-slate-200 px-4 text-sm font-medium focus:border-blue-500 outline-none shadow-sm bg-white transition-all"
          />
          <div className="flex gap-3 w-full xl:w-auto">
            <input
              type="date"
              title="Optional Task Deadline"
              value={newTaskDeadline}
              max={formData.due_date || undefined}
              onChange={(e) =>
                handleDeadlineChange(e.target.value, setNewTaskDeadline)
              }
              className="w-full sm:w-40 h-11 rounded-lg border border-slate-200 px-3 text-sm font-medium focus:border-blue-500 outline-none shadow-sm bg-white text-slate-600 transition-all"
            />
            <select
              value={newTaskAssignee}
              onChange={(e) =>
                setNewTaskAssignee(
                  e.target.value ? parseInt(e.target.value, 10) : ""
                )
              }
              className="w-full sm:w-48 h-11 rounded-lg border border-slate-200 px-3 text-sm font-medium focus:border-blue-500 outline-none bg-white shadow-sm cursor-pointer text-slate-700 transition-all"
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

            <AnimatePresence>
              {canAddTask && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.5, width: 0, marginLeft: -12 }}
                  animate={{ opacity: 1, scale: 1, width: "auto", marginLeft: 0 }}
                  exit={{ opacity: 0, scale: 0.5, width: 0, marginLeft: -12 }}
                  className="shrink-0 overflow-hidden flex items-center"
                >
                  <button
                    type="button"
                    onClick={handleAddTask}
                    className="cursor-pointer h-11 w-14 bg-blue-600 hover:bg-blue-700 text-white rounded-lg flex items-center justify-center font-bold shadow-md transition-all"
                  >
                    <Plus className="h-5 w-5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-3 min-h-0 bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-base font-bold text-slate-900">
            Operations Milestones (Two-Step Verification)
          </h4>
          <span className="text-xs font-medium text-slate-500">
            To Do → In Progress → Pending Review → Approved
          </span>
        </div>

        {displayTasks.length === 0 ? (
          <div className="h-32 flex flex-col items-center justify-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            <p className="text-sm font-medium">No operational tasks added yet</p>
          </div>
        ) : (
          displayTasks.map((task: any, index: number) => {
            const status = resolveStatus(task);
            const badge = STATUS_BADGE[status];
            const deadlineStat =
              status !== "approved" ? getDueDateStatus(task.deadline) : null;
            const isMyTask =
              Number(task.assignee_id) === Number(employeeId) || !task.assignee_id;
            const taskKey = task.id || task.tempId || index;
            const isEditingTask = editingTaskKey === taskKey;
            const isBusy = actionBusyId === task.id;

            return isEditingTask ? (
              <div
                key={taskKey}
                className="flex flex-col sm:flex-row gap-3 w-full p-4 bg-blue-50/50 rounded-xl border border-blue-100 shadow-sm"
              >
                <input
                  type="text"
                  value={editTaskForm.title}
                  onChange={(e) =>
                    setEditTaskForm({ ...editTaskForm, title: e.target.value })
                  }
                  className="flex-1 h-10 rounded-lg border border-blue-200 px-3 text-sm font-semibold outline-none focus:border-blue-600 bg-white"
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
                  className="w-full sm:w-40 h-10 rounded-lg border border-blue-200 px-3 text-sm font-semibold outline-none focus:border-blue-600 bg-white"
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
                  className="w-full sm:w-40 h-10 rounded-lg border border-blue-200 px-3 text-sm font-semibold outline-none focus:border-blue-600 bg-white"
                />
                <div className="flex gap-2 shrink-0 items-center justify-end w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setEditingTaskKey(null)}
                    className="h-10 px-4 rounded-lg text-xs font-bold uppercase tracking-wider text-slate-600 hover:bg-white transition-colors border border-blue-200"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveTaskEdit(task)}
                    disabled={isSaving || !editTaskForm.title?.trim()}
                    className="h-10 px-5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50 shadow-md"
                  >
                    Save
                  </button>
                </div>
              </div>
            ) : (
              <div
                key={taskKey}
                className={`flex flex-col gap-3 p-4 rounded-xl border transition-all ${
                  status === "approved"
                    ? "bg-slate-50 border-slate-100"
                    : status === "pending_review"
                    ? "bg-amber-50/30 border-amber-200 shadow-sm"
                    : "bg-white border-slate-200 shadow-sm group hover:border-slate-300"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div
                      className={`mt-0.5 h-6 w-6 rounded flex items-center justify-center shrink-0 ${
                        status === "approved"
                          ? "bg-emerald-500 text-white"
                          : "bg-slate-100 border border-slate-300 text-slate-400"
                      }`}
                    >
                      {status === "approved" && <Check className="h-4 w-4" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`text-sm font-semibold break-words ${
                            status === "approved"
                              ? "text-slate-500 line-through"
                              : "text-slate-900"
                          }`}
                        >
                          {task.title}
                        </p>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 mt-2">
                        {task.assignee_id && (
                          <span className="text-xs font-bold text-blue-600 uppercase tracking-wider border border-blue-100 bg-blue-50 px-2 py-0.5 rounded">
                            {getAvatar(task.assignee_id)?.name}
                          </span>
                        )}

                        {deadlineStat && (
                          <span
                            className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-0.5 rounded border ${deadlineStat.style}`}
                          >
                            <div
                              className={`h-1.5 w-1.5 rounded-full ${deadlineStat.dot}`}
                            />{" "}
                            {deadlineStat.label}
                          </span>
                        )}

                        {status === "approved" && task.reviewed_by && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Approved by {getAvatar(task.reviewed_by)?.name || "Lead"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Workflow Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {status === "todo" && (isMyTask || isAdminView) && task.id && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void updateSavedTask(task, {
                            status: "in_progress",
                            is_completed: false,
                          })
                        }
                        className="h-9 px-3 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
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
                          className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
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
                          className="h-9 px-3 rounded-lg border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Request Revision
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleApproveTask(task)}
                          className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                      </>
                    )}

                    {isAdminView && (
                      <div className="flex items-center ml-1">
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
                          className="p-2 text-slate-400 hover:text-blue-600 transition-colors"
                          title="Edit task"
                        >
                          <Edit2 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task)}
                          className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                          title="Delete task"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Proof Details */}
                {(task.proof_link || task.proof_note) && (
                  <div className="ml-9 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                    <p className="font-bold uppercase tracking-wider text-slate-500">
                      Submitted Proof
                    </p>
                    {task.proof_note && (
                      <p className="mt-1 text-slate-700">{task.proof_note}</p>
                    )}
                    {task.proof_link && (
                      <a
                        href={task.proof_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Open Proof Link
                      </a>
                    )}
                  </div>
                )}

                {/* Revision Note */}
                {task.revision_note && status === "in_progress" && (
                  <div className="ml-9 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-800">
                    <strong>Revision Requested:</strong> {task.revision_note}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Proof Submission Modal */}
      {proofTask && (
        <div className="fixed inset-0 z-[10030] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitProof}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Submit Proof for Review
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">{proofTask.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setProofTask(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 flex items-center gap-1 mb-1.5">
                <Link2 className="h-3.5 w-3.5" /> Proof Link (Drive / Figma / URL)
              </label>
              <input
                type="url"
                placeholder="https://drive.google.com/..."
                value={proofLink}
                onChange={(e) => setProofLink(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1.5">
                Proof Note
              </label>
              <textarea
                rows={3}
                placeholder="Describe what was completed..."
                value={proofNote}
                onChange={(e) => setProofNote(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-blue-600 resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setProofTask(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === proofTask.id}
                className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
              >
                Mark Pending Review
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Request Revision Modal */}
      {revisionTask && (
        <div className="fixed inset-0 z-[10030] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleRequestRevision}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h4 className="text-base font-bold text-slate-900">
                  Request Revision
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Moves "{revisionTask.title}" back to In Progress.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRevisionTask(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1.5">
                Revision Feedback *
              </label>
              <textarea
                required
                rows={3}
                placeholder="Explain what needs to be updated..."
                value={revisionNote}
                onChange={(e) => setRevisionNote(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-rose-500 resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRevisionTask(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusyId === revisionTask.id}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
              >
                Send Back to In Progress
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}