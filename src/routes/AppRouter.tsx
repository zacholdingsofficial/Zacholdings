import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import {
  getSubtreeCompanyIds,
  useAuthStore,
  type AccessLevel,
} from "../store/authStore";
import { useDataStore } from "../store/dataStore";
import ProtectedRoute from "./ProtectedRoute";
import AppLayout from "../layouts/AppLayout";

import LoginPage from "../pages/auth/LoginPage";
import AcceptTermsPage from "../pages/auth/AcceptTermsPage";
import DashboardPage from "../pages/dashboard/DashboardPage";
import ProjectsPage from "../pages/projects/ProjectsPage";
import ProjectDetailsPage from "../pages/projects/ProjectDetailsPage";
import EmployeesPage from "../pages/employees/EmployeesPage";
import CustomersPage from "../pages/customers/CustomersPage";
import FinancePage from "../pages/finance/FinancePage";
import InvoicesPage from "../pages/invoices/InvoicesPage";
import AgreementsPage from "../pages/agreements/AgreementsPage";
import SignAgreementPage from "../pages/agreements/SignAgreementPage";
import SettingsPage from "../pages/settings/SettingsPage";
import PipelinePage from "../pages/pipeline/PipelinePage";
import TaskManagerPage from "../pages/tasks/TaskManagerPage";

function GuardSpinner() {
  return (
    <div className="flex h-[50dvh] w-full items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-slate-900" />
    </div>
  );
}

function RoleGuard({
  sessionReady,
  allowedRoles,
  allowOverride,
  waitForCompanies = false,
  redirectTo = "/dashboard",
  children,
}: {
  sessionReady: boolean;
  allowedRoles?: AccessLevel[];
  allowOverride?: boolean;
  waitForCompanies?: boolean;
  redirectTo?: string;
  children: ReactNode;
}) {
  const role = useAuthStore((state) => state.role);
  const authLoading = useAuthStore((state) => state.isLoading);
  const dataLoading = useDataStore((state) => state.isLoading);
  const companies = useDataStore((state) => state.companies);

  if (!sessionReady || authLoading || !role) {
    return <GuardSpinner />;
  }

  if (waitForCompanies && dataLoading && companies.length === 0) {
    return <GuardSpinner />;
  }

  const isAllowed =
    typeof allowOverride === "boolean"
      ? allowOverride
      : allowedRoles
      ? allowedRoles.includes(role)
      : true;

  return isAllowed ? <>{children}</> : <Navigate to={redirectTo} replace />;
}

export default function AppRouter() {
  const fetchAllData = useDataStore((state) => state.fetchAllData);
  const companies = useDataStore((state) => state.companies);
  const {
    checkSession,
    user,
    role,
    employeeId,
    companyId,
    activeWorkspace,
    permissions,
  } = useAuthStore();

  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.resolve(checkSession()).finally(() => {
      if (active) setSessionReady(true);
    });
    return () => {
      active = false;
    };
  }, [checkSession]);

  useEffect(() => {
    if (user && role && employeeId) {
      void fetchAllData();
    }
  }, [user, role, employeeId, fetchAllData]);

  const workspaceId =
    role === "admin" ? activeWorkspace : activeWorkspace || companyId;

  const canShowFinance = useMemo(() => {
    if (role === "admin") return true;
    if (role !== "head") return false;
    if (permissions?.canViewFinancials) return true;
    if (workspaceId != null) {
      const subtree = getSubtreeCompanyIds(companies, Number(workspaceId));
      return subtree.some((cid) => {
        const c = companies.find((item) => Number(item.id) === cid);
        return c && c.allow_head_finance !== false;
      });
    }
    return false;
  }, [role, permissions, workspaceId, companies]);

  const canShowInvoices =
    canShowFinance || Boolean(permissions?.canViewGroupInvoices);

  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes (no login required) */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/sign/:id" element={<SignAgreementPage />} />

        {/* Authenticated Routes */}
        <Route element={<ProtectedRoute />}>
          <Route path="/accept-terms" element={<AcceptTermsPage />} />
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />

            <Route
              path="/pipeline"
              element={
                <RoleGuard
                  sessionReady={sessionReady}
                  allowedRoles={[
                    "admin",
                    "head",
                    "ops_manager",
                    "marketing_central",
                  ]}
                >
                  <PipelinePage />
                </RoleGuard>
              }
            />

            <Route
              path="/tasks"
              element={
                <RoleGuard
                  sessionReady={sessionReady}
                  allowedRoles={["admin", "head", "ops_manager", "user"]}
                >
                  <TaskManagerPage />
                </RoleGuard>
              }
            />

            <Route
              path="/projects"
              element={
                <RoleGuard
                  sessionReady={sessionReady}
                  allowedRoles={["admin", "head", "ops_manager", "user"]}
                >
                  <ProjectsPage />
                </RoleGuard>
              }
            />

            <Route
              path="/projects/:id"
              element={
                <RoleGuard
                  sessionReady={sessionReady}
                  allowedRoles={["admin", "head", "ops_manager", "user"]}
                >
                  <ProjectDetailsPage />
                </RoleGuard>
              }
            />

            <Route
              path="/employees"
              element={
                <RoleGuard
                  sessionReady={sessionReady}
                  allowedRoles={["admin", "head"]}
                >
                  <EmployeesPage />
                </RoleGuard>
              }
            />

            <Route
              path="/customers"
              element={
                <RoleGuard
                  sessionReady={sessionReady}
                  allowedRoles={["admin", "head", "ops_manager"]}
                >
                  <CustomersPage />
                </RoleGuard>
              }
            />

            <Route
              path="/finance"
              element={
                <RoleGuard
                  sessionReady={sessionReady}
                  allowOverride={canShowFinance}
                  waitForCompanies
                >
                  <FinancePage />
                </RoleGuard>
              }
            />

            <Route
              path="/invoices"
              element={
                <RoleGuard
                  sessionReady={sessionReady}
                  allowOverride={canShowInvoices}
                  waitForCompanies
                >
                  <InvoicesPage />
                </RoleGuard>
              }
            />

            <Route
              path="/agreements"
              element={
                <RoleGuard
                  sessionReady={sessionReady}
                  allowedRoles={["admin", "head", "ops_manager"]}
                >
                  <AgreementsPage />
                </RoleGuard>
              }
            />

            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}