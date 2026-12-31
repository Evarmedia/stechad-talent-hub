import ApprovalsRedirect from "./components/ApprovalsRedirect";
import { payrollPermissions, workforcePermissions } from "./lib/permissions";
import AccountSettings from "../pages/AccountSettings";
import AdminUsers from "./pages/dashboard/admin/Users";
import UserAttendance from "./pages/dashboard/admin/UserAttendance";
import AuditLogs from "./pages/dashboard/admin/AuditLogs";
import AskData from "./pages/dashboard/admin/AskData";
import AdminNotifications from "./pages/dashboard/admin/Notifications";
import Management from "./pages/Management";
import CreatedProjects from "./pages/CreatedProjects";
import ChatAlerts from "./components/chat/ChatAlerts";
import { Navigate, Route, Routes } from "react-router-dom";
import PayrollProvider from "./components/PayrollProvider";
import ProtectedRoute from "./components/ProtectedRoute";
import { ChatProvider } from "./hooks/contexts/ChatContext";
import { DataProvider } from "./hooks/useDataContext";
import DashboardLayout from "./layouts/DashboardLayout";
import PublicLayout from "../layouts/PublicLayout";
import NotFound from "../pages/NotFound";
import Onboarding from "./pages/Onboarding";
import AdminApplications from "./pages/dashboard/admin/Applications";
import Payroll from "./pages/dashboard/admin/payroll/Payroll";
import PayrollRuns from "./pages/dashboard/admin/payroll/Runs";
import PayrollRunPage from "./pages/dashboard/admin/payroll/Run";
import PayrollPeople from "./pages/dashboard/admin/payroll/People";
import BankChanges from "./pages/dashboard/admin/payroll/BankChanges";
import PayrollSettings from "./pages/dashboard/admin/payroll/PayrollSettings";
import PayrollWallet from "./pages/dashboard/admin/payroll/Wallet";
import AdminTalentVetting from "./pages/dashboard/admin/TalentVetting";
import AdminTalents from "./pages/dashboard/admin/Talents";
import AdminIndex from "./pages/dashboard/admin/Index";
import AdminJobs from "./pages/dashboard/admin/Jobs";
import AdminMessages from "./pages/dashboard/admin/Messages";
import AdminProfile from "./pages/dashboard/admin/Profile";
import AdminProjectManagers from "./pages/dashboard/admin/ProjectManagers";
import AdminProjects from "./pages/dashboard/admin/Projects";
import AdminRoles from "./pages/dashboard/admin/Roles";
import AdminSettings from "./pages/dashboard/admin/Settings";
import AdminWorkforce from "./pages/dashboard/admin/Workforce";
import WorkforceImport from "./pages/dashboard/admin/WorkforceImport";
import TalentApplications from "./pages/dashboard/talent/Applications";
import TalentIndex from "./pages/dashboard/talent/Index";
import TalentInterviews from "./pages/dashboard/talent/Interviews";
import TalentInvoicesPage from "./pages/dashboard/talent/Invoices";
import TalentJobs from "./pages/dashboard/talent/Jobs";
import TalentMessages from "./pages/dashboard/talent/Messages";
import TalentProfile from "./pages/dashboard/talent/Profile";
import TalentProjects from "./pages/dashboard/talent/Projects";
import PMApplicants from "./pages/dashboard/pm/Applicants";
import PMApplications from "./pages/dashboard/pm/Applications";
import PMIndex from "./pages/dashboard/pm/Index";
import PMInterviews from "./pages/dashboard/pm/Interviews";
import PMManageJobs from "./pages/dashboard/pm/ManageJobs";
import PMMessages from "./pages/dashboard/pm/Messages";
import PMPostJob from "./pages/dashboard/pm/PostJob";
import PMProfile from "./pages/dashboard/pm/Profile";
import PMProjectInvoicePage from "./pages/dashboard/pm/ProjectInvoices";
import PMProjects from "./pages/dashboard/pm/Projects";
import StaffAttendance from "./pages/dashboard/staff/Attendance";
import StaffExpenses from "./pages/dashboard/staff/Expenses";
import StaffHolidays from "./pages/dashboard/staff/Holidays";
import StaffDashboard from "./pages/dashboard/staff/Index";
import StaffKpis from "./pages/dashboard/staff/KPIs";
import StaffLeave from "./pages/dashboard/staff/Leave";
import Payslips from "./pages/dashboard/Payslips";
import StaffProfile from "./pages/dashboard/staff/Profile";
import MessagesPage from "./pages/dashboard/Messages";

