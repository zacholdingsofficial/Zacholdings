import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Edit2, Trash2, UploadCloud, CornerDownRight, FileText, Plus } from "lucide-react";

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
  setTimelineModalEmpId
}: any) {
  return (
    <div className="w-full flex flex-col h-full gap-6 max-w-5xl mx-auto">
      {isAdminView && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-8 shadow-sm">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b border-slate-100 pb-5">
            <div>
              <h4 className="text-lg font-bold text-slate-900">Project Milestones</h4>
              <p className="text-sm text-slate-500 mt-1">Check prerequisites to automatically adjust project status.</p>
            </div>
            <div className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider shadow-sm border ${getStatusStyle(formData.status)}`}>
              {formData.status}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
              <h5 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 border-b border-slate-200 pb-2">To "In Progress"</h5>
              <div className="space-y-4">
                {Object.entries({ drive_created: "Drive Folder Created", team_briefed: "Team Briefed", budget_cleared: "Budget Cleared" }).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-3 cursor-pointer group">
                    <div className={`h-5 w-5 rounded border flex items-center justify-center transition-colors shadow-sm ${formData.milestones?.in_progress?.[key as keyof typeof formData.milestones.in_progress] ? 'bg-green-500 border-green-500' : 'bg-white border-slate-300 group-hover:border-blue-400'}`}>
                      {formData.milestones?.in_progress?.[key as keyof typeof formData.milestones.in_progress] && <Check className="h-3.5 w-3.5 text-white" />}
                    </div>
                    <span className={`text-sm font-semibold ${formData.milestones?.in_progress?.[key as keyof typeof formData.milestones.in_progress] ? 'text-slate-400' : 'text-slate-900'}`}>{label}</span>
                    <input type="checkbox" className="hidden" checked={!!formData.milestones?.in_progress?.[key as keyof typeof formData.milestones.in_progress]} onChange={() => handleMilestoneToggle('in_progress', key)} />
                  </label>
                ))}
              </div>
            </div>
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
              <h5 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 border-b border-slate-200 pb-2">To "Review"</h5>
              <div className="space-y-4">
                {Object.entries({ all_tasks_done: "All Tasks Completed", internal_qa: "Internal QA Passed" }).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-3 cursor-pointer group">
                    <div className={`h-5 w-5 rounded border flex items-center justify-center transition-colors shadow-sm ${formData.milestones?.review?.[key as keyof typeof formData.milestones.review] ? 'bg-green-500 border-green-500' : 'bg-white border-slate-300 group-hover:border-blue-400'}`}>
                      {formData.milestones?.review?.[key as keyof typeof formData.milestones.review] && <Check className="h-3.5 w-3.5 text-white" />}
                    </div>
                    <span className={`text-sm font-semibold ${formData.milestones?.review?.[key as keyof typeof formData.milestones.review] ? 'text-slate-400' : 'text-slate-900'}`}>{label}</span>
                    <input type="checkbox" className="hidden" checked={!!formData.milestones?.review?.[key as keyof typeof formData.milestones.review]} onChange={() => handleMilestoneToggle('review', key)} />
                  </label>
                ))}
              </div>
            </div>
            <div className="bg-slate-50 p-5 rounded-xl border border-slate-200">
              <h5 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 border-b border-slate-200 pb-2">To "Completed"</h5>
              <div className="space-y-4">
                {Object.entries({ client_approved: "Client Approved", final_handover: "Final Handover" }).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-3 cursor-pointer group">
                    <div className={`h-5 w-5 rounded border flex items-center justify-center transition-colors shadow-sm ${formData.milestones?.completed?.[key as keyof typeof formData.milestones.completed] ? 'bg-green-500 border-green-500' : 'bg-white border-slate-300 group-hover:border-blue-400'}`}>
                      {formData.milestones?.completed?.[key as keyof typeof formData.milestones.completed] && <Check className="h-3.5 w-3.5 text-white" />}
                    </div>
                    <span className={`text-sm font-semibold ${formData.milestones?.completed?.[key as keyof typeof formData.milestones.completed] ? 'text-slate-400' : 'text-slate-900'}`}>{label}</span>
                    <input type="checkbox" className="hidden" checked={!!formData.milestones?.completed?.[key as keyof typeof formData.milestones.completed]} onChange={() => handleMilestoneToggle('completed', key)} />
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {isUserView ? (
         <>
           <div className="flex flex-col shrink-0 bg-white p-6 border border-slate-200 rounded-xl shadow-sm mb-8">
             <p className="text-base font-bold text-slate-900 mb-4">Add New Log Entry</p>
             <textarea value={myReportText} onChange={e => setMyReportText(e.target.value)} placeholder="Type your latest progress update here..." className="w-full h-24 rounded-lg border border-slate-300 bg-white p-4 text-sm outline-none focus:border-blue-600 transition-all resize-none mb-4 shadow-sm" />
             <div className="flex flex-col sm:flex-row justify-end gap-3">
               <button type="button" onClick={() => {
                  if ((formData.resource_links || []).length === 0) {
                     setCustomAlert({ title: "No Drive Link", message: "There are no resource links for this project. Please contact your administrator.", type: 'error' });
                     return;
                  }
                  setTaskToUpload({ title: "General Document Upload", id: "general" });
                  setIsUploadModalOpen(true);
               }} className="w-full sm:w-auto bg-white border border-slate-300 text-slate-700 rounded-lg h-11 px-5 text-sm font-semibold shadow-sm hover:bg-slate-50 transition-all flex items-center justify-center gap-2">
                 <UploadCloud className="h-4 w-4" /> Upload Document
               </button>
               <button type="button" onClick={handleSaveMyReport} disabled={isSaving || !myReportText.trim()} className="w-full sm:w-auto bg-blue-600 text-white rounded-lg h-11 px-8 text-sm font-semibold shadow-md hover:bg-blue-700 transition-all disabled:opacity-50">
                 {isSaving ? "Saving..." : "Submit Update"}
               </button>
             </div>
           </div>

           <div className="pt-2">
             <h4 className="text-lg font-bold text-slate-900 mb-5 border-b border-slate-200 pb-3">My Previous Updates</h4>

             <div className="space-y-5">
               {myEntries.map((entry: any) => {
                 const isEditing = editingEntryId === entry.id;
                 const hasReaction = !!entry.reaction;
                 const visual = getReactionVisuals(entry.reaction?.status);

                 return (
                   <div key={entry.id} className="relative">
                      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm relative group transition-all hover:border-slate-300 z-10">
                         {!isEditing && (
                            <div className="absolute top-4 right-4 flex items-center gap-2 opacity-60 hover:opacity-100 transition-opacity">
                               <button type="button" onClick={() => { setEditingEntryId(entry.id); setEditingEntryText(entry.text); }} className="p-2 text-slate-500 hover:text-blue-600 bg-slate-50 border border-slate-200 rounded-md transition-colors"><Edit2 className="h-4 w-4" /></button>
                               <button type="button" onClick={() => handleDeleteEntry(employeeId, entry.id)} className="p-2 text-slate-500 hover:text-red-600 bg-slate-50 border border-slate-200 rounded-md transition-colors"><Trash2 className="h-4 w-4" /></button>
                            </div>
                         )}

                         {entry.type === 'upload' && (
                           <span className="inline-flex items-center gap-2 px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold uppercase tracking-wider rounded mb-4 shadow-sm">
                              <FileText className="h-4 w-4" /> Attached File: {entry.task_title}
                           </span>
                         )}

                         {isEditing ? (
                            <div className="mt-2">
                               <textarea value={editingEntryText} onChange={e => setEditingEntryText(e.target.value)} className="w-full h-24 rounded-lg border border-blue-300 bg-blue-50 p-4 text-sm outline-none focus:border-blue-600 mb-3 resize-none shadow-sm" />
                               <div className="flex justify-end gap-3">
                                  <button type="button" onClick={() => setEditingEntryId(null)} className="px-5 py-2 rounded-lg text-sm font-semibold text-slate-600 border border-slate-300 bg-white hover:bg-slate-50 transition-colors shadow-sm">Cancel</button>
                                  <button type="button" onClick={() => handleEditUserEntry(entry.id)} disabled={isSaving} className="px-6 py-2 rounded-lg text-sm font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-md">{isSaving ? 'Saving...' : 'Save'}</button>
                               </div>
                            </div>
                         ) : (
                            <p className="text-sm text-slate-800 whitespace-pre-wrap font-sans leading-relaxed pr-16">{entry.text}</p>
                         )}
                         <span className="text-xs font-semibold text-slate-400 uppercase tracking-widest mt-5 block">{new Date(entry.timestamp).toLocaleString()}</span>
                      </div>

                      {hasReaction && (
                         <div className="ml-6 sm:ml-10 mt-3 relative">
                            <CornerDownRight className="absolute -left-6 top-3 h-6 w-6 text-slate-300" />
                            <div className={`p-4 rounded-lg border shadow-sm ${visual.bg} ${visual.border}`}>
                               <span className={`inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${visual.text} mb-2`}>
                                  <visual.icon className="h-4 w-4" /> {entry.reaction.status}
                               </span>
                               {entry.reaction.text && <p className={`text-sm ${visual.text} opacity-90 leading-relaxed`}>{entry.reaction.text}</p>}
                            </div>
                         </div>
                      )}
                   </div>
                 )
               })}

               {myReport?.report_text && myEntries.length === 0 && (
                 <pre className="text-sm text-slate-800 whitespace-pre-wrap font-sans leading-relaxed bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                   {myReport.report_text}
                 </pre>
               )}

               {myEntries.length === 0 && !myReport?.report_text && (
                 <p className="text-sm italic text-slate-500 py-6">No updates submitted yet.</p>
               )}
             </div>
           </div>
         </>
       ) : (
         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
           {(formData.assignee_ids || []).length === 0 && <p className="text-sm text-slate-500 italic md:col-span-2">No team members assigned.</p>}

           {(formData.assignee_ids || []).map((empId: number) => {
             const emp = getAvatar(empId);
             const empReport = reports.find((r: any) => r.project_id?.toString() === selectedProject?.id?.toString() && r.employee_id?.toString() === empId?.toString());
             
             const noteCount = Array.isArray(empReport?.entries) ? empReport.entries.length : 0;

             return (
               <div key={empId} className="bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-8 shadow-sm flex flex-col items-center text-center transition-all group">
                 <div className="h-20 w-20 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center text-2xl font-bold text-slate-600 overflow-hidden shrink-0 mb-5 shadow-sm">
                    {emp?.profile_image_url ? <img src={emp.profile_image_url} alt="" className="h-full w-full object-cover" /> : (emp?.name || 'U').charAt(0).toUpperCase()}
                 </div>
                 <p className="text-lg font-bold text-slate-900">{emp?.name}</p>
                 <p className="text-xs font-bold text-slate-400 mt-2 mb-6 uppercase tracking-widest">{noteCount} Updates Logged</p>

                 <button type="button" onClick={() => setTimelineModalEmpId(empId)} className="w-full py-3 rounded-lg bg-blue-50 text-blue-700 text-sm font-semibold border border-blue-200 hover:bg-blue-100 transition-colors shadow-sm">
                   View Timeline
                 </button>
               </div>
             )
           })}
         </div>
       )}
    </div>
  );
}