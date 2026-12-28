import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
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
import SettingsPage from "../pages/settings/SettingsPage";
import PipelinePage from "../pages/pipeline/PipelinePage";
import TaskManagerPage from "../pages/tasks/TaskManagerPage";

export default function AppRouter() {
  const fetchAllData = useDataStore((state) => state.fetchAllData);
  const { checkSession, user } = useAuthStore();

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  useEffect(() => {
    if (user) fetchAllData();
  }, [user, fetchAllData]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/accept-terms" element={<AcceptTermsPage />} />
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/pipeline" element={<PipelinePage />} />
            <Route path="/tasks" element={<TaskManagerPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/:id" element={<ProjectDetailsPage />} />
            <Route path="/employees" element={<EmployeesPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/finance" element={<FinancePage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/agreements" element={<AgreementsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}