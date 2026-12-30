import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { NowLine } from "@/components/now-line";
import { getCustomerNotes, getDesigns, type ScheduleEntry } from "@/lib/data";
import { addDays, firstName, formatDate, formatDuration, formatShortDay, formatTime, minuteOfDay, minutesBetween, telLink, today } from "@/lib/format";
import { serviceTone } from "@/lib/swatch";

type Props = { day: string; rows: ScheduleEntry[]; asked?: string; everyone: boolean; timeZone: string };

/** One day on a timeline, with the chosen booking next to it. */
export async function DaySchedule({ day, rows, asked, everyone, timeZone }: Props) {
  const now = new Date().toISOString();
  const isToday = day === today(timeZone);
  const time = (iso: string) => formatTime(iso, timeZone);

  // Something that started yesterday or ends tomorrow fills the day up to its edge.
  const minutes = (r: ScheduleEntry) => ({
    from: today(timeZone, new Date(r.starts_at)) < day ? 0 : minuteOfDay(r.starts_at, timeZone),
    to: today(timeZone, new Date(r.ends_at)) > day ? 1440 : minuteOfDay(r.ends_at, timeZone),
  });
  const entries = rows.filter((r) => r.status !== "cancelled").map((r) => ({ row: r, ...minutes(r) })).sort((a, b) => a.from - b.from);
  const bookings = entries.filter((e) => e.row.kind === "booking");
  const cancelled = rows.length - entries.length;
  const opens = Math.floor(Math.min(9 * 60, ...bookings.map((e) => e.from)) / 60) * 60;
  const closes = Math.ceil(Math.max(18 * 60, ...bookings.map((e) => e.to)) / 60) * 60;
  const placed = inLanes(entries.map((e) => ({ ...e, from: Math.max(e.from, opens), to: Math.min(e.to, closes) })).filter((e) => e.to > e.from));

  const booked = bookings.reduce((sum, e) => sum + minutesBetween(e.row.starts_at, e.row.ends_at), 0);
  const next = bookings.find((e) => e.row.starts_at && Date.parse(e.row.starts_at) > Date.parse(now));
  const current = bookings.find((e) => Date.parse(e.row.ends_at) > Date.parse(now));
  const chosen = (bookings.find((e) => e.row.id === asked) ?? current ?? bookings[0])?.row;
  const summary = [
    `${bookings.length} ${bookings.length === 1 ? "booking" : "bookings"}`,
    booked > 0 && `${formatDuration(booked)} booked`,
    isToday && next && `next at ${time(next.row.starts_at)}`,
    cancelled > 0 && `${cancelled} cancelled`,
  ].filter(Boolean).join(" · ");

  return (
    <>
      <div className="workspace-head">
        <div>
          {/* A plain date, so it is read as UTC to keep it from shifting. */}
          <h1>{formatDate(`${day}T00:00:00Z`, "UTC")}</h1>
          <p className="muted">{summary}</p>
        </div>
        <nav className="stepper" aria-label="Day">
          <Link href={`/schedule?from=${addDays(day, -1)}`} className="square-button" aria-label="Day before">‹</Link>
          <Link href={`/schedule?from=${addDays(day, 1)}`} className="square-button" aria-label="Day after">›</Link>
          <Link href="/schedule" className="button light">Today</Link>
        </nav>
      </div>

      <div className="day-layout">
        <section className="timeline panel" aria-label="Timeline">
          <div className="timeline-body" style={{ "--minutes": closes - opens } as React.CSSProperties}>
            {Array.from({ length: (closes - opens) / 60 + 1 }, (_, i) => (
              <span key={i} className="timeline-hour" style={{ "--at": i * 60 } as React.CSSProperties}>{opens / 60 + i}:00</span>
            ))}
            <ul>
              {placed.map(({ row: r, from, to, lane, lanes }) => {
                const style = { "--at": from - opens, "--length": to - from, "--lane": lane, "--lanes": lanes } as React.CSSProperties;
                const blocked = r.kind === "time_off";
                const text = (
                  <>
                    <strong>{blocked ? "Blocked" : r.service_name}</strong>
                    <span>{[blocked ? r.note : r.customer_name, everyone && r.staff_name, `${time(r.starts_at)} – ${time(r.ends_at)}`].filter(Boolean).join(" · ")}</span>
                  </>
                );
                if (blocked) return <li key={r.id} style={style} data-shared={lanes > 1}><div className="block" data-tone="blocked">{text}</div></li>;
                return (
                  <li key={r.id} style={style} data-shared={lanes > 1}>
                    <Link
                      href={`/schedule?from=${day}&booking=${r.id}`} scroll={false} className="block"
                      data-tone={serviceTone(r.service_name)} aria-current={r.id === chosen?.id ? "true" : undefined}
                    >
                      {text}
                      {Date.parse(r.ends_at) <= Date.parse(now) ? <em>Done <Icon name="check" /></em>
                        : r.deposit_paid !== null && <em data-paid={r.deposit_paid}>{r.deposit_paid ? "Deposit paid" : "Deposit pending"}</em>}
                    </Link>
                  </li>
                );
              })}
            </ul>
            {isToday && <NowLine now={now} opens={opens} closes={closes} timeZone={timeZone} />}
          </div>
        </section>
        <aside className="panel customer" aria-label="Chosen booking">
          {chosen ? <Customer key={chosen.id} booking={chosen} timeZone={timeZone} /> : <p className="muted">Nothing booked on this day.</p>}
        </aside>
      </div>
    </>
  );
}

