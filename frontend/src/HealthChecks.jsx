import { useEffect, useState } from "react";

import { AlertCircle, ShieldAlert } from "lucide-react";

import { supabase } from "./supabaseClient";
import { CHECKS, LEVELS, baselineChange } from "./healthRules";
import "./HealthChecks.css";

const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_AFTER_DAYS = 30;

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null;

  const birth = new Date(dateOfBirth);
  if (Number.isNaN(birth.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const hadBirthday =
    today.getMonth() > birth.getMonth() ||
    (today.getMonth() === birth.getMonth() &&
      today.getDate() >= birth.getDate());

  if (!hadBirthday) age -= 1;

  return age;
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// Readings that contain every field a check needs, oldest first.
function readingsFor(entries, check) {
  return entries
    .filter((entry) =>
      check.keys.every(
        (key) => entry[key] !== null && entry[key] !== undefined
      )
    )
    .map((entry) => {
      const values = {};

      check.keys.forEach((key) => {
        values[key] = Number(entry[key]);
      });

      return {
        t: new Date(entry.measured_at).getTime(),
        values,
      };
    })
    .sort((a, b) => a.t - b.t);
}

function buildChecks(entries) {
  const cards = [];

  CHECKS.forEach((check) => {
    const readings = readingsFor(entries, check);

    if (readings.length === 0) return;

    const latest = readings[readings.length - 1];
    const outcome = check.evaluate(latest.values);

    const baseline = baselineChange(
      readings.map((reading) => reading.values[check.baselineKey]),
      check.baselinePercent
    );

    const ageDays = Math.floor((Date.now() - latest.t) / DAY_MS);

    cards.push({
      id: check.id,
      label: check.label,
      valueText: check.format(latest.values),
      measuredAt: latest.t,
      stale: ageDays > STALE_AFTER_DAYS,
      ageDays,
      baseline,
      ...outcome,
    });
  });

  return cards.sort(
    (a, b) => LEVELS[a.level].order - LEVELS[b.level].order
  );
}

function HealthChecks({ userId, refreshKey }) {
  const [entries, setEntries] = useState([]);
  const [age, setAge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError("");

      const [measurementsResult, profileResult] = await Promise.all([
        supabase
          .from("measurements")
          .select("*")
          .eq("user_id", userId)
          .order("measured_at", { ascending: false })
          .limit(200),
        supabase
          .from("profiles")
          .select("date_of_birth")
          .eq("id", userId)
          .maybeSingle(),
      ]);

      if (cancelled) return;

      if (measurementsResult.error) {
        console.error("Health checks load failed:", measurementsResult.error);
        setError(
          `Could not load your health checks: ${measurementsResult.error.message}`
        );
      } else {
        setEntries(measurementsResult.data || []);
      }

      if (!profileResult.error && profileResult.data) {
        setAge(calculateAge(profileResult.data.date_of_birth));
      }

      setLoading(false);
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [userId, refreshKey]);

  const isMinor = age !== null && age < 18;
  const cards = isMinor ? [] : buildChecks(entries);

  const urgentCount = cards.filter((card) => card.level === "urgent").length;
  const normalCount = cards.filter((card) => card.level === "normal").length;
  const reviewCount = cards.length - normalCount;

  return (
    <section className="section-frame health-checks" id="my-checks">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR DIGITAL TWIN</p>
          <h2>Your health checks.</h2>
        </div>

        <p className="section-description">
          Your latest readings compared with general adult reference
          ranges, with the reason behind each result. These are
          educational observations, not a diagnosis.
        </p>
      </div>

      {loading ? (
        <p className="state-message">Checking your latest readings...</p>
      ) : error ? (
        <div className="assessment-error" role="alert">
          <AlertCircle size={19} />
          <p>{error}</p>
        </div>
      ) : isMinor ? (
        <p className="state-message">
          These reference ranges are written for adults, so health checks
          are not shown for ages under 18. Please ask a doctor how to
          read measurements for a child or teenager.
        </p>
      ) : cards.length === 0 ? (
        <p className="state-message">
          No checks yet. Add blood pressure, BMI, heart rate, glucose or
          cholesterol in the measurement log and they will be checked
          here.
        </p>
      ) : (
        <>
          {urgentCount > 0 && (
            <div className="checks-urgent" role="alert">
              <ShieldAlert size={20} />
              <p>
                One of your readings is in a range that can need prompt
                medical attention. If you feel unwell, contact a doctor
                or your local emergency services.
              </p>
            </div>
          )}

          <p className="checks-summary">
            {normalCount} of {cards.length} checks within usual ranges
            {reviewCount > 0 ? `, ${reviewCount} worth a closer look` : ""}.
          </p>

          <div className="checks-grid">
            {cards.map((card) => (
              <article
                className={`check-card level-${card.level}`}
                key={card.id}
              >
                <div className="check-card-top">
                  <span className="check-label">{card.label}</span>

                  <span className={`check-chip level-${card.level}`}>
                    {LEVELS[card.level].label}
                  </span>
                </div>

                <p className="check-value">{card.valueText}</p>

                <p className="check-status">{card.status}</p>

                <p className="check-date">
                  Measured {formatDate(card.measuredAt)}
                </p>

                <p className="check-explanation">{card.explanation}</p>

                {card.stale && (
                  <p className="check-stale">
                    This reading is {card.ageDays} days old. Consider
                    measuring again before relying on this result.
                  </p>
                )}

                {card.baseline && (
                  <p className="check-baseline">
                    Compared with your recent average (
                    {Number(card.baseline.mean.toFixed(1))}), this reading
                    is {Math.abs(Number(card.baseline.percent.toFixed(1)))}%{" "}
                    {card.baseline.percent > 0 ? "higher" : "lower"}.
                  </p>
                )}

                <details className="check-why">
                  <summary>Why this result?</summary>
                  <p>{card.rule}</p>
                </details>
              </article>
            ))}
          </div>
        </>
      )}

      <p className="checks-disclaimer">
        Reference ranges are general guidance for adults and may not fit
        everyone. A single reading cannot confirm or rule out a
        condition. Glucose checks assume a fasting reading and heart
        rate checks assume you were resting. Always discuss concerns
        with a qualified healthcare professional.
      </p>
    </section>
  );
}

export default HealthChecks;
