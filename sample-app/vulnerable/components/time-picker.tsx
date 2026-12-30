"use client";

import { useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/format";

type Day = { day: string; slots: string[] };

/**
 * Days and free times to choose from. `source` is the address that lists them.
 * With `onChoose`, a pressed time lights up and `bar` shows what comes next. With `onPick`, pressing a time picks it.
 */
export function TimePicker({ source, timeZone, notice, chosen, onChoose, onPick, bar, nobody, otherwise }: {
  source: string;
  timeZone: string;
  notice?: string;
  chosen?: string | null;
  onChoose?: (slot: string) => void;
  onPick?: (slot: string) => void;
  /** Gets the lit time, if there is one. */
  bar?: (slot?: string) => React.ReactNode;
  nobody: string;
  otherwise?: React.ReactNode;
}) {
  const [days, setDays] = useState<Day[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const abort = new AbortController();
    fetch(source, { signal: abort.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: Day[]) => {
        setDays(data);
        const open = data.find((d) => d.slots.some((s) => sameTime(s, chosen))) ?? data.find((d) => d.slots.length > 0);
        setSelected(open?.day ?? null);
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true);
      });
    return () => abort.abort();
  }, [source, attempt]);

  // The day that opens may be weeks away, so bring it into the strip.
  useEffect(() => {
    const day = strip.current?.querySelector('[aria-pressed="true"]');
    if (!strip.current || !day) return;
    const [box, bounds] = [day.getBoundingClientRect(), strip.current.getBoundingClientRect()];
    if (box.right > bounds.right) strip.current.scrollLeft += box.left - bounds.left - (bounds.width - box.width) / 2;
  }, [days]);

  if (failed) {
    return (
      <div className="alert" role="alert">
        <p>We couldn&apos;t load the free times.</p>
        <button type="button" className="text-link" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Try again</button>
      </div>
    );
  }
  if (!days) {
    return <div className="loading" role="status"><span className="sr-only">Loading free times</span><i /><i /><i /></div>;
  }

  const slots = days.find((d) => d.day === selected)?.slots ?? [];
  if (!selected) {
    return (
      <div className="alert">
        <p>{nobody} in the next {days.length - 1} days.</p>
        {otherwise}
      </div>
    );
  }

  // Only a time that is still free counts: someone else may have taken it, or this person may not have it.
  const lit = days.flatMap((d) => d.slots).find((s) => sameTime(s, chosen));

  // Times offered on the same weekday in other weeks are shown crossed out when this day doesn't have them.
  const usual = (day: string) => new Set(
    days.filter((d) => new Date(d.day).getUTCDay() === new Date(day).getUTCDay()).flatMap((d) => d.slots.map((s) => formatTime(s, timeZone))),
  );
  const free = new Map(slots.map((s) => [formatTime(s, timeZone), s]));
  const few = (d: Day) => d.slots.length <= usual(d.day).size / 4;

  const scroll = (direction: number) =>
    strip.current?.scrollBy({ left: direction * strip.current.clientWidth * 0.8, behavior: "smooth" });
  // Days arrive as plain dates, so they are read as UTC to keep them from shifting.
  const part = (day: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
  const elsewhere = slots[0] && formatTime(slots[0], timeZone) !== formatTime(slots[0], Intl.DateTimeFormat().resolvedOptions().timeZone);

  return (
    <>
      {notice && <div className="alert" role="alert"><p>{notice}</p></div>}
      <div className="month">
        <strong>{part(selected, { month: "long", year: "numeric" })}</strong>
        <span>
          <button type="button" aria-label="Earlier days" onClick={() => scroll(-1)}>‹</button>
          <button type="button" aria-label="Later days" onClick={() => scroll(1)}>›</button>
        </span>
      </div>
      <div className="days" ref={strip}>
        {days.map((d) => (
          <button
            key={d.day}
            type="button"
            className="day"
            disabled={d.slots.length === 0}
            aria-pressed={d.day === selected}
            aria-label={part(d.day, { weekday: "long", day: "numeric", month: "long" }) + (d.slots.length === 0 ? ", no free times" : few(d) ? ", almost full" : "")}
            onClick={() => setSelected(d.day)}
          >
            <span>{part(d.day, { weekday: "short" })}</span>
            <strong>{part(d.day, { day: "numeric" })}</strong>
            {d.slots.length > 0 && <i data-few={few(d)} />}
          </button>
        ))}
      </div>
      <div key={selected} className="slots">
        {[...usual(selected)].sort().map((time) => {
          const slot = free.get(time);
          return slot ? (
            <button key={time} type="button" className="slot" aria-pressed={onChoose && slot === lit} onClick={() => (onChoose ?? onPick)?.(slot)}>{time}</button>
          ) : <s key={time} className="slot" aria-hidden="true">{time}</s>;
        })}
      </div>
      {elsewhere && <p className="muted">Times are shown in the studio&apos;s local time.</p>}
      {bar?.(lit)}
    </>
  );
}

/** The same moment can be written in more than one way. */
function sameTime(slot: string, other?: string | null) {
  return !!other && Date.parse(slot) === Date.parse(other);
}
