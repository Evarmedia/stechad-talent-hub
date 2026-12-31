export interface DashboardJob {
  id?: string;
  jobs_id: string;
  job_id?: string;
  title: string;
  company?: string;
  location?: string;
  employment_type?: string;
  type?: string;
  status: string;
  applications?: number;
  applications_count?: number;
  posted_at?: string;
  posted?: string;
  salary?: string | number;
  requirements?: string[];
  responsibilities?: string[];
  skills_required?: string[];
  description?: string;
  remote?: boolean;
  /** Shown on the public talent page and job board; otherwise only approved talent see it. */
  show_on_talent_page?: boolean;
  benefits?: string[];
  required_skills?: string[];
  experience_level?: string;
  application_deadline?: string;
  duration?: string | number;
  openings?: number | null;
}

export interface DashboardApplication {
  applications_id?: string;
  job_id?: string;
  jobId?: string;
  status?: string;
  applied_at?: string;
  job_title?: string;
  resume_url?: string;
  applicant?: DashboardApplicant;
  job?: DashboardJob;
}

export interface DashboardApplicant {
  talent_id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  phone_number?: string;
  location?: string;
  profile_picture?: string;
  specialization?: string[];
  skills?: string[];
  years_of_experience?: number;
  availability?: string;
  resume_url?: string;
  cv_url?: string;
  is_vetted?: boolean;
  status?: string;
  languages?: string[];
  language_proficiency?: string;
  certifications?: string[];
  project_types?: string[];
  skill_level?: string;
  open_to_training?: boolean;
  is_freelancer?: boolean;
  open_to_nearby_cities?: boolean;
  work_authorized?: boolean;
  experience?: string;
  remark?: string;
  has_drivers_license?: boolean;
  has_car?: boolean;
  user?: DashboardUser;
  talent?: {
    talent_id?: string;
    specialization?: string[];
    years_of_experience?: number;
  };
}

export interface DashboardUser {
  user_id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  country?: string;
  city?: string;
  phone_number?: string;
  profile_picture?: string;
  browser_location_city?: string;
  browser_location_state?: string;
  browser_location_country?: string;
}

export interface DashboardTalent {
  talent_id?: string;
  user_id?: string;
  is_vetted?: boolean;
  vetting_status?: string;
  status?: string;
  specialization?: string[];
  years_of_experience?: number;
  languages?: string[];
  language_proficiency?: string;
  certifications?: string[];
  project_types?: string[];
  skill_level?: string;
  open_to_training?: boolean;
  is_freelancer?: boolean;
  open_to_nearby_cities?: boolean;
  work_authorized?: boolean;
  remark?: string;
  cv_url?: string;
  availability?: string;
  user: DashboardUser;
}

export interface ReviewTalent extends Omit<DashboardTalent, "talent_id"> {
  talent_id: string;
}

export interface DashboardProject {
  projects_id?: string;
  id?: string;
  title: string;
  description?: string;
  status: string;
  priority?: string;
  progress?: number;
  deadline?: string;
  start_date?: string;
  team?: string[];
  talents?: DashboardTalent[];
}

export interface DashboardInterview {
  interviews_id: string;
  candidate_name?: string;
  job_title?: string;
  date_time: string;
  duration?: number;
  status?: string;
  zoom_link?: string;
  phone_number?: string;
  notes?: string;
}

export interface AdminStatistics {
  totalUsers: number;
  softDeletedUsers: number;
  totalTalents: number;
  totalProjectManagers: number;
  newUsersThisMonth: number;
  // null when the plan has no recruitment
  totalJobs: number | null;
  openJobs: number | null;
  newJobsThisMonth: number | null;
  totalApplications: number | null;
  newApplicationsThisMonth: number | null;
}

// GET admin/dashboard
export interface AdminOverview {
  statistics: AdminStatistics;
  people: {
    total: number; inactive: number; active: number; present: number;
    departments: { name: string; total: number; present: number }[];
    working_days: { date: string; present: number }[]; // the last 10, oldest first
    newest: { id: string; name: string; employee_id: string | null; job_title: string | null; department: string; present: boolean; joined_at: string }[];
  };
  applications: { pending: number; in_progress: number; accepted: number; rejected: number } | null; // null when the plan has no recruitment
  applicationsByWeek: { from: string; count: number }[] | null; // the last 8 weeks, oldest first
  recentActivity: { recentTalents: DashboardTalent[]; recentJobs: DashboardJob[]; recentProjects: DashboardProject[] };
}
