import { useEffect, useState } from "react";

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";

import { supabase } from "./supabaseClient";
import "./MeasurementsLog.css";

// Ranges match the limits enforced by the database.
const FIELDS = [
  { name: "weight_kg", label: "Weight (kg)", min: 2, max: 500, hint: "e.g. 68" },
  { name: "bmi", label: "BMI", min: 10, max: 80, hint: "Auto if empty" },
  { name: "systolic_bp", label: "Systolic BP (mmHg)", min: 50, max: 300, hint: "e.g. 120" },
  { name: "diastolic_bp", label: "Diastolic BP (mmHg)", min: 20, max: 200, hint: "e.g. 80" },
  { name: "heart_rate", label: "Heart rate (bpm)", min: 20, max: 250, hint: "e.g. 72" },
  { name: "glucose_mg_dl", label: "Glucose (mg/dL)", min: 20, max: 800, hint: "e.g. 95" },
  {
    name: "total_cholesterol_mg_dl",
    label: "Total cholesterol (mg/dL)",
    min: 50,
    max: 600,
    hint: "e.g. 180",
  },
];

// Current local time in the format a datetime-local input expects.
function nowForInput() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

function emptyForm() {
  const form = { measured_at: nowForInput(), note: "" };

  FIELDS.forEach((field) => {
    form[field.name] = "";
  });

  return form;
}

