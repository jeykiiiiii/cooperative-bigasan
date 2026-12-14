import { useState } from "react";
import { supabase } from "@/api/supabase";
export function LoginPage({ mode = "login" }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const title = {
    login: "Sign in",
    register: "Register",
    forgot: "Send reset link",
    reset: "Change password",
  }[mode];
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const auth = supabase().auth;
      const { email, password } = Object.fromEntries(
        new FormData(event.target),
      );
      const { data, error } = await (mode === "forgot"
        ? auth.resetPasswordForEmail(email, {
            redirectTo: location.origin + "/reset-password",
          })
        : mode === "reset"
          ? auth.updateUser({ password })
          : mode === "register"
            ? auth.signUp({
                email,
                password,
                options: { emailRedirectTo: location.origin },
              })
            : auth.signInWithPassword({ email, password }));
      if (error) throw error;
      if (mode === "forgot" || (mode === "register" && !data.session))
        setMessage("Check your email for a link.");
      else location.replace("/");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-screen place-items-center p-5">
      <form
        className="coop-card w-full max-w-sm space-y-5 p-8"
        onSubmit={submit}
      >
        <p className="coop-label">Cooperative Bigasan</p>
        <h1 className="text-3xl">{title}</h1>
        {mode !== "reset" && (
          <input
            required
            className="coop-input"
            type="email"
            name="email"
            placeholder="Member email"
          />
        )}
        {mode !== "forgot" && (
          <input
            required
            className="coop-input"
            type="password"
            name="password"
            placeholder="Password"
          />
        )}
        <button
          disabled={busy || !import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}
          className="w-full rounded-xl bg-primary p-3 text-white"
        >
          {title}
        </button>
        <p role="status">
          {message ||
            ((!import.meta.env.VITE_SUPABASE_URL ||
              !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) &&
              "Sign-in is temporarily unavailable while the cooperative database is being connected.")}
        </p>
        <div className="flex justify-between text-sm">
          {mode === "login" ? (
            <>
              <a href="/register">Register</a>
              <a href="/forgot-password">Forgot password?</a>
            </>
          ) : (
            <a href="/login">Sign in</a>
          )}
        </div>
      </form>
    </main>
  );
}
