import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@stechad/ui/button";
import { getErrorMessage } from "@stechad/platform-client/errors";
import AuthField from "../components/AuthField";
import SplitScreen from "../components/SplitScreen";
import { useAuthContext } from "../hooks/useAuthContext";
import { emailError } from "../lib/authValidation";

const ForgotPassword = () => {
  const { sendOtp } = useAuthContext();
  const navigate = useNavigate();
  // "Send a new code" on the next page comes back here with the address already filled in.
  const [email, setEmail] = useState<string>(useLocation().state?.email || "");
  const [loading, setLoading] = useState(false);
  const [invalid, setInvalid] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(""); setInvalid(emailError(email));
    if (emailError(email)) { document.getElementById("email")?.focus(); return; }
    setLoading(true);
    try {
      const address = email.trim().toLowerCase();
      await sendOtp(address);
      navigate("/reset-password", { state: { email: address } });
    } catch (cause) {
      setError(getErrorMessage(cause, "Could not send the code. Try again."));
    } finally {
      setLoading(false);
    }
  };

  return <SplitScreen title="Reset your password" lead="Enter your email and we'll send you a 6-digit code.">
    <form noValidate className="space-y-5" onSubmit={handleSubmit}>
      <AuthField id="email" label="Email" type="email" autoComplete="email" autoCapitalize="none" autoFocus value={email} error={invalid} onChange={(event) => { setEmail(event.target.value); setInvalid(""); setError(""); }} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="h-11 w-full font-semibold" disabled={loading}>{loading ? "Sending…" : "Send code"}</Button>
    </form>
    <Link to="/login" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">Back to sign in</Link>
  </SplitScreen>;
};

export default ForgotPassword;
