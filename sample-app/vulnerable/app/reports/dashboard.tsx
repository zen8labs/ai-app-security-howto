import { Bars } from "@/components/bars";
import { DayChart, type Point } from "@/components/day-chart";
import { addDays, formatDay, formatPrice, formatShortDay } from "@/lib/format";

type Props = {
  staff: { staff_id: string; staff_name: string; revenue: number; visits: number }[];
  /** Only days with visits. */
  days: { day: string; visits: number }[];
  from: string;
  to: string;
  currency: string;
};

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** The numbers of one period. Everything here counts the same visits: confirmed, and already over. */
export function Dashboard({ staff, days, from, to, currency }: Props) {
  const price = (amount: number) => formatPrice(amount, currency);
  const revenue = staff.reduce((sum, s) => sum + s.revenue, 0);
  const visits = days.reduce((sum, d) => sum + d.visits, 0);
  const share = (amount: number) => (revenue > 0 ? amount / revenue : 0);

  const byWeekday = WEEKDAYS.map((name, i) => ({
    name, visits: days.filter((d) => weekday(d.day) === i).reduce((sum, d) => sum + d.visits, 0),
  }));
  const topWeekday = byWeekday.reduce((a, b) => (b.visits > a.visits ? b : a));
  const topDates = [...days].sort((a, b) => b.visits - a.visits || b.day.localeCompare(a.day)).slice(0, 5);
  const { points, weekly } = overTime(days, from, to);
  const chartName = weekly ? "Bookings per week" : "Bookings per day";

  return (
    <div className="dash">
      <dl className="stats">
        <Stat label="Revenue" value={shortPrice(revenue, currency)} note="Full booking prices" />
        <Stat label="Bookings" value={visits.toLocaleString("en")} note="Visits that took place" />
        <Stat label="Average booking" value={visits ? shortPrice(revenue / visits, currency) : "–"} note="Revenue per visit" />
        <Stat label="Busiest weekday" value={visits ? topWeekday.name : "–"} note={visits ? `${count(topWeekday.visits)} in total` : "No bookings yet"} />
      </dl>

      <section className="panel">
        <h2>{chartName}</h2>
        {visits === 0
          ? <p className="muted">No bookings have taken place in this period yet.</p>
          : <DayChart key={`${from}/${to}`} points={points} name={chartName} unit={weekly ? "Week" : "Day"} />}
      </section>

      <section id="staff" className="panel">
        <h2>Staff</h2>
        <table className="data-table staff-table">
          <thead>
            <tr><th scope="col">Name</th><th scope="col">Bookings</th><th scope="col">Revenue</th><th scope="col" className="wide-only">Share of revenue</th></tr>
          </thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.staff_id}>
                <th scope="row">{s.staff_name}</th>
                <td>{s.visits.toLocaleString("en")}</td>
                <td>{price(s.revenue)}</td>
                <td className="wide-only">
                  <span className="share">
                    <span className="share-track" aria-hidden="true"><span style={{ width: `${share(s.revenue) * 100}%` }} /></span>
                    <span>{Math.round(share(s.revenue) * 100)}%</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><th scope="row">Total</th><td>{visits.toLocaleString("en")}</td><td>{price(revenue)}</td><td className="wide-only" /></tr>
          </tfoot>
        </table>
      </section>

      {visits > 0 && (
        <div className="panel-pair">
          <section className="panel">
            <h2>By weekday</h2>
            <Bars rows={byWeekday.map((d) => ({ key: d.name, label: d.name, value: d.visits, text: d.visits.toLocaleString("en") }))} />
          </section>
          <section className="panel">
            <h2>Busiest dates</h2>
            <ol className="busiest">
              {topDates.map((d) => (
                <li key={d.day}><span>{WEEKDAYS[weekday(d.day)]}, {date(d.day)}</span><span>{count(d.visits)}</span></li>
              ))}
            </ol>
          </section>
        </div>
      )}
      <p className="muted">Only visits that have taken place are counted. Cancelled bookings and time you blocked by hand are not.</p>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="stat"><dt>{label}</dt><dd><strong>{value}</strong><span className="muted">{note}</span></dd></div>;
}

const count = (visits: number) => `${visits.toLocaleString("en")} ${visits === 1 ? "booking" : "bookings"}`;

// Plain dates, so they are read as UTC to keep them from shifting.
const date = (day: string) => formatDay(`${day}T00:00:00Z`, "UTC");
const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
const shortDate = (day: string) =>
  formatShortDay(`${day}T00:00:00Z`, "UTC");

/** Millions are shortened to fit a card, as in ₫12.5M. The staff table has the exact total. */
export function shortPrice(amount: number, currency: string) {
  if (amount < 1_000_000) return formatPrice(amount, currency);
  return new Intl.NumberFormat("en", {
    style: "currency", currency, currencyDisplay: "narrowSymbol", notation: "compact", minimumFractionDigits: 0, maximumFractionDigits: 1,
  }).format(amount);
}

/** Every day of the period, quiet ones included. Long periods go by week, because hundreds of columns can't be read. */
function overTime(days: Props["days"], from: string, to: string): { points: Point[]; weekly: boolean } {
  const visits = new Map(days.map((d) => [d.day, d.visits]));
  const all: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) all.push(day);

  const weekly = all.length > 62;
  if (!weekly) {
    return { weekly, points: all.map((day) => ({
      key: day, label: `${WEEKDAYS[weekday(day)]}, ${date(day)}`, tick: shortDate(day), value: visits.get(day) ?? 0,
    })) };
  }
  const weeks = Array.from({ length: Math.ceil(all.length / 7) }, (_, i) => all.slice(i * 7, i * 7 + 7));
  return { weekly, points: weeks.map((week) => ({
    key: week[0], label: `${shortDate(week[0])} to ${date(week.at(-1)!)}`, tick: shortDate(week[0]),
    value: week.reduce((sum, day) => sum + (visits.get(day) ?? 0), 0),
  })) };
}
