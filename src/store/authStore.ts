import { create } from "zustand";
import { persist } from "zustand/middleware";
import { supabase } from "../supabase";

export type AccessLevel =
  | "admin"
  | "head"
  | "ops_manager"
  | "marketing_central"
  | "user";

export const ROLE_PRIORITY: AccessLevel[] = [
  "admin",
  "head",
  "ops_manager",
  "marketing_central",
  "user",
];

export const ROLE_LABELS: Record<AccessLevel, string> = {
  admin: "Global Admin",
  head: "Company Lead / Partner",
  ops_manager: "Ops Manager",
  marketing_central: "Central Marketing",
  user: "Staff",
};

export function getRoleLabel(role?: string | null): string {
  if (!role) return "Staff";
  return ROLE_LABELS[role as AccessLevel] || role;
}

/**
 * Cycle-safe BFS collecting rootId + all descendant child company IDs.
 */
export function getSubtreeCompanyIds(companies: any[], rootId: number): number[] {
  const rootNum = Number(rootId);
  const visited = new Set<number>([rootNum]);
  const queue: number[] = [rootNum];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const c of companies) {
      const cid = Number(c.id);
      const pid = c.parent_company_id != null ? Number(c.parent_company_id) : null;
      if (pid === current && !visited.has(cid)) {
        visited.add(cid);
        queue.push(cid);
      }
    }
  }
  return Array.from(visited);
}

interface CompanyLite {
  id: number;
  parent_company_id: number | null;
  allow_head_finance: boolean | null;
  can_verify_payments: boolean | null;
  status: string | null;
}

interface RoleRow {
  company_id: number | null;
  access_level: string | null;
}

export interface UserPermissions {
  canViewFinancials: boolean;
  canVerifyPayments: boolean;
  canViewGroupInvoices: boolean;
  isParentHeadRollup: boolean;
}

function getDirectRole(
  targetCompanyId: number,
  baseRole: AccessLevel,
  baseCompanyId: number | null,
  roleRows: RoleRow[]
): AccessLevel | null {
  if (baseRole === "admin") return "admin";
  const found: AccessLevel[] = [];

  if (baseCompanyId != null && Number(baseCompanyId) === Number(targetCompanyId)) {
    found.push(baseRole);
  }
  for (const r of roleRows) {
    if (
      r.company_id != null &&
      Number(r.company_id) === Number(targetCompanyId) &&
      r.access_level
    ) {
      found.push(r.access_level as AccessLevel);
    }
  }
  if (found.length === 0) return null;

  for (const level of ROLE_PRIORITY) {
    if (found.includes(level)) return level;
  }
  return found[0];
}

function resolveEffectiveRole(
  targetCompanyId: number | null,
  baseRole: AccessLevel,
  baseCompanyId: number | null,
  roleRows: RoleRow[],
  companies: CompanyLite[]
): { role: AccessLevel; isParentHeadRollup: boolean } {
  if (baseRole === "admin") {
    return { role: "admin", isParentHeadRollup: false };
  }
  if (targetCompanyId == null) {
    return { role: baseRole, isParentHeadRollup: false };
  }

  const companyById = new Map<number, CompanyLite>();
  for (const c of companies) companyById.set(Number(c.id), c);

  // Walk up parent_company_id chain (cycle-safe): any ancestor 'head' rolls down
  const visited = new Set<number>();
  let cursor: number | null = Number(targetCompanyId);
  while (cursor != null && !visited.has(cursor) && visited.size < 20) {
    visited.add(cursor);
    const dirRole = getDirectRole(cursor, baseRole, baseCompanyId, roleRows);
    if (dirRole === "head") {
      return {
        role: "head",
        isParentHeadRollup: cursor !== Number(targetCompanyId),
      };
    }
    const comp = companyById.get(cursor);
    cursor =
      comp && comp.parent_company_id != null ? Number(comp.parent_company_id) : null;
  }

  const direct = getDirectRole(targetCompanyId, baseRole, baseCompanyId, roleRows);
  return { role: direct || baseRole || "user", isParentHeadRollup: false };
}

function computePermissions(
  targetCompanyId: number | null,
  effectiveRole: AccessLevel,
  isParentHeadRollup: boolean,
  baseRole: AccessLevel,
  baseCompanyId: number | null,
  roleRows: RoleRow[],
  companies: CompanyLite[]
): UserPermissions {
  if (baseRole === "admin" || effectiveRole === "admin") {
    return {
      canViewFinancials: true,
      canVerifyPayments: true,
      canViewGroupInvoices: true,
      isParentHeadRollup: false,
    };
  }

  // Dynamic payment verification authority: active company with can_verify_payments = true
  // and direct role 'head' or 'ops_manager' (never regular staff or marketing_central)
  const canVerifyPayments = companies.some((c) => {
    if (c.status !== "active" || !c.can_verify_payments) return false;
    const dr = getDirectRole(Number(c.id), baseRole, baseCompanyId, roleRows);
    return dr === "head" || dr === "ops_manager";
  });

  const canViewGroupInvoices = companies.some((c) => {
    if (c.status !== "active" || !c.can_verify_payments) return false;
    const dr = getDirectRole(Number(c.id), baseRole, baseCompanyId, roleRows);
    return dr === "head";
  });

  let canViewFinancials = false;
  if (effectiveRole === "head") {
    if (targetCompanyId != null) {
      const target = companies.find((c) => Number(c.id) === Number(targetCompanyId));
      canViewFinancials = target ? target.allow_head_finance !== false : false;
    } else {
      canViewFinancials = true;
    }
  }

  return {
    canViewFinancials,
    canVerifyPayments,
    canViewGroupInvoices,
    isParentHeadRollup,
  };
}

