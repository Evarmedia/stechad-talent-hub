import { hasHRResource } from "../../lib/permissions";
import { createContext, useContext, useEffect, useState } from "react";
import apiService from "@stechad/platform-client/apiService";

import { useAuthContext } from "../../../hooks/useAuthContext.jsx";

const ProjectManagersContext = createContext();

export const ProjectManagersProvider = ({ children }) => {
  const token = apiService.getToken(); // ensures only fetch when logged in
  const { user } = useAuthContext();
  const [projectManagers, setProjectManagers] = useState([]);
  const [loading, setLoading] = useState(false);

  const [initialized, setInitialized] = useState(false); // prevents double fetching

  const getProjectManagers = async (filters = {}) => {
    setLoading(true);
    try {
      // let params = {
      //   page: filters.page || 1,
      //   limit: filters.limit || 50,
      // };

      // if (filters.is_verified !== undefined) {
      //   params.is_verified = filters.is_verified;
      // }

      const response = await apiService.get(
        "admin/project-managers",
        // params
      );
      const managersData =
        response.success && response.data
          ? response.data.projectManagers || response.data
          : [];

      setProjectManagers(managersData);

      // console.log("Project Managers fetched", managersData);
      return managersData;
    } catch (error) {
      console.error("Error fetching project managers:", error);
      setProjectManagers([]);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // ---------------------------
  // FETCH ALL DATA ONCE
  // ---------------------------
  useEffect(() => {
    if (!token || !user || initialized) return;

    const init = async () => {
      setLoading(true);

      try {
        if (hasHRResource(user, "hr.recruitment.manage_all", ["admin", "super_admin"])) {
          // Admins fetch pm list ONLY
          await getProjectManagers();
        }
      } catch (err) {
        console.error("PMContext init error:", err);
      } finally {
        setInitialized(true);
        setLoading(false);
      }
    };

    init();
  }, [token, user]);

  const resetPMsState = () => {
    setProjectManagers([]);
    setLoading(false);
    setInitialized(false);
  };

  const value = {
    projectManagers,
    loading: loading || Boolean(token && user && !initialized && ['admin', 'super_admin', 'project_manager'].includes(user.role)),
    getProjectManagers,
    resetPMsState,
  };

  return (
    <ProjectManagersContext.Provider value={value}>
      {children}
    </ProjectManagersContext.Provider>
  );
};

export const useProjectManagersContext = () => {
  const context = useContext(ProjectManagersContext);
  if (!context) {
    throw new Error(
      "useProjectManagersContext must be used within a ProjectManagersProvider"
    );
  }
  return context;
};
