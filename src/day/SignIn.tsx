"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "./account";

/** The way in: the logo on the picture of its waves, and one card to fill in. */
export function SignIn() {
  const [wrong, setWrong] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const given = new FormData(event.currentTarget);
    setBusy(true);
    setWrong(await signIn(String(given.get("email")).trim(), String(given.get("password"))));
    setBusy(false);
  };
  return (
    <form className="sign-in" onSubmit={submit}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static export doesn't resize images */}
      <img src="/logo.webp" alt="" width={384} height={284} />
      <h1>Lauva</h1>
      <div className="card">
        <label>
          <span>Email</span>
          <input name="email" type="email" placeholder="name@example.com" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" aria-invalid={wrong !== null} required />
        </label>
        <label>
          <span>Password</span>
          <input name="password" type="password" placeholder="Required" autoComplete="current-password" enterKeyHint="go" aria-invalid={wrong !== null} required />
        </label>
      </div>
      {wrong && <p role="alert">{wrong}</p>}
      <button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