async function fetchEmployeeContext(email?: string | null, empId?: number | null) {
  let empQuery = supabase
    .from("employees")
    .select("id, access_level, company_id, is_active, terms_accepted_at");

  if (empId != null) empQuery = empQuery.eq("id", empId);
  else if (email) empQuery = empQuery.ilike("email", email.trim());
  else return null;

  const { data: emp, error } = await empQuery.maybeSingle();
  if (error || !emp || emp.is_active === false) return null;

  const [{ data: roleRows }, { data: companies }] = await Promise.all([
    supabase
      .from("employee_company_roles")
      .select("company_id, access_level")
      .eq("employee_id", emp.id),
    supabase
      .from("companies")
      .select("id, parent_company_id, allow_head_finance, can_verify_payments, status"),
  ]);

  return {
    emp,
    baseRole: ((emp.access_level as AccessLevel) || "user") as AccessLevel,
    baseCompanyId: emp.company_id != null ? Number(emp.company_id) : null,
    roleRows: (roleRows || []) as RoleRow[],
    companies: (companies || []) as CompanyLite[],
  };
}

interface AuthState {
  user: any | null;
  role: AccessLevel | null;
  companyId: number | null;
  employeeId: number | null;
  activeWorkspace: number | null;
  isLoading: boolean;
  permissions: UserPermissions | null;

