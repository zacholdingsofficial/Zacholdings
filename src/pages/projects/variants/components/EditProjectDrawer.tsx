import React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Settings,
  Users,
  ListTodo,
  Activity,
  Zap,
  PieChart,
  Trash2,
  Loader2,
} from "lucide-react";

interface EditProjectDrawerProps {
  isModalOpen: boolean;
  isInstantOpen: boolean;
  isPrintingPayslip: boolean;
  handleCloseModal: () => void;
  selectedProject: any;
  isAdminView: boolean;
  isUserView: boolean;
  formData: any;
  modalTab: string;
  setModalTab: (tab: any) => void;
  showFinance: boolean;
  handleDeleteProject?: () => void;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  handleSaveProject: () => void;
  getStatusStyle: (status: string) => string;
  children: React.ReactNode;
}

const hideScrollbar =
  "[-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

export default function EditProjectDrawer({
  isModalOpen,
  isInstantOpen,
  isPrintingPayslip,
  handleCloseModal,
  selectedProject,
  isAdminView,
  isUserView,
  formData,
  modalTab,
  setModalTab,
  showFinance,
  handleDeleteProject,
  isSaving,
  hasUnsavedChanges,
  handleSaveProject,
  getStatusStyle,
  children,
}: EditProjectDrawerProps) {
  const getTabTitle = (tab: string) => {
    switch (tab) {
      case "details":
        return "Project Details";
      case "team":
        return "Team Assignment";
      case "tasks":
        return "Action Items";
      case "progress":
        return isUserView ? "My Timeline" : "Milestones & Logs";
      case "opex":
        return "Operational Expenses";
      case "finance":
        return "Finances & Budget";
      default:
        return "";
    }
  };

  if (typeof document === "undefined") return null;

  const navBtnCls = (active: boolean) =>
    `flex items-center gap-2.5 whitespace-nowrap rounded-full md:rounded-xl px-3.5 py-2 md:px-4 md:py-3 text-xs md:text-sm font-semibold transition-all shrink-0 ${
      active
        ? "bg-[#142352] text-white shadow-sm"
        : "bg-white md:bg-transparent border border-slate-200 md:border-transparent text-slate-600 hover:bg-slate-100 hover:text-[#0f172a]"
    }`;

  return createPortal(
    <AnimatePresence>
      {isModalOpen && !isPrintingPayslip && (
        <motion.div
          initial={isInstantOpen ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={isInstantOpen ? { duration: 0 } : { duration: 0.18 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSaving) {
              handleCloseModal();
            }
          }}
          className="fixed inset-0 z-[9999] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 print:hidden"
        >
          <motion.div
            initial={
              isInstantOpen
                ? { opacity: 1, y: 0, scale: 1 }
                : { opacity: 0, y: 24, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            transition={isInstantOpen ? { duration: 0 } : { duration: 0.2 }}
            onMouseDown={(e) => e.stopPropagation()}
            className="flex h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:h-[88vh] sm:max-h-[900px] sm:rounded-3xl md:flex-row"
          >
            {/* Mobile Drag Handle & Compact Header */}
            <div className="flex shrink-0 flex-col border-b border-slate-200 bg-[#f8fafc] md:hidden">
              <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300/80" />
              <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-[#eff5ff] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563eb]">
                      {isAdminView ? "Admin" : "My View"}
                    </span>
                    {selectedProject && (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getStatusStyle(
                          formData.status || "Planning"
                        )}`}
                      >
                        {formData.status || "Planning"}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 truncate text-base font-bold text-[#0f172a]">
                    {selectedProject
                      ? selectedProject.name
                      : "Create New Project"}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Close drawer"
                  onClick={handleCloseModal}
                  disabled={isSaving}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* SIDEBAR / MOBILE TAB STRIP */}
            <div className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-[#f8fafc] md:w-68 md:border-b-0 md:border-r">
              <div className="hidden border-b border-slate-200 p-6 md:block">
                <span className="inline-block rounded-full bg-[#eff5ff] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#2563eb]">
                  {isAdminView ? "Admin Workspace" : "User Workspace"}
                </span>
                <h2 className="mt-3 line-clamp-2 text-lg font-bold leading-snug text-[#0f172a]">
                  {selectedProject
                    ? selectedProject.name
                    : "Create New Project"}
                </h2>
                {selectedProject && (
                  <span
                    className={`mt-2.5 inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getStatusStyle(
                      formData.status || "Planning"
                    )}`}
                  >
                    {formData.status || "Planning"}
                  </span>
                )}
              </div>

              <div
                className={`flex flex-1 gap-2 overflow-x-auto px-4 py-2.5 md:flex-col md:p-4 ${hideScrollbar}`}
              >
                {!selectedProject ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setModalTab("details")}
                      className={navBtnCls(modalTab === "details")}
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                          modalTab === "details"
                            ? "bg-white/20 text-white"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        1
                      </span>
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalTab("team")}
                      className={navBtnCls(modalTab === "team")}
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                          modalTab === "team"
                            ? "bg-white/20 text-white"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        2
                      </span>
                      Assign Team
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalTab("tasks")}
                      className={navBtnCls(modalTab === "tasks")}
                    >
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                          modalTab === "tasks"
                            ? "bg-white/20 text-white"
                            : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        3
                      </span>
                      Action Items
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setModalTab("details")}
                      className={navBtnCls(modalTab === "details")}
                    >
                      <Settings className="h-4 w-4 opacity-80" /> Details
                    </button>

                    {!isUserView && (
                      <>
                        <button
                          type="button"
                          onClick={() => setModalTab("team")}
                          className={navBtnCls(modalTab === "team")}
                        >
                          <Users className="h-4 w-4 opacity-80" /> Team
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalTab("tasks")}
                          className={navBtnCls(modalTab === "tasks")}
                        >
                          <ListTodo className="h-4 w-4 opacity-80" /> Tasks
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => setModalTab("progress")}
                      disabled={!selectedProject}
                      className={navBtnCls(modalTab === "progress")}
                    >
                      <Activity className="h-4 w-4 opacity-80" />{" "}
                      {isUserView ? "My Timeline" : "Milestones"}
                    </button>

                    {showFinance && !isUserView && (
                      <>
                        <button
                          type="button"
                          onClick={() => setModalTab("opex")}
                          disabled={!selectedProject}
                          className={navBtnCls(modalTab === "opex")}
                        >
                          <Zap className="h-4 w-4 opacity-80" /> OpEx
                        </button>
                        <button
                          type="button"
                          onClick={() => setModalTab("finance")}
                          disabled={!selectedProject}
                          className={navBtnCls(modalTab === "finance")}
                        >
                          <PieChart className="h-4 w-4 opacity-80" /> Finance
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* MAIN CONTENT AREA */}
            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-white">
              {/* Desktop Section Header */}
              <div className="hidden shrink-0 items-center justify-between border-b border-slate-100 px-8 py-5 md:flex">
                <h3 className="text-lg font-bold tracking-tight text-[#0f172a]">
                  {getTabTitle(modalTab)}
                </h3>
                <button
                  type="button"
                  aria-label="Close drawer"
                  onClick={handleCloseModal}
                  disabled={isSaving}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-4 sm:p-6 md:p-8">
                {children}
              </div>

              {/* Sticky Footer */}
              <div className="mt-auto flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-200 bg-[#f8fafc] px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-4">
                {selectedProject &&
                  isAdminView &&
                  modalTab === "details" &&
                  handleDeleteProject && (
                    <button
                      type="button"
                      onClick={handleDeleteProject}
                      disabled={isSaving}
                      aria-label="Delete project"
                      className="mr-auto inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 sm:px-4 sm:text-sm"
                    >
                      <Trash2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Delete Project</span>
                    </button>
                  )}

                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isSaving}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none sm:px-5"
                >
                  Cancel
                </button>

                {isAdminView && (
                  <>
                    {!selectedProject && modalTab === "details" && (
                      <button
                        type="button"
                        onClick={() => setModalTab("team")}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full bg-[#1f2f7a] px-5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] sm:flex-none sm:px-6"
                      >
                        Next: Team
                      </button>
                    )}
                    {!selectedProject && modalTab === "team" && (
                      <button
                        type="button"
                        onClick={() => setModalTab("tasks")}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full bg-[#1f2f7a] px-5 text-sm font-semibold text-white shadow-sm shadow-blue-950/20 transition hover:bg-[#17245e] sm:flex-none sm:px-6"
                      >
                        Next: Tasks
                      </button>
                    )}
                    {!selectedProject && modalTab === "tasks" && (
                      <button
                        type="button"
                        onClick={handleSaveProject}
                        disabled={isSaving || !hasUnsavedChanges}
                        className={`inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full px-5 text-sm font-semibold transition sm:min-w-[175px] sm:flex-none sm:px-6 ${
                          !hasUnsavedChanges || isSaving
                            ? "cursor-not-allowed bg-slate-200 text-slate-400"
                            : "bg-[#1f2f7a] text-white shadow-sm shadow-blue-950/20 hover:bg-[#17245e]"
                        }`}
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />{" "}
                            Saving...
                          </>
                        ) : (
                          "Create Project"
                        )}
                      </button>
                    )}
                    {selectedProject && (
                      <button
                        type="button"
                        onClick={handleSaveProject}
                        disabled={isSaving || !hasUnsavedChanges}
                        className={`inline-flex min-h-[42px] flex-1 items-center justify-center rounded-full px-5 text-sm font-semibold transition sm:min-w-[144px] sm:flex-none sm:px-6 ${
                          !hasUnsavedChanges || isSaving
                            ? "cursor-not-allowed bg-slate-200 text-slate-400"
                            : "bg-[#1f2f7a] text-white shadow-sm shadow-blue-950/20 hover:bg-[#17245e]"
                        }`}
                      >
                        {isSaving ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />{" "}
                            Saving...
                          </>
                        ) : (
                          "Save Changes"
                        )}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}