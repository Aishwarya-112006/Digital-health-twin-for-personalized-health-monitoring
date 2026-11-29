import { useState } from "react";
import { supabase } from "./supabaseClient";

// Turn Supabase / network errors into messages a person can act on.
function friendlyAuthError(error) {
  const original = error?.message || "";
  const raw = original.toLowerCase();

  if (raw.includes("failed to fetch") || raw.includes("networkerror")) {
    return "Can't reach the server right now. Please check your connection and try again in a moment.";
  }

  if (raw.includes("email not confirmed")) {
    return "Your email isn't confirmed yet. Check your inbox and spam folder for the confirmation link, then log in again.";
  }

  if (raw.includes("invalid login credentials")) {
    return "Incorrect email or password. If you're new here, use Sign up.";
  }

  if (
    raw.includes("already registered") ||
    raw.includes("already been registered")
  ) {
    return "This email already has an account. Please log in instead.";
  }

  if (raw.includes("rate limit") || raw.includes("too many")) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }

  if (raw.includes("password") && raw.includes("at least")) {
    return "Your password is too short. Please use at least 8 characters.";
  }

  if (raw.includes("password") && raw.includes("weak")) {
    return "That password is too easy to guess. Please choose a stronger one.";
  }

  if (raw.includes("valid email") || raw.includes("invalid email")) {
    return "Please enter a valid email address.";
  }

  return original || "Something went wrong. Please try again.";
}

function Auth({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setMessageType("");

    try {
      if (isLogin) {
        const { data, error } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

        if (error) throw error;

        onLogin(data.user);
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        // Supabase returns a user with no identities, and no error, when
        // the email is already registered and confirmation is switched on.
        if (data.user && data.user.identities?.length === 0) {
          throw new Error("User already registered");
        }

        if (data.session) {
          // Email confirmation is off: the user is signed in straight away.
          onLogin(data.user);
        } else {
          // Email confirmation is on: the user must click the emailed link.
          setMessage(
            "Your account has been created. Check your inbox and spam folder for a confirmation link, then log in."
          );
          setMessageType("success");
        }
      }
    } catch (error) {
      setMessage(friendlyAuthError(error));
      setMessageType("error");
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setIsLogin(!isLogin);
    setMessage("");
    setMessageType("");
    setPassword("");
    setShowPassword(false);
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="auth-brand-mark">♥</span>
          <span>SwasthyaDrishti</span>
        </div>

        <div className="auth-heading">
          <p className="auth-eyebrow">
            YOUR PERSONAL HEALTH SPACE
          </p>

          <h2>{isLogin ? "Welcome back" : "Create your account"}</h2>

          <p className="auth-description">
            {isLogin
              ? "Log in to continue exploring your personalized health dashboard."
              : "Create an account to access your personal health dashboard."}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="auth-email">Email address</label>

            <input
              id="auth-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>

            <div className="auth-password-wrap">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={
                  isLogin ? "current-password" : "new-password"
                }
                // Only enforce the length when creating an account, so
                // people with older, shorter passwords can still log in.
                minLength={isLogin ? undefined : 8}
                required
              />

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            {!isLogin && (
              <span className="auth-hint">
                Use at least 8 characters for your password.
              </span>
            )}
          </div>

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isLogin
                ? "Log in to your account"
                : "Create my account"}
          </button>
        </form>

        {message && (
          <div
            className={`auth-message ${messageType}`}
            role="status"
          >
            {message}
          </div>
        )}

        <div className="auth-switch-area">
          <span>
            {isLogin
              ? "Don't have an account?"
              : "Already have an account?"}
          </span>

          <button
            type="button"
            className="auth-switch"
            onClick={switchMode}
            disabled={loading}
          >
            {isLogin ? "Sign up" : "Log in"}
          </button>
        </div>

        <div className="auth-security-note">
          <span>🔒</span>
          <p>Your account is secured with Supabase authentication.</p>
        </div>
      </div>
    </div>
  );
}

export default Auth;
