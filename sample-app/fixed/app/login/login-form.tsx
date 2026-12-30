"use client";

import { useActionState, useEffect, useRef } from "react";
import { Icon } from "@/components/icon";
import { signIn, type LoginState } from "./actions";

export function LoginForm({ booking, next, fresh }: { booking?: string; next?: string; fresh: boolean }) {
  const [state, submit, pending] = useActionState<LoginState, FormData>(signIn, { step: "email" });
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), [state]);
  const code = state.step === "code";

  return (
    <form action={submit} className="details" noValidate>
      {booking && <input type="hidden" name="booking" value={booking} />}
      {next && <input type="hidden" name="next" value={next} />}
      <h1>{code ? "Check your email" : fresh ? "Create your account" : "Welcome back"}</h1>
      {code ? (
        <p className="muted">We sent a code to <strong>{state.email}</strong>. It can take a minute to arrive.</p>
      ) : (
        <p className="muted">{fresh ? "Enter your email and we'll send you a code. That's all there is to it." : "Log in to see and change your bookings. We'll email you a code, no password needed."}</p>
      )}
      {code && <input type="hidden" name="email" value={state.email} />}
      <label className="field" key={state.step}>
        <span>{code ? "Code" : "Email"}</span>
        {code ? (
          <input ref={input} name="code" className="code" inputMode="numeric" autoComplete="one-time-code" maxLength={12} aria-invalid={!!state.error} aria-describedby="login-error" />
        ) : (
          <input ref={input} name="email" type="email" autoComplete="email" maxLength={200} defaultValue={state.email} aria-invalid={!!state.error} aria-describedby="login-error" />
        )}
        <small id="login-error" className="invalid" role="alert">{state.error}</small>
      </label>
      <button name="intent" value={code ? "verify" : "send"} className="button wide" disabled={pending}>
        {pending ? "One moment…" : code ? "Log in" : "Email me a code"}
      </button>
      {code && (
        <p className="login-more">
          <button name="intent" value="send" className="text-link" disabled={pending}>Send a new code</button>
          <button name="intent" value="restart" className="text-link" disabled={pending}>Use another email</button>
        </p>
      )}
      <p className="good-note"><Icon name="check" />Staff and the owner log in here too.</p>
    </form>
  );
}
