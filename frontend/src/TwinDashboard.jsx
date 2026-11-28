import { useEffect, useState } from "react";

import { AlertCircle, Clock } from "lucide-react";

import { supabase } from "./supabaseClient";
import "./TwinDashboard.css";

const METRICS = [
  { id: "weight", label: "Weight", unit: "kg", keys: ["weight_kg"] },
  { id: "bmi", label: "BMI", unit: "", keys: ["bmi"] },
  {
    id: "bp",
    label: "Blood pressure",
    unit: "mmHg",
    keys: ["systolic_bp", "diastolic_bp"],
  },
  { id: "hr", label: "Heart rate", unit: "bpm", keys: ["heart_rate"] },
  { id: "glucose", label: "Glucose", unit: "mg/dL", keys: ["glucose_mg_dl"] },
  {
    id: "chol",
    label: "Total cholesterol",
    unit: "mg/dL",
    keys: ["total_cholesterol_mg_dl"],
  },
];

const RANGES = [
  { id: "30", label: "30 days", days: 30 },
  { id: "90", label: "90 days", days: 90 },
  { id: "365", label: "1 year", days: 365 },
  { id: "all", label: "All time", days: null },
];

const STALE_AFTER_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function fmt(value) {
  return Number(Number(value).toFixed(1));
}

function formatShortDate(timestamp) {
  return new Date(timestamp).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function formatFullDate(timestamp) {
  return new Date(timestamp).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// All readings of one field, oldest first.
function seriesFor(entries, key) {
  return entries
    .filter((entry) => entry[key] !== null && entry[key] !== undefined)
    .map((entry) => ({
      t: new Date(entry.measured_at).getTime(),
      v: Number(entry[key]),
      entry,
    }))
    .sort((a, b) => a.t - b.t);
}

function daysAgoText(timestamp) {
  const days = Math.floor((Date.now() - timestamp) / DAY_MS);

  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  return `${days} days ago`;
}

// Summary of the latest reading and the change since the one before it.
function summarize(entries, metric) {
  const series = seriesFor(entries, metric.keys[0]);

  if (series.length === 0) return null;

  const latest = series[series.length - 1];
  const previous = series.length > 1 ? series[series.length - 2] : null;

  let valueText = String(fmt(latest.v));

  if (metric.id === "bp") {
    valueText = `${fmt(latest.entry.systolic_bp)}/${fmt(
      latest.entry.diastolic_bp
    )}`;
  }

  let change = null;

  if (previous) {
    const delta = latest.v - previous.v;
    const percent = previous.v !== 0 ? (delta / previous.v) * 100 : null;
    change = { delta, percent };
  }

  const ageDays = Math.floor((Date.now() - latest.t) / DAY_MS);

  return {
    valueText,
    latestTime: latest.t,
    change,
    stale: ageDays > STALE_AFTER_DAYS,
    count: series.length,
  };
}

function changeText(change, metric) {
  if (!change) return "First reading";

  if (change.delta === 0) return "No change since previous reading";

  const arrow = change.delta > 0 ? "↑" : "↓";
  const unit = metric.unit ? ` ${metric.unit}` : "";
  const percent =
    change.percent === null
      ? ""
      : ` (${change.percent > 0 ? "+" : ""}${fmt(change.percent)}%)`;
  const suffix = metric.id === "bp" ? " systolic" : "";

  return `${arrow} ${fmt(Math.abs(change.delta))}${unit}${percent}${suffix} since previous`;
}

// A simple SVG line chart. `lines` is [{ name, color, dashed, points: [{t, v}] }].
function TrendChart({ lines, unit }) {
  const width = 640;
  const height = 280;
  const pad = { left: 52, right: 20, top: 20, bottom: 36 };
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;

  const allPoints = lines.flatMap((line) => line.points);

  const minT = Math.min(...allPoints.map((p) => p.t));
  const maxT = Math.max(...allPoints.map((p) => p.t));

  let minV = Math.min(...allPoints.map((p) => p.v));
  let maxV = Math.max(...allPoints.map((p) => p.v));

  if (minV === maxV) {
    minV -= 1;
    maxV += 1;
  }

  const margin = (maxV - minV) * 0.1;
  minV -= margin;
  maxV += margin;

  const xFor = (t) =>
    minT === maxT
      ? pad.left + plotWidth / 2
      : pad.left + ((t - minT) / (maxT - minT)) * plotWidth;

  const yFor = (v) =>
    pad.top + plotHeight - ((v - minV) / (maxV - minV)) * plotHeight;

  const ticks = [0, 1, 2, 3].map((i) => minV + ((maxV - minV) * i) / 3);

  return (
    <svg
      className="twin-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Trend chart"
    >
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            className="twin-grid"
            x1={pad.left}
            x2={width - pad.right}
            y1={yFor(tick)}
            y2={yFor(tick)}
          />
          <text
            className="twin-axis"
            x={pad.left - 8}
            y={yFor(tick) + 4}
            textAnchor="end"
          >
            {fmt(tick)}
          </text>
        </g>
      ))}

      <text className="twin-axis" x={pad.left} y={height - 10} textAnchor="start">
        {formatShortDate(minT)}
      </text>

      {maxT !== minT && (
        <text
          className="twin-axis"
          x={width - pad.right}
          y={height - 10}
          textAnchor="end"
        >
          {formatShortDate(maxT)}
        </text>
      )}

      {lines.map((line) => (
        <g key={line.name}>
          {line.points.length > 1 && (
            <path
              className="twin-line"
              d={line.points
                .map(
                  (p, index) =>
                    `${index === 0 ? "M" : "L"}${xFor(p.t)},${yFor(p.v)}`
                )
                .join(" ")}
              stroke={line.color}
              strokeDasharray={line.dashed ? "6 5" : undefined}
            />
          )}

          {line.points.map((p) => (
            <circle
              key={p.t}
              cx={xFor(p.t)}
              cy={yFor(p.v)}
              r="4"
              fill={line.color}
            >
              <title>
                {`${formatFullDate(p.t)}: ${fmt(p.v)}${unit ? ` ${unit}` : ""}`}
              </title>
            </circle>
          ))}
        </g>
      ))}
    </svg>
  );
}

