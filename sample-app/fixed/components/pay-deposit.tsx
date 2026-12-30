"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { payDeposit, type PayState } from "@/app/booked/[id]/actions";

export function PayDeposit({ id, token, amount }: { id: string; token?: string; amount: string }) {
  const [state, submit, pending] = useActionState<PayState, FormData>(payDeposit, {});
  return (
    <form action={submit} className="pay-deposit">
      <input type="hidden" name="id" value={id} />
      {token && <input type="hidden" name="token" value={token} />}
      {state.error && <div className="alert" role="alert"><p>{state.error}</p></div>}
      <button className="button wide" disabled={pending}>{pending ? "Opening…" : `Pay ${amount} deposit`}</button>
    </form>
  );
}

/** Back from Stripe while the payment is still being processed: looks again until the page shows it as paid. */
export function ConfirmingPayment() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const waiting = tries < 15;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      router.refresh();
      setTries(tries + 1);
    }, 2000);
    return () => clearTimeout(timer);
  }, [router, tries, waiting]);
  return (
    <div className="alert" role="status">
      <p>{waiting ? "Confirming your payment…" : "This is taking longer than usual. Your time is saved, and we'll email you once the payment is confirmed. There's no need to pay again."}</p>
    </div>
  );
}
