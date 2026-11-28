// Rule-based health checks for adult readings.
//
// These compare a reading with widely used general reference ranges. They
// are educational observations, not diagnoses, and a single reading can
// never confirm a condition.
//
// Sources:
//   Blood pressure  2025 AHA/ACC guideline (categories unchanged from 2017)
//   BMI             WHO adult classification
//   Cholesterol     NCEP ATP III total cholesterol categories
//   Glucose         ADA fasting glucose categories
//   Heart rate      usual adult resting range of 60-100 beats per minute

export const LEVELS = {
  normal: { label: "Within usual range", order: 3 },
  notice: { label: "Worth watching", order: 2 },
  attention: { label: "Discuss with a clinician", order: 1 },
  urgent: { label: "Seek care promptly", order: 0 },
};

function result(level, status, explanation, rule) {
  return { level, status, explanation, rule };
}

function evaluateBloodPressure({ systolic_bp: sys, diastolic_bp: dia }) {
  const rule =
    "2025 AHA/ACC categories: normal below 120/80, elevated 120-129 and below 80, stage 1 130-139 or 80-89, stage 2 140/90 or higher. If the two numbers fall in different categories, the higher one applies.";

  if (sys >= 180 || dia >= 120) {
    return result(
      "urgent",
      "Very high reading",
      "This reading is at or above 180/120 mmHg. Rest for a few minutes and measure again. If it stays this high, contact a doctor promptly. If you also have chest pain, shortness of breath, weakness, vision or speech changes, or a severe headache, get emergency care right away.",
      rule
    );
  }

  if (sys >= 140 || dia >= 90) {
    return result(
      "attention",
      "In the stage 2 range",
      "This reading falls in the range guidelines call stage 2 high blood pressure. One reading cannot diagnose it. Measure again while resting, on different days, and discuss the results with a doctor.",
      rule
    );
  }

  if (sys >= 130 || dia >= 80) {
    return result(
      "notice",
      "In the stage 1 range",
      "This reading falls in the range guidelines call stage 1 high blood pressure. A single reading is not a diagnosis. Keep measuring regularly and share the pattern with a doctor.",
      rule
    );
  }

  if (sys >= 120) {
    return result(
      "notice",
      "Elevated",
      "The top number is slightly above the ideal range. Lifestyle habits such as regular activity, less salt and a healthy weight can help. Keep monitoring it.",
      rule
    );
  }

  if (sys < 90 || dia < 60) {
    return result(
      "notice",
      "Below the usual range",
      "This reading is lower than the usual range. Many people have low readings without any problem. If you feel dizzy, faint or unusually tired, talk to a doctor.",
      rule
    );
  }

  return result(
    "normal",
    "Within the usual range",
    "This reading is below 120/80 mmHg, the range guidelines describe as normal. Keep checking it from time to time.",
    rule
  );
}

function evaluateBmi({ bmi }) {
  const rule =
    "WHO adult classification: below 18.5 underweight, 18.5-24.9 usual range, 25-29.9 overweight, 30 or above obesity. Some guidelines use lower cut-offs for South Asian adults (23 and 27.5).";

  if (bmi < 18.5) {
    return result(
      "notice",
      "Below the usual range",
      "Your BMI is below the usual adult range. BMI is only a screening measure. If you have lost weight without trying, or are worried about nutrition, talk to a doctor.",
      rule
    );
  }

  if (bmi < 25) {
    return result(
      "normal",
      "Within the usual range",
      "Your BMI is in the usual adult range. BMI does not measure body fat directly, so it is one signal among several.",
      rule
    );
  }

  if (bmi < 30) {
    return result(
      "notice",
      "Above the usual range",
      "Your BMI is in the overweight range. BMI does not separate muscle from fat, so it is only a rough guide. Activity and nutrition habits matter more than the number alone.",
      rule
    );
  }

  return result(
    "attention",
    "In the obesity range",
    "Your BMI is in the obesity range, which is linked to higher metabolic and heart health risks. BMI alone cannot describe your health. It is worth discussing with a doctor.",
    rule
  );
}

function evaluateHeartRate({ heart_rate: rate }) {
  const rule =
    "Usual adult resting heart rate: 60-100 beats per minute. Applies to readings taken at rest.";

  if (rate < 60) {
    return result(
      "notice",
      "Below the usual resting range",
      "Resting heart rates below 60 are common in very active people. If you feel dizzy, faint or short of breath, talk to a doctor.",
      rule
    );
  }

  if (rate > 100) {
    return result(
      "notice",
      "Above the usual resting range",
      "A heart rate above 100 can be normal after activity, caffeine, stress or illness. If it stays high at rest, or comes with chest pain or breathlessness, talk to a doctor.",
      rule
    );
  }

  return result(
    "normal",
    "Within the usual range",
    "This heart rate is within the usual resting range for adults.",
    rule
  );
}

