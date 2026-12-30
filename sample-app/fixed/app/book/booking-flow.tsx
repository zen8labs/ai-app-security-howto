"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { ServiceArt } from "@/components/service-art";
import { TimePicker } from "@/components/time-picker";
import type { Person, Service } from "@/lib/data";
import { depositFor, formatDuration, formatPrice, formatShortDate, formatTime } from "@/lib/format";
import { bookAppointment, type BookingState } from "./actions";
import { DesignPhotos, type DesignPhoto } from "./design-photos";

type Props = { services: Service[]; staff: Person[]; timeZone: string; currency: string; email?: string; depositPercent: number };
type Param = "service" | "staff" | "time";

const STEPS = ["Service", "Time", "Details"];
const TITLES = ["What are we doing today?", "Pick your artist & time", "Almost done"];

// Choices live in the URL, so the phone's back button goes back one step.
function go(changes: Partial<Record<Param, string | null>>, replace = false) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  const query = params.toString();
  const url = query ? `?${query}` : window.location.pathname;
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}

export function BookingFlow({ services, staff, timeZone, currency, email, depositPercent }: Props) {
  const params = useSearchParams();
  const service = services.find((s) => s.slug === params.get("service"));
  const staffParam = params.get("staff");
  const picked = staff.find((p) => p.slug === staffParam);
  const able = service ? staff.filter((p) => p.serviceIds.includes(service.id)) : [];
  // Without a person in the address it's anyone free. Ignore a person who doesn't do the chosen service.
  const person = !service ? picked : able.length === 1 ? able[0] : able.find((p) => p === picked);
  const timeParam = params.get("time");
  const time = timeParam && !Number.isNaN(Date.parse(timeParam)) ? timeParam : null;

  const deposit = service ? depositFor(service.price, depositPercent, currency) : 0;
  const step = !service ? 0 : !time ? 1 : 2;

  // The service that is ticked. It only becomes part of the address on Next.
  const [ticked, setTicked] = useState(service?.slug);
  const [category, setCategory] = useState<string | null>(null);

  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const [state, submit, pending] = useActionState<BookingState, FormData>(book, {});
  // Kept here, not in the form, so they survive going back to pick another time.
  const [designs, setDesigns] = useState<DesignPhoto[]>([]);
  const [preparing, setPreparing] = useState(false);
  // The time that is lit up. It only becomes part of the address on Continue.
  const [chosen, setChosen] = useState(time);
  const send = (form: FormData) => {
    // Only what kind of file each one is. The files go straight to storage once the booking is made.
    designs.forEach((design) => form.append("designs", design.file.type));
    submit(form);
  };
  async function book(previous: BookingState, form: FormData): Promise<BookingState> {
    const result = await bookAppointment(previous, form);
    if (!result.uploads) return result;
    const { links, next, nextIfMissing } = result.uploads;
    const saved = await Promise.all(links.map((link, i) => upload(link, designs[i].file)));
    window.location.replace(saved.includes(false) ? nextIfMissing : next);
    return new Promise(() => {}); // the button stays off until the next page is there
  }

  const reset: Partial<Record<Param, null>>[] = [
    { service: null, staff: null, time: null },
    { time: null },
  ];
  const offered = person && !service ? services.filter((s) => person.serviceIds.includes(s.id)) : services;
  const categories = [...new Set(offered.map((s) => s.category))];
  const kind = categories.find((c) => c === category) ?? null;
  const shown = kind ? offered.filter((s) => s.category === kind) : offered;
  const candidate = offered.find((s) => s.slug === ticked);
  const when = (at: string) => `${formatShortDate(at, timeZone)} · ${formatTime(at, timeZone)}`;

  return (
    <main className="booking">
      <ol className="progress" aria-label="Booking steps">
        {STEPS.map((label, i) => (
          <li key={label} data-filled={i <= step}>
            <button type="button" disabled={i >= step} aria-label={label} aria-current={i === step ? "step" : undefined} onClick={() => go(reset[i])} />
          </li>
        ))}
      </ol>

      <div key={step} className="step">
        <p className="eyebrow">Step {step + 1} of {STEPS.length}</p>
        <h1 ref={heading} tabIndex={-1}>{TITLES[step]}</h1>

        {step === 0 && (
          <>
            {person && <p className="muted lead-in">Services {person.name} does. <button type="button" className="text-link" onClick={() => go({ staff: null })}>See everything</button></p>}
            {categories.length > 1 && (
              <div className="chips" role="group" aria-label="Kind of service">
                {[null, ...categories].map((c) => (
                  <button key={c ?? "all"} type="button" aria-pressed={c === kind} onClick={() => setCategory(c)}>{c ?? "All"}</button>
                ))}
              </div>
            )}
            <ul className="choices">
              {shown.map((s) => (
                <li key={s.id}>
                  <button type="button" className="choice" aria-pressed={s === candidate} onClick={() => setTicked(s.slug)}>
                    <span className="thumb"><ServiceArt name={s.name} /></span>
                    <span className="choice-text">
                      <strong>{s.name}</strong>
                      <span className="muted">{formatDuration(s.duration_minutes)} · {s.description}</span>
                    </span>
                    <span className="choice-end">
                      <strong>{formatPrice(s.price, currency)}</strong>
                      <span className="tick">{s === candidate && <Icon name="check" />}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="book-bar">
              <div>
                <p role="status">
                  <span className="muted">{candidate ? `${candidate.name} · ${formatDuration(candidate.duration_minutes)}` : "Pick a service to continue"}</span>
                  {candidate && <strong>{formatPrice(candidate.price, currency)}</strong>}
                </p>
                <button type="button" className="button dark" disabled={!candidate} onClick={() => candidate && go({ service: candidate.slug, time: null })}>Next <Icon name="arrow" /></button>
              </div>
            </div>
          </>
        )}

        {step === 1 && service && (
          <div className="picked-service">
            <span className="thumb"><ServiceArt name={service.name} /></span>
            <span className="choice-text"><strong>{service.name}</strong><span className="muted">{formatDuration(service.duration_minutes)} · {formatPrice(service.price, currency)}</span></span>
            <button type="button" className="text-link" onClick={() => go(reset[0])}>Change</button>
          </div>
        )}

        {step === 1 && service && able.length === 0 && (
          <div className="alert">
            <p>Nobody offers this online right now. Please contact the studio.</p>
            <button type="button" className="text-link" onClick={() => go(reset[0])}>Choose another service</button>
          </div>
        )}

        {step === 1 && service && able.length > 0 && (
          <>
            {able.length > 1 && (
              <div className="who" role="group" aria-label="Who would you like?">
                {able.map((p) => (
                  <button key={p.id} type="button" aria-pressed={p === person} onClick={() => go({ staff: p.slug }, true)}>
                    <Avatar name={p.name} photo={p.photo_url} index={staff.indexOf(p)} />
                    {p.name}
                  </button>
                ))}
                <button type="button" aria-pressed={!person} aria-label="Anyone free" onClick={() => go({ staff: null }, true)}>
                  <span className="avatar any" aria-hidden="true">?</span>
                  Any
                </button>
              </div>
            )}
            <TimePicker
              key={`${service.id}-${person?.id ?? "any"}`}
              source={`/api/availability?${new URLSearchParams({ service: service.id, ...(person && { staff: person.id }) })}`}
              timeZone={timeZone}
              notice={state.slotTaken ? state.error : undefined}
              chosen={chosen}
              onChoose={setChosen}
              bar={(slot) => (
                <div className="book-bar">
                  <div>
                    <p>
                      <span className="muted">{deposit > 0 ? `Deposit today (${depositPercent}%)` : "Paid at the studio"}</span>
                      <strong>{formatPrice(deposit > 0 ? deposit : service.price, currency)}</strong>
                    </p>
                    <p className="book-bar-note" role="status" data-ready={!!slot}>{slot ? <><Icon name="check" />{when(slot)}</> : "Pick a time to continue"}</p>
                    <button type="button" className="button dark" disabled={!slot} onClick={() => slot && go({ time: new Date(slot).toISOString() })}>Continue <Icon name="arrow" /></button>
                  </div>
                </div>
              )}
              nobody={person ? `${person.name} has no free times` : "There are no free times"}
              otherwise={
                <button type="button" className="text-link" onClick={() => go(person && able.length > 1 ? { staff: null } : reset[0])}>
                  {person && able.length > 1 ? "See everyone's times" : "Choose another service"}
                </button>
              }
            />
          </>
        )}

        {step === 2 && service && time && (
          <form action={send} className="checkout" noValidate>
            <div className="details">
              <input type="hidden" name="service" value={service.id} />
              <input type="hidden" name="staff" value={person?.id ?? ""} />
              <input type="hidden" name="startsAt" value={time} />
              <div className="field-pair">
                <Field label="Your name" name="name" autoComplete="name" state={state} required maxLength={100} />
                <Field label="Phone" name="phone" type="tel" autoComplete="tel" state={state} required maxLength={30} />
              </div>
              <Field label="Email (optional)" name="email" type="email" autoComplete="email" state={state} maxLength={200} defaultValue={state.values?.email ?? email} hint={email ? undefined : deposit > 0 ? "For your confirmation, and to see or cancel this booking online later." : "Add it to see or cancel this booking online later."} />
              {email ? <DesignPhotos photos={designs} onChange={setDesigns} busy={preparing} onBusy={setPreparing} /> : (
                <div className="designs">
                  <span className="label">Inspiration photos or PDF</span>
                  <small className="muted"><Link href={`/login?next=${encodeURIComponent(`/book?${params}`)}`}>Log in</Link> to add files. They are private, so we need to know whose they are. You can also book without them.</small>
                </div>
              )}
              <label className="field">
                <span>Anything we should know?</span>
                <textarea name="note" rows={3} maxLength={500} defaultValue={state.values?.note} placeholder="Allergies, nail length, colors you love…" />
              </label>
            </div>

            <aside aria-label="Your booking">
              <div className="ticket">
                <span className="thumb"><ServiceArt name={service.name} /></span>
                <div><strong>{service.name} with {person ? person.name : "anyone free"}</strong><span>{when(time)}</span></div>
              </div>
              <div className="bill">
                <dl>
                  <div><dt>{service.name}</dt><dd>{formatPrice(service.price, currency)}</dd></div>
                  {deposit > 0 && <div><dt>Deposit today ({depositPercent}%)</dt><dd>{formatPrice(deposit, currency)}</dd></div>}
                </dl>
                {state.error && !state.field && (
                  <div className="alert" role="alert">
                    <p>{state.error}</p>
                    {state.slotTaken && <button type="button" className="text-link" onClick={() => go({ time: null })}>See free times</button>}
                  </div>
                )}
                <button className="button wide" disabled={pending || preparing}>{pending ? "Booking…" : deposit > 0 ? `Pay ${formatPrice(deposit, currency)} deposit` : "Book visit"}</button>
                <p className="muted">{deposit > 0 ? "Rest paid at the studio" : "Paid at the studio"}</p>
              </div>
            </aside>
          </form>
        )}
      </div>
    </main>
  );
}

/** Sends one file straight to storage. False when it wasn't saved. */
async function upload(link: string | null, file: Blob) {
  if (!link) return false;
  try {
    return (await fetch(link, { method: "PUT", headers: { "Content-Type": file.type }, body: file })).ok;
  } catch {
    return false;
  }
}

function Field({ label, name, hint, state, ...input }: {
  label: string;
  name: "name" | "phone" | "email";
  hint?: string;
  state: BookingState;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const invalid = state.field === name;
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (invalid) ref.current?.focus();
  }, [invalid, state]);
  const note = invalid ? state.error : hint;
  return (
    <label className="field">
      <span>{label}</span>
      <input
        ref={ref}
        name={name}
        defaultValue={state.values?.[name]}
        aria-invalid={invalid}
        aria-describedby={note ? `${name}-note` : undefined}
        {...input}
      />
      {note && <small id={`${name}-note`} className={invalid ? "invalid" : "muted"}>{note}</small>}
    </label>
  );
}
