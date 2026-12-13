import React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Settings, Users, ListTodo, Activity, Zap, PieChart, Trash2, Loader2 } from "lucide-react";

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
  handleDeleteProject: () => void;
  isSaving: boolean;
  hasUnsavedChanges: boolean;
  handleSaveProject: () => void;
  getStatusStyle: (status: string) => string;
  children: React.ReactNode;
}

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
  children
}: EditProjectDrawerProps) {

  const getTabTitle = (tab: string) => {
    switch (tab) {
      case 'details': return 'Project Details';
      case 'team': return 'Team Assignment';
      case 'tasks': return 'Action Items';
      case 'progress': return isUserView ? 'My Timeline' : 'Milestones & Logs';
      case 'opex': return 'Operational Expenses';
      case 'finance': return 'Finances & Budget';
      default: return '';
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isModalOpen && !isPrintingPayslip && (
        <motion.div
          initial={isInstantOpen ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 40, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 40, scale: 0.95 }}
          transition={isInstantOpen ? { duration: 0 } : undefined}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSaving) {
              handleCloseModal();
            }
          }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center max-sm:px-4 max-sm:pt-20 max-sm:pb-[110px] sm:p-4 bg-slate-900/50 backdrop-blur-sm print:hidden"
        >
          <motion.div
            initial={isInstantOpen ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.95 }}
            transition={isInstantOpen ? { duration: 0 } : undefined}
            onMouseDown={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl h-full sm:h-[85vh] sm:max-h-[900px] flex flex-col md:flex-row overflow-hidden border border-slate-200 mt-auto sm:mt-0"
          >
            {/* SIDEBAR NAVIGATION */}
            <div className="w-full md:w-72 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col shrink-0">
              <div className="p-6 border-b border-slate-200 hidden md:block">
                <span className="text-[10px] font-bold uppercase tracking-widest text-blue-600 bg-blue-100 px-2.5 py-1 rounded-md">{isAdminView ? 'Admin Workspace' : 'User Workspace'}</span>
                <h2 className="text-xl font-bold text-slate-900 mt-4 line-clamp-2 leading-tight">{selectedProject ? selectedProject.name : 'Create New Project'}</h2>
                {selectedProject && (
                   <span className={`inline-block mt-3 px-3 py-1 rounded text-xs font-semibold uppercase tracking-wider border ${getStatusStyle(formData.status || 'Planning')}`}>
                      {formData.status || 'Planning'}
                   </span>
                )}
              </div>

              <div className="p-4 md:p-6 flex md:flex-col gap-2 overflow-x-auto max-md:[&::-webkit-scrollbar]:hidden flex-1">
                {!selectedProject ? (
                  <>
                    <div className={`px-4 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-3 ${modalTab === 'details' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500'}`}>
                      <span className="h-6 w-6 rounded bg-white/20 flex items-center justify-center text-xs">1</span> Project Details
                    </div>
                    <div className={`px-4 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-3 ${modalTab === 'team' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500'}`}>
                      <span className="h-6 w-6 rounded bg-slate-200 flex items-center justify-center text-xs text-slate-600">2</span> Assign Team
                    </div>
                    <div className={`px-4 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-3 ${modalTab === 'tasks' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-500'}`}>
                      <span className="h-6 w-6 rounded bg-slate-200 flex items-center justify-center text-xs text-slate-600">3</span> Action Items
                    </div>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => setModalTab('details')} className={`text-left px-4 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-3 ${modalTab === 'details' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'}`}>
                      <Settings className="h-5 w-5 opacity-70" /> Project Details
                    </button>

                    {!isUserView && (
                      <>
                        <button type="button" onClick={() => setModalTab('team')} className={`text-left px-4 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-3 ${modalTab === 'team' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'}`}>
                          <Users className="h-5 w-5 opacity-70" /> Assign Team
                        </button>
                        <button type="button" onClick={() => setModalTab('tasks')} className={`text-left px-4 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-3 ${modalTab === 'tasks' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'}`}>
                          <ListTodo className="h-5 w-5 opacity-70" /> Action Items
                        </button>
                      </>
                    )}

                    <button type="button" onClick={() => setModalTab('progress')} disabled={!selectedProject} className={`text-left px-4 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-3 ${!selectedProject ? 'opacity-30 cursor-not-allowed' : modalTab === 'progress' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'}`}>
                       <Activity className="h-5 w-5 opacity-70" /> {isUserView ? 'My Timeline' : 'Milestones & Logs'}
                    </button>

                    {showFinance && !isUserView && (
                      <>
                        <button type="button" onClick={() => setModalTab('opex')} disabled={!selectedProject} className={`text-left px-4 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-3 ${!selectedProject ? 'opacity-30 cursor-not-allowed' : modalTab === 'opex' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'}`}>
                           <Zap className="h-5 w-5 opacity-70" /> Operational Expenses
                        </button>
                        <button type="button" onClick={() => setModalTab('finance')} disabled={!selectedProject} className={`text-left px-4 py-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap flex items-center gap-3 ${!selectedProject ? 'opacity-30 cursor-not-allowed' : modalTab === 'finance' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'}`}>
                           <PieChart className="h-5 w-5 opacity-70" /> Budget & Finances
                        </button>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* MAIN CONTENT AREA */}
            <div className="flex-1 flex flex-col min-w-0 bg-white relative">
              <div className="px-6 sm:px-10 py-5 sm:py-6 border-b border-slate-100 flex justify-between items-center shrink-0">
                 <h3 className="text-xl font-bold text-slate-800 tracking-tight">{getTabTitle(modalTab)}</h3>
                 <button type="button" onClick={handleCloseModal} disabled={isSaving} className="h-9 w-9 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md flex items-center justify-center text-slate-500 hover:text-slate-900 transition-colors shrink-0 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"><X className="h-4 w-4" /></button>
              </div>

              <div className="flex-1 overflow-y-auto min-h-0 overscroll-contain p-6 sm:p-10 flex flex-col">
                 {children}
              </div>

              {/* Content Footer */}
              <div className="px-6 sm:px-10 py-5 border-t border-slate-200 bg-slate-50 flex justify-end items-center gap-4 shrink-0 mt-auto">
                {selectedProject && isAdminView && modalTab === 'details' && (
                  <button type="button" onClick={handleDeleteProject} disabled={isSaving} className="px-5 py-2.5 border border-red-200 text-red-600 bg-white hover:bg-red-50 rounded-lg text-sm font-semibold shadow-sm mr-auto transition-colors shrink-0 flex items-center gap-2 disabled:opacity-50"><Trash2 className="h-4 w-4" /> Delete Project</button>
                )}

                <button type="button" onClick={handleCloseModal} disabled={isSaving} className="px-6 py-2.5 border border-slate-300 bg-white text-slate-700 rounded-lg text-sm font-semibold hover:bg-slate-100 shadow-sm transition-colors flex-1 sm:flex-none disabled:opacity-50 disabled:cursor-not-allowed">Cancel</button>

                {isAdminView && (
                  <>
                    {!selectedProject && modalTab === 'details' && (
                      <button type="button" onClick={() => setModalTab('team')} className="px-8 py-2.5 bg-blue-600 text-white hover:bg-blue-700 rounded-lg text-sm font-semibold shadow-md transition-all flex-1 sm:flex-none flex items-center justify-center">
                        Next: Assign Team
                      </button>
                    )}
                    {!selectedProject && modalTab === 'team' && (
                      <button type="button" onClick={() => setModalTab('tasks')} className="px-8 py-2.5 bg-blue-600 text-white hover:bg-blue-700 rounded-lg text-sm font-semibold shadow-md transition-all flex-1 sm:flex-none flex items-center justify-center">
                        Next: Action Items
                      </button>
                    )}
                    {!selectedProject && modalTab === 'tasks' && (
                      <button type="button" onClick={handleSaveProject} disabled={isSaving || !hasUnsavedChanges} className={`min-w-[180px] px-8 py-2.5 rounded-lg text-sm font-semibold transition-all flex-1 sm:flex-none flex items-center justify-center ${(!hasUnsavedChanges || isSaving) ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'bg-blue-600 text-white shadow-md hover:bg-blue-700'}`}>
                        {isSaving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</> : "Finish & Create Project"}
                      </button>
                    )}
                    {selectedProject && (
                      <button type="button" onClick={handleSaveProject} disabled={isSaving || !hasUnsavedChanges} className={`min-w-[148px] px-8 py-2.5 rounded-lg text-sm font-semibold transition-all flex-1 sm:flex-none flex items-center justify-center ${(!hasUnsavedChanges || isSaving) ? 'bg-slate-200 text-slate-500 cursor-not-allowed' : 'bg-blue-600 text-white shadow-md hover:bg-blue-700'}`}>
                        {isSaving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</> : "Save Changes"}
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