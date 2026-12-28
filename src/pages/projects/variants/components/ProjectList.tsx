import React from "react";
import {
  FolderKanban,
  BookOpen,
  Receipt,
  Calendar,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface ProjectListProps {
  visibleProjects: any[];
  paginatedProjects: any[];
  layoutView: "grid" | "list";
  projectTab: "all" | "pending_billing";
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
  today,
}: ProjectListProps) {
  const renderAvatarStack = (assigneeIds: any) => {
    const ids = Array.isArray(assigneeIds) ? assigneeIds : [];
    if (ids.length === 0) {
      return (
        <span className="text-xs font-medium text-slate-400">Unassigned</span>
      );
    }
    return (
      <div className="flex items-center -space-x-2">
        {ids.slice(0, 4).map((id: number) => {
          const emp = getAvatar(id);
          return (
            <div
              key={id}
              className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#eff5ff] text-[11px] font-bold text-[#142352] shadow-xs"
              title={emp?.name}
            >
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
          );
        })}
        {ids.length > 4 && (
          <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-[10px] font-bold text-slate-600 shadow-xs">
            +{ids.length - 4}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 print:hidden">
      {visibleProjects.length === 0 ? (
        <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-5 text-center text-slate-400 sm:h-64">
          <FolderKanban className="mb-3 h-9 w-9 text-slate-300" />
          <p className="text-sm font-bold text-[#0f172a]">
            {projectTab === "pending_billing"
              ? "No Projects Awaiting Billing"
              : "No Projects Found"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try adjusting your search or filter selections.
          </p>
        </div>
      ) : layoutView === "grid" ? (
        <div className="grid grid-cols-1 gap-3.5 sm:gap-5 xl:grid-cols-2">
          {paginatedProjects.map((project) => {
            const projectTasks = tasks.filter(
              (t: any) => t.project_id?.toString() === project.id?.toString()
            );
            const completedTasks = projectTasks.filter(
              (t: any) => t.is_completed
            ).length;
            const totalTasks = projectTasks.length;
            const progressPct =
              totalTasks === 0
                ? 0
                : Math.round((completedTasks / totalTasks) * 100);
            const radius = 18;
            const circumference = 2 * Math.PI * radius;
            const progressOffset =
              circumference - (progressPct / 100) * circumference;

            const dueStatus =
              project.status !== "Completed"
                ? getDueDateStatus(project.due_date)
                : null;
            const projComp = companies.find(
              (c) => c.id?.toString() === project.company_id?.toString()
            );
            const customer = customers.find(
              (c) => c.id?.toString() === project.customer_id?.toString()
            );
            const isAcademyProj =
              projComp?.business_type === "academy" ||
              ["Course", "Workshop", "Internship"].includes(
                project.metadata?.type
              );
            const owningCompanyName = projComp?.name;

            return (
              <article
                key={project.id}
                onClick={() => handleProjectClick(project)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300 hover:shadow-md"
              >
                {dueStatus && (
                  <div
                    className={`flex items-center justify-center gap-1.5 border-b px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider ${dueStatus.style}`}
                  >
                    <dueStatus.icon className="h-3.5 w-3.5" /> {dueStatus.label}
                  </div>
                )}

                <div className="flex flex-col gap-4 p-4 sm:gap-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {(isAcademyProj || projectTab === "pending_billing") && (
                        <div className="mb-2 flex flex-wrap items-center gap-1.5">
                          {isAcademyProj && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-700">
                              <BookOpen className="h-3 w-3" /> Academy Program
                            </span>
                          )}
                          {projectTab === "pending_billing" && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">
                              <Receipt className="h-3 w-3" /> Needs Invoice
                            </span>
                          )}
                        </div>
                      )}

                      <h3 className="truncate text-base font-bold text-[#0f172a] transition-colors group-hover:text-[#1f2f7a] sm:text-lg">
                        {project.name}
                      </h3>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-500">
                        {isGlobalAdmin && owningCompanyName && (
                          <span className="rounded-full border border-slate-200 bg-[#f8fafc] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                            {owningCompanyName}
                          </span>
                        )}
                        <span className="truncate">
                          {!isGlobalAdmin && (owningCompanyName || "Network")}
                          {customer?.name &&
                            `${!isGlobalAdmin ? " · " : ""}${customer.name}`}
                          {project.internal_company_id &&
                            `${!isGlobalAdmin ? " · " : ""}Internal`}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${getStatusStyle(
                        project.status || "Planning"
                      )}`}
                    >
                      {project.status || "Planning"}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                    <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center sm:h-12 sm:w-12">
                        <svg className="h-full w-full -rotate-90 transform">
                          <circle
                            cx="50%"
                            cy="50%"
                            r="18"
                            stroke="currentColor"
                            strokeWidth="3"
                            fill="transparent"
                            className="text-slate-100"
                          />
                          <circle
                            cx="50%"
                            cy="50%"
                            r="18"
                            stroke="currentColor"
                            strokeWidth="3"
                            fill="transparent"
                            strokeDasharray={circumference}
                            strokeDashoffset={progressOffset}
                            strokeLinecap="round"
                            className={`${
                              progressPct === 100
                                ? "text-emerald-600"
                                : "text-[#1f2f7a]"
                            } transition-all duration-700 ease-out`}
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums text-[#0f172a]">
                          {progressPct}%
                        </div>
                      </div>

                      <div className="border-r border-slate-200 pr-3 sm:pr-4">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {isAcademyProj ? "Modules" : "Tasks"}
                        </p>
                        <p className="text-xs font-bold tabular-nums text-[#0f172a] sm:text-sm">
                          {completedTasks} / {totalTasks}
                        </p>
                      </div>

                      <div className="min-w-0">
                        {renderAvatarStack(project.assignee_ids)}
                      </div>
                    </div>

                    {showFinance && (
                      <div className="shrink-0 text-right">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {isAcademyProj ? "Batch" : "Value"}
                        </span>
                        <span className="text-sm font-bold tabular-nums text-[#0f172a]">
                          ₹{(project.expected_amount || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <>
          {/* Mobile List View: Clean Full-Width Tappable Cards (No Horizontal Scroll) */}
          <div className="space-y-3 md:hidden">
            {paginatedProjects.map((project) => {
              const projectTasks = tasks.filter(
                (t: any) => t.project_id?.toString() === project.id?.toString()
              );
              const completedTasks = projectTasks.filter(
                (t: any) => t.is_completed
              ).length;
              const totalTasks = projectTasks.length;
              const progressPct =
                totalTasks === 0
                  ? 0
                  : Math.round((completedTasks / totalTasks) * 100);

              const projComp = companies.find(
                (c) => c.id?.toString() === project.company_id?.toString()
              );
              const customer = customers.find(
                (c) => c.id?.toString() === project.customer_id?.toString()
              );
              const isOverdue =
                project.status !== "Completed" &&
                project.due_date &&
                new Date(project.due_date).getTime() <
                  new Date(today).getTime();
              const formattedDueDate = project.due_date
                ? new Date(project.due_date).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                  })
                : "TBD";

              return (
                <article
                  key={project.id}
                  onClick={() => handleProjectClick(project)}
                  className={`cursor-pointer rounded-2xl border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition active:scale-[0.99] ${
                    isOverdue ? "border-rose-300" : "border-slate-200/90"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-[15px] font-bold text-[#0f172a]">
                          {project.name}
                        </h3>
                        {projectTab === "pending_billing" && (
                          <span title="Awaiting Billing">
                            <Receipt className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                        {[
                          projComp?.name || "Network",
                          customer?.name ||
                            (project.internal_company_id ? "Internal" : null),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getStatusStyle(
                        project.status || "Planning"
                      )}`}
                    >
                      {project.status || "Planning"}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-3.5">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-slate-500 tabular-nums">
                        Tasks {completedTasks}/{totalTasks}
                      </span>
                      <span className="font-bold tabular-nums text-[#0f172a]">
                        {progressPct}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          progressPct === 100
                            ? "bg-emerald-600"
                            : "bg-[#1f2f7a]"
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Bottom Meta Row */}
                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    {renderAvatarStack(project.assignee_ids)}

                    <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
                      {showFinance && (
                        <span className="font-bold text-[#0f172a]">
                          ₹
                          {(project.expected_amount || 0).toLocaleString(
                            "en-IN"
                          )}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 ${
                          isOverdue ? "text-rose-700" : "text-slate-500"
                        }`}
                      >
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        {formattedDueDate}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop List View: Structured Table */}
          <div className="hidden flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] md:flex">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#f8fafc] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 pl-6 pr-4">Project</th>
                    <th className="px-4 py-3.5">Team</th>
                    <th className="px-4 py-3.5">Tasks</th>
                    <th className="px-4 py-3.5">Progress</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Due Date</th>
                    <th className="py-3.5 pl-2 pr-6 text-right">•••</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm font-medium text-slate-700">
                  {paginatedProjects.map((project) => {
                    const projectTasks = tasks.filter(
                      (t: any) =>
                        t.project_id?.toString() === project.id?.toString()
                    );
                    const completedTasks = projectTasks.filter(
                      (t: any) => t.is_completed
                    ).length;
                    const totalTasks = projectTasks.length;
                    const progressPct =
                      totalTasks === 0
                        ? 0
                        : Math.round((completedTasks / totalTasks) * 100);

                    const projComp = companies.find(
                      (c) => c.id?.toString() === project.company_id?.toString()
                    );
                    const customer = customers.find(
                      (c) =>
                        c.id?.toString() === project.customer_id?.toString()
                    );

                    const isOverdue =
                      project.status !== "Completed" &&
                      project.due_date &&
                      new Date(project.due_date).getTime() <
                        new Date(today).getTime();
                    const formattedDueDate = project.due_date
                      ? new Date(project.due_date).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "TBD";

                    return (
                      <tr
                        key={project.id}
                        className="group relative cursor-pointer transition-colors hover:bg-[#f8fafc]"
                        onClick={() => handleProjectClick(project)}
                      >
                        <td className="py-4 pl-6 pr-4">
                          <div className="flex flex-col">
                            <span className="flex items-center gap-1.5 truncate text-sm font-bold text-[#0f172a] transition-colors group-hover:text-[#1f2f7a]">
                              {project.name}
                              {projectTab === "pending_billing" && (
                                <span title="Awaiting Billing">
                                  <Receipt className="h-3.5 w-3.5 text-amber-600" />
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 text-[11px] font-medium text-slate-500">
                              {[
                                projComp?.name || "Network",
                                customer?.name ||
                                  (project.internal_company_id
                                    ? "Internal"
                                    : null),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          {renderAvatarStack(project.assignee_ids)}
                        </td>

                        <td className="px-4 py-4 font-semibold tabular-nums text-slate-700">
                          {completedTasks} / {totalTasks}
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <span className="w-9 text-xs font-bold tabular-nums text-[#0f172a]">
                              {progressPct}%
                            </span>
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100 lg:w-28">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  progressPct === 100
                                    ? "bg-emerald-600"
                                    : "bg-[#1f2f7a]"
                                }`}
                                style={{ width: `${progressPct}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getStatusStyle(
                              project.status || "Planning"
                            )}`}
                          >
                            {project.status || "Planning"}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-4">
                          <div
                            className={`flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
                              isOverdue ? "text-rose-700" : "text-slate-500"
                            }`}
                          >
                            <Calendar
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isOverdue ? "text-rose-600" : "text-slate-400"
                              }`}
                            />
                            <span>{formattedDueDate}</span>
                          </div>
                        </td>

                        <td className="py-4 pl-2 pr-6 text-right">
                          <button
                            type="button"
                            aria-label={`Open ${project.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleProjectClick(project);
                            }}
                            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#142352]"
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
        </>
      )}

      {/* Responsive Pagination */}
      {visibleProjects.length > 0 && (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 text-xs font-medium text-slate-500 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row sm:px-6 sm:text-sm">
          <div className="tabular-nums">
            Showing{" "}
            {visibleProjects.length === 0
              ? 0
              : (currentPage - 1) * itemsPerPage + 1}{" "}
            – {Math.min(currentPage * itemsPerPage, visibleProjects.length)} of{" "}
            {visibleProjects.length}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-[#142352] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <span className="px-2 text-xs font-bold tabular-nums text-[#0f172a] sm:hidden">
              Page {currentPage} / {totalPages}
            </span>

            <div className="hidden items-center gap-1 sm:flex">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                (page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`h-9 w-9 rounded-xl text-xs font-bold tabular-nums transition ${
                      currentPage === page
                        ? "bg-[#142352] text-white shadow-xs"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {page}
                  </button>
                )
              )}
            </div>

            <button
              type="button"
              aria-label="Next page"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-[#142352] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}