function formatDate(value) {
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function show(value) {
  return value === null || value === undefined ? "—" : Number(value);
}

// Returns an error message, or an empty string when the form is valid.
function validate(form) {
  const filled = FIELDS.filter((field) => form[field.name] !== "");

  if (filled.length === 0) {
    return "Enter at least one measurement.";
  }

  for (const field of filled) {
    const value = Number(form[field.name]);

    if (Number.isNaN(value) || value < field.min || value > field.max) {
      return `${field.label} must be between ${field.min} and ${field.max}.`;
    }
  }

  const hasSystolic = form.systolic_bp !== "";
  const hasDiastolic = form.diastolic_bp !== "";

  if (hasSystolic !== hasDiastolic) {
    return "Enter both systolic and diastolic blood pressure.";
  }

  if (hasSystolic && Number(form.systolic_bp) <= Number(form.diastolic_bp)) {
    return "Systolic pressure must be higher than diastolic pressure.";
  }

  if (!form.measured_at) {
    return "Choose the date and time of the measurement.";
  }

  const measuredAt = new Date(form.measured_at);
  const fiveMinutesFromNow = Date.now() + 5 * 60 * 1000;

  if (Number.isNaN(measuredAt.getTime()) || measuredAt.getTime() > fiveMinutesFromNow) {
    return "Date and time cannot be in the future.";
  }

  if (form.note.length > 500) {
    return "Note must be 500 characters or fewer.";
  }

  return "";
}

function MeasurementsLog({ userId, onChange }) {
  const [form, setForm] = useState(emptyForm);
  const [entries, setEntries] = useState([]);
  const [heightCm, setHeightCm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Load past measurements and the profile height (used to calculate BMI).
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
          .limit(50),
        supabase
          .from("profiles")
          .select("height_cm")
          .eq("id", userId)
          .maybeSingle(),
      ]);

      if (cancelled) return;

      if (measurementsResult.error) {
        console.error("Measurements load failed:", measurementsResult.error);
        setError(`Could not load your measurements: ${measurementsResult.error.message}`);
      } else {
        setEntries(measurementsResult.data || []);
      }

      if (!profileResult.error && profileResult.data?.height_cm) {
        setHeightCm(Number(profileResult.data.height_cm));
      }

      setLoading(false);
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({ ...previous, [name]: value }));
    setNotice("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setNotice("");

    const problem = validate(form);

    if (problem) {
      setError(problem);
      return;
    }

    setError("");
    setSaving(true);

    const payload = {
      user_id: userId,
      measured_at: new Date(form.measured_at).toISOString(),
      source: "manual",
      note: form.note.trim() === "" ? null : form.note.trim(),
    };

    FIELDS.forEach((field) => {
      payload[field.name] =
        form[field.name] === "" ? null : Number(form[field.name]);
    });

    // Calculate BMI from weight and the profile height when it was left empty.
    let bmiCalculated = false;

    if (payload.bmi === null && payload.weight_kg !== null && heightCm) {
      const bmi = payload.weight_kg / (heightCm / 100) ** 2;
      const rounded = Math.round(bmi * 10) / 10;

      if (rounded >= 10 && rounded <= 80) {
        payload.bmi = rounded;
        bmiCalculated = true;
      }
    }

    const { data, error: saveError } = await supabase
      .from("measurements")
      .insert(payload)
      .select()
      .single();

    setSaving(false);

    if (saveError) {
      console.error("Measurement save failed:", saveError);
      setError(`Could not save the measurement: ${saveError.message}`);
      return;
    }

    setEntries((previous) =>
      [data, ...previous].sort(
        (a, b) => new Date(b.measured_at) - new Date(a.measured_at)
      )
    );

    setForm(emptyForm());
    if (onChange) onChange();
    setNotice(
      bmiCalculated
        ? "Measurement saved. BMI was calculated from your profile height."
        : "Measurement saved."
    );
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this measurement? This cannot be undone.")) {
      return;
    }

    setError("");
    setNotice("");
    setDeletingId(id);

    const { error: deleteError } = await supabase
      .from("measurements")
      .delete()
      .eq("id", id);

    setDeletingId(null);

    if (deleteError) {
      console.error("Measurement delete failed:", deleteError);
      setError(`Could not delete the measurement: ${deleteError.message}`);
      return;
    }

    setEntries((previous) => previous.filter((entry) => entry.id !== id));
    if (onChange) onChange();
  }

  return (
    <section className="section-frame measurements-log" id="measurements">
      <div className="section-heading">
        <div>
          <p className="eyebrow">TRACK YOUR TWIN</p>
          <h2>Log a measurement.</h2>
        </div>

        <p className="section-description">
          Add a reading whenever you have one. Each entry is saved with
          its date and time, so your twin keeps a history instead of
          replacing old values.
        </p>
      </div>

      <form
        className="assessment-form-card measurements-form"
        onSubmit={handleSubmit}
      >
        <div className="assessment-fields">
          <label className="assessment-field field-wide">
            <span>Date and time</span>

            <input
              type="datetime-local"
              name="measured_at"
              value={form.measured_at}
              onChange={handleChange}
              max={nowForInput()}
            />
          </label>

          {FIELDS.map((field) => (
            <label className="assessment-field" key={field.name}>
              <span>{field.label}</span>

              <input
                type="number"
                name={field.name}
                min={field.min}
                max={field.max}
                step="0.1"
                value={form[field.name]}
                onChange={handleChange}
                placeholder={field.hint}
              />
            </label>
          ))}

          <label className="assessment-field field-wide">
            <span>Note (optional)</span>

            <input
              type="text"
              name="note"
              value={form.note}
              onChange={handleChange}
              maxLength={500}
              placeholder="e.g. After morning walk"
            />
          </label>
        </div>

        <p className="measurements-help">
          Fill in only what you measured. Blood pressure needs both
          numbers.
        </p>

        <div className="assessment-actions">
          <button
            type="submit"
            className="primary-button"
            disabled={saving}
          >
            {saving ? (
              <>
                <Loader2 className="spin" size={17} />
                Saving...
              </>
            ) : (
              <>
                <Plus size={17} />
                Add measurement
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="assessment-error" role="alert">
            <AlertCircle size={19} />
            <p>{error}</p>
          </div>
        )}

        {notice && (
          <div className="profile-saved" role="status">
            <CheckCircle2 size={19} />
            <p>{notice}</p>
          </div>
        )}
      </form>

      <div className="measurements-history">
        <h3>Your history</h3>

        {loading ? (
          <p className="state-message">Loading your measurements...</p>
        ) : entries.length === 0 ? (
          <p className="state-message">
            No measurements yet. Add your first one above.
          </p>
        ) : (
          <div className="measure-table-wrap">
            <table className="measure-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Weight</th>
                  <th>BMI</th>
                  <th>BP</th>
                  <th>Heart rate</th>
                  <th>Glucose</th>
                  <th>Cholesterol</th>
                  <th>Note</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>

              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDate(entry.measured_at)}</td>
                    <td>{show(entry.weight_kg)}</td>
                    <td>{show(entry.bmi)}</td>
                    <td>
                      {entry.systolic_bp === null
                        ? "—"
                        : `${Number(entry.systolic_bp)}/${Number(entry.diastolic_bp)}`}
                    </td>
                    <td>{show(entry.heart_rate)}</td>
                    <td>{show(entry.glucose_mg_dl)}</td>
                    <td>{show(entry.total_cholesterol_mg_dl)}</td>
                    <td className="measure-note">{entry.note || "—"}</td>
                    <td>
                      <button
                        type="button"
                        className="measure-delete"
                        onClick={() => handleDelete(entry.id)}
                        disabled={deletingId === entry.id}
                        aria-label="Delete measurement"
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
        )}
      </div>
    </section>
  );
}

export default MeasurementsLog;
