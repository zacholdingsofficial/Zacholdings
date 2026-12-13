import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Check, Edit2, Trash2, UploadCloud } from "lucide-react";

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
  handleAdminToggleTask,
  setTaskRedirectPrompt,
  getDueDateStatus,
  setTaskToUpload,
  setIsUploadModalOpen,
  handleDeleteTask,
}: any) {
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

  return (
    <div className="w-full flex flex-col h-full gap-6 max-w-5xl mx-auto">
      {isAdminView && (
        <div className="flex flex-col xl:flex-row gap-4 shrink-0 bg-white p-6 border border-slate-200 rounded-xl shadow-sm">
          <input
            type="text"
            placeholder="New task title..."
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
        <h4 className="text-base font-bold text-slate-900 mb-4">Task List</h4>
        {displayTasks.length === 0 ? (
          <div className="h-32 flex flex-col items-center justify-center text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            <p className="text-sm font-medium">No tasks added</p>
          </div>
        ) : (
          displayTasks.map((task: any, index: number) => {
            const deadlineStat = !task.is_completed
              ? getDueDateStatus(task.deadline)
              : null;
            const isMyTask =
              Number(task.assignee_id) === Number(employeeId) ||
              !task.assignee_id;

            const taskKey = task.id || task.tempId || index;
            const isEditingTask = editingTaskKey === taskKey;

            return isEditingTask ? (
              <div
                key={taskKey}
                className="flex flex-col sm:flex-row gap-3 w-full p-4 bg-blue-50/50 rounded-xl border border-blue-100 shadow-sm animate-in fade-in"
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
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl border transition-all ${
                  task.is_completed
                    ? "bg-slate-50 border-slate-100"
                    : "bg-white border-slate-200 shadow-sm group hover:border-slate-300"
                }`}
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div
                    onClick={() => {
                      if (isAdminView) {
                        if (task.id) {
                          if (!task.assignee_id) {
                            setCustomAlert({
                              title: "Unassigned Task",
                              message:
                                "Please assign this task to a team member before tracking its completion.",
                              type: "error",
                            });
                          } else {
                            setTaskRedirectPrompt(task);
                          }
                        } else {
                          handleAdminToggleTask(task, index);
                        }
                      }
                    }}
                    className={`mt-0.5 h-6 w-6 rounded flex items-center justify-center shrink-0 transition-colors ${
                      isAdminView
                        ? "cursor-pointer hover:border-green-500"
                        : "opacity-70"
                    } ${
                      task.is_completed
                        ? "bg-green-500 border-green-500"
                        : "bg-white border border-slate-300 shadow-sm"
                    }`}
                  >
                    {task.is_completed && (
                      <Check className="h-4 w-4 text-white" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-semibold leading-relaxed break-words ${
                        task.is_completed ? "text-slate-500" : "text-slate-900"
                      }`}
                    >
                      {task.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 mt-2.5">
                      {task.assignee_id && (
                        <span className="text-xs font-bold text-blue-600 uppercase tracking-wider truncate border border-blue-100 bg-blue-50 px-2 py-0.5 rounded">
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
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isUserView && isMyTask && (
                    <button
                      type="button"
                      onClick={() => {
                        setTaskToUpload(task);
                        setIsUploadModalOpen(true);
                      }}
                      className={`w-full sm:w-auto h-10 rounded-lg px-5 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider shadow-sm transition-colors ${
                        task.is_completed
                          ? "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200"
                          : "bg-blue-600 text-white hover:bg-blue-700"
                      }`}
                    >
                      <UploadCloud className="h-4 w-4" />{" "}
                      {task.is_completed ? "Add More Files" : "Upload Work"}
                    </button>
                  )}

                  {isAdminView && (
                    <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity ml-2">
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
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(task)}
                        className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}