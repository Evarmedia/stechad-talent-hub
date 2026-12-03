
import { Button } from "@stechad/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@stechad/ui/card";
import { Skeleton } from "@stechad/ui/skeleton";
import type { DashboardJob } from "../../../../../types/dashboard";
import React from "react";
import { Link } from "react-router-dom";

interface LatestJobsProps {
  loading: boolean;
  jobs: DashboardJob[];
}

const LatestJobs: React.FC<LatestJobsProps> = ({ loading, jobs }) => {
  const recentJobs = jobs?.slice(0, 3);

  // console.log("Gotten Jobs:", jobs);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center justify-between">
          Latest Job Postings
          <Button asChild variant="outline" size="sm" className="text-xs">
            <Link to="/admin/jobs">View All</Link>
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {Array(3).fill(0).map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            {recentJobs.map((j, idx) => (
              <div key={idx} className="space-y-1">
                <div className="font-medium text-sm">{j.title}</div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Posted: {j.posted_at?.split("T")[0]}</span>
                  <span>{j.applications_count} applications</span>
                </div>
              </div>
            ))}
            {recentJobs.length === 0 && (
              <div className="text-center text-muted-foreground py-4">
                No jobs found
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default LatestJobs;
