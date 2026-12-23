import { managedPermissions, can } from "../../lib/permissions";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import apiService from "@stechad/platform-client/apiService";
import { useAuthContext } from "../../../hooks/useAuthContext.jsx";

const JobsContext = createContext();

export const JobsProvider = ({ children }) => {
  const token = apiService.getToken(); // ensures only fetch when logged in
  const { user } = useAuthContext();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [initialized, setInitialized] = useState(false); // prevents double fetching
  const initializingRef = useRef(false);

  // -----------------------------------------------------
  // FETCH JOBS
  // -----------------------------------------------------
  const getJobs = useCallback(async (filters = {}) => {
    setLoading(true);
    try {
      let params = {
        page: filters.page,
        limit: filters.limit,
      };

      if (filters.remote !== undefined) params.remote = filters.remote;
      if (filters.status) params.status = filters.status;
      if (filters.location) params.location = filters.location;
      if (filters.employment_type)
        params.employment_type = filters.employment_type;
      if (filters.experience_level)
        params.experience_level = filters.experience_level;
      if (filters.search) params.search = filters.search;

      if (filters.skills && Array.isArray(filters.skills)) {
        params.skills = filters.skills.join(",");
      }

      const response = await apiService.get("jobs/organization", params);

      const jobsData = response.data.jobs || [];
      setJobs(jobsData);

      return jobsData;
    } catch (error) {
      console.error("Error fetching jobs:", error);
      setJobs([]);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  // -----------------------------------------------------
  // FETCH ALL JOB DATA ONCE
  // -----------------------------------------------------
  useEffect(() => {
    if (!token || !user?.role || initialized || initializingRef.current) return;

    if (managedPermissions(user) && !can(user, "hr.recruitment") && !can(user, "hr.talent")) { setInitialized(true); return; }

    const init = async () => {
      initializingRef.current = true;
      setLoading(true);
      try {
        await getJobs();
      } catch (error) {
        console.error("JobsContext Init Error:", error);
      } finally {
        setInitialized(true);
        initializingRef.current = false;
        setLoading(false);
      }
    };

    init();
  }, [getJobs, initialized, token, user]);

  // -----------------------------------------------------
  // OTHER ACTIONS
  // -----------------------------------------------------
  const getJobById = async (id) => {
    try {
      const response = await apiService.get("jobs/organization", {}, id);
      return response.data?.job || response.data;
    } catch (error) {
      console.error("Error fetching job:", error);
      throw error;
    }
  };

  const createJob = async (jobData) => {
    setLoading(true);
    // console.log("Job Data to be Created", jobData)
    try {
      const response = await apiService.post("pm/jobs", jobData);

      const createdJob = response.data?.job || response.data;

      // console.log("Created Job Response", createdJob);

      if (createdJob) {
        setJobs((prev) => [createdJob, ...prev]);
      }

      return createdJob;
    } catch (error) {
      console.error("Error creating job:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const updateJob = async (id, updateData) => {
    setLoading(true);
    try {
      
      const response = await apiService.put(`jobs/update`, id, updateData);

      // console.log("Response from updating",response.data);
      const updatedJob = response.data?.job || response.data;

      if (updatedJob) {
        setJobs((prev) =>
          prev.map((j) => (j.jobs_id === id || j.id === id ? { ...j, ...updatedJob } : j)) // keep list-only fields such as the poster
        );
      }

      return updatedJob;
    } catch (error) {
      console.error("Error updating job:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const deleteJob = async (id) => {
    setLoading(true);
    try {
      await apiService.delete("jobs", id);

      setJobs((prev) => prev.filter((j) => j.jobs_id !== id && j.id !== id));
    } catch (error) {
      console.error("Error deleting job:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const resetJobsState = async () => {
    setJobs([]);
    setInitialized(false);
    setLoading(false);
  };

  // -----------------------------------------------------
  // CONTEXT VALUE
  // -----------------------------------------------------
  const value = {
    jobs,
    loading: loading || Boolean(token && user && !initialized && ['admin', 'super_admin', 'project_manager', 'talent'].includes(user.role)),
    getJobs,
    getJobById,
    createJob,
    updateJob,
    deleteJob,
    resetJobsState,
    /** re-fetch everything manually if needed */
    refreshAll: async () => {
      setInitialized(false);
    },
  };

  return <JobsContext.Provider value={value}>{children}</JobsContext.Provider>;
};

export const useJobsContext = () => {
  const context = useContext(JobsContext);
  if (!context) {
    throw new Error("useJobsContext must be used within a JobsProvider");
  }
  return context;
};
