import { useRoleTitle } from "../../../hooks/useRoleTitle";
import ServerDataState from "../../../../components/ServerDataState";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { useDataContext } from "../../../hooks/useDataContext";
import { Calendar } from "lucide-react";

import AccountOverview from "./components/AccountOverview";
import CurrentProjects from "./components/CurrentProjects";
import DashboardStats from "./components/DashboardStats";
import QuickActions from "./components/QuickActions";
import RecentApplications from "./components/RecentApplications";

const TalentDashboard = () => {
  const title = useRoleTitle();
  const { talentDashboardData, loading } = useDataContext();
  const { user } = useAuthContext();

  // -----------------------------
  // DERIVED DATA (SAFE DEFAULTS)
  // -----------------------------
  const statistics = talentDashboardData?.statistics;

  const recentApplicationsCount =
    statistics?.recentApplicationsCount ?? 0;

  const scheduledInterviewCount =
    statistics?.scheduledInterviewCount ?? 0;

  const activeProjectsCount =
    statistics?.activeProjectsCount ?? 0;

  const interviewCount =
    statistics?.interviewCount ?? 0;

  const recentApplications =
    talentDashboardData?.recentApplications ?? [];

  const activeProjects =
    talentDashboardData?.activeProjects ?? [];

  if (!loading && !talentDashboardData) return <ServerDataState title={`${title("talent")} dashboard`} error="Dashboard data is unavailable. Please try again." onRetry={() => window.location.reload()} />;

  return (
    <div className="p-4 md:p-8 mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <h1 className="text-2xl font-bold text-primary">
          {title("talent")} Dashboard
        </h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="w-4 h-4" />
          <span>
            Last updated: {new Date().toLocaleDateString()}
          </span>
        </div>
      </div>

      {/* Stats */}
      <DashboardStats
        loading={loading}
        applications={recentApplicationsCount}
        scheduledInterviews={scheduledInterviewCount}
        activeProjects={activeProjectsCount}
        totalInterviewCount={interviewCount}
        recentApplications={recentApplications.length}
      />

      {/* Overview & Applications */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <AccountOverview loading={loading} user={user} />
        <RecentApplications
          loading={loading}
          applications={recentApplications}
        />
      </div>

      {/* Projects */}
      <CurrentProjects
        loading={loading}
        activeProjects={activeProjects}
      />

      {/* Actions */}
      <QuickActions loading={loading} />
    </div>
  );
};

export default TalentDashboard;
