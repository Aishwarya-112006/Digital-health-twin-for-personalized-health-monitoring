import { useCallback, useEffect, useState } from "react";

import { AlertCircle, Loader2, RefreshCw } from "lucide-react";

import { supabase } from "./supabaseClient";
import "./Admin.css";

function formatDateTime(value) {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Ask the backend two simple questions: is it up, and which model is live.
async function checkBackend(apiBase) {
  const started = performance.now();

  try {
    const healthResponse = await fetch(`${apiBase}/api/health`);

    if (!healthResponse.ok) throw new Error("Health check failed");

    const latency = Math.round(performance.now() - started);

    let model = null;

    try {
      const modelResponse = await fetch(`${apiBase}/api/model/info`);

      if (modelResponse.ok) {
        model = (await modelResponse.json()).data;
      }
    } catch {
      // Older backend versions do not have this route yet.
    }

    return { online: true, latency, model };
  } catch {
    return { online: false, latency: null, model: null };
  }
}

function Stat({ label, value, hint }) {
  return (
    <div className="admin-stat">
      <span className="admin-stat-label">{label}</span>
      <span className="admin-stat-value">{value}</span>
      {hint && <span className="admin-stat-hint">{hint}</span>}
    </div>
  );
}

function AdminOverview({ userId, apiBase }) {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checked, setChecked] = useState(false);
  const [overview, setOverview] = useState(null);
  const [backend, setBackend] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Only show this section to accounts whose role is "admin".
  useEffect(() => {
    let cancelled = false;

    async function checkRole() {
      const { data } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();

      if (cancelled) return;

      setIsAdmin(data?.role === "admin");
      setChecked(true);
    }

    checkRole();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    const [overviewResult, backendResult] = await Promise.all([
      supabase.rpc("admin_overview"),
      checkBackend(apiBase),
    ]);

    if (overviewResult.error) {
      console.error("Admin overview failed:", overviewResult.error);
      setError(`Could not load the overview: ${overviewResult.error.message}`);
    } else {
      setOverview(overviewResult.data);
    }

    setBackend(backendResult);
    setLoading(false);
  }, [apiBase]);

  useEffect(() => {
    if (isAdmin) refresh();
  }, [isAdmin, refresh]);

  if (!checked || !isAdmin) return null;

  const liveModel = backend?.model;

  return (
    <section className="section-frame admin-overview" id="admin">
      <div className="section-heading">
        <div>
          <p className="eyebrow">ADMINISTRATION</p>
          <h2>System overview.</h2>
        </div>

        <p className="section-description">
          Totals and system status for administrators. This screen shows
          counts only. It never shows anyone&apos;s readings or personal
          details.
        </p>
      </div>

      <div className="admin-toolbar">
        <button
          type="button"
          className="secondary-button"
          onClick={refresh}
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 className="spin" size={16} />
              Refreshing...
            </>
          ) : (
            <>
              <RefreshCw size={16} />
              Refresh
            </>
          )}
        </button>

        {overview && (
          <span className="admin-updated">
            Updated {formatDateTime(overview.generated_at)}
          </span>
        )}
      </div>

      {error && (
        <div className="assessment-error" role="alert">
          <AlertCircle size={19} />
          <p>{error}</p>
        </div>
      )}

      {overview && (
        <>
          <h3 className="admin-heading">Users and data</h3>

          <div className="admin-grid">
            <Stat label="Registered users" value={overview.users_total} />
            <Stat
              label="New this week"
              value={overview.users_last_7_days}
            />
            <Stat
              label="Profiles completed"
              value={overview.profiles_completed}
            />
            <Stat
              label="Agreed to privacy notice"
              value={overview.consented_users}
            />
            <Stat
              label="Measurements"
              value={overview.measurements_total}
              hint={`${overview.measurements_last_7_days} in the last 7 days`}
            />
            <Stat
              label="Saved assessments"
              value={overview.assessments_total}
              hint={`${overview.assessments_last_7_days} in the last 7 days`}
            />
          </div>

          <h3 className="admin-heading">Backend and model</h3>

          <div className="admin-grid">
            <Stat
              label="Prediction API"
              value={
                backend?.online ? (
                  <span className="admin-online">Online</span>
                ) : (
                  <span className="admin-offline">Offline</span>
                )
              }
              hint={
                backend?.latency !== null && backend?.latency !== undefined
                  ? `${backend.latency} ms response`
                  : "No response"
              }
            />

            <Stat
              label="Live model"
              value={liveModel ? liveModel.model_name : "Unknown"}
              hint={
                liveModel
                  ? `Version ${liveModel.model_version.replace("sha256-", "")}, threshold ${liveModel.threshold}`
                  : "Model details unavailable"
              }
            />
          </div>

          <h3 className="admin-heading">Model versions used in saved assessments</h3>

          {overview.model_usage.length === 0 ? (
            <p className="state-message">No assessments have been saved yet.</p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Version</th>
                    <th>Assessments</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {overview.model_usage.map((row) => (
                    <tr key={`${row.model_name}-${row.model_version}`}>
                      <td>{row.model_name}</td>
                      <td>{row.model_version.replace("sha256-", "")}</td>
                      <td>{row.assessments}</td>
                      <td>
                        {liveModel &&
                        liveModel.model_version === row.model_version
                          ? "Current"
                          : "Earlier version"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default AdminOverview;