async function Customer({ booking, timeZone }: { booking: ScheduleEntry; timeZone: string }) {
  const [notes, designs] = await Promise.all([getCustomerNotes(booking.id), booking.design_photos > 0 ? getDesigns(booking.id) : []]);
  return (
    <>
      <div className="customer-head">
        <Avatar name={booking.customer_name} />
        <div><h2>{booking.customer_name}</h2><a href={telLink(booking.customer_phone)}>{booking.customer_phone}</a></div>
      </div>
      {designs.length > 0 && (
        <>
          <h3 className="label">Inspiration photos</h3>
          <div className="design-row">
            {designs.map((name, i) => (
              <a key={name} className="design-tile" href={`/bookings/${booking.id}/designs/${name}`} target="_blank">
                {/* Private, so not for the image optimizer. */}
                <img src={`/bookings/${booking.id}/designs/${name}`} alt={`Design photo ${i + 1}, open full size`} />
              </a>
            ))}
          </div>
        </>
      )}
      {booking.note && <><h3 className="label">Wrote when booking</h3><p className="customer-words">{booking.note}</p></>}
      <h3 className="label">Notes about {firstName(booking.customer_name)}</h3>
      {notes.length === 0 && <p className="muted">No notes yet.</p>}
      {notes.map((n) => (
        <div key={n.id} className="note"><p>{n.body}</p><span>{n.author_name} · {formatShortDay(n.created_at, timeZone)}</span></div>
      ))}
      <Link href={`/bookings/${booking.id}`} className="button light wide">Open booking</Link>
    </>
  );
}

/** Puts entries that overlap next to each other. Expects them in order of when they start. */
function inLanes<T extends { from: number; to: number }>(entries: T[]) {
  const placed: (T & { lane: number; lanes: number })[] = [];
  let group: typeof placed = [];
  let ends: number[] = []; // when each lane of the group is free again
  for (const entry of entries) {
    if (group.length > 0 && entry.from >= Math.max(...ends)) {
      group = [];
      ends = [];
    }
    const free = ends.findIndex((end) => end <= entry.from);
    const lane = free === -1 ? ends.length : free;
    ends[lane] = entry.to;
    const item = { ...entry, lane, lanes: 1 };
    group.push(item);
    placed.push(item);
    for (const other of group) other.lanes = ends.length;
  }
  return placed;
}
