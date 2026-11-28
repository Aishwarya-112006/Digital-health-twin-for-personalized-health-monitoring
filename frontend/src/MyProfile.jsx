import { useEffect, useState } from "react";

import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Save,
  ShieldCheck,
} from "lucide-react";

import { supabase } from "./supabaseClient";
import "./MyProfile.css";

const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
];

const EMPTY_FORM = {
  full_name: "",
  date_of_birth: "",
  gender: "",
  height_cm: "",
  medical_history: "",
  emergency_contact_name: "",
  emergency_contact_phone: "",
};

const PHONE_PATTERN = /^[0-9+\-()\s]{0,20}$/;

// Convert a database row into form values (all strings).
function toForm(row) {
  if (!row) return EMPTY_FORM;

  return {
    full_name: row.full_name ?? "",
    date_of_birth: row.date_of_birth ?? "",
    gender: row.gender ?? "",
    height_cm:
      row.height_cm === null || row.height_cm === undefined
        ? ""
        : String(row.height_cm),
    medical_history: row.medical_history ?? "",
    emergency_contact_name: row.emergency_contact_name ?? "",
    emergency_contact_phone: row.emergency_contact_phone ?? "",
  };
}

function emptyToNull(value) {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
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

// Returns an error message, or an empty string when the form is valid.
function validate(form) {
  if (form.full_name.trim().length > 100) {
    return "Name must be 100 characters or fewer.";
  }

  if (form.date_of_birth) {
    const age = calculateAge(form.date_of_birth);

    if (age === null || age < 0) {
      return "Date of birth cannot be in the future.";
    }

    if (age > 120) {
      return "Please check the date of birth.";
    }
  }

  if (form.height_cm !== "") {
    const height = Number(form.height_cm);

    if (Number.isNaN(height) || height < 50 || height > 250) {
      return "Height must be between 50 and 250 cm.";
    }
  }

  if (!PHONE_PATTERN.test(form.emergency_contact_phone)) {
    return "Phone number can only contain digits, spaces, + - ( ) and be at most 20 characters.";
  }

  if (form.medical_history.length > 1000) {
    return "Medical history must be 1000 characters or fewer.";
  }

  return "";
}

function MyProfile({ userId, email }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  // Load the signed-in user's profile.
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      setLoading(true);
      setError("");

      const { data, error: loadError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (cancelled) return;

      if (loadError) {
        setError("Could not load your profile. Please try again.");
      } else {
        setForm(toForm(data));
      }

      setLoading(false);
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({ ...previous, [name]: value }));
    setSaved(false);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setSaved(false);

    const problem = validate(form);

    if (problem) {
      setError(problem);
      return;
    }

    setError("");
    setSaving(true);

    const { data, error: saveError } = await supabase
      .from("profiles")
      .upsert(
        {
          id: userId,
          full_name: emptyToNull(form.full_name),
          date_of_birth: form.date_of_birth || null,
          gender: form.gender || null,
          height_cm: form.height_cm === "" ? null : Number(form.height_cm),
          medical_history: emptyToNull(form.medical_history),
          emergency_contact_name: emptyToNull(form.emergency_contact_name),
          emergency_contact_phone: emptyToNull(form.emergency_contact_phone),
        },
        { onConflict: "id" }
      )
      .select()
      .single();

    setSaving(false);

    if (saveError) {
      setError("Could not save your profile. Please try again.");
      return;
    }

    setForm(toForm(data));
    setSaved(true);
  }

  const age = calculateAge(form.date_of_birth);

  const filledCount = [
    form.full_name,
    form.date_of_birth,
    form.gender,
    form.height_cm,
    form.emergency_contact_name,
    form.emergency_contact_phone,
  ].filter((value) => String(value).trim() !== "").length;

  return (
    <section className="section-frame my-profile" id="my-profile">
      <div className="section-heading">
        <div>
          <p className="eyebrow">YOUR DIGITAL TWIN</p>
          <h2>Your health profile.</h2>
        </div>

        <p className="section-description">
          This is the starting point of your personal twin. Your
          measurements will be added to it over time.
        </p>
      </div>

      {loading ? (
        <p className="state-message">Loading your profile...</p>
      ) : (
        <form
          className="assessment-form-card my-profile-form"
          onSubmit={handleSubmit}
        >
          <div className="my-profile-meta">
            <span>
              Signed in as <strong>{email}</strong>
            </span>

            <span>{filledCount} of 6 details completed</span>
          </div>

          <div className="assessment-fields">
            <label className="assessment-field">
              <span>Full name</span>

              <input
                type="text"
                name="full_name"
                value={form.full_name}
                onChange={handleChange}
                maxLength={100}
                placeholder="e.g. Aishwarya Singh"
                autoComplete="name"
              />
            </label>

            <label className="assessment-field">
              <span>
                Date of birth
                {age !== null && age >= 0 ? ` (age ${age})` : ""}
              </span>

              <input
                type="date"
                name="date_of_birth"
                value={form.date_of_birth}
                onChange={handleChange}
                max={new Date().toISOString().split("T")[0]}
                autoComplete="bday"
              />
            </label>

            <label className="assessment-field">
              <span>Gender</span>

              <select
                name="gender"
                value={form.gender}
                onChange={handleChange}
              >
                <option value="">Select gender</option>

                {GENDER_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="assessment-field">
              <span>Height (cm)</span>

              <input
                type="number"
                name="height_cm"
                min="50"
                max="250"
                step="0.1"
                value={form.height_cm}
                onChange={handleChange}
                placeholder="e.g. 165"
              />
            </label>

            <label className="assessment-field field-wide">
              <span>Medical history and existing conditions</span>

              <textarea
                name="medical_history"
                value={form.medical_history}
                onChange={handleChange}
                maxLength={1000}
                rows={4}
                placeholder="Optional. For example: known conditions, allergies, regular medicines."
              />
            </label>

            <label className="assessment-field">
              <span>Emergency contact name</span>

              <input
                type="text"
                name="emergency_contact_name"
                value={form.emergency_contact_name}
                onChange={handleChange}
                maxLength={100}
                placeholder="Optional"
              />
            </label>

            <label className="assessment-field">
              <span>Emergency contact phone</span>

              <input
                type="tel"
                name="emergency_contact_phone"
                value={form.emergency_contact_phone}
                onChange={handleChange}
                maxLength={20}
                placeholder="Optional"
                autoComplete="tel"
              />
            </label>
          </div>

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
                  <Save size={17} />
                  Save profile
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

          {saved && (
            <div className="profile-saved" role="status">
              <CheckCircle2 size={19} />
              <p>Your profile has been saved.</p>
            </div>
          )}

          <div className="my-profile-privacy">
            <ShieldCheck size={17} />
            <p>
              Only you can see your profile. It is protected by your
              account and is not shared with other users.
            </p>
          </div>
        </form>
      )}
    </section>
  );
}

export default MyProfile;
