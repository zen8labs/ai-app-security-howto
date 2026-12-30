"use client";

import { useActionState, useState } from "react";
import { cancelBooking, type CancelState } from "./actions";

/** In a list, `what` tells screen readers which booking the button is for. */
export function CancelButton({ id, what }: { id: string; what?: string }) {
  const [asking, setAsking] = useState(false);
  const [state, submit, pending] = useActionState<CancelState, FormData>(cancelBooking, {});

  if (!asking) {
    return <button type="button" className="button light" aria-label={what && `Cancel ${what}`} onClick={() => setAsking(true)}>{what ? "Cancel" : "Cancel booking"}</button>;
  }
  return (
    <form action={submit} className="confirm">
      <input type="hidden" name="id" value={id} />
      <p>Cancel this booking? The time goes back to other customers.</p>
      {state.error && <p className="invalid" role="alert">{state.error}</p>}
      <button className="button small" disabled={pending} autoFocus>{pending ? "Cancelling…" : "Yes, cancel it"}</button>
      <button type="button" className="text-link" disabled={pending} onClick={() => setAsking(false)}>Keep it</button>
    </form>
  );
}
