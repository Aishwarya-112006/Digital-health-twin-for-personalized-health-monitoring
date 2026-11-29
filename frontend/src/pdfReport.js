import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

import { CHECKS, LEVELS } from "./healthRules";

const PLUM = [81, 44, 73];
const PLUM_LIGHT = [243, 235, 241];
const TEXT = [33, 19, 31];
const MUTED = [110, 98, 108];

const MARGIN = 14;

// The built-in PDF fonts cannot draw every character, so swap common
// typographic characters for plain ones and mark anything else with "?".
function safe(value) {
  if (value === null || value === undefined) return "";

  return String(value)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[^\u0009\u000A\u0020-\u007E\u00A0-\u00FF]/g, "?");
}

function formatDate(value) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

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

function fmt(value) {
  return String(Number(Number(value).toFixed(1)));
}

const GENDER_LABELS = {
  male: "Male",
  female: "Female",
  other: "Other",
  prefer_not_to_say: "Prefer not to say",
};

// Readings that contain a value for `key`, oldest first.
function seriesFor(measurements, key) {
  return measurements
    .filter((row) => row[key] !== null && row[key] !== undefined)
    .map((row) => ({ t: new Date(row.measured_at).getTime(), row }))
    .sort((a, b) => a.t - b.t);
}

const READING_ROWS = [
  { label: "Weight", key: "weight_kg", unit: "kg" },
  { label: "BMI", key: "bmi", unit: "" },
  { label: "Blood pressure", key: "systolic_bp", unit: "mmHg", pair: "diastolic_bp" },
  { label: "Heart rate", key: "heart_rate", unit: "bpm" },
  { label: "Glucose", key: "glucose_mg_dl", unit: "mg/dL" },
  { label: "Total cholesterol", key: "total_cholesterol_mg_dl", unit: "mg/dL" },
];

function buildReadingRows(measurements) {
  return READING_ROWS.map((item) => {
    const series = seriesFor(measurements, item.key);

    if (series.length === 0) {
      return [item.label, "No data", "-", "-", "-"];
    }

    const latest = series[series.length - 1].row;
    const previous = series.length > 1 ? series[series.length - 2].row : null;

    const show = (row) =>
      item.pair
        ? `${fmt(row[item.key])}/${fmt(row[item.pair])}`
        : fmt(row[item.key]);

    const unit = item.unit ? ` ${item.unit}` : "";

    let change = "-";

    if (previous) {
      const delta = Number(latest[item.key]) - Number(previous[item.key]);

      if (delta === 0) {
        change = "No change";
      } else {
        const sign = delta > 0 ? "+" : "-";
        change = `${sign}${fmt(Math.abs(delta))}${item.pair ? " (systolic)" : ""}`;
      }
    }

    return [
      item.label,
      `${show(latest)}${unit}`,
      formatDate(latest.measured_at),
      previous ? `${show(previous)}${unit}` : "-",
      change,
    ];
  });
}

function buildCheckRows(measurements) {
  const rows = [];

  CHECKS.forEach((check) => {
    const readings = measurements
      .filter((row) =>
        check.keys.every(
          (key) => row[key] !== null && row[key] !== undefined
        )
      )
      .sort((a, b) => new Date(a.measured_at) - new Date(b.measured_at));

    if (readings.length === 0) return;

    const latest = readings[readings.length - 1];
    const values = {};

    check.keys.forEach((key) => {
      values[key] = Number(latest[key]);
    });

    const outcome = check.evaluate(values);

    rows.push([
      check.label,
      check.format(values),
      outcome.level === "normal"
        ? LEVELS[outcome.level].label
        : `${LEVELS[outcome.level].label}: ${outcome.status}`,
      outcome.explanation,
    ]);
  });

  return rows;
}

function sectionTitle(doc, text, y) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...PLUM);
  doc.text(text, MARGIN, y);

  return y + 3;
}

function ensureSpace(doc, y, needed) {
  const pageHeight = doc.internal.pageSize.getHeight();

  if (y + needed > pageHeight - 20) {
    doc.addPage();
    return 20;
  }

  return y;
}

function tableOptions(startY) {
  return {
    startY,
    margin: { left: MARGIN, right: MARGIN },
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 9,
      cellPadding: 2.5,
      textColor: TEXT,
      lineColor: [220, 210, 218],
      lineWidth: 0.2,
      valign: "top",
    },
    headStyles: {
      fillColor: PLUM,
      textColor: 255,
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: PLUM_LIGHT },
  };
}

