import { useState, type FormEvent } from "react";
import { requestVerificationCode, verifyCode, WebApiError } from "../api.js";
import type { AuthState, VerifyResult } from "../types.js";

interface AuthPanelProps {
  state: AuthState;
  onVerified(result: VerifyResult): void;
}

function errorMessage(error: unknown): string {
  if (!(error instanceof WebApiError)) return "Something went wrong. Please try again.";
  if (error.code === "email_mismatch") {
    return "This browser is signed in with another email. Sign out from the account menu first.";
  }
  if (error.code === "subscription_inactive") return "No active Day Trade Ideas membership was found.";
  if (error.code === "invalid_code") return "That code is invalid or expired.";
  if (error.code === "verification_rate_limited") {
    return "Too many verification attempts. Please wait a few minutes.";
  }
  if (error.code === "verification_unavailable") return "Verification is temporarily unavailable.";
  return "Something went wrong. Please try again.";
}

export function AuthPanel({ state, onVerified }: AuthPanelProps) {
  const [step, setStep] = useState<"email" | "otp">(
    state === "awaiting_otp" ? "otp" : "email",
  );
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submitEmail(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await requestVerificationCode(email);
      setStep("otp");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await verifyCode(code);
      onVerified(result);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card" aria-labelledby="auth-title">
      <h2 id="auth-title">
        {step === "email" ? "Sign in to your mentor" : "Enter your code"}
      </h2>
      <p className="auth-lead">
        {step === "email"
          ? "Use the email on your Day Trade Ideas account. We will send a one-time code."
          : `A six-digit code has been sent to ${email || "your email"}.`}
      </p>

      {state === "inactive" && step === "email" ? (
        <p className="status-note">Your previous membership is inactive.</p>
      ) : null}

      {step === "email" ? (
        <form onSubmit={submitEmail} className="auth-form">
          <label htmlFor="member-email">Email</label>
          <input
            id="member-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={busy}
            autoFocus
            required
          />
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? "Sending…" : "Email me a code"}
          </button>
        </form>
      ) : (
        <form onSubmit={submitCode} className="auth-form">
          <label htmlFor="one-time-code">Verification code</label>
          <input
            id="one-time-code"
            className="code-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            disabled={busy}
            autoFocus
            required
          />
          <button className="primary-button" type="submit" disabled={busy || code.length !== 6}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <button
            className="text-button"
            type="button"
            onClick={() => {
              setStep("email");
              setCode("");
              setError("");
            }}
          >
            Use a different email
          </button>
          <p className="delivery-note">
            No email after a minute? Check spam, then confirm this is the email
            registered on your Day Trade Ideas account.
          </p>
        </form>
      )}

      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <p className="privacy-note">Your password is never shared with the AI mentor.</p>
    </section>
  );
}
