import { useAuthContext } from "../hooks/useAuthContext";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { siteHome } from "../lib/hosts";

// Signed-in people go to their workspace; everyone else sees the public site.
const Index = () => {
  const { user, loading } = useAuthContext();
  const navigate = useNavigate();
  useEffect(() => {
    if (loading) return;
    if (user) navigate("/workspace", { replace: true });
    else window.location.replace(siteHome());
  }, [navigate, loading, user]);
  return null;
};

export default Index;
