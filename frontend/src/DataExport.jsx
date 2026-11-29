import { useState } from "react";

import { AlertCircle, CheckCircle2, Download, Loader2 } from "lucide-react";

import { supabase } from "./supabaseClient";
import { buildCsv, downloadCsv } from "./csv";
import "./DataExport.css";

const MEASUREMENT_COLUMNS = [
  { key: "measured_at", header: "Measured at" },
  { key: "weight_kg", header: "Weight (kg)" },
  { key: "bmi", header: "BMI" },
  { key: "systolic_bp", header: "Systolic BP (mmHg)" },
  { key: "diastolic_bp", header: "Diastolic BP (mmHg)" },
  { key: "heart_rate", header: "Heart rate (bpm)" },
  { key: "glucose_mg_dl", header: "Glucose (mg/dL)" },
  { key: "total_cholesterol_mg_dl", header: "Total cholesterol (mg/dL)" },
  { key: "source", header: "Source", text: true },
  { key: "note", header: "Note", text: true },
];

const ASSESSMENT_COLUMNS = [
  { key: "created_at", header: "Date" },
  { key: "model_name", header: "Model", text: true },
  { key: "model_version", header: "Model version", text: true },
  { key: "age", header: "Age" },
  { key: "gender", header: "Sex (1 male, 2 female)" },
  { key: "bmi", header: "BMI" },
  { key: "systolic_bp", header: "Systolic BP (mmHg)" },
  { key: "diastolic_bp", header: "Diastolic BP (mmHg)" },
  { key: "total_cholesterol_mg_dl", header: "Total cholesterol (mg/dL)" },
  { key: "model_score", header: "Model score" },
  { key: "threshold", header: "Threshold" },
  { key: "prediction", header: "Positive pattern (1 yes, 0 no)" },
];

function today() {
  return new Date().toISOString().split("T")[0];
}

function DataExport({ userId }) {
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Read every row the user owns, a page at a time.
  async function fetchAll(table, userColumn, orderColumn) {
    const pageSize = 1000;
    const rows = [];
    let from = 0;

    for (;;) {
      const { data, error: loadError } = await supabase
        .from(table)
        .select("*")
        .eq(userColumn, userId)
        .order(orderColumn, { ascending: true })
        .order("id", { ascending: true })
        .range(from, from + pageSize - 1);

      if (loadError) throw loadError;

      rows.push(...data);

      if (data.length < pageSize) break;

      from += pageSize;
    }

    return rows;
  }

  async function exportData({ id, table, orderColumn, columns, filePrefix, label }) {
    setBusy(id);
    setMessage("");
    setError("");

    try {
      const rows = await fetchAll(table, "user_id", orderColumn);

      if (rows.length === 0) {
        setMessage(`You have no ${label} to export yet.`);
        return;
      }

      downloadCsv(`${filePrefix}-${today()}.csv`, buildCsv(columns, rows));

      setMessage(`Downloaded ${rows.length} ${label}.`);
    } catch (exportError) {
      console.error("Export failed:", exportError);
      setError(`Could not export your ${label}: ${exportError.message}`);
    } finally {
      setBusy("");
    }
  }

  // Build the one-page health summary as a PDF.
  async function exportPdf() {
    setBusy("pdf");
    setMessage("");
    setError("");

    try {
      const [profileResult, measurements, assessments] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        fetchAll("measurements", "user_id", "measured_at"),
        supabase
          .from("risk_estimates")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      if (profileResult.error) throw profileResult.error;
      if (assessments.error) throw assessments.error;

      // Load the PDF library only when it is needed.
      const { generateHealthReport } = await import("./pdfReport");

      const doc = generateHealthReport({
        profile: profileResult.data,
        measurements,
        assessments: assessments.data || [],
      });

      doc.save(`swasthyadrishti-health-summary-${today()}.pdf`);

      setMessage("Downloaded your health summary.");
    } catch (exportError) {
      console.error("PDF export failed:", exportError);
      setError(`Could not create your health summary: ${exportError.message}`);
    } finally {
      setBusy("");
    }
  }

  const exports = [
    {
      id: "measurements",
      table: "measurements",
      orderColumn: "measured_at",
      columns: MEASUREMENT_COLUMNS,
      filePrefix: "swasthyadrishti-measurements",
      label: "measurements",
      title: "Measurement history",
      description:
        "Every reading you have logged, with its date, source and note.",
    },
    {
      id: "assessments",
      table: "risk_estimates",
      orderColumn: "created_at",
      columns: ASSESSMENT_COLUMNS,
      filePrefix: "swasthyadrishti-assessments",
      label: "assessments",
      title: "Assessment history",
      description:
        "Every saved assessment, with the values used, the score and the model version.",
    },
  ];

  return (
    <section className="section-frame data-export" id="my-data">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR DATA</p>
          <h2>Download your data.</h2>
        </div>

        <p className="section-description">
          Your data belongs to you. Download it as a spreadsheet file to
          keep, share with a doctor, or analyse yourself.
        </p>
      </div>

      <div className="export-grid">
        {exports.map((item) => (
          <div className="export-card" key={item.id}>
            <h3>{item.title}</h3>
            <p>{item.description}</p>

            <button
              type="button"
              className="secondary-button"
              onClick={() => exportData(item)}
              disabled={busy !== ""}
            >
              {busy === item.id ? (
                <>
                  <Loader2 className="spin" size={16} />
                  Preparing...
                </>
              ) : (
                <>
                  <Download size={16} />
                  Download CSV
                </>
              )}
            </button>
          </div>
        ))}

        <div className="export-card">
          <h3>Health summary</h3>
          <p>
            A printable PDF with your profile, latest readings, health
            checks and recent assessments, ready to share with a doctor.
          </p>

          <button
            type="button"
            className="primary-button"
            onClick={exportPdf}
            disabled={busy !== ""}
          >
            {busy === "pdf" ? (
              <>
                <Loader2 className="spin" size={16} />
                Preparing...
              </>
            ) : (
              <>
                <Download size={16} />
                Download PDF
              </>
            )}
          </button>
        </div>
      </div>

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

      <p className="export-note">
        Files are created in your browser and saved to your device. They
        are not sent anywhere else. They contain personal health
        information, so store and share them carefully.
      </p>
    </section>
  );
}

export default DataExport;
