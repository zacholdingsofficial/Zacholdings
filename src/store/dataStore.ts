import { create } from "zustand";
import { supabase } from "../supabase";
import { getSubtreeCompanyIds, useAuthStore } from "./authStore";

interface DataState {
  companies: any[];
  businessTypes: any[];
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
  paymentVerificationQueue: any[];
  marketingLeads: any[];
  isLoading: boolean;

  targetProjectId: number | null;
  targetInvoiceId: number | null;
  setTargetProjectId: (id: number | null) => void;
  setTargetInvoiceId: (id: number | null) => void;

  markNotificationRead: (id: number) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  fetchAllData: () => Promise<void>;
}

const emptyResult = Promise.resolve({ data: [] as any[], error: null as any });

export const useDataStore = create<DataState>((set, get) => ({
  companies: [],
  businessTypes: [],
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
  paymentVerificationQueue: [],
  marketingLeads: [],
  isLoading: false,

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

    const isAdmin = role === "admin";
    const isHead = role === "head";
    const isOpsManager = role === "ops_manager";
    const isMarketing = role === "marketing_central";
    const isStaff = role === "user";

    const canManageOps = isAdmin || isHead || isOpsManager;
    const canVerifyPayments = isAdmin || Boolean(permissions?.canVerifyPayments);
    const canViewGroupInvoices =
      isAdmin || Boolean(permissions?.canViewGroupInvoices);

    const targetCompanyId =
      isAdmin && activeWorkspace
        ? Number(activeWorkspace)
        : !isAdmin && companyId
        ? Number(companyId)
        : null;

    try {
      // Load companies & dynamic workspace types first so parent-child roll-up
      // and finance permission scopes are exact
      const [companiesRes, businessTypesRes] = await Promise.all([
        supabase.from("companies").select("*").order("name", { ascending: true }),
        supabase
          .from("business_types")
          .select("*")
          .order("label", { ascending: true }),
      ]);

      const companies = companiesRes.data || [];
      const businessTypes = businessTypesRes.data || [];

      if (companiesRes.error) {
        console.error("Error fetching companies:", companiesRes.error.message);
      }

      // Parent Company 'head' rolls down across child sub-brands;
      // ops_manager and staff stay isolated to their assigned company
      let scopeCompanyIds: number[] | null = null;
      if (targetCompanyId != null) {
        scopeCompanyIds = isHead
          ? getSubtreeCompanyIds(companies, targetCompanyId)
          : [targetCompanyId];
      }

      const compMap = new Map<number, any>();
      for (const c of companies) compMap.set(Number(c.id), c);

      // Finance access per company (strictly gated by allow_head_finance)
      const allowedFinanceCompanyIds: number[] = isAdmin
        ? []
        : isHead && scopeCompanyIds
        ? scopeCompanyIds.filter(
            (cid) => compMap.get(cid)?.allow_head_finance !== false
          )
        : [];

      const hasOwnFinanceAccess =
        isAdmin ||
        (isHead &&
          (scopeCompanyIds
            ? allowedFinanceCompanyIds.length > 0
            : permissions?.canViewFinancials !== false));

      // --- Core Queries ---
      let projectsPromise: any = emptyResult;
      if (canManageOps) {
        let q = supabase.from("projects").select("*");
        if (scopeCompanyIds) q = q.in("company_id", scopeCompanyIds);
        projectsPromise = q;
      } else if (isStaff) {
        let q = supabase.from("staff_project_basics").select("*");
        if (scopeCompanyIds) q = q.in("company_id", scopeCompanyIds);
        projectsPromise = q;
      }

      const tasksPromise = isMarketing
        ? emptyResult
        : supabase
            .from("project_tasks")
            .select("*")
            .order("created_at", { ascending: false });

      const reportsPromise = isMarketing
        ? emptyResult
        : supabase.from("project_reports").select("*");

      // Employees: admin reads explicit safe columns (never password);
      // all other roles read sanitized employees_public view + role rows merged in JS
      const employeesPromise = isAdmin
        ? supabase
            .from("employees")
            .select(
              "id, name, role, email, phone, age, proofid, initial, created_at, company_id, access_level, salary, department, profile_image_url, terms_accepted_at, is_active, company_roles:employee_company_roles(*)"
            )
        : supabase.from("employees_public").select("*");

      const empRolesPromise = isAdmin
        ? emptyResult
        : supabase.from("employee_company_roles").select("*");

      let customersPromise: any = emptyResult;
      if (canManageOps) {
        let q = supabase.from("customers").select("*");
        if (scopeCompanyIds) q = q.in("company_id", scopeCompanyIds);
        customersPromise = q;
      }

      const messagesPromise = supabase
        .from("messages")
        .select("*")
        .order("created_at", { ascending: true });

      let announcementsQuery = supabase
        .from("announcements")
        .select("*")
        .order("created_at", { ascending: false });
      if (scopeCompanyIds) {
        announcementsQuery = announcementsQuery.in(
          "target_company_id",
          scopeCompanyIds
        );
      }

      const allocationsPromise = hasOwnFinanceAccess
        ? supabase.from("project_allocations").select("*")
        : emptyResult;

      let templatesPromise: any = emptyResult;
      let agreementsPromise: any = emptyResult;
      if (canManageOps) {
        let tq = supabase.from("agreement_templates").select("*");
        let aq = supabase
          .from("client_agreements")
          .select("*")
          .order("created_at", { ascending: false });
        if (scopeCompanyIds) {
          tq = tq.in("company_id", scopeCompanyIds);
          aq = aq.in("company_id", scopeCompanyIds);
        }
        templatesPromise = tq;
        agreementsPromise = aq;
      }

      const notificationsPromise = employeeId
        ? supabase
            .from("notifications")
            .select("*")
            .eq("employee_id", employeeId)
            .order("created_at", { ascending: false })
            .limit(50)
        : emptyResult;

      // --- Finance & Reconciliation Queries ---
      let invoicesPromise: any = emptyResult;
      let invoiceItemsPromise: any = emptyResult;
      if (canViewGroupInvoices) {
        invoicesPromise = supabase
          .from("invoices")
          .select("*")
          .order("created_at", { ascending: false });
        invoiceItemsPromise = supabase.from("invoice_items").select("*");
      } else if (hasOwnFinanceAccess) {
        let iq = supabase
          .from("invoices")
          .select("*")
          .order("created_at", { ascending: false });
        if (scopeCompanyIds) iq = iq.in("company_id", allowedFinanceCompanyIds);
        invoicesPromise = iq;
        invoiceItemsPromise = supabase.from("invoice_items").select("*");
      }

      let invoicePaymentsPromise: any = emptyResult;
      if (canVerifyPayments) {
        invoicePaymentsPromise = supabase
          .from("invoice_payments")
          .select("*")
          .order("created_at", { ascending: false });
      } else if (hasOwnFinanceAccess) {
        let pq = supabase
          .from("invoice_payments")
          .select("*")
          .order("created_at", { ascending: false });
        if (scopeCompanyIds) pq = pq.in("company_id", allowedFinanceCompanyIds);
        invoicePaymentsPromise = pq;
      }

      let salaryPromise: any = emptyResult;
      let expensesPromise: any = emptyResult;
      let revenueSummaryPromise: any = emptyResult;
      if (hasOwnFinanceAccess) {
        let sq = supabase
          .from("salary_payments")
          .select("*")
          .order("created_at", { ascending: false });
        let eq = supabase.from("expenses").select("*");
        let rq = supabase.from("project_revenue_summary").select("*");
        if (scopeCompanyIds) {
          sq = sq.in("company_id", allowedFinanceCompanyIds);
          eq = eq.in("company_id", allowedFinanceCompanyIds);
          rq = rq.in("company_id", allowedFinanceCompanyIds);
        }
        salaryPromise = sq;
        expensesPromise = eq;
        revenueSummaryPromise = rq;
      }

      const verificationQueuePromise =
        canVerifyPayments || hasOwnFinanceAccess
          ? supabase
              .from("payment_verification_queue")
              .select("*")
              .order("created_at", { ascending: false })
          : emptyResult;

      const marketingLeadsPromise =
        canManageOps || isMarketing
          ? supabase
              .from("leads_marketing_roi")
              .select("*")
              .order("created_at", { ascending: false })
          : emptyResult;

      const [
        projectsRes,
        tasksRes,
        reportsRes,
        empRes,
        empRolesRes,
        customersRes,
        messagesRes,
        announcementsRes,
        allocationsRes,
        templatesRes,
        agreementsRes,
        notificationsRes,
        invoicesRes,
        invoiceItemsRes,
        invoicePaymentsRes,
        salaryRes,
        expensesRes,
        revenueSummaryRes,
        verificationQueueRes,
        marketingLeadsRes,
      ] = await Promise.all([
        projectsPromise,
        tasksPromise,
        reportsPromise,
        employeesPromise,
        empRolesPromise,
        customersPromise,
        messagesPromise,
        announcementsQuery,
        allocationsPromise,
        templatesPromise,
        agreementsPromise,
        notificationsPromise,
        invoicesPromise,
        invoiceItemsPromise,
        invoicePaymentsPromise,
        salaryPromise,
        expensesPromise,
        revenueSummaryPromise,
        verificationQueuePromise,
        marketingLeadsPromise,
      ]);

      if (tasksRes.error) {
        console.error("Database fetch error for Tasks:", tasksRes.error.message);
      }

      let mergedEmployees = empRes.data || [];
      if (!isAdmin) {
        const rolesByEmp = new Map<number, any[]>();
        for (const r of empRolesRes.data || []) {
          const eid = Number(r.employee_id);
          const list = rolesByEmp.get(eid) || [];
          list.push(r);
          rolesByEmp.set(eid, list);
        }
        mergedEmployees = mergedEmployees.map((e: any) => ({
          ...e,
          company_roles: rolesByEmp.get(Number(e.id)) || [],
        }));
      }

      set({
        companies,
        businessTypes,
        projects: projectsRes.data || [],
        tasks: tasksRes.data || [],
        reports: reportsRes.data || [],
        employees: mergedEmployees,
        customers: customersRes.data || [],
        messages: messagesRes.data || [],
        announcements: announcementsRes.data || [],
        projectAllocations: allocationsRes.data || [],
        agreementTemplates: templatesRes.data || [],
        clientAgreements: agreementsRes.data || [],
        notifications: notificationsRes.data || [],
        invoices: invoicesRes.data || [],
        invoiceItems: invoiceItemsRes.data || [],
        invoicePayments: invoicePaymentsRes.data || [],
        salaryPayments: salaryRes.data || [],
        expenses: expensesRes.data || [],
        projectRevenueSummary: revenueSummaryRes.data || [],
        paymentVerificationQueue: verificationQueueRes.data || [],
        marketingLeads: marketingLeadsRes.data || [],
        isLoading: false,
      });
    } catch (error) {
      console.error("Error fetching data:", error);
      set({ isLoading: false });
    }
  },
}));