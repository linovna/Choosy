import { useState } from "react";
import { PrimaryButton } from "../components/PrimaryButton";
import { TextField } from "../components/TextField";
import { useAuth } from "../context/AuthContext";
import { useHistoryRouter } from "../router/HistoryRouter";

export function LoginPage() {
  const { login, register } = useAuth();
  const { navigate } = useHistoryRouter();
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") {
        await register(username.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto flex max-w-4xl flex-col gap-10 lg:flex-row lg:items-start lg:gap-12">
        <section className="flex-1 rounded-l border border-divider-main bg-surface-main p-6 shadow-md lg:p-8">
          <h1 className="font-heading text-3xl text-text-accent">Music Rankings</h1>
          <p className="mt-4 text-m text-text-main leading-relaxed">
            Rank the songs in your playlists with quick pairwise choices. Each time you pick between two tracks,
            the system updates <span className="text-text-accent">Elo ratings</span> so your order of preference
            becomes clear over time—no manual drag-and-drop lists required.
          </p>
        </section>

        <section className="w-full max-w-md rounded-l border border-divider-main bg-surface-main p-6 shadow-md">
          <h2 className="font-heading text-xl text-text-accent">
            {mode === "login" ? "Sign in" : "Create account"}
          </h2>
          <form className="mt-4 space-y-3" onSubmit={onSubmit}>
            {mode === "register" ? (
              <TextField label="Username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            ) : null}
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={mode === "register" ? 8 : undefined}
            />
            {error ? <p className="text-s text-primary">{error}</p> : null}
            <PrimaryButton type="submit" className="w-full" disabled={loading}>
              {loading ? "Please wait…" : mode === "login" ? "Login" : "Register"}
            </PrimaryButton>
          </form>
          <button
            type="button"
            className="mt-4 text-s text-text-main underline transition-colors hover:text-primary"
            onClick={() => {
              setMode((m) => (m === "login" ? "register" : "login"));
              setError("");
            }}
          >
            {mode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        </section>
      </div>
    </div>
  );
}