// Build the health summary and return the jsPDF document.
//   profile      row from `profiles` (or null)
//   measurements rows from `measurements`
//   assessments  rows from `risk_estimates`, newest first
export function generateHealthReport({
  profile,
  measurements,
  assessments,
  generatedAt = new Date(),
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  // ---- Header band ----
  doc.setFillColor(...PLUM);
  doc.rect(0, 0, pageWidth, 30, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.text("SwasthyaDrishti", MARGIN, 14);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text("Personal health summary", MARGIN, 22);

  doc.setFontSize(9);
  doc.text(`Generated on ${formatDate(generatedAt)}`, pageWidth - MARGIN, 22, {
    align: "right",
  });

  let y = 40;

  // ---- Profile ----
  const age = calculateAge(profile?.date_of_birth);
  const isMinor = age !== null && age < 18;

  y = sectionTitle(doc, "Profile", y);

  const profileRows = [
    ["Name", safe(profile?.full_name) || "Not provided"],
    ["Age", age === null ? "Not provided" : `${age} years`],
    ["Sex", GENDER_LABELS[profile?.gender] || "Not provided"],
    [
      "Height",
      profile?.height_cm ? `${fmt(profile.height_cm)} cm` : "Not provided",
    ],
    ["Medical history", safe(profile?.medical_history) || "Not provided"],
    [
      "Emergency contact",
      profile?.emergency_contact_name || profile?.emergency_contact_phone
        ? safe(
            [profile.emergency_contact_name, profile.emergency_contact_phone]
              .filter(Boolean)
              .join(", ")
          )
        : "Not provided",
    ],
  ];

  autoTable(doc, {
    ...tableOptions(y),
    body: profileRows,
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 40, fillColor: PLUM_LIGHT },
    },
    alternateRowStyles: {},
  });

  y = doc.lastAutoTable.finalY + 10;

  // ---- Latest readings ----
  y = ensureSpace(doc, y, 60);
  y = sectionTitle(doc, "Latest readings", y);

  autoTable(doc, {
    ...tableOptions(y),
    head: [["Measurement", "Latest", "Measured on", "Previous", "Change"]],
    body: buildReadingRows(measurements),
  });

  y = doc.lastAutoTable.finalY + 10;

  // ---- Health checks ----
  y = ensureSpace(doc, y, 50);
  y = sectionTitle(doc, "Health checks against reference ranges", y);

  if (isMinor) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text(
      "Reference ranges are written for adults and are not shown for ages under 18.",
      MARGIN,
      y + 6
    );
    y += 16;
  } else {
    const checkRows = buildCheckRows(measurements);

    if (checkRows.length === 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text("No readings available to check yet.", MARGIN, y + 6);
      y += 16;
    } else {
      autoTable(doc, {
        ...tableOptions(y),
        head: [["Check", "Reading", "Result", "What it means"]],
        body: checkRows,
        columnStyles: {
          0: { cellWidth: 30 },
          1: { cellWidth: 28 },
          2: { cellWidth: 42 },
        },
      });

      y = doc.lastAutoTable.finalY + 10;
    }
  }

  // ---- Recent assessments ----
  y = ensureSpace(doc, y, 50);
  y = sectionTitle(doc, "Recent assessments (experimental model)", y);

  const recent = (assessments || []).slice(0, 5);

  if (recent.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...MUTED);
    doc.text("No saved assessments yet.", MARGIN, y + 6);
    y += 16;
  } else {
    autoTable(doc, {
      ...tableOptions(y),
      head: [["Date", "Model score", "Threshold", "Result", "Model version"]],
      body: recent.map((entry) => [
        formatDate(entry.created_at),
        Number(entry.model_score).toFixed(3),
        String(Number(entry.threshold)),
        entry.prediction === 1 ? "Positive pattern" : "No positive pattern",
        safe(entry.model_version),
      ]),
    });

    y = doc.lastAutoTable.finalY + 4;

    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);

    const note = doc.splitTextToSize(
      "The model score is not the chance of having or developing diabetes. A positive pattern means the values resemble those of survey participants who reported diabetes. It does not predict future diabetes.",
      pageWidth - MARGIN * 2
    );

    doc.text(note, MARGIN, y + 2);
    y += note.length * 4 + 8;
  }

  // ---- Disclaimer ----
  y = ensureSpace(doc, y, 34);

  doc.setFillColor(...PLUM_LIGHT);
  doc.roundedRect(MARGIN, y, pageWidth - MARGIN * 2, 28, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...PLUM);
  doc.text("Important", MARGIN + 4, y + 7);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT);

  const disclaimer = doc.splitTextToSize(
    "This summary was generated from information entered by the user and is provided for educational purposes only. It is not a medical record, a diagnosis or medical advice. Reference ranges are general guidance for adults and may not suit everyone, and a single reading cannot confirm or rule out a condition. Please discuss your results with a qualified healthcare professional.",
    pageWidth - MARGIN * 2 - 8
  );

  doc.text(disclaimer, MARGIN + 4, y + 13);

  // ---- Footer on every page ----
  const pageCount = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);

    doc.setDrawColor(220, 210, 218);
    doc.line(MARGIN, pageHeight - 14, pageWidth - MARGIN, pageHeight - 14);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      "SwasthyaDrishti - academic Digital Health Twin prototype",
      MARGIN,
      pageHeight - 9
    );
    doc.text(`Page ${page} of ${pageCount}`, pageWidth - MARGIN, pageHeight - 9, {
      align: "right",
    });
  }

  return doc;
}
