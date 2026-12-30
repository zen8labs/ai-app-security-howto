import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CustomerSearch } from "@/components/customer-search";
import { Shell } from "@/components/shell";
import { getAccount } from "@/lib/account";
import { getSchedule, getStudio } from "@/lib/data";
import { addDays, formatDate, formatTime, isDay, telLink, today } from "@/lib/format";
import { DaySchedule } from "./day";

export const metadata: Metadata = { title: "Schedule" };

export default async function SchedulePage({ searchParams }: { searchParams: Promise<Record<"from" | "view" | "booking", string | string[] | undefined>> }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (account.role === "customer") redirect("/bookings");

  const studio = await getStudio();
  const now = today(studio.timezone);
  const { from: asked, view, booking } = await searchParams;
  const from = isDay(asked) ? asked : now;
  const everyone = account.role === "owner";
  if (view !== "week") {
    return (
      <Shell name={studio.name} account={account} here="day">
        <DaySchedule day={from} rows={await getSchedule(from, 1)} asked={typeof booking === "string" ? booking : undefined} everyone={everyone} timeZone={studio.timezone} />
      </Shell>
    );
  }

  const rows = await getSchedule(from, 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const time = (iso: string) => formatTime(iso, studio.timezone);

  return (
    <Shell name={studio.name} account={account} here="week">
      <div className="workspace-head">
        <h1>{everyone ? "Everyone's week" : "My week"}</h1>
        {everyone && <CustomerSearch />}
        <nav className="stepper" aria-label="Week">
          <Link href={`/schedule?view=week&from=${addDays(from, -7)}`} className="square-button" aria-label="Week before">‹</Link>
          <Link href={`/schedule?view=week&from=${addDays(from, 7)}`} className="square-button" aria-label="Week after">›</Link>
          <Link href="/schedule?view=week" className="button light">Today</Link>
        </nav>
      </div>
      {days.map((day) => {
        const entries = rows.filter((r) => r.day === day);
        return (
          <section key={day} className="agenda">
            {/* A plain date, so it is read as UTC to keep it from shifting. */}
            <h2><Link href={`/schedule?from=${day}`}>{formatDate(`${day}T00:00:00Z`, "UTC")}</Link>{day === now && <span className="muted"> Today</span>}</h2>
            {entries.length === 0 && <p className="muted">Nothing booked</p>}
            <ul>
              {entries.map((r) => {
                const cancelled = r.status === "cancelled";
                const allDay = r.kind === "time_off" && dayOf(r.starts_at) < day && dayOf(r.ends_at) > day;
                return (
                  <li key={r.id} data-kind={r.kind} data-off={cancelled}>
                    <span className="agenda-time">
                      {allDay ? "All day"
                        : dayOf(r.starts_at) < day ? `Until ${time(r.ends_at)}`
                        : dayOf(r.ends_at) > day ? `From ${time(r.starts_at)}`
                        : `${time(r.starts_at)} to ${time(r.ends_at)}`}
                    </span>
                    <div className="choice-text">
                      <strong>
                        {r.kind === "time_off" ? "Blocked" : <Link href={`/bookings/${r.id}`} className="card-link">{r.service_name}</Link>}
                        {everyone && `, ${r.staff_name}`}
                      </strong>
                      {cancelled && <span className="muted">Cancelled</span>}
                      {r.customer_name && (
                        <span>{r.customer_name}, <a href={telLink(r.customer_phone)}>{r.customer_phone}</a></span>
                      )}
                      {r.deposit_paid !== null && <span className={r.deposit_paid ? undefined : "muted"}>{r.deposit_paid ? "Deposit paid" : "Deposit not paid"}</span>}
                      {r.note && <span className="muted">{r.note}</span>}
                      {r.design_photos > 0 && <span>{r.design_photos === 1 ? "1 design photo" : `${r.design_photos} design photos`}</span>}
                      {r.team_notes.map((note, i) => <span key={i} className="team-note">{note}</span>)}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </Shell>
  );

  function dayOf(iso: string) {
    return today(studio.timezone, new Date(iso));
  }
}