function TwinDashboard({ userId, refreshKey }) {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [metricId, setMetricId] = useState("weight");
  const [rangeId, setRangeId] = useState("90");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      const { data, error: loadError } = await supabase
        .from("measurements")
        .select("*")
        .eq("user_id", userId)
        .order("measured_at", { ascending: false })
        .limit(500);

      if (cancelled) return;

      if (loadError) {
        console.error("Dashboard load failed:", loadError);
        setError(`Could not load your health overview: ${loadError.message}`);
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

  const metric = METRICS.find((item) => item.id === metricId) || METRICS[0];
  const range = RANGES.find((item) => item.id === rangeId) || RANGES[1];
  const cutoff = range.days ? Date.now() - range.days * DAY_MS : 0;

  const lines = metric.keys
    .map((key, index) => ({
      name: key,
      color: index === 0 ? "#b07aa1" : "#5f9f86",
      dashed: index === 1,
      points: seriesFor(entries, key).filter((point) => point.t >= cutoff),
    }))
    .filter((line) => line.points.length > 0);

  const pointCount = lines.length > 0 ? lines[0].points.length : 0;
  const latestOverall =
    entries.length > 0
      ? Math.max(...entries.map((e) => new Date(e.measured_at).getTime()))
      : null;

  return (
    <section className="section-frame twin-dashboard" id="my-twin">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR DIGITAL TWIN</p>
          <h2>Your health overview.</h2>
        </div>

        <p className="section-description">
          Your latest readings and how they have moved over time. This
          shows changes in your own data and is not a diagnosis.
        </p>
      </div>

      {loading ? (
        <p className="state-message">Loading your overview...</p>
      ) : error ? (
        <div className="assessment-error" role="alert">
          <AlertCircle size={19} />
          <p>{error}</p>
        </div>
      ) : entries.length === 0 ? (
        <p className="state-message">
          Your twin has no readings yet. Add a measurement below and your
          overview will appear here.
        </p>
      ) : (
        <>
          <p className="twin-updated">
            <Clock size={15} />
            Last measurement: {formatFullDate(latestOverall)} (
            {daysAgoText(latestOverall)})
          </p>

          <div className="twin-cards">
            {METRICS.map((item) => {
              const summary = summarize(entries, item);

              return (
                <button
                  type="button"
                  key={item.id}
                  className={`twin-card${item.id === metricId ? " active" : ""}`}
                  onClick={() => setMetricId(item.id)}
                  aria-pressed={item.id === metricId}
                >
                  <span className="twin-card-label">{item.label}</span>

                  {summary ? (
                    <>
                      <span className="twin-card-value">
                        {summary.valueText}
                        {item.unit && (
                          <small> {item.unit}</small>
                        )}
                      </span>

                      <span className="twin-card-change">
                        {changeText(summary.change, item)}
                      </span>

                      <span
                        className={`twin-card-date${summary.stale ? " stale" : ""}`}
                      >
                        {summary.stale
                          ? `Over ${STALE_AFTER_DAYS} days old · `
                          : ""}
                        {daysAgoText(summary.latestTime)}
                      </span>
                    </>
                  ) : (
                    <span className="twin-card-empty">No data yet</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="twin-chart-card">
            <div className="twin-chart-header">
              <h3>{metric.label} over time</h3>

              <div className="twin-ranges" role="group" aria-label="Time range">
                {RANGES.map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className={item.id === rangeId ? "active" : ""}
                    onClick={() => setRangeId(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {lines.length === 0 ? (
              <p className="state-message">
                No {metric.label.toLowerCase()} readings in this time
                range.
              </p>
            ) : (
              <>
                <TrendChart lines={lines} unit={metric.unit} />

                {metric.id === "bp" && (
                  <p className="twin-legend">
                    <span className="systolic">● Systolic</span>
                    <span className="diastolic">● Diastolic</span>
                  </p>
                )}

                {pointCount === 1 && (
                  <p className="twin-chart-note">
                    Add another reading to see a trend line.
                  </p>
                )}
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export default TwinDashboard;
