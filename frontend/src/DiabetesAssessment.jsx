import { useState } from "react";

import { supabase } from "./supabaseClient";

import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Loader2,
  HeartPulse,
  RotateCcw,
  ShieldCheck,
  UserRound,
  Scale,
  Droplets,
  FlaskConical,
  TrendingUp,
  Info,
  Database,
} from "lucide-react";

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

function shortDate(value) {
  return new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
}

function DiabetesAssessment({ apiBase, userId, onSaved }) {
  const initialForm = {
    age: "",
    gender: "",
    bmi: "",
    systolic_bp: "",
    diastolic_bp: "",
    cholesterol: "",
  };

  const [formData, setFormData] = useState(initialForm);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [prefilling, setPrefilling] = useState(false);
  const [prefillMessage, setPrefillMessage] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  // Fill the form from the signed-in user's saved profile and latest readings.
  async function handleUseMyData() {
    if (!userId) return;

    setPrefilling(true);
    setPrefillMessage("");
    setError("");

    const [profileResult, measurementsResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("date_of_birth, gender")
        .eq("id", userId)
        .maybeSingle(),
      supabase
        .from("measurements")
        .select(
          "measured_at, bmi, systolic_bp, diastolic_bp, total_cholesterol_mg_dl"
        )
        .eq("user_id", userId)
        .order("measured_at", { ascending: false })
        .limit(100),
    ]);

    setPrefilling(false);

    if (profileResult.error || measurementsResult.error) {
      console.error(
        "Prefill failed:",
        profileResult.error || measurementsResult.error
      );
      setPrefillMessage("Could not load your saved data. Please try again.");
      return;
    }

    const profile = profileResult.data;
    const rows = measurementsResult.data || [];

    const next = {};
    const filled = [];
    const missing = [];

    const age = calculateAge(profile?.date_of_birth);

    if (age !== null && age >= 18) {
      next.age = String(age);
      filled.push("age");
    } else if (age !== null) {
      setPrefillMessage(
        "This assessment is for adults aged 18 and over, so your profile age was not used."
      );
      return;
    } else {
      missing.push("age (add your date of birth in My profile)");
    }

    if (profile?.gender === "male") {
      next.gender = "1";
      filled.push("sex");
    } else if (profile?.gender === "female") {
      next.gender = "2";
      filled.push("sex");
    } else {
      missing.push("sex (the model uses male or female)");
    }

    const bmiRow = rows.find((row) => row.bmi !== null);
    const bpRow = rows.find(
      (row) => row.systolic_bp !== null && row.diastolic_bp !== null
    );
    const cholesterolRow = rows.find(
      (row) => row.total_cholesterol_mg_dl !== null
    );

    if (bmiRow) {
      next.bmi = String(Number(bmiRow.bmi));
      filled.push(`BMI (${shortDate(bmiRow.measured_at)})`);
    } else {
      missing.push("BMI");
    }

    if (bpRow) {
      next.systolic_bp = String(Number(bpRow.systolic_bp));
      next.diastolic_bp = String(Number(bpRow.diastolic_bp));
      filled.push(`blood pressure (${shortDate(bpRow.measured_at)})`);
    } else {
      missing.push("blood pressure");
    }

    if (cholesterolRow) {
      next.cholesterol = String(Number(cholesterolRow.total_cholesterol_mg_dl));
      filled.push(`cholesterol (${shortDate(cholesterolRow.measured_at)})`);
    } else {
      missing.push("total cholesterol");
    }

    setFormData((previous) => ({ ...previous, ...next }));
    setResult(null);

    setPrefillMessage(
      (filled.length > 0 ? `Filled from your saved data: ${filled.join(", ")}.` : "Nothing to fill yet.") +
        (missing.length > 0
          ? ` Still needed: ${missing.join(", ")}. Add these in My profile or the measurement log, or type them below.`
          : "")
    );
  }

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setResult(null);
    setSaveMessage("");
    setLoading(true);

    const inputs = {
      age: Number(formData.age),
      gender: Number(formData.gender),
      bmi: Number(formData.bmi),
      systolic_bp: Number(formData.systolic_bp),
      diastolic_bp: Number(formData.diastolic_bp),
      cholesterol: Number(formData.cholesterol),
    };

    try {
      const response = await fetch(
        `${apiBase}/api/predict/diabetes`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(inputs),
        }
      );

      const responseData = await response.json();

      if (!response.ok) {
        const detail = responseData.detail;

        throw new Error(
          Array.isArray(detail)
            ? detail.map((item) => item.msg).join(", ")
            : detail || "Unable to complete assessment."
        );
      }

      // The backend wraps the actual result inside responseData.data.
      setResult(responseData.data);

      // Keep a record of this result in the user's history.
      saveEstimate(inputs, responseData.data);
    } catch (err) {
      setError(
        err.message || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function saveEstimate(inputs, data) {
    if (!userId) return;

    const { error: saveError } = await supabase
      .from("risk_estimates")
      .insert({
        user_id: userId,
        model_name: data.model_name || "unknown",
        model_version: data.model_version || "unknown",
        age: inputs.age,
        gender: inputs.gender,
        bmi: inputs.bmi,
        systolic_bp: inputs.systolic_bp,
        diastolic_bp: inputs.diastolic_bp,
        total_cholesterol_mg_dl: inputs.cholesterol,
        model_score: data.model_score,
        threshold: data.threshold,
        prediction: data.prediction,
      });

    if (saveError) {
      console.error("Saving the assessment failed:", saveError);
      setSaveMessage(
        `This result could not be saved to your history: ${saveError.message}`
      );
      return;
    }

    setSaveMessage("This result was saved to your assessment history.");

    if (onSaved) onSaved();
  }

  function handleReset() {
    setFormData(initialForm);
    setPrefillMessage("");
    setSaveMessage("");
    setResult(null);
    setError("");
  }

  const measurements = [
    {
      label: "Age",
      value: `${formData.age} years`,
    },
    {
      label: "Sex",
      value: formData.gender === "1" ? "Male" : "Female",
    },
    {
      label: "BMI",
      value: `${formData.bmi} kg/m²`,
    },
    {
      label: "Systolic BP",
      value: `${formData.systolic_bp} mmHg`,
    },
    {
      label: "Diastolic BP",
      value: `${formData.diastolic_bp} mmHg`,
    },
    {
      label: "Total cholesterol",
      value: `${formData.cholesterol} mg/dL`,
    },
  ];

  // Select an appropriate icon for each health measurement.
  function getInsightIcon(parameter) {
    if (parameter === "BMI") return <Scale size={21} />;
    if (parameter === "Blood Pressure") return <HeartPulse size={21} />;
    if (parameter === "Total Cholesterol") return <Droplets size={21} />;

    return <Activity size={21} />;
  }

  // Use the attention level returned by the backend.
  function getAttentionLabel(attention) {
    if (attention === "high") return "Needs attention";
    if (attention === "moderate") return "Worth monitoring";

    return "Within usual range";
  }

  return (
    <section className="assessment-section" id="assessment">

      {/* Assessment introduction */}
      <div className="assessment-header">
        <div>
          <p className="eyebrow">PERSONALIZED HEALTH MONITORING</p>
          <h2>Personal Health Assessment</h2>
          <p className="assessment-intro">
            Explore your health measurements through simple health
            explanations and an experimental machine-learning assessment.
          </p>
        </div>

        <div className="assessment-header-icon">
          <HeartPulse size={30} />
        </div>
      </div>

      {/* Assessment form */}
      <div className="assessment-layout">
        <div className="assessment-form-card">

          <div className="assessment-card-heading">
            <div className="assessment-heading-icon">
              <Activity size={20} />
            </div>

            <div>
              <h3>Health measurements</h3>
              <p>Enter your measurements in the fields below.</p>
            </div>
          </div>

          {userId && (
            <div className="assessment-prefill">
              <button
                type="button"
                className="secondary-button"
                onClick={handleUseMyData}
                disabled={prefilling || loading}
              >
                {prefilling ? (
                  <>
                    <Loader2 className="spin" size={16} />
                    Loading...
                  </>
                ) : (
                  <>
                    <Database size={16} />
                    Use my saved data
                  </>
                )}
              </button>

              {prefillMessage && (
                <p className="state-message" role="status">
                  {prefillMessage}
                </p>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="assessment-fields">

              <label className="assessment-field">
                <span>
                  <UserRound size={16} />
                  Age (years)
                </span>

                <input
                  type="number"
                  name="age"
                  min="18"
                  max="120"
                  value={formData.age}
                  onChange={handleChange}
                  placeholder="e.g. 45"
                  required
                />
              </label>

              <label className="assessment-field">
                <span>
                  <UserRound size={16} />
                  Sex
                </span>

                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select sex</option>
                  <option value="1">Male</option>
                  <option value="2">Female</option>
                </select>
              </label>

              <label className="assessment-field">
                <span>
                  <Scale size={16} />
                  BMI (kg/m²)
                </span>

                <input
                  type="number"
                  name="bmi"
                  min="10"
                  max="80"
                  step="0.1"
                  value={formData.bmi}
                  onChange={handleChange}
                  placeholder="e.g. 29.5"
                  required
                />
              </label>

              <label className="assessment-field">
                <span>
                  <Activity size={16} />
                  Systolic BP (mmHg)
                </span>

                <input
                  type="number"
                  name="systolic_bp"
                  min="50"
                  max="300"
                  step="0.1"
                  value={formData.systolic_bp}
                  onChange={handleChange}
                  placeholder="e.g. 135"
                  required
                />
              </label>

              <label className="assessment-field">
                <span>
                  <Activity size={16} />
                  Diastolic BP (mmHg)
                </span>

                <input
                  type="number"
                  name="diastolic_bp"
                  min="20"
                  max="200"
                  step="0.1"
                  value={formData.diastolic_bp}
                  onChange={handleChange}
                  placeholder="e.g. 85"
                  required
                />
              </label>

              <label className="assessment-field">
                <span>
                  <Droplets size={16} />
                  Total cholesterol (mg/dL)
                </span>

                <input
                  type="number"
                  name="cholesterol"
                  min="50"
                  max="600"
                  step="0.1"
                  value={formData.cholesterol}
                  onChange={handleChange}
                  placeholder="e.g. 220"
                  required
                />
              </label>

            </div>

            <div className="assessment-actions">
              <button
                type="submit"
                className="primary-button"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader2 className="spin" size={17} />
                    Processing...
                  </>
                ) : (
                  <>
                    <Activity size={17} />
                    Generate Assessment
                  </>
                )}
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={handleReset}
                disabled={loading}
              >
                <RotateCcw size={16} />
                Reset
              </button>
            </div>
          </form>

          {error && (
            <div className="assessment-error">
              <AlertCircle size={19} />
              <p>{error}</p>
            </div>
          )}

          {saveMessage && (
            <p className="state-message" role="status">
              {saveMessage}
            </p>
          )}
        </div>

        {/* Supporting information */}
        <aside className="assessment-side-card">
          <div className="assessment-side-icon">
            <ShieldCheck size={24} />
          </div>

          <p className="eyebrow">HOW IT WORKS</p>
          <h3>From measurements to health insights</h3>

          <p>
            Your submitted measurements are sent to the FastAPI backend.
            The system generates educational explanations of selected
            health indicators and runs an experimental ML model.
          </p>

          <div className="assessment-process">
            <div>
              <span>01</span>
              <p>Enter health measurements</p>
            </div>

            <div>
              <span>02</span>
              <p>Analyze submitted measurements</p>
            </div>

            <div>
              <span>03</span>
              <p>Explore health insights and model output</p>
            </div>
          </div>

          <div className="assessment-side-note">
            <FlaskConical size={17} />
            <span>Experimental research prototype</span>
          </div>
        </aside>
      </div>

      {/* Assessment result */}
      {result && (
        <div className="assessment-result">

          {/* Health insights section */}
          <div className="health-insights-section">

            <div className="health-insights-heading">
              <div className="result-icon">
                <HeartPulse size={24} />
              </div>

              <div>
                <p className="eyebrow">YOUR HEALTH REPORT</p>
                <h3>Personal Health Insights</h3>
                <p>
                  Understand what your submitted measurements may indicate.
                </p>
              </div>
            </div>

            <div className="health-insights-grid">
              {(result.health_insights || []).map((insight) => (
                <div
                  className={`health-insight-card attention-${insight.attention}`}
                  key={insight.parameter}
                >
                  <div className="health-insight-top">
                    <div className="health-insight-icon">
                      {getInsightIcon(insight.parameter)}
                    </div>

                    <span className={`attention-badge attention-${insight.attention}`}>
                      {getAttentionLabel(insight.attention)}
                    </span>
                  </div>

                  <h4>{insight.parameter}</h4>

                  <strong className="health-insight-value">
                    {insight.value}
                  </strong>

                  <p className="health-insight-status">
                    {insight.status}
                  </p>

                  <p className="health-insight-explanation">
                    {insight.explanation}
                  </p>
                </div>
              ))}
            </div>

            {/* Areas to pay attention to */}
            <div className="health-attention-summary">
              <div className="attention-summary-heading">
                <TrendingUp size={20} />
                <h4>Areas to pay attention to</h4>
              </div>

              {result.health_insights?.some(
                (item) => item.attention === "moderate" || item.attention === "high"
              ) ? (
                <>
                  <p>
                    Some of your submitted measurements are outside
                    commonly used desirable ranges. Consider monitoring
                    these measurements and discussing them with a
                    qualified healthcare professional.
                  </p>

                  <ul>
                    {result.health_insights
                      .filter(
                        (item) =>
                          item.attention === "moderate" ||
                          item.attention === "high"
                      )
                      .map((item) => (
                        <li key={item.parameter}>
                          <strong>{item.parameter}:</strong>{" "}
                          {item.status}
                        </li>
                      ))}
                  </ul>
                </>
              ) : (
                <p>
                  The submitted measurements fall within the reference
                  categories used by this prototype. This does not
                  guarantee that all aspects of your health are normal.
                </p>
              )}
            </div>

            <div className="health-insights-note">
              <Info size={18} />
              <p>
                These observations are based on general adult reference
                categories. They are educational explanations, not a
                diagnosis or a complete evaluation of your health.
              </p>
            </div>
          </div>

          {/* ML model result */}
          <div className="ml-result-section">

            <div className="result-top">
              <div className="result-icon">
                <CheckCircle2 size={24} />
              </div>

              <div>
                <p className="eyebrow">MACHINE LEARNING OUTPUT</p>
                <h3>Experimental Model Assessment</h3>
              </div>
            </div>

            <div className="result-classification">
              <span>Experimental model classification</span>

              <h2>
                {result.prediction === 1
                  ? "Positive pattern identified"
                  : "No positive pattern identified"}
              </h2>

              <p>{result.message}</p>
            </div>

            <div className="result-stats">
              <div className="result-stat">
                <span>Model score</span>
                <strong>
                  {Number(result.model_score).toFixed(3)}
                </strong>
                <small>Uncalibrated model output</small>
              </div>

              <div className="result-stat">
                <span>Classification threshold</span>
                <strong>
                  {Number(result.threshold).toFixed(2)}
                </strong>
                <small>Configured model threshold</small>
              </div>
            </div>

            <div className="submitted-measurements">
              <h4>Submitted measurements</h4>

              <div className="submitted-grid">
                {measurements.map((item) => (
                  <div key={item.label}>
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="result-disclaimer">
              <AlertCircle size={19} />
              <p>
                {result.disclaimer} This experimental output should
                not be used to make medical decisions.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Permanent research disclaimer */}
      <div className="assessment-research-note">
        <ShieldCheck size={20} />

        <p>
          <strong>Research prototype only.</strong> This model was
          trained using NHANES survey data. Its score is not a
          calibrated personal disease probability, does not predict
          future disease onset, and is not a medical diagnosis.
          Consult a qualified healthcare professional about health
          concerns.
        </p>
      </div>
    </section>
  );
}

export default DiabetesAssessment;