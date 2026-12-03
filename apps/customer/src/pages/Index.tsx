
// This page just redirects to the new Landing page

import { useAuthContext } from "../hooks/useAuthContext";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

const Index = () => {
  const { user, loading } = useAuthContext();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading) navigate(user ? "/workspace" : "/landing", { replace: true });
  }, [navigate, loading, user]);
  return null;
};

export default Index;
