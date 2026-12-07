import { useEffect, useRef, useState } from "react";
import { getPlans, getSession, logout, WebApiError } from "./api.js";
import { AuthPanel } from "./components/AuthPanel.js";
import { ChatPanel } from "./components/ChatPanel.js";
import { InstallPrompt } from "./components/InstallPrompt.js";
import { SubscriptionRequired } from "./components/SubscriptionRequired.js";
import { TopBar } from "./components/TopBar.js";
import type { PlanLink, SessionData, VerifyResult } from "./types.js";

export function App() {
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadedRef = useRef(false);
  const isActive = session?.state === "active";
  const [chatVersion, setChatVersion] = useState(0);
  const [callActive, setCallActive] = useState(false);
  const [callBusy, setCallBusy] = useState(false);
  const [plans, setPlans] = useState<PlanLink[]>([]);

  function requireAuthentication() {
    setCallActive(false);
    setSession((current) => current ? { ...current, state: "verification_required" } : current);
  }

  async function loadSession() {
    setLoading(true);
    setError("");
    try {
      setSession(await getSession());
    } catch (caught) {
      setError(caught instanceof WebApiError
        ? "The mentor is temporarily unavailable."
        : "I couldn’t connect to the mentor.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    void loadSession();
  }, []);

  useEffect(() => {
    if (session?.state !== "inactive") return;
    let current = true;
    void getPlans()
      .then((result) => {
        if (current) setPlans(result.plans);
      })
      .catch(() => {
        if (current) setPlans([]);
      });
    return () => {
      current = false;
    };
  }, [session?.state]);

  async function handleLogout() {
    try {
      await logout();
      window.location.assign("/");
    } catch {
      setError("Logout failed. Please try again.");
    }
  }

  function handleVerified(result: VerifyResult) {
    if (result.active) {
      setSession((current) => current ? { ...current, state: "active" } : current);
      setChatVersion((value) => value + 1);
    } else {
      setSession((current) => current ? { ...current, state: "inactive" } : current);
    }
  }

  if (loading) {
    return (
      <div className="boot-screen">
        <span className="brand-mark" aria-hidden="true"><span /></span>
        <p>Opening your mentor…</p>
      </div>
    );
  }

  if (session && (session.state === "verification_required" || session.state === "awaiting_otp")) {
    return (
      <div className="site-shell login-site-shell">
        <TopBar
          telegramBotUrl={session.telegramBotUrl}
          canLogout={false}
          showCall={false}
          callDisabled
          onCall={() => undefined}
          showTelegram
          onLogout={() => undefined}
        />
        <main className="login-shell" aria-label="Sign in to Jason Sen AI Mentor">
          <AuthPanel state={session.state} onVerified={handleVerified} />
        </main>
        <InstallPrompt />
      </div>
    );
  }

  if (session?.state === "inactive") {
    return (
      <div className="site-shell login-site-shell">
        <TopBar
          telegramBotUrl={session.telegramBotUrl}
          canLogout
          showCall={false}
          callDisabled
          onCall={() => undefined}
          showTelegram={false}
          onLogout={() => void handleLogout()}
        />
        <main className="login-shell" aria-label="AI Mentor subscription required">
          <SubscriptionRequired
            {...(plans[0] ? { plan: plans[0] } : {})}
            onLogout={() => void handleLogout()}
          />
        </main>
        <InstallPrompt />
      </div>
    );
  }

  return (
    <div className="site-shell">
      <TopBar
        telegramBotUrl={session?.telegramBotUrl ?? "https://t.me/jasonsenaibot"}
        canLogout={Boolean(session && session.state !== "verification_required")}
        showCall={isActive}
        callDisabled={callBusy || callActive}
        onCall={() => setCallActive(true)}
        showTelegram={!isActive}
        onLogout={() => void handleLogout()}
      />
      <main className="chat-shell" aria-label="Jason Sen AI Mentor">
        {error ? (
          <div className="connection-error">
            <h1>{error}</h1>
            <button className="primary-button" type="button" onClick={() => void loadSession()}>
              Try again
            </button>
          </div>
        ) : session ? (
          <ChatPanel
            key={chatVersion}
            canUseMedia={isActive}
            callActive={callActive}
            onCallClose={() => setCallActive(false)}
            onCallBusyChange={setCallBusy}
            onAuthenticationRequired={requireAuthentication}
          />
        ) : null}
      </main>
      <InstallPrompt />
    </div>
  );
}
