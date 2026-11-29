import { useEffect, useState } from "react";

import { AlertCircle, Loader2, Trash2 } from "lucide-react";

import { supabase } from "./supabaseClient";
import "./AssessmentHistory.css";

function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatScore(value) {
  return Number(value).toFixed(3);
}

function shortVersion(version) {
  return version.replace("sha256-", "");
}

// Describe how the score moved between the two newest results, but only
// when both came from the same model version.
function buildTrendNote(entries) {
  if (entries.length < 2) return "";

  const [latest, previous] = entries;

  if (latest.model_version !== previous.model_version) {
    return "Your last two results came from different model versions, so they are not directly comparable.";
  }

  const difference = Number(latest.model_score) - Number(previous.model_score);

  if (Math.abs(difference) < 0.0005) {
    return "Your model score is unchanged since the previous assessment.";
  }

  const direction = difference > 0 ? "higher" : "lower";

  return `Your model score is ${formatScore(
    Math.abs(difference)
  )} ${direction} than in your previous assessment (${formatScore(
    previous.model_score
  )} to ${formatScore(latest.model_score)}).`;
}

function AssessmentHistory({ userId, refreshKey }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      const { data, error: loadError } = await supabase
        .from("risk_estimates")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (cancelled) return;

      if (loadError) {
        console.error("Assessment history load failed:", loadError);
        setError(`Could not load your assessment history: ${loadError.message}`);
      } else {
        setEntries(data || []);
      }

      setLoading(false);
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [userId, refreshKey]);

  async function handleDelete(id) {
    if (!window.confirm("Delete this saved assessment? This cannot be undone.")) {
      return;
    }

    setError("");
    setDeletingId(id);

    const { error: deleteError } = await supabase
      .from("risk_estimates")
      .delete()
      .eq("id", id);

    setDeletingId(null);

    if (deleteError) {
      console.error("Assessment delete failed:", deleteError);
      setError(`Could not delete the assessment: ${deleteError.message}`);
      return;
    }

    setEntries((previous) => previous.filter((entry) => entry.id !== id));
  }

  const trendNote = buildTrendNote(entries);

  return (
    <section className="section-frame assessment-history" id="assessment-history">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR DIGITAL TWIN</p>
          <h2>Your past assessments.</h2>
        </div>

        <p className="section-description">
          Each assessment is saved with the values you used and the model
          that produced it, so you can see how results change as your
          measurements change.
        </p>
      </div>

      {loading ? (
        <p className="state-message">Loading your assessments...</p>
      ) : error ? (
        <div className="assessment-error" role="alert">
          <AlertCircle size={19} />
          <p>{error}</p>
        </div>
      ) : entries.length === 0 ? (
        <p className="state-message">
          No saved assessments yet. Run the Personal Health Assessment
          above and the result will appear here.
        </p>
      ) : (
        <>
          {trendNote && <p className="history-trend">{trendNote}</p>}

          <div className="history-table-wrap">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Model score</th>
                  <th>Threshold</th>
                  <th>Result</th>
                  <th>Values used</th>
                  <th>Model</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>

              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDate(entry.created_at)}</td>
                    <td>{formatScore(entry.model_score)}</td>
                    <td>{Number(entry.threshold)}</td>
                    <td>
                      <span
                        className={`history-chip${
                          entry.prediction === 1 ? " positive" : ""
                        }`}
                      >
                        {entry.prediction === 1
                          ? "Positive pattern"
                          : "No positive pattern"}
                      </span>
                    </td>
                    <td className="history-inputs">
                      {entry.age} y, {entry.gender === 1 ? "male" : "female"},
                      BMI {Number(entry.bmi)}, BP {Number(entry.systolic_bp)}/
                      {Number(entry.diastolic_bp)}, cholesterol{" "}
                      {Number(entry.total_cholesterol_mg_dl)}
                    </td>
                    <td>
                      {entry.model_name}
                      <br />
                      <small>{shortVersion(entry.model_version)}</small>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="history-delete"
                        onClick={() => handleDelete(entry.id)}
                        disabled={deletingId === entry.id}
                        aria-label="Delete assessment"
                      >
                        {deletingId === entry.id ? (
                          <Loader2 className="spin" size={16} />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="history-disclaimer">
        The model score is not the chance that you have or will develop
        diabetes. A positive pattern means your values resemble those of
        survey participants who reported diabetes. It is an experimental
        estimate, not a diagnosis, and it does not predict future
        diabetes.
      </p>
    </section>
  );
}

export default AssessmentHistory;