  checkSession: () => Promise<void>;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ error: string | null }>;
  finalizeLogin: (
    selectedRole: AccessLevel,
    selectedCompanyId?: number | null
  ) => Promise<void>;
  signOut: () => Promise<void>;
  setActiveWorkspace: (id: number | string | null) => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      role: null,
      companyId: null,
      employeeId: null,
      activeWorkspace: null,
      isLoading: false,
      permissions: null,

      checkSession: async () => {
        set({ isLoading: true });
        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();

          if (!session?.user) {
            set({
              user: null,
              role: null,
              companyId: null,
              employeeId: null,
              activeWorkspace: null,
              permissions: null,
              isLoading: false,
            });
            return;
          }

          const ctx = await fetchEmployeeContext(session.user.email, null);
          if (!ctx) {
            await supabase.auth.signOut();
            set({
              user: null,
              role: null,
              companyId: null,
              employeeId: null,
              activeWorkspace: null,
              permissions: null,
              isLoading: false,
            });
            return;
          }

          const persistedWorkspace = get().activeWorkspace;
          const persistedCompanyId = get().companyId;
          const persistedRole = get().role;

          // Admin stays on Global Dashboard if activeWorkspace is null
          if (ctx.baseRole === "admin") {
            const ws = persistedWorkspace ? Number(persistedWorkspace) : null;
            const permissions = computePermissions(
              ws,
              "admin",
              false,
              "admin",
              ctx.baseCompanyId,
              ctx.roleRows,
              ctx.companies
            );
            set({
              user: session.user,
              employeeId: ctx.emp.id,
              role: "admin",
              companyId: ws ?? ctx.baseCompanyId,
              activeWorkspace: ws,
              permissions,
              isLoading: false,
            });
            return;
          }

          // Cross-company Central Marketing stays unscoped when no company is selected
          if (
            persistedRole === "marketing_central" ||
            (ctx.baseRole === "marketing_central" && !persistedCompanyId && !persistedWorkspace)
          ) {
            const permissions = computePermissions(
              null,
              "marketing_central",
              false,
              ctx.baseRole,
              ctx.baseCompanyId,
              ctx.roleRows,
              ctx.companies
            );
            set({
              user: session.user,
              employeeId: ctx.emp.id,
              role: "marketing_central",
              companyId: null,
              activeWorkspace: null,
              permissions,
              isLoading: false,
            });
            return;
          }

          const targetId =
            persistedWorkspace ?? persistedCompanyId ?? ctx.baseCompanyId ?? null;

          // Block non-admin sessions inside an on_hold company
          if (targetId != null) {
            const comp = ctx.companies.find((c) => Number(c.id) === Number(targetId));
            if (!comp || comp.status !== "active") {
              await supabase.auth.signOut();
              set({
                user: null,
                role: null,
                companyId: null,
                employeeId: null,
                activeWorkspace: null,
                permissions: null,
                isLoading: false,
              });
              return;
            }
          }

          const resolved = resolveEffectiveRole(
            targetId != null ? Number(targetId) : null,
            ctx.baseRole,
            ctx.baseCompanyId,
            ctx.roleRows,
            ctx.companies
          );
          const permissions = computePermissions(
            targetId != null ? Number(targetId) : null,
            resolved.role,
            resolved.isParentHeadRollup,
            ctx.baseRole,
            ctx.baseCompanyId,
            ctx.roleRows,
            ctx.companies
          );

          set({
            user: session.user,
            employeeId: ctx.emp.id,
            role: resolved.role,
            companyId: targetId != null ? Number(targetId) : null,
            activeWorkspace: persistedWorkspace ? Number(persistedWorkspace) : null,
            permissions,
            isLoading: false,
          });
        } catch (err) {
          console.error("Session verification error:", err);
          set({ isLoading: false });
        }
      },

      signIn: async (email, password) => {
        set({ isLoading: true });
        const cleanEmail = email.trim();
        const { data: auth, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          set({ isLoading: false });
          return { error: error.message };
        }

        const ctx = await fetchEmployeeContext(cleanEmail, null);
        if (!ctx) {
          await supabase.auth.signOut();
          set({
            user: null,
            role: null,
            companyId: null,
            employeeId: null,
            activeWorkspace: null,
            permissions: null,
            isLoading: false,
          });
          return {
            error:
              "This account is deactivated or not found. Contact your administrator.",
          };
        }

        set({
          user: auth.user,
          employeeId: ctx.emp.id,
          role: ctx.baseRole,
          companyId: ctx.baseCompanyId,
          activeWorkspace: null,
          isLoading: false,
        });

        return { error: null };
      },

      finalizeLogin: async (selectedRole, selectedCompanyId = null) => {
        const empId = get().employeeId;
        const email = get().user?.email;
        const ctx = await fetchEmployeeContext(email, empId);
        if (!ctx) return;

        const compId =
          selectedRole === "admin" || selectedRole === "marketing_central"
            ? null
            : selectedCompanyId != null
            ? Number(selectedCompanyId)
            : ctx.baseCompanyId;

        const resolved =
          selectedRole === "admin" || selectedRole === "marketing_central"
            ? { role: selectedRole, isParentHeadRollup: false }
            : {
                role: selectedRole,
                isParentHeadRollup:
                  compId != null &&
                  resolveEffectiveRole(
                    compId,
                    ctx.baseRole,
                    ctx.baseCompanyId,
                    ctx.roleRows,
                    ctx.companies
                  ).isParentHeadRollup,
              };

        const permissions = computePermissions(
          compId,
          resolved.role,
          resolved.isParentHeadRollup,
          ctx.baseRole,
          ctx.baseCompanyId,
          ctx.roleRows,
          ctx.companies
        );

        set({
          role: resolved.role,
          companyId: compId,
          activeWorkspace: null,
          permissions,
        });
      },

      signOut: async () => {
        await supabase.auth.signOut();
        set({
          user: null,
          role: null,
          companyId: null,
          employeeId: null,
          activeWorkspace: null,
          permissions: null,
        });
      },

      setActiveWorkspace: async (id) => {
        const empId = get().employeeId;
        const email = get().user?.email;
        const ctx = await fetchEmployeeContext(email, empId);

        if (!ctx) {
          await supabase.auth.signOut();
          set({
            user: null,
            role: null,
            companyId: null,
            employeeId: null,
            activeWorkspace: null,
            permissions: null,
          });
          return;
        }

        // Exiting a workspace restores base profile cleanly (prevents refresh/role-leak bugs)
        if (!id) {
          const permissions = computePermissions(
            ctx.baseRole === "admin" ? null : ctx.baseCompanyId,
            ctx.baseRole,
            false,
            ctx.baseRole,
            ctx.baseCompanyId,
            ctx.roleRows,
            ctx.companies
          );
          set({
            activeWorkspace: null,
            companyId: ctx.baseRole === "admin" ? null : ctx.baseCompanyId,
            role: ctx.baseRole,
            permissions,
          });
          return;
        }

        const parsedId = typeof id === "string" ? parseInt(id, 10) : id;
        const targetComp = ctx.companies.find((c) => Number(c.id) === parsedId);

        // Non-admins cannot enter an on_hold company
        if (ctx.baseRole !== "admin" && (!targetComp || targetComp.status !== "active")) {
          return;
        }

        const resolved = resolveEffectiveRole(
          parsedId,
          ctx.baseRole,
          ctx.baseCompanyId,
          ctx.roleRows,
          ctx.companies
        );
        const permissions = computePermissions(
          parsedId,
          resolved.role,
          resolved.isParentHeadRollup,
          ctx.baseRole,
          ctx.baseCompanyId,
          ctx.roleRows,
          ctx.companies
        );

        set({
          activeWorkspace: parsedId,
          companyId: parsedId,
          role: resolved.role,
          permissions,
        });
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        user: state.user,
        role: state.role,
        companyId: state.companyId,
        employeeId: state.employeeId,
        activeWorkspace: state.activeWorkspace,
      }),
    }
  )
);