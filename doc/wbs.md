# Work Breakdown Structure (WBS)

**Project:** SwasthyaDrishti: Digital Health Twin for Personalized Health Monitoring
**Type:** Academic prototype
**Stack:** React + Vite (Vercel), FastAPI (Render), Supabase (Auth, PostgreSQL), scikit-learn
**Last updated:** 30 November 2026

---

## 1. Current Progress

| Work Area | Status | Notes |
|---|---|---|
| Project planning and documentation | In Progress | README, deck and system design need a final refresh (see 9) |
| Data collection and preprocessing (NHANES) | Completed | Raw .xpt files merged and cleaned; reports generated |
| Backend development (FastAPI) | Completed | Hardened: lazy model loading, cached data, health and model-info routes, safe errors |
| ML model (diabetes risk) | Completed (prototype) | RandomForest on NHANES; known limitations listed in section 8 |
| Frontend development (React) | Completed | Dashboard, forms, history, export, privacy, admin |
| Authentication and profiles | Completed | Supabase login and sign-up; profile form. Password reset not built |
| Digital twin (per-user history) | Completed | Timestamped measurements stored per user with row-level security |
| Trend analysis | Completed | Latest values, change since previous reading, trend chart |
| Alert / rule engine | Completed (basic) | Reference-range checks with explanations. Alert history not built |
| Prediction history | Completed | Each assessment saved with inputs, score, threshold and model version |
| Data export and reports | Completed | CSV export and PDF health summary |
| Privacy and security | Completed (basic) | Consent record, delete-my-health-data, row-level security |
| Admin overview | Completed | Admin-only counts, API status and model versions |
| Deployment | Completed | Vercel frontend, Render backend, CORS pattern for Vercel URLs |
| Navbar layout polish | In Progress | CSS fix on branch `fix/navbar-layout` |
| Testing and validation | In Progress | Manual and database-level checks done; automated tests not written |
| Final report and presentation | Not Started | Next major deliverable |

---

## 2. Work Breakdown

### 2.1 Project Planning
- 2.1.1 Define scope and 12-module plan: Completed
- 2.1.2 Project plan and system design documents: Completed
- 2.1.3 Descope modules 9, 10 and 11 because of time: Completed

### 2.2 Data Preparation
- 2.2.1 Collect NHANES raw files: Completed
- 2.2.2 Merge and clean data, produce missing-value report: Completed
- 2.2.3 Build diabetes ML dataset and feature audit: Completed

### 2.3 Backend (FastAPI)
- 2.3.1 Participant list and detail endpoints: Completed
- 2.3.2 `/api/health` endpoint: Completed
- 2.3.3 Diabetes prediction endpoint with input validation: Completed
- 2.3.4 Model name and version reporting, `/api/model/info`: Completed
- 2.3.5 Error handling without leaking server details: Completed
- 2.3.6 Token verification of Supabase logins on the API: Not Started (future work)

### 2.4 Machine Learning
- 2.4.1 Train RandomForest with train/validation/test split: Completed
- 2.4.2 Choose classification threshold: Completed
- 2.4.3 Serve the model with lazy loading: Completed
- 2.4.4 Retrain on adults only: Not Started (future work)
- 2.4.5 Fix `evaluate_threshhold.py` split mismatch: Not Started (future work)
- 2.4.6 Calibration and explainability (e.g. SHAP): Not Started (future work)

### 2.5 Database (Supabase)
- 2.5.1 Migration 001: profiles and measurements with row-level security: Completed
- 2.5.2 Migration 002: fix profile update policy: Completed
- 2.5.3 Migration 003: risk_estimates (assessment history): Completed
- 2.5.4 Migration 004: consent fields and delete-my-data: Completed
- 2.5.5 Migration 005: admin overview function: Completed

### 2.6 Frontend (React)
- 2.6.1 Login and sign-up with friendlier errors: Completed
- 2.6.2 My profile form: Completed
- 2.6.3 Measurement log with history and BMI auto-calculation: Completed
- 2.6.4 Twin dashboard with latest values and trend chart: Completed
- 2.6.5 Health checks with reference ranges and "why this result": Completed
- 2.6.6 Personal assessment prefilled from saved data: Completed
- 2.6.7 Past assessments with delete: Completed
- 2.6.8 CSV export and PDF health summary: Completed
- 2.6.9 Consent screen and privacy controls: Completed
- 2.6.10 Admin system overview: Completed
- 2.6.11 Navbar layout fix: In Progress
- 2.6.12 Nav links for newer sections: Not Started

