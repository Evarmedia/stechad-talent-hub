import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@stechad/ui/button";
import { getErrorMessage } from "@stechad/platform-client/errors";
import AuthField from "../components/AuthField";
import SplitScreen from "../components/SplitScreen";
import { useAuthContext } from "../hooks/useAuthContext";
import { MIN_PASSWORD_LENGTH, passwordError } from "../lib/authValidation";

const empty = { otp: "", new_password: "", confirm_password: "" };
const ids = { otp: "verification-code", new_password: "new-password", confirm_password: "confirm-password" };
const link = "inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline";

const ResetPassword = () => {
  const { resetPassword } = useAuthContext();
  const navigate = useNavigate();
  const email: string | undefined = useLocation().state?.email;
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState(empty);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const field = (key: keyof typeof form) => ({
    id: ids[key], value: form[key], error: errors[key],
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => { setError(""); setErrors((current) => ({ ...current, [key]: "" })); setForm((current) => ({ ...current, [key]: event.target.value })); },
  });

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const payload = { ...form, email, otp: form.otp.trim() };
    const found = {
      otp: /^\d{6}$/.test(payload.otp) ? "" : "Enter the 6-digit code from your email",
      new_password: passwordError(form.new_password),
      confirm_password: form.new_password === form.confirm_password ? "" : "Passwords do not match",
    };
    setErrors(found);
    const first = (Object.keys(found) as (keyof typeof found)[]).find((key) => found[key]);
    if (first) { document.getElementById(ids[first])?.focus(); return; }
    setLoading(true);
    try {
      await resetPassword(payload);
      navigate("/login");
    } catch (cause) {
      setError(getErrorMessage(cause, "Could not change your password. Try again."));
    } finally {
      setLoading(false);
    }
  };

  // The server checks the code against the email, so a visit that skipped that step starts there.
  if (!email) return <Navigate to="/forgot-password" replace />;
  return <SplitScreen title="Choose a new password" lead={`Enter the 6-digit code we sent to ${email}. It works for 10 minutes.`}>
    <form noValidate className="space-y-5" onSubmit={handleSubmit}>
      <AuthField label="Verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus {...field("otp")} />
      <AuthField label="New password" type="password" autoComplete="new-password" hint={`At least ${MIN_PASSWORD_LENGTH} characters, and different from your current password`} {...field("new_password")} />
      <AuthField label="Confirm new password" type="password" revealLabel="confirmation password" autoComplete="new-password" {...field("confirm_password")} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="h-11 w-full font-semibold" disabled={loading}>{loading ? "Changing password…" : "Change password"}</Button>
    </form>
    <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm"><Link to="/forgot-password" state={{ email }} className={link}>Send a new code</Link><Link to="/login" className={link}>Back to sign in</Link></div>
  </SplitScreen>;
};

export default ResetPassword;
