import { create } from "zustand";
import { supabase } from "../supabase";
import { useAuthStore } from "./authStore";

interface DataState {
  companies: any[];
  projects: any[];
  tasks: any[];
  reports: any[];
  employees: any[];
  customers: any[];
  invoices: any[];
  invoiceItems: any[];
  invoicePayments: any[];
  messages: any[];
  salaryPayments: any[];
  announcements: any[];
  expenses: any[];
  projectAllocations: any[];
  agreementTemplates: any[];
  clientAgreements: any[];
  notifications: any[];
  projectRevenueSummary: any[];
  isLoading: boolean;

  // Tab Interconnectivity State
  targetProjectId: number | null;
  targetInvoiceId: number | null;
  setTargetProjectId: (id: number | null) => void;
  setTargetInvoiceId: (id: number | null) => void;

  // Notification Helpers
  markNotificationRead: (id: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  fetchAllData: () => Promise<void>;
}

export const useDataStore = create<DataState>((set, get) => ({
  companies: [],
  projects: [],
  tasks: [],
  reports: [],
  employees: [],
  customers: [],
  invoices: [],
  invoiceItems: [],
  invoicePayments: [],
  messages: [],
  salaryPayments: [],
  announcements: [],
  expenses: [],
  projectAllocations: [],
  agreementTemplates: [],
  clientAgreements: [],
  notifications: [],
  projectRevenueSummary: [],
  isLoading: false,

  // Tab Interconnectivity Initial State
  targetProjectId: null,
  targetInvoiceId: null,
  setTargetProjectId: (id) => set({ targetProjectId: id }),
  setTargetInvoiceId: (id) => set({ targetInvoiceId: id }),

  markNotificationRead: async (id: number) => {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);

    if (!error) {
      set({
        notifications: get().notifications.map((n) =>
          n.id === id ? { ...n, is_read: true } : n
        ),
      });
    }
  },

  markAllNotificationsRead: async () => {
    const { employeeId } = useAuthStore.getState();
    if (!employeeId) return;

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("employee_id", employeeId)
      .eq("is_read", false);

    if (!error) {
      set({
        notifications: get().notifications.map((n) => ({ ...n, is_read: true })),
      });
    }
  },

  fetchAllData: async () => {
    set({ isLoading: true });

    const { role, companyId, activeWorkspace, permissions, employeeId } =
      useAuthStore.getState();
    const targetCompanyId =
      role === "admin" && activeWorkspace
        ? activeWorkspace
        : role !== "admin"
        ? companyId
        : null;

    const hasFinancialAccess =
      role === "admin" ||
      (role === "head" && permissions?.canViewFinancials !== false);

    try {
      let companiesQuery = supabase.from("companies").select("*");
      let projectsQuery = supabase.from("projects").select("*");
      let tasksQuery = supabase
        .from("project_tasks")
        .select("*")
        .order("created_at", { ascending: false });
      let reportsQuery = supabase.from("project_reports").select("*");
      let employeesQuery = supabase
        .from("employees")
        .select("*, company_roles:employee_company_roles(*)");
      let customersQuery = supabase.from("customers").select("*");
      let messagesQuery = supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: true });
      let announcementsQuery = supabase
        .from("announcements")
        .select("*")
        .order("created_at", { ascending: false });
      let allocationsQuery = supabase.from("project_allocations").select("*");

      let templatesQuery = supabase.from("agreement_templates").select("*");
      let agreementsQuery = supabase
        .from("client_agreements")
        .select("*")
        .order("created_at", { ascending: false });

      let notificationsQuery = employeeId
        ? supabase
            .from("notifications")
            .select("*")
            .eq("employee_id", employeeId)
            .order("created_at", { ascending: false })
            .limit(50)
        : Promise.resolve({ data: [], error: null });

      let invoicesQuery = supabase
        .from("invoices")
        .select("*")
        .order("created_at", { ascending: false });
      let invoiceItemsQuery = supabase.from("invoice_items").select("*");
      let invoicePaymentsQuery = supabase
        .from("invoice_payments")
        .select("*")
        .order("created_at", { ascending: false });
      let expensesQuery = supabase.from("expenses").select("*");
      let salaryQuery = supabase
        .from("salary_payments")
        .select("*")
        .order("created_at", { ascending: false });
      let revenueSummaryQuery = supabase
        .from("project_revenue_summary")
        .select("*");

      if (targetCompanyId) {
        projectsQuery = projectsQuery.eq("company_id", targetCompanyId);
        customersQuery = customersQuery.eq("company_id", targetCompanyId);
        announcementsQuery = announcementsQuery.eq(
          "target_company_id",
          targetCompanyId
        );
        templatesQuery = templatesQuery.eq("company_id", targetCompanyId);
        agreementsQuery = agreementsQuery.eq("company_id", targetCompanyId);

        if (hasFinancialAccess) {
          invoicesQuery = invoicesQuery.eq("company_id", targetCompanyId);
          invoicePaymentsQuery = invoicePaymentsQuery.eq(
            "company_id",
            targetCompanyId
          );
          expensesQuery = expensesQuery.eq("company_id", targetCompanyId);
          salaryQuery = salaryQuery.eq("company_id", targetCompanyId);
          revenueSummaryQuery = revenueSummaryQuery.eq(
            "company_id",
            targetCompanyId
          );
        }
      }

      const corePromises = [
        companiesQuery,
        projectsQuery,
        tasksQuery,
        reportsQuery,
        employeesQuery,
        customersQuery,
        messagesQuery,
        announcementsQuery,
        allocationsQuery,
        templatesQuery,
        agreementsQuery,
        notificationsQuery,
      ];

      const financialPromises = hasFinancialAccess
        ? [
            invoicesQuery,
            invoiceItemsQuery,
            invoicePaymentsQuery,
            salaryQuery,
            expensesQuery,
            revenueSummaryQuery,
          ]
        : [
            Promise.resolve({ data: [] }),
            Promise.resolve({ data: [] }),
            Promise.resolve({ data: [] }),
            Promise.resolve({ data: [] }),
            Promise.resolve({ data: [] }),
            Promise.resolve({ data: [] }),
          ];

      const [
        { data: companies },
        { data: projects },
        { data: tasks, error: tasksError },
        { data: reports },
        { data: employees },
        { data: customers },
        { data: messages },
        { data: announcements },
        { data: allocations },
        { data: agreementTemplates },
        { data: clientAgreements },
        { data: notifications },
        { data: invoices },
        { data: invoiceItems },
        { data: invoicePayments },
        { data: salaryPayments },
        { data: expenses },
        { data: projectRevenueSummary },
      ] = await Promise.all([...corePromises, ...financialPromises]);

      if (tasksError) {
        console.error("Database fetch error for Tasks:", tasksError.message);
      }

      set({
        companies: companies || [],
        projects: projects || [],
        tasks: tasks || [],
        reports: reports || [],
        employees: employees || [],
        customers: customers || [],
        messages: messages || [],
        announcements: announcements || [],
        projectAllocations: allocations || [],
        agreementTemplates: agreementTemplates || [],
        clientAgreements: clientAgreements || [],
        notifications: notifications || [],
        invoices: invoices || [],
        invoiceItems: invoiceItems || [],
        invoicePayments: invoicePayments || [],
        salaryPayments: salaryPayments || [],
        expenses: expenses || [],
        projectRevenueSummary: projectRevenueSummary || [],
        isLoading: false,
      });
    } catch (error) {
      console.error("Error fetching data:", error);
      set({ isLoading: false });
    }
  },
}));