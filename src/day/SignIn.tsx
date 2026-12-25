"use client";

import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { Press, Word } from "./parts/Button";
import { Field, Fields } from "./parts/Fields";
import { Hint } from "./parts/Message";
import { Logo, Name } from "./parts/Name";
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
  /** Small, under what is filled in. */
  help?: ReactNode;
  action: string;
  busy: string;
  /** Says what went wrong, or null when it worked. */
  onDone: (given: (name: string) => string) => Promise<string | null>;
  problem?: string;
  children?: ReactNode;
}

/** The logo on the picture of the waves, one card to fill in and its button. */
function Welcome({ title, rows, help, action, busy, onDone, problem, children }: Props) {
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
      <Logo />
      <h1>{title ?? <Name />}</h1>
      <div className="card">
        <Fields>
          {rows.map(({ label, end, ...input }) => (
            <Field key={input.name} label={label} end={end}>
              <input {...input} aria-invalid={wrong !== null} required />
            </Field>
          ))}
        </Fields>
      </div>
      {wrong && <Hint>{wrong}</Hint>}
      {help && <small>{help}</small>}
      <Press main submit disabled={working}>
        {working ? busy : action}
      </Press>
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
      <Welcome key="sign in" rows={[row, password("Password", "password", "current-password")]} help={<Word onClick={() => turn(true)}>Forgot password?</Word>} action="Sign in" busy="Signing in…" onDone={(given) => signIn(whole(email), given("password"))}>
        <Word href="/demo">Try the demo</Word>
      </Welcome>
    );
  return (
    <Welcome
      key="forgot"
      title="Forgot password"
      rows={[row]}
      action="Send link"
      busy="Sending…"
      problem={link === "expired" ? "That link no longer works. Ask for a new one." : undefined}
      onDone={async () => {
        const wrong = await askForLink(whole(email));
        setSent(wrong === null);
        return wrong;
      }}
    >
      {sent && <p role="status">If this email has an account, the link is on its way.</p>}
      <Word onClick={() => turn(false)}>Back to sign in</Word>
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