function evaluateGlucose({ glucose_mg_dl: glucose }) {
  const rule =
    "ADA fasting glucose categories: below 70 low, 70-99 usual, 100-125 prediabetes range, 126 or above diabetes range. These apply only to fasting readings (no food for at least 8 hours). Readings after eating are normally higher.";

  if (glucose < 70) {
    return result(
      "attention",
      "Low reading",
      "A glucose level below 70 mg/dL is considered low. If you feel shaky, sweaty, confused or very hungry, follow your doctor's advice, and seek help if symptoms are severe.",
      rule
    );
  }

  if (glucose < 100) {
    return result(
      "normal",
      "Within the usual fasting range",
      "If this was a fasting reading, it is within the usual range.",
      rule
    );
  }

  if (glucose < 126) {
    return result(
      "notice",
      "Above the usual fasting range",
      "If this was a fasting reading, it falls in the range called prediabetes. If you ate recently, a value like this can be normal. A fasting test or an HbA1c test gives a clearer picture.",
      rule
    );
  }

  return result(
    "attention",
    "In the diabetes range if fasting",
    "If this was a fasting reading, it is in the range used for diagnosing diabetes. One reading cannot diagnose it, and a recent meal also raises glucose. Please ask a doctor about a confirmatory test.",
    rule
  );
}

function evaluateCholesterol({ total_cholesterol_mg_dl: cholesterol }) {
  const rule =
    "NCEP ATP III total cholesterol: below 200 desirable, 200-239 borderline high, 240 or above high.";

  if (cholesterol < 200) {
    return result(
      "normal",
      "Desirable range",
      "Your total cholesterol is below 200 mg/dL. A full lipid profile (LDL, HDL, triglycerides) gives more detail.",
      rule
    );
  }

  if (cholesterol < 240) {
    return result(
      "notice",
      "Borderline high",
      "Your total cholesterol is in the borderline-high range. A full lipid profile can show which part is raised.",
      rule
    );
  }

  return result(
    "attention",
    "High range",
    "Your total cholesterol is in the high range. Ask a doctor about a full lipid profile and what it means for you.",
    rule
  );
}

// Each check says which stored fields it needs, how to evaluate them, and
// how to compare the latest reading with the person's own recent average.
export const CHECKS = [
  {
    id: "bp",
    label: "Blood pressure",
    keys: ["systolic_bp", "diastolic_bp"],
    evaluate: evaluateBloodPressure,
    format: (v) => `${v.systolic_bp}/${v.diastolic_bp} mmHg`,
    baselineKey: "systolic_bp",
    baselinePercent: 10,
  },
  {
    id: "bmi",
    label: "BMI",
    keys: ["bmi"],
    evaluate: evaluateBmi,
    format: (v) => `${v.bmi}`,
    baselineKey: "bmi",
    baselinePercent: 5,
  },
  {
    id: "hr",
    label: "Heart rate",
    keys: ["heart_rate"],
    evaluate: evaluateHeartRate,
    format: (v) => `${v.heart_rate} bpm`,
    baselineKey: "heart_rate",
    baselinePercent: 15,
  },
  {
    id: "glucose",
    label: "Glucose",
    keys: ["glucose_mg_dl"],
    evaluate: evaluateGlucose,
    format: (v) => `${v.glucose_mg_dl} mg/dL`,
    baselineKey: "glucose_mg_dl",
    baselinePercent: 20,
  },
  {
    id: "chol",
    label: "Total cholesterol",
    keys: ["total_cholesterol_mg_dl"],
    evaluate: evaluateCholesterol,
    format: (v) => `${v.total_cholesterol_mg_dl} mg/dL`,
    baselineKey: "total_cholesterol_mg_dl",
    baselinePercent: 10,
  },
];

// Compare the newest value with the average of up to five earlier ones.
// Returns null unless there are at least four readings and the difference
// reaches the given percentage.
export function baselineChange(values, thresholdPercent) {
  if (values.length < 4) return null;

  const latest = values[values.length - 1];
  const earlier = values.slice(-6, -1);
  const mean = earlier.reduce((sum, value) => sum + value, 0) / earlier.length;

  if (mean === 0) return null;

  const percent = ((latest - mean) / mean) * 100;

  if (Math.abs(percent) < thresholdPercent) return null;

  return { mean, percent };
}
