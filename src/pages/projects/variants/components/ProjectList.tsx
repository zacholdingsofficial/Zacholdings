import React from "react";
import { FolderKanban, BookOpen, Receipt, Calendar, MoreVertical, ChevronLeft, ChevronRight } from "lucide-react";

interface ProjectListProps {
  visibleProjects: any[];
  paginatedProjects: any[];
  layoutView: 'grid' | 'list';
  projectTab: 'all' | 'pending_billing';
  currentPage: number;
  totalPages: number;
  itemsPerPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  handleProjectClick: (project: any) => void;
  isGlobalAdmin: boolean;
  companies: any[];
  customers: any[];
  tasks: any[];
  showFinance: boolean;
  getAvatar: (id: number) => any;
  getStatusStyle: (status: string) => string;
  getDueDateStatus: (dateString: string) => any;
  today: string;
}

export default function ProjectList({
  visibleProjects,
  paginatedProjects,
  layoutView,
  projectTab,
  currentPage,
  totalPages,
  itemsPerPage,
  setCurrentPage,
  handleProjectClick,
  isGlobalAdmin,
  companies,
  customers,
  tasks,
  showFinance,
  getAvatar,
  getStatusStyle,
  getDueDateStatus,
  today
}: ProjectListProps) {
  return (
    <div className="space-y-4 print:hidden">
      {visibleProjects.length === 0 ? (
         <div className="h-48 sm:h-64 border border-slate-200 border-dashed rounded-xl flex flex-col items-center justify-center text-slate-400 bg-slate-50/50">
            <FolderKanban className="h-8 w-8 sm:h-10 sm:w-10 mb-2 sm:mb-3 text-slate-300" />
            <p className="text-sm font-medium uppercase tracking-wider">{projectTab === 'pending_billing' ? 'No Projects Awaiting Billing' : 'No Records Found'}</p>
         </div>
      ) : layoutView === 'grid' ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
          {paginatedProjects.map(project => {
            const projectTasks = tasks.filter((t: any) => t.project_id?.toString() === project.id?.toString());
            const completedTasks = projectTasks.filter((t: any) => t.is_completed).length;
            const totalTasks = projectTasks.length;
            const progressPct = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
            const radius = 18; const circumference = 2 * Math.PI * radius; const progressOffset = circumference - (progressPct / 100) * circumference;

            const dueStatus = project.status !== 'Completed' ? getDueDateStatus(project.due_date) : null;
            const projComp = companies.find(c => c.id?.toString() === project.company_id?.toString());
            const isAcademyProj = projComp?.business_type === 'academy' || ['Course', 'Workshop', 'Internship'].includes(project.metadata?.type);
            const owningCompanyName = projComp?.name;

            return (
              <div 
                 key={project.id} 
                 className={`bg-white rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all flex flex-col overflow-hidden group`}
              >
                {dueStatus && (
                  <div className={`px-4 py-2 border-b flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${dueStatus.style}`}>
                    <dueStatus.icon className="h-3 w-3" /> {dueStatus.label}
                  </div>
                )}

                <div className="p-5 sm:p-6 flex flex-col gap-6">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                         {isAcademyProj && <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-700 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded"><BookOpen className="h-3 w-3" /> Academy Program</span>}
                         {projectTab === 'pending_billing' && <span className="inline-flex items-center gap-1 bg-amber-100 text-amber-800 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded"><Receipt className="h-3 w-3" /> Needs Invoice</span>}
                      </div>
                      
                      <h3 onClick={() => handleProjectClick(project)} className={`text-lg font-semibold text-slate-900 hover:text-blue-600 cursor-pointer transition-colors w-full truncate`}>
                        {project.name}
                        {isGlobalAdmin && owningCompanyName && (
                            <span className="ml-2 inline-block text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-500 px-2 py-0.5 rounded align-middle border border-slate-200">
                              {owningCompanyName}
                            </span>
                        )}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mt-1 truncate w-full">
                        {!isGlobalAdmin && (owningCompanyName || 'Network')} 
                        {project.customer_id && ` • ${customers.find(c => c.id?.toString() === project.customer_id?.toString())?.name}`}
                        {project.internal_company_id && ` • Internal`}
                      </p>
                    </div>

                    <div className="shrink-0 flex justify-end">
                       <div className={`px-3 py-1 rounded text-xs font-semibold uppercase tracking-wider border ${getStatusStyle(project.status || 'Planning')}`}>
                         {project.status || 'Planning'}
                       </div>
                    </div>
                  </div>

                  <div className="flex flex-row items-center justify-between pt-4 border-t border-slate-100">
                    <div className="flex items-center gap-4">
                       <div className="relative h-12 w-12 flex items-center justify-center shrink-0">
                         <svg className="h-12 w-12 transform -rotate-90">
                           <circle cx="50%" cy="50%" r="18" stroke="currentColor" strokeWidth="3" fill="transparent" className="text-slate-100" />
                           <circle cx="50%" cy="50%" r="18" stroke="currentColor" strokeWidth="3" fill="transparent" strokeDasharray={circumference} strokeDashoffset={progressOffset} strokeLinecap="round" className={`${progressPct === 100 ? 'text-green-500' : 'text-blue-600'} transition-all duration-1000 ease-out`} />
                         </svg>
                         <div className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-slate-800">{progressPct}%</div>
                       </div>
                       <div className="hidden sm:block border-r border-slate-200 pr-4">
                         <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">{isAcademyProj ? 'Modules' : 'Tasks'}</p>
                         <p className="text-sm font-semibold text-slate-900">{completedTasks} / {totalTasks}</p>
                       </div>
                       <div className="flex -space-x-2 pl-1">
                         {(Array.isArray(project.assignee_ids) ? project.assignee_ids : []).slice(0, 4).map((id: number) => {
                           const emp = getAvatar(id);
                           return (
                             <div key={id} className="h-8 w-8 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-600 overflow-hidden shadow-sm" title={emp?.name}>
                               {emp?.profile_image_url ? <img src={emp.profile_image_url} alt="Profile" className="h-full w-full object-cover" /> : (emp?.name || 'U').charAt(0).toUpperCase()}
                             </div>
                           )
                         })}
                         {(Array.isArray(project.assignee_ids) ? project.assignee_ids : []).length > 4 && <div className="h-8 w-8 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-[10px] font-bold text-slate-600 shadow-sm">+{(Array.isArray(project.assignee_ids) ? project.assignee_ids : []).length - 4}</div>}
                         {(Array.isArray(project.assignee_ids) ? project.assignee_ids : []).length === 0 && <span className="text-xs font-medium text-slate-400 pl-2">Unassigned</span>}
                       </div>
                    </div>

                    {showFinance && (
                      <div className="flex flex-col items-end">
                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">{isAcademyProj ? 'Batch Value' : 'Value'}</span>
                        <span className="text-sm font-bold text-slate-900">₹{(project.expected_amount || 0).toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[850px]">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                  <th className="py-4 pl-6 pr-4">PROJECT</th>
                  <th className="py-4 px-4">TEAM</th>
                  <th className="py-4 px-4">TASKS</th>
                  <th className="py-4 px-4">PROGRESS</th>
                  <th className="py-4 px-4">STATUS</th>
                  <th className="py-4 px-4">DUE DATE</th>
                  <th className="py-4 pr-6 pl-2 text-right">•••</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm font-medium text-slate-700">
                {paginatedProjects.map(project => {
                  const projectTasks = tasks.filter((t: any) => t.project_id?.toString() === project.id?.toString());
                  const completedTasks = projectTasks.filter((t: any) => t.is_completed).length;
                  const totalTasks = projectTasks.length;
                  const progressPct = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

                  const projComp = companies.find(c => c.id?.toString() === project.company_id?.toString());
                  const customer = customers.find(c => c.id?.toString() === project.customer_id?.toString());
                  
                  const isOverdue = project.status !== 'Completed' && project.due_date && new Date(project.due_date).getTime() < new Date(today).getTime();
                  const formattedDueDate = project.due_date ? new Date(project.due_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'TBD';

                  return (
                    <tr 
                      key={project.id} 
                      className="hover:bg-slate-50 transition-colors group relative cursor-pointer"
                      onClick={() => handleProjectClick(project)}
                    >
                      <td className="py-4 pl-6 pr-4 relative">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900 text-sm group-hover:text-blue-600 transition-colors truncate flex items-center gap-1.5">
                            {project.name}
                            {projectTab === 'pending_billing' && <Receipt className="h-3.5 w-3.5 text-amber-500" title="Awaiting Billing" />}
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider mt-1">
                            {projComp?.name || 'NETWORK'} {customer?.name ? `• ${customer.name}` : project.internal_company_id ? '• INTERNAL' : ''}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center -space-x-1.5">
                          {(Array.isArray(project.assignee_ids) ? project.assignee_ids : []).slice(0, 4).map((id: number) => {
                            const emp = getAvatar(id);
                            return (
                              <div 
                                key={id} 
                                className="h-8 w-8 rounded-full bg-slate-800 text-white border-2 border-white flex items-center justify-center text-xs font-semibold shadow-sm overflow-hidden" 
                                title={emp?.name}
                              >
                                {emp?.profile_image_url ? (
                                  <img src={emp.profile_image_url} alt="" className="h-full w-full object-cover" />
                                ) : (
                                  (emp?.name || 'U').charAt(0).toUpperCase()
                                )}
                              </div>
                            );
                          })}
                          {(Array.isArray(project.assignee_ids) ? project.assignee_ids : []).length > 4 && (
                            <div className="h-8 w-8 rounded-full bg-slate-200 text-slate-600 border-2 border-white flex items-center justify-center text-xs font-semibold shadow-sm">
                              +{(Array.isArray(project.assignee_ids) ? project.assignee_ids : []).length - 4}
                            </div>
                          )}
                          {(Array.isArray(project.assignee_ids) ? project.assignee_ids : []).length === 0 && (
                            <span className="text-slate-400 text-xs font-medium">--</span>
                          )}
                        </div>
                      </td>

                      <td className="py-4 px-4 font-semibold text-slate-700">
                        {completedTasks} / {totalTasks}
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-semibold text-slate-900 w-8">{progressPct}%</span>
                          <div className="w-24 sm:w-28 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div 
                              className={`h-full rounded-full transition-all duration-500 ${progressPct === 100 ? 'bg-green-500' : 'bg-blue-600'}`} 
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <span className={`inline-block px-3 py-1 rounded text-xs font-semibold uppercase tracking-wider border ${getStatusStyle(project.status || 'Planning')}`}>
                          {project.status || 'Planning'}
                        </span>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className={`flex items-center gap-2 text-sm font-medium ${isOverdue ? 'text-red-600' : 'text-slate-500'}`}>
                          <Calendar className={`h-4 w-4 shrink-0 ${isOverdue ? 'text-red-600' : 'text-slate-400'}`} />
                          <span>{formattedDueDate}</span>
                        </div>
                      </td>

                      <td className="py-4 pr-6 pl-2 text-right">
                        <button 
                          type="button" 
                          onClick={(e) => { e.stopPropagation(); handleProjectClick(project); }} 
                          className="p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FIXED PAGINATION NOW OUTSIDE OF THE IF/ELSE BLOCK */}
      {visibleProjects.length > 0 && (
        <div className="py-4 px-6 border border-slate-200 bg-white flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-500 font-medium rounded-xl shadow-sm mt-4">
          <div>
            Showing {visibleProjects.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, visibleProjects.length)} of {visibleProjects.length} projects
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="h-8 w-8 rounded flex items-center justify-center text-slate-400 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`h-8 w-8 rounded text-sm font-semibold transition-all ${currentPage === page ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="h-8 w-8 rounded flex items-center justify-center text-slate-400 hover:text-slate-900 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}