import { Avatar } from "@/components/avatar";
import { DayChart } from "@/components/day-chart";
import { getRevenueByStaff, getSchedule, getStaff, getVisitsByDay, type ScheduleEntry, type Studio } from "@/lib/data";
import { addDays, formatDay } from "@/lib/format";
import { shortPrice } from "./dashboard";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekday = (day: string) => WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()];

/** The last seven days next to the seven before them. Revenue and bookings count visits that are over. */
export async function WeekOverview({ from, to, studio }: { from: string; to: string; studio: Studio }) {
  const start = addDays(from, -7);
  const [staff, staffBefore, visits, schedule, team] = await Promise.all([
    getRevenueByStaff(from, to), getRevenueByStaff(start, addDays(from, -1)), getVisitsByDay(start, to), getSchedule(start, 14), getStaff(),
  ]);

  const revenue = staff.reduce((sum, s) => sum + s.revenue, 0);
  const revenueBefore = staffBefore.reduce((sum, s) => sum + s.revenue, 0);
  const visitsOn = new Map(visits.map((v) => [v.day, v.visits]));
  const points = Array.from({ length: 14 }, (_, i) => {
    const day = addDays(start, i);
    return { key: day, label: `${weekday(day)}, ${formatDay(`${day}T00:00:00Z`, "UTC")}`, tick: weekday(day).slice(0, 1), value: visitsOn.get(day) ?? 0, pale: i < 7 };
  });
  const total = (part: typeof points) => part.reduce((sum, p) => sum + p.value, 0);
  const [before, now] = [total(points.slice(0, 7)), total(points.slice(7))];
  const busiest = points.slice(7).reduce((a, b) => (b.value > a.value ? b : a));

  const bookings = schedule.filter((r) => r.kind === "booking");
  const [lastWeek, thisWeek] = [bookings.filter((r) => r.day < from), bookings.filter((r) => r.day >= from)];
  const [paidBefore, paid] = [paidShare(lastWeek), paidShare(thisWeek)];
  const cancelled = (rows: ScheduleEntry[]) => rows.filter((r) => r.status === "cancelled").length;
  const top = Math.max(1, ...staff.map((s) => s.revenue));

  return (
    <div className="dash">
      <dl className="stats">
        <Stat label="Revenue this week" value={shortPrice(revenue, studio.currency)}
          change={revenueBefore > 0 ? Math.round(((revenue - revenueBefore) / revenueBefore) * 100) : null} unit={(n) => `${n}% vs last week`} />
        <Stat label="Bookings" value={now.toLocaleString("en")} change={now - before} unit={(n, up) => `${n} ${up ? "more" : "fewer"}`} />
        <Stat label="Deposits paid" value={paid === null ? "–" : `${paid}%`} change={paid === null || paidBefore === null ? null : paid - paidBefore} unit={(n) => `${n} pts`} />
        <Stat label="Cancellations" value={cancelled(thisWeek).toLocaleString("en")} change={cancelled(thisWeek) - cancelled(lastWeek)} unit={(n, up) => `${n} ${up ? "more" : "fewer"}`} upIsBad />
      </dl>

      <div className="week-panels">
        <section className="panel">
          <div className="panel-head"><h2>Bookings per day</h2><span className="muted">last 14 days</span></div>
          <DayChart points={points} name="Bookings per day" unit="Day" bare />
          <p className="legend">
            <span data-pale>Last week</span><span>This week</span>
            {busiest.value > 0 && <span className="muted">Busiest: {weekday(busiest.key)}</span>}
          </p>
        </section>
        <section id="staff" className="panel">
          <div className="panel-head"><h2>Staff this week</h2><span className="muted">revenue</span></div>
          <table className="artist-table">
            <thead><tr><th scope="col">Artist</th><th scope="col">Bookings</th><th scope="col">Revenue</th><td /></tr></thead>
            <tbody>
              {staff.map((s) => (
                <tr key={s.staff_id}>
                  <th scope="row"><span className="with-avatar"><Avatar name={s.staff_name} index={team.findIndex((p) => p.id === s.staff_id)} />{s.staff_name}</span></th>
                  <td>{s.visits.toLocaleString("en")}</td>
                  <td>{shortPrice(s.revenue, studio.currency)}</td>
                  <td><span className="share-track" aria-hidden="true"><span style={{ width: `${(s.revenue / top) * 100}%` }} /></span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

/** Of the bookings that asked for a deposit, how many percent paid it. */
function paidShare(rows: ScheduleEntry[]) {
  const asked = rows.filter((r) => r.status !== "cancelled" && r.deposit_paid !== null);
  return asked.length ? Math.round((asked.filter((r) => r.deposit_paid).length / asked.length) * 100) : null;
}

function Stat({ label, value, change, unit, upIsBad = false }: {
  label: string; value: string;
  /** Compared with the week before. Null when there is nothing to compare with. */
  change: number | null;
  unit: (size: number, up: boolean) => string;
  upIsBad?: boolean;
}) {
  const up = (change ?? 0) > 0;
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd>
        <strong>{value}</strong>
        {change ? <span data-good={up !== upIsBad}><span aria-hidden="true">{up ? "▲" : "▼"}</span> <span className="sr-only">{up ? "Up" : "Down"} </span>{unit(Math.abs(change), up)}</span>
          : <span className="muted">{change === 0 ? "Same as last week" : "Nothing to compare yet"}</span>}
      </dd>
    </div>
  );
}