export default function HRApplication() {
  return <PayrollProvider><DataProvider><ChatProvider><ChatAlerts><Routes><Route element={<PublicLayout />}>
                  <Route path="/onboarding" element={
                      <ProtectedRoute requiredRole="talent">
                        <Onboarding />
                      </ProtectedRoute>
                    } />

</Route>
                  <Route path="/dashboard" element={<ProtectedRoute><></></ProtectedRoute>} />

                  {/* Dashboard Layout for all roles */}
                  <Route element={<DashboardLayout />}>
                    <Route path="/attendance" element={<ProtectedRoute><StaffAttendance /></ProtectedRoute>} />
                    <Route path="/approvals" element={<ProtectedRoute><ApprovalsRedirect /></ProtectedRoute>} />
                    <Route path="/expenses" element={<ProtectedRoute requiredPermission="submit_expenses"><StaffExpenses /></ProtectedRoute>} />
                    <Route path="/dashboard/settings" element={<ProtectedRoute><AccountSettings /></ProtectedRoute>} />
                    <Route path="/workforce/manage" element={<ProtectedRoute anyPermissions={workforcePermissions}><Management /></ProtectedRoute>} />
                    <Route path="/projects" element={<ProtectedRoute requiredPermission="create_projects"><CreatedProjects /></ProtectedRoute>} />
                    <Route path="/admin/users" element={<ProtectedRoute requiredRole={["admin", "super_admin"]}><AdminUsers /></ProtectedRoute>} />
                    <Route path="/admin/users/:id/attendance" element={<ProtectedRoute requiredRole={["admin", "super_admin"]}><UserAttendance /></ProtectedRoute>} />
                    <Route path="/admin/audit-logs" element={<ProtectedRoute requiredRole={["admin", "super_admin"]}><AuditLogs /></ProtectedRoute>} />
                    <Route path="/admin/ask" element={<ProtectedRoute requiredRole={["admin", "super_admin"]}><AskData /></ProtectedRoute>} />
                    <Route path="/admin/notifications" element={<ProtectedRoute requiredRole={["admin", "super_admin"]}><AdminNotifications /></ProtectedRoute>} />
                    {/* Talent Dashboard routes */}
                    <Route path="/dashboard/talent" element={
                      <ProtectedRoute requiredRole="talent">
                        <TalentIndex />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/talent/jobs" element={
                      <ProtectedRoute requiredRole="talent">
                        <TalentJobs />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/talent/projects" element={
                      <ProtectedRoute requiredRole="talent">
                        <TalentProjects />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/talent/applications" element={
                      <ProtectedRoute requiredRole="talent">
                        <TalentApplications />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/talent/interviews" element={
                      <ProtectedRoute requiredRole="talent">
                        <TalentInterviews />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/talent/invoices" element={
                      <ProtectedRoute requiredRole="talent">
                        <TalentInvoicesPage />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/talent/messages" element={
                      <ProtectedRoute requiredRole="talent">
                        <TalentMessages />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/talent/profile" element={
                      <ProtectedRoute requiredRole="talent">
                        <TalentProfile />
                      </ProtectedRoute>
                    } />

                    {/* Staff Dashboard routes */}
                    <Route path="/dashboard/staff/messages" element={
                      <ProtectedRoute requiredRole="staff" allowCustomEmployee><MessagesPage /></ProtectedRoute>
                    } />
                    <Route path="/dashboard/staff" element={
                      <ProtectedRoute requiredRole="staff" allowCustomEmployee>
                        <StaffDashboard />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/staff/attendance" element={
                      <ProtectedRoute requiredRole="staff" allowCustomEmployee>
                        <StaffAttendance />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/staff/approvals" element={
                      <ProtectedRoute><ApprovalsRedirect /></ProtectedRoute>
                    } />
                    <Route path="/dashboard/staff/leave" element={
                      <ProtectedRoute requiredRole="staff" allowCustomEmployee>
                        <StaffLeave />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/staff/expenses" element={
                      <ProtectedRoute requiredRole="staff" allowCustomEmployee>
                        <StaffExpenses />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/staff/kpis" element={
                      <ProtectedRoute requiredRole="staff" allowCustomEmployee>
                        <StaffKpis />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/staff/holidays" element={
                      <ProtectedRoute requiredRole="staff" allowCustomEmployee>
                        <StaffHolidays />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/staff/profile" element={
                      <ProtectedRoute requiredRole="staff" allowCustomEmployee>
                        <StaffProfile />
                      </ProtectedRoute>
                    } />

                    <Route path="/dashboard/staff/payslips" element={<ProtectedRoute requiredRole="staff" allowCustomEmployee><Payslips /></ProtectedRoute>} />

                    {/* Project Manager Dashboard routes */}
                    <Route path="/dashboard/pm/payslips" element={<ProtectedRoute requiredRole="project_manager"><Payslips /></ProtectedRoute>} />
                    <Route path="/dashboard/pm" element={
                      <ProtectedRoute requiredRole="project_manager">
                        <PMIndex />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/post-job" element={
                      <ProtectedRoute requiredRole="project_manager">
                        <PMPostJob />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/manage-jobs" element={
                      <ProtectedRoute requiredRole="project_manager">
                        <PMManageJobs />
                      </ProtectedRoute>
                    } />
                  <Route path="/dashboard/pm/talents" element={
                    <ProtectedRoute requiredRole="project_manager">
                      <AdminTalents />
                    </ProtectedRoute>
                  } />
                    <Route path="/dashboard/pm/projects" element={
                      <ProtectedRoute requiredRole="project_manager">
                        <PMProjects />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/project-invoices" element={
                      <ProtectedRoute requiredRole="project_manager">
                        <PMProjectInvoicePage />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/attendance" element={
                      <ProtectedRoute requiredRole="project_manager"><StaffAttendance /></ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/leave" element={
                      <ProtectedRoute requiredRole="project_manager"><StaffLeave /></ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/expenses" element={
                      <ProtectedRoute requiredRole="project_manager"><StaffExpenses /></ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/kpis" element={
                      <ProtectedRoute requiredRole="project_manager"><StaffKpis /></ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/holidays" element={
                      <ProtectedRoute requiredRole="project_manager"><StaffHolidays /></ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/approvals" element={
                      <ProtectedRoute><ApprovalsRedirect /></ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/applicants/:jobId" element={
                      <ProtectedRoute requiredRole="project_manager">
                        <PMApplicants />
                      </ProtectedRoute>
                    } />
                  <Route path="/dashboard/pm/applications" element={
                    <ProtectedRoute requiredRole="project_manager">
                      <PMApplications />
                    </ProtectedRoute>
                  } />
                    <Route path="/dashboard/pm/interviews" element={
                      <ProtectedRoute requiredRole="project_manager">
                        <PMInterviews />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/messages" element={
                      <ProtectedRoute requiredRole="project_manager">
                        <PMMessages />
                      </ProtectedRoute>
                    } />
                    <Route path="/dashboard/pm/profile" element={
                      <ProtectedRoute requiredRole="project_manager">
                        <PMProfile />
                      </ProtectedRoute>
                    } />

                    {/* Admin Dashboard routes */}
                    <Route path="/admin/payslips" element={<ProtectedRoute requiredRole={["admin", "super_admin"]}><Payslips /></ProtectedRoute>} />
                    <Route path="/admin" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminIndex />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/talents" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminTalents />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/project-managers" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminProjectManagers />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/projects" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminProjects />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/roles" element={
                      <ProtectedRoute requiredRole="super_admin">
                        <AdminRoles />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/workforce" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminWorkforce />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/workforce/import" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <WorkforceImport />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/payroll" element={<ProtectedRoute anyPermissions={payrollPermissions}><Payroll /></ProtectedRoute>}>
                      <Route index element={<Navigate to="runs" replace />} />
                      <Route path="runs" element={<PayrollRuns />} />
                      <Route path="runs/:id" element={<PayrollRunPage />} />
                      <Route path="people" element={<PayrollPeople />} />
                      <Route path="bank-changes" element={<BankChanges />} />
                      <Route path="wallet" element={<PayrollWallet />} />
                      <Route path="settings" element={<PayrollSettings />} />
                    </Route>
                    <Route path="/admin/jobs" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminJobs />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/applications" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminApplications />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/talent-vetting" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminTalentVetting />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/messages" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminMessages />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/settings" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminSettings />
                      </ProtectedRoute>
                    } />
                    <Route path="/admin/profile" element={
                      <ProtectedRoute requiredRole={["admin", "super_admin"]}>
                        <AdminProfile />
                      </ProtectedRoute>
                    } />
                  </Route>

                  {/* 404 fallback */}
                  <Route path="*" element={<NotFound />} />
                </Routes></ChatAlerts></ChatProvider></DataProvider></PayrollProvider>;
}
