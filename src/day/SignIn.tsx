"use client";

import DemoLink from "next/link";
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { Name } from "./parts/Name";
import { askForLink, setPassword, signIn, type Link } from "./account";

type Row = { label: string; name: string; end?: string } & InputHTMLAttributes<HTMLInputElement>;

const EMAIL: Row = { label: "Email", name: "email", inputMode: "email", autoComplete: "username", autoCapitalize: "none", autoCorrect: "off", spellCheck: false };
const password = (label: string, name: string, autoComplete: string): Row => ({ label, name, type: "password", autoComplete });

/** Added to an email typed without its end. */
const END = "@gmail.com";
const whole = (email: string) => (email.includes("@") ? email.trim() : email.trim() + END);

interface Props {
  /** Left out, the name stands there. */
  title?: string;
  rows: Row[];
  action: string;
  busy: string;
  /** Says what went wrong, or null when it worked. */
  onDone: (given: (name: string) => string) => Promise<string | null>;
  problem?: string;
  children?: ReactNode;
}

/** The logo on the picture of the waves, one card to fill in and one button. */
function Welcome({ title, rows, action, busy, onDone, problem, children }: Props) {
  const [wrong, setWrong] = useState<string | null>(problem ?? null);
  const [working, setWorking] = useState(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setWorking(true);
    setWrong(await onDone((name) => String(data.get(name))));
    setWorking(false);
  };
  return (
    <form className="sign-in" onSubmit={submit}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static export doesn't resize images */}
      <img src="/logo.webp" alt="" width={384} height={284} />
      <h1>{title ?? <Name />}</h1>
      <div className="card">
        {rows.map(({ label, end, ...input }) => (
          <label key={input.name} data-end={end}>
            <span>{label}</span>
            <input {...input} aria-invalid={wrong !== null} required />
          </label>
        ))}
      </div>
      {wrong && <p role="alert">{wrong}</p>}
      <button className="main" disabled={working}>
        {working ? busy : action}
      </button>
      {children}
    </form>
  );
}

export function SignIn({ link }: { link: Link }) {
  const [forgot, setForgot] = useState(link === "expired");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const row = { ...EMAIL, end: email.includes("@") ? undefined : END, value: email, onChange: (event: { target: { value: string } }) => setEmail(event.target.value) };
  const turn = (to: boolean) => {
    setForgot(to);
    setSent(false);
  };
  if (!forgot)
    return (
      <Welcome key="sign in" rows={[row, password("Password", "password", "current-password")]} action="Sign in" busy="Signing in…" onDone={(given) => signIn(whole(email), given("password"))}>
        <button type="button" onClick={() => turn(true)}>
          Forgot password?
        </button>
        <DemoLink href="/demo">Try the demo</DemoLink>
      </Welcome>
    );
  return (
    <Welcome
      key="forgot"
      title="Forgot password"
      rows={[row]}
      action="Email me a link"
      busy="Sending…"
      problem={link === "expired" ? "That link no longer works. Ask for a new one." : undefined}
      onDone={async () => {
        const wrong = await askForLink(whole(email));
        setSent(wrong === null);
        return wrong;
      }}
    >
      {sent && <p role="status">If this email has an account, the link is on its way.</p>}
      <button type="button" onClick={() => turn(false)}>
        Back to sign in
      </button>
    </Welcome>
  );
}

/** Where the link in the email leads. */
export function NewPassword({ onDone }: { onDone: () => void }) {
  return (
    <Welcome
      title="New password"
      rows={[password("New", "new", "new-password"), password("Repeat", "repeat", "new-password")]}
      action="Save"
      busy="Saving…"
      onDone={async (given) => {
        if (given("new") !== given("repeat")) return "The two passwords aren’t the same.";
        const wrong = await setPassword(given("new"));
        if (!wrong) onDone();
        return wrong;
      }}
    />
  );
}
