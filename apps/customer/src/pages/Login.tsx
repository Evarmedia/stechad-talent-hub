import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@stechad/ui/button";
import { toast } from "@stechad/ui/hooks/use-toast";
import { getErrorMessage } from "@stechad/platform-client/errors";
import AuthField from "../components/AuthField";
import GoogleSignIn from "../components/GoogleSignIn";
import SplitScreen from "../components/SplitScreen";
import { useAuthContext } from "../hooks/useAuthContext";
import { emailError } from "../lib/authValidation";

const Login = () => {
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const { login, authLoading, googleLogin } = useAuthContext();
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => { document.title = "Sign in | STECHAD"; }, []);

  const from = location.state?.from ? `${location.state.from.pathname}${location.state.from.search || ""}${location.state.from.hash || ""}` : "/";

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setError(""); setErrors((current) => ({ ...current, [key]: "" }));
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const found = { email: emailError(form.email), password: form.password ? "" : "Enter your password" };
    setErrors(found);
    if (found.email || found.password) { document.getElementById(found.email ? "email" : "password")?.focus(); return; }

    try {
      const response = await login(form.email, form.password);
      toast({ title: `Welcome ${response.data?.user?.first_name} ${response.data?.user?.last_name}`, description: "You're signed in." });

      // HR sign-in continues to organization setup, or to the products page where HR is turned on.
      const product = new URLSearchParams(location.search).get("product");
      const organizations = response.data?.organizations;
      const productHome = Array.isArray(organizations) && !organizations.length ? "/get-started?product=hr" : "/organization/products";
      navigate(from !== '/' ? from : product === "hr" ? productHome : '/workspace', { replace: true });
    } catch (cause) {
      setError(getErrorMessage(cause, "Could not sign you in. Try again."));
    }
  };

  return <SplitScreen title="Welcome back" lead="Sign in to your STECHAD workspace.">
    <form noValidate className="space-y-5" onSubmit={handleSubmit}>
      <AuthField id="email" label="Email" type="email" autoComplete="username" autoCapitalize="none" autoFocus value={form.email} error={errors.email} onChange={set("email")} />
      <AuthField id="password" label="Password" type="password" autoComplete="current-password" value={form.password} error={errors.password} onChange={set("password")}
        aside={<Link to="/forgot-password" className="rounded-sm text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Forgot password?</Link>} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="h-11 w-full font-semibold" disabled={authLoading}>{authLoading ? "Signing in…" : "Sign in"}</Button>
    </form>
    <GoogleSignIn disabled={authLoading} onClick={() => void googleLogin(from !== '/' ? from : '/workspace')} />
  </SplitScreen>;
};

export default Login;
