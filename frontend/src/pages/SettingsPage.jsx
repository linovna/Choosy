import { useEffect, useState } from "react";
import { api } from "../api/client";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextField } from "../components/TextField";
import { useAuth } from "../context/AuthContext";
import { Link, useHistoryRouter } from "../router/HistoryRouter";

export function SettingsPage() {
  const { logout } = useAuth();
  const { navigate } = useHistoryRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [loadingUser, setLoadingUser] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const u = await api.getUserSettings();
        if (!cancelled) {
          setUsername(u.username || "");
          setEmail(u.email || "");
        }
      } catch (e) {
        if (!cancelled) setErr(e.message || "Could not load profile");
      } finally {
        if (!cancelled) setLoadingUser(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const saveUsername = async () => {
    setErr("");
    setMsg("");
    setSaving(true);
    try {
      const u = await api.patchUserSettings({ username: username.trim() });
      setUsername(u.username);
      setMsg("Username saved.");
    } catch (e) {
      setErr(e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const saveEmail = async () => {
    setErr("");
    setMsg("");
    setSaving(true);
    try {
      const u = await api.patchUserSettings({ email: email.trim() });
      setEmail(u.email);
      setMsg("Email saved.");
    } catch (e) {
      setErr(e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const onLogout = async () => {
    await logout();
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background px-4 py-6">
      <div className="mx-auto max-w-md">
        <Link
          to="/dashboard"
          className="text-s text-text-main no-underline transition-colors hover:text-primary"
        >
          ← Back to dashboard
        </Link>
        <h1 className="mt-4 font-heading text-2xl text-text-accent">Settings</h1>
        <p className="mt-2 text-s text-text-main">Update your account details.</p>

        {loadingUser ? <p className="mt-4 text-text-main">Loading…</p> : null}

        {!loadingUser ? (
          <div className="mt-6 space-y-6">
            <div>
              <TextField label="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
              <PrimaryButton type="button" className="mt-2" disabled={saving} onClick={saveUsername}>
                Save username
              </PrimaryButton>
            </div>
            <div>
              <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <PrimaryButton type="button" className="mt-2" disabled={saving} onClick={saveEmail}>
                Save email
              </PrimaryButton>
            </div>
          </div>
        ) : null}

        {msg ? <p className="mt-4 text-s text-text-main">{msg}</p> : null}
        {err ? <p className="mt-4 text-s text-primary">{err}</p> : null}

        <div className="mt-10 border-t border-divider-main pt-6">
          <button
            type="button"
            className="rounded-m border border-divider-main px-4 py-2 text-m text-text-accent transition-colors hover:bg-surface-accent"
            onClick={onLogout}
          >
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
