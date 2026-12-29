import { toast } from "@stechad/ui/hooks/use-toast";
import { createContext, useContext, useState } from "react";
import apiService from "@stechad/platform-client/apiService";

const AdminContext = createContext();

export const AdminProvider = ({ children }) => {
  const [loading, setLoading] = useState(false);

  // INVITE PM //
  const inviteProjectManager = async (pmData) => {
    setLoading(true);
    // console.log("Inviting PM with data:", pmData);
    try {
      const response = await apiService.post(
        "admin/project-managers/invite",
        pmData,
      );

      // console.log("Response From PM Invitation", response.message);

      toast({
        title: "Success",
        description:
          response?.message || "Project Manager invited successfully oo",
      });

      return response;
    } catch (error) {
      console.error("Error inviting project manager:", error.message);

      toast({
        title: "Info",
        description:
          error.message ||
          "Failed to invite Project Manager. Please try again.",
      });

      throw error;
    } finally {
      setLoading(false);
    }
  };

  const value = { loading, inviteProjectManager };

  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
};

export const useAdminContext = () => useContext(AdminContext);