### 2.7 Deployment and Operations
- 2.7.1 Deploy backend on Render: Completed
- 2.7.2 Deploy frontend on Vercel with environment variables: Completed
- 2.7.3 CORS rule for Vercel deployment URLs: Completed
- 2.7.4 Keep-alive for the free Render tier: Not Started

### 2.8 Testing
- 2.8.1 Manual feature testing after each step: Completed
- 2.8.2 Database security tests (cross-user access, role changes): Completed
- 2.8.3 Automated API and frontend tests: Not Started

### 2.9 Documentation and Delivery
- 2.9.1 README refresh (endpoints, env variables, setup): Not Started
- 2.9.2 Update presentation deck to match what shipped: Not Started
- 2.9.3 Final project report: Not Started
- 2.9.4 Demo preparation: Not Started

---

## 3. Module Status (12-Module Plan)

| # | Module | Status |
|---|---|---|
| 1 | Authentication and profile | Done (password reset and roles beyond admin open) |
| 2 | Digital twin | Done |
| 3 | Data collection | Manual entry done; report upload and wearables not built |
| 4 | Dashboard | Done |
| 5 | Trend analysis | Done |
| 6 | ML risk assessment | Done, with saved history |
| 7 | Alert engine | Basic rule checks done; alert history not built |
| 8 | Insights | Reference-range explanations done |
| 9 | Medical reports | Descoped |
| 10 | Reminders | Descoped |
| 11 | Doctor portal | Descoped |
| 12 | Reports, security and admin | CSV, PDF, consent, data deletion and admin overview done |

---

## 4. Deliverables

| Deliverable | Status |
|---|---|
| Live frontend (Vercel) | Delivered |
| Live backend API (Render) | Delivered |
| Source code repository (GitHub) | Delivered |
| SQL migrations 001 to 005 | Delivered |
| Final report | Pending |
| Presentation deck | Pending update |

---

## 5. Milestones

| Milestone | Status |
|---|---|
| M1: NHANES data prepared | Completed |
| M2: Backend and baseline model deployed | Completed |
| M3: User accounts and per-user database | Completed |
| M4: Digital twin features (log, dashboard, checks) | Completed |
| M5: Assessment history and export | Completed |
| M6: Privacy, consent and admin overview | Completed |
| M7: Final report and demo | Pending |

---

## 6. Dependencies

- The twin features depend on the Supabase tables from migrations 001 to 005.
- Assessment history depends on the backend reporting the model version.
- The admin overview depends on a user's role being set to `admin` in the database.
- The live site depends on the `VITE_*` environment variables set in Vercel.

---

## 7. Risks and Mitigation

| Risk | Mitigation |
|---|---|
| Render free tier sleeps, so the first request is slow | Allow about a minute on first load; keep-alive ping as future work |
| Vercel generates a new URL per deployment | CORS pattern covers the team's project URLs |
| Supabase free project can pause when idle | Restore the project from the dashboard before demos |
| Time left is limited | Modules 9, 10 and 11 descoped; focus on final report |

---

## 8. Known Limitations (for the report)

- The model score is uncalibrated and is not a probability of disease. The model predicts self-reported diabetes from six inputs.
- Training data includes children, while the API accepts adults only.
- `evaluate_threshhold.py` uses a different split from training, so only the test results printed by `train_model.py` are trustworthy.
- The backend does not verify Supabase tokens, so anyone can call the prediction API directly.
- Glucose ranges assume fasting readings, but the app does not record fasting status.
- BMI uses the general WHO cut-offs, not South Asian cut-offs.
- Deleting the login account itself needs a server-side admin key and is not included.
- The PDF font cannot draw non-Latin text.
- NHANES is cross-sectional, so the twin's history comes only from user-entered readings.
- Research prototype only. Not medical advice.

---

## 9. Remaining Tasks (priority order)

1. Merge the navbar fix, and add nav links for the newer sections.
2. Refresh README, deck and this WBS after final merges.
3. Write the final report.
4. Prepare the demo.
5. If time allows: retrain on adults only, token verification on the API, automated tests.