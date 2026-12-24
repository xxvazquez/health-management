"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "./account";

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
      <h1>Lauva</h1>
      <input name="email" type="email" aria-label="Email" placeholder="Email" autoComplete="username" required />
      <input name="password" type="password" aria-label="Password" placeholder="Password" autoComplete="current-password" required />
      {wrong && <p role="alert">{wrong}</p>}
      <button disabled={busy}>Sign in</button>
    </form>
  );
}
