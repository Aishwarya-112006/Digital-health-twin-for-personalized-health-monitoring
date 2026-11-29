import { useEffect, useState } from "react";

import { AlertCircle, Loader2, ShieldCheck } from "lucide-react";

import { supabase } from "./supabaseClient";
import "./Privacy.css";

// Change this value when the privacy notice changes. Everyone is then
// asked to read and agree to the new version.
export const CONSENT_VERSION = "2026-11";

function ConsentGate({ userId, onLogout, children }) {
  const [status, setStatus] = useState("checking"); // checking | needed | given | error
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      setStatus("checking");
      setError("");

      const { data, error: loadError } = await supabase
        .from("profiles")
        .select("consent_version")
        .eq("id", userId)
        .maybeSingle();

      if (cancelled) return;

      if (loadError) {
        console.error("Consent check failed:", loadError);
        setError(`Could not check your privacy settings: ${loadError.message}`);
        setStatus("error");
        return;
      }

      setStatus(data?.consent_version === CONSENT_VERSION ? "given" : "needed");
    }

    check();

    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  async function handleAccept() {
    setSaving(true);
    setError("");

    const { error: saveError } = await supabase
      .from("profiles")
      .upsert(
        { id: userId, consent_version: CONSENT_VERSION },
        { onConflict: "id" }
      );

    setSaving(false);

    if (saveError) {
      console.error("Saving consent failed:", saveError);
      setError(`Could not save your choice: ${saveError.message}`);
      return;
    }

    setStatus("given");
  }

  if (status === "given") return children;

  if (status === "checking") {
    return (
      <main className="consent-page">
        <p className="state-message">Checking your privacy settings...</p>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="consent-page">
        <div className="consent-card">
          <div className="assessment-error" role="alert">
            <AlertCircle size={19} />
            <p>{error}</p>
          </div>

          <div className="consent-actions">
            <button
              type="button"
              className="primary-button"
              onClick={() => setAttempt((count) => count + 1)}
            >
              Try again
            </button>

            <button
              type="button"
              className="secondary-button"
              onClick={onLogout}
            >
              Log out
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="consent-page">
      <div className="consent-card">
        <p className="eyebrow">BEFORE YOU START</p>
        <h1>How your information is used.</h1>

        <p className="consent-intro">
          SwasthyaDrishti is an academic prototype. Please read this
          short notice and agree to continue.
        </p>

        <ul className="consent-list">
          <li>
            <strong>What is stored.</strong> The profile details you
            enter, your measurements and your saved assessment results
            are stored in a database linked to your account. Other
            users cannot see them.
          </li>
          <li>
            <strong>What it is used for.</strong> Showing your history,
            trends and health checks, and running an experimental model
            trained on public NHANES survey data.
          </li>
          <li>
            <strong>Assessments.</strong> The values you submit for an
            assessment are sent to the prediction service to calculate
            a result. The service does not store them. Saved results
            live only in your own history.
          </li>
          <li>
            <strong>Not medical advice.</strong> Nothing here is a
            diagnosis or a substitute for a healthcare professional.
          </li>
          <li>
            <strong>Your control.</strong> You can download your data
            or delete it at any time from the Privacy section of the
            dashboard.
          </li>
        </ul>

        <label className="consent-check">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
          />
          <span>I have read this notice and agree to continue.</span>
        </label>

        {error && (
          <div className="assessment-error" role="alert">
            <AlertCircle size={19} />
            <p>{error}</p>
          </div>
        )}

        <div className="consent-actions">
          <button
            type="button"
            className="primary-button"
            onClick={handleAccept}
            disabled={!agreed || saving}
          >
            {saving ? (
              <>
                <Loader2 className="spin" size={16} />
                Saving...
              </>
            ) : (
              <>
                <ShieldCheck size={16} />
                Agree and continue
              </>
            )}
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={onLogout}
            disabled={saving}
          >
            Log out
          </button>
        </div>
      </div>
    </main>
  );
}

export default ConsentGate;
