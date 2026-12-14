import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { ApiError } from "@/lib/http";
import { adminApi } from "../api";
import { useAuth } from "../auth";

export default function AdminLogin() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, setIdentity } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    try {
      const tokens = await adminApi.auth.login(email, password);
      signIn({ access: tokens.access_token, refresh: tokens.refresh_token });

      // Fetch identity before navigating, so the shell draws the right menu on
      // its first render instead of flashing an empty one.
      const me = await adminApi.auth.me();
      setIdentity(me.user, me.permissions);

      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== "/admin/login" ? from : "/admin", { replace: true });
    } catch (caught) {
      // The server returns one message for every failure on purpose — telling
      // the user which half was wrong turns this form into an account oracle.
      setError(caught instanceof ApiError ? caught.message : "Sign in failed.");
      setBusy(false);
    }
  }

  return (
    <div className="adm-login">
      {/* A Cycles render of the studio's own model: static, so it costs no GPU. */}
      <div className="adm-login__art" aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}maquette/hero.webp`} alt="" />
        <p className="adm-login__caption">
          <strong>The studio, in one place.</strong>
          <span>Indraprastha · Studio Console</span>
        </p>
      </div>
      <div className="adm-login__panel">
        <form className="adm-login__card" onSubmit={handleSubmit}>
          <div className="adm-login__head">
            <span className="adm-login__eyebrow">Studio Console</span>
            <h1 className="adm-login__title">Sign in</h1>
          </div>

          <label className="adm-field">
            <span className="adm-field__label">Email</span>
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="adm-field">
            <span className="adm-field__label">Password</span>
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {error ? (
            <p className="adm-login__error" role="alert">
              {error}
            </p>
          ) : null}

          <button type="submit" className="adm-btn adm-btn--primary" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
