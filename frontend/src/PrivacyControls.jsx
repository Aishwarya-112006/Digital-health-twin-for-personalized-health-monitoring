import { useEffect, useState } from "react";

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import { supabase } from "./supabaseClient";
import "./Privacy.css";

const CONFIRM_WORD = "DELETE";

function formatDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function PrivacyControls({ userId, onDeleted }) {
  const [consentedAt, setConsentedAt] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const { data } = await supabase
        .from("profiles")
        .select("consented_at")
        .eq("id", userId)
        .maybeSingle();

      if (!cancelled && data?.consented_at) {
        setConsentedAt(data.consented_at);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  function cancel() {
    setConfirming(false);
    setTyped("");
    setError("");
  }

  async function handleDelete() {
    if (typed !== CONFIRM_WORD) return;

    setDeleting(true);
    setError("");
    setMessage("");

    try {
      const measurements = await supabase
        .from("measurements")
        .delete()
        .eq("user_id", userId);

      if (measurements.error) throw measurements.error;

      const assessments = await supabase
        .from("risk_estimates")
        .delete()
        .eq("user_id", userId);

      if (assessments.error) throw assessments.error;

      const profile = await supabase
        .from("profiles")
        .update({
          full_name: null,
          date_of_birth: null,
          gender: null,
          height_cm: null,
          medical_history: null,
          emergency_contact_name: null,
          emergency_contact_phone: null,
        })
        .eq("id", userId);

      if (profile.error) throw profile.error;

      setConfirming(false);
      setTyped("");
      setMessage(
        "Your measurements, saved assessments and profile details have been deleted."
      );

      if (onDeleted) onDeleted();
    } catch (deleteError) {
      console.error("Delete failed:", deleteError);
      setError(
        `Something went wrong, so some data may not have been deleted: ${deleteError.message}. Please try again.`
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="section-frame privacy-controls" id="privacy">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR DATA</p>
          <h2>Privacy and control.</h2>
        </div>

        <p className="section-description">
          You decide what is kept. You can download your data above, or
          delete it here at any time.
        </p>
      </div>

      <div className="privacy-card">
        <div className="privacy-row">
          <ShieldCheck size={20} />

          <p>
            {consentedAt
              ? `You agreed to the privacy notice on ${formatDate(consentedAt)}.`
              : "Your agreement to the privacy notice is recorded here."}
          </p>
        </div>

        <h3>Delete all my health data</h3>

        <p className="privacy-text">
          This permanently deletes your measurements, saved assessments
          and the details in your profile. Your login account stays, so
          you can keep using the app. This cannot be undone, so you may
          want to download your data first.
        </p>

        {!confirming ? (
          <button
            type="button"
            className="danger-button"
            onClick={() => {
              setConfirming(true);
              setMessage("");
            }}
          >
            <Trash2 size={16} />
            Delete my health data
          </button>
        ) : (
          <div className="privacy-confirm">
            <label htmlFor="delete-confirm">
              Type <strong>{CONFIRM_WORD}</strong> to confirm.
            </label>

            <input
              id="delete-confirm"
              type="text"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              placeholder={CONFIRM_WORD}
            />

            <div className="consent-actions">
              <button
                type="button"
                className="danger-button"
                onClick={handleDelete}
                disabled={typed !== CONFIRM_WORD || deleting}
              >
                {deleting ? (
                  <>
                    <Loader2 className="spin" size={16} />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Permanently delete
                  </>
                )}
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={cancel}
                disabled={deleting}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="assessment-error" role="alert">
            <AlertCircle size={19} />
            <p>{error}</p>
          </div>
        )}

        {message && (
          <div className="profile-saved" role="status">
            <CheckCircle2 size={19} />
            <p>{message}</p>
          </div>
        )}
      </div>
    </section>
  );
}

export default PrivacyControls;
