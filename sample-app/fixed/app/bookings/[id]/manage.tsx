"use client";

import { useState, useTransition } from "react";
import { TimePicker } from "@/components/time-picker";
import { formatDate, formatTime } from "@/lib/format";
import { moveBooking, type MoveState } from "../actions";
import { CancelButton } from "../cancel-button";

export function Manage({ id, staffName, timeZone, start }: { id: string; staffName: string; timeZone: string; start: boolean }) {
  const [changing, setChanging] = useState(start);
  const [time, setTime] = useState<string | null>(null);
  const [result, setResult] = useState<MoveState>({});
  const [pending, startTransition] = useTransition();

  const move = (startsAt: string) =>
    startTransition(async () => {
      const outcome = await moveBooking(id, startsAt).catch(
        (): MoveState => ({ error: "We couldn't reach the studio's booking system. Please check the time above and try again." }),
      );
      startTransition(() => {
        setResult(outcome);
        setTime(null);
        if (outcome.moved) setChanging(false);
      });
    });

  if (!changing) {
    return (
      <div className="manage">
        {result.moved && <div className="alert" role="status"><p>The time is changed. See the new one above.</p></div>}
        <div className="manage-actions">
          <button type="button" className="button light" onClick={() => { setResult({}); setChanging(true); }}>Change time</button>
          <CancelButton id={id} />
        </div>
      </div>
    );
  }

  return (
    <section className="manage">
      {result.error && <div className="alert" role="alert"><p>{result.error}</p></div>}
      <h2>{time ? "Move to this time?" : "Pick a new time"}</h2>
      {time ? (
        <div className="manage-actions">
          <p>{formatDate(time, timeZone)}, {formatTime(time, timeZone)}</p>
          <button type="button" className="button" disabled={pending} autoFocus onClick={() => move(time)}>
            {pending ? "Changing…" : "Yes, change it"}
          </button>
          <button type="button" className="text-link" disabled={pending} onClick={() => setTime(null)}>Pick another time</button>
        </div>
      ) : (
        <TimePicker
          source={`/bookings/${id}/times`}
          timeZone={timeZone}
          onPick={(slot) => { setResult({}); setTime(slot); }}
          nobody={`${staffName} has no other free times`}
        />
      )}
      {!pending && <button type="button" className="text-link" onClick={() => { setTime(null); setChanging(false); }}>Keep the current time</button>}
    </section>
  );
}
