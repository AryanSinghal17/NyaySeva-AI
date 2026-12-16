import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import AccountLayout from "../components/AccountLayout";
import { live, request } from "../services/session";
import { useAccount } from "../context/useAccount";

function Login() {
  const { state } = useLocation();
  const { signIn } = useAccount();
  const [email, setEmail] = useState(state?.email || "");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (live) {
        const result = await request("/auth/login", {
          method: "POST",
          data: { email, password },
        });
        signIn(result.user);
      } else {
        signIn({ name: email.split("@")[0], email, phone: null });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountLayout>
      {state?.email && <p role="status">Account created. Please log in.</p>}
      <form className="form" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className="password-field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type={visible ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="button"
            className="icon-btn"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? "Hide password" : "Show password"}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </div>

        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <button className="btn primary" disabled={busy} type="submit">
          {busy ? "Logging in…" : "Login"}
        </button>
      </form>
    </AccountLayout>
  );
}

export default Login;
