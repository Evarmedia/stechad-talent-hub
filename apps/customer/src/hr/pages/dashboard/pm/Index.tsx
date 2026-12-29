import ServerDataState from "../../../../components/ServerDataState";

import { Badge } from "@stechad/ui/badge";
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Progress } from "@stechad/ui/progress";
import { Skeleton } from "@stechad/ui/skeleton";
import { useAuthContext } from "../../../../hooks/useAuthContext";
import { roleName } from "../../../lib/permissions";
import { useDataContext } from "../../../hooks/useDataContext";
import { Briefcase, Calendar, Clock, TrendingUp, Users } from "lucide-react";
import { Link } from "react-router-dom";
import ProjectManagerAttendanceWidget from "./AttendanceWidget";

const PMDashboard = () => {

  const { pmDashboardData, loading } = useDataContext();
  const { user } = useAuthContext();
  const recentJobs = pmDashboardData?.recentJobs ?? [];
  const activeProjects = pmDashboardData?.activeProjects ?? [];
  const statistics = pmDashboardData?.statistics;

  const stats = [
    {
      label: "Active Jobs",
      value: statistics?.activeJobsCount ?? 0,
      icon: Briefcase,
      change: `+${pmDashboardData?.recentJobs?.length ?? 0} this week`,
    },
    {
      label: "Total Applications",
      value: statistics?.totalApplicationsCount ?? 0,
      icon: Users,
      change: `+${pmDashboardData?.recentApplications?.length ?? 0} new`,
    },
    {
      label: "Projects",
      value: statistics?.activeProjectsCount ?? 0,
      icon: Clock,
      change: `${statistics?.totalProjectsCount ?? 0} completed`,
    },
    {
      label: "Success Rate",
      value: statistics?.successRate ?? "0%",
      icon: TrendingUp,
      change: statistics?.successRateChange ?? "0%",
    },
  ];

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-100 text-green-800";
      case "on_hold": return "bg-blue-100 text-red-800";
      case "planning": return "bg-yellow-100 text-yellow-800";
      case "in_progress": return "bg-green-300 text-black";
      case "cancelled": return "bg-red-400 text-gray-800";
      case "active": return "bg-green-500 text-black";
      case "closed": return "bg-red-400 text-black";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  if (!loading && !pmDashboardData) return <ServerDataState title={`${roleName(user)} dashboard`} error="Dashboard data is unavailable. Please try again." onRetry={() => window.location.reload()} />;

  return (
    <div className="p-4 md:p-8 mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <h1 className="text-2xl font-bold text-primary">{roleName(user)} Dashboard</h1>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="w-4 h-4" />
          <span>Last updated: {new Date().toLocaleDateString()}</span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {loading
          ? Array(4)
            .fill(0)
            .map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <Skeleton className="h-5 w-16" />
                    <Skeleton className="h-5 w-5 rounded" />
                  </div>
                  <Skeleton className="h-8 w-20 mb-2" />
                  <Skeleton className="h-4 w-12" />
                </CardContent>
              </Card>
            ))
          : stats.map((stat) => (
            <Card key={stat.label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm text-muted-foreground">{stat.label}</span>
                  <stat.icon className="w-5 h-5 text-primary" />
                </div>
                <div className="text-2xl font-bold text-primary mb-1">{stat.value}</div>
                <div className="text-xs text-muted-foreground">{stat.change}</div>
              </CardContent>
            </Card>
          ))}
      </div>

      <ProjectManagerAttendanceWidget />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Your Jobs */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center justify-between">
              Your Jobs
              <Button asChild variant="outline" size="sm" className="text-xs">
                <Link to="/dashboard/pm/manage-jobs">View All</Link>
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {Array(3).fill(0).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-5 w-full" />
                    <div className="flex justify-between">
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {recentJobs.map((job) => (
                  <div key={job.jobs_id} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm">{job.title}</span>
                      <Badge className={getStatusColor(job.status)} variant="outline">
                        {job.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Posted: {job.posted_at?.split("T")[0]}</span>
                      <span>{job.applications_count} applicants</span>
                    </div>
                  </div>
                ))}
                {recentJobs.length === 0 && (
                  <div className="col-span-2 text-center text-muted-foreground py-8">
                    No Active Jobs yet...
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Your Projects */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center justify-between">
              Your Projects
              <Button asChild variant="outline" size="sm" className="text-xs">
                <Link to="/dashboard/pm/projects">View All</Link>
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-4">
                {Array(3).fill(0).map((_, i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-5 w-full" />
                    <Skeleton className="h-2 w-full" />
                    <div className="flex justify-between">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {activeProjects?.slice(0, 3).map((project, idx) => (
                  <div key={idx} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm">{project.title}</span>
                      <Badge className={getStatusColor(project.status)} variant="outline">
                        <span className="capitalize">
                          {project.status.replace("_", " ")}
                        </span>
                      </Badge>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span>Progress</span>
                        <span>{project.progress}%</span>
                      </div>
                      <Progress value={project.progress} className="h-2" />
                    </div>
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{project.team?.length || 0} team members</span>
                      <span>Due: {project.deadline?.split("T")[0]}</span>
                    </div>
                  </div>
                ))}
                {activeProjects.length === 0 && (
                  <div className="col-span-2 text-center text-muted-foreground py-8">
                    No projects yet...
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card>
          <CardHeader>
            <CardTitle>Post a New Job</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <>
                <Skeleton className="h-5 w-44 mb-3" />
                <Skeleton className="h-10 w-36" />
              </>
            ) : (
              <>
                <p className="mb-4 text-sm text-muted-foreground">Start hiring top talent by posting new positions to the STECHAD platform.</p>
                <Button asChild className='text-white'>
                  <Link to="/dashboard/pm/post-job">Post New Job</Link>
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex gap-4 flex-wrap">
                {Array(3).fill(0).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-32" />
                ))}
              </div>
            ) : (
              <div className="flex gap-4 flex-wrap">
                <Button asChild variant="outline" size="sm">
                  <Link to="/dashboard/pm/applications/">View Applicants</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/dashboard/pm/manage-jobs">Manage Jobs</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/dashboard/pm/projects">View Projects</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default PMDashboard;
