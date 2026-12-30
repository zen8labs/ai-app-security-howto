import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CustomerSearch } from "@/components/customer-search";
import { Shell } from "@/components/shell";
import { getAccount, homeOf } from "@/lib/account";
import { getRevenueByStaff, getStudio, getVisitsByDay } from "@/lib/data";
import { addDays, formatDay, formatShortDay, minuteOfDay, today } from "@/lib/format";
import { Dashboard } from "./dashboard";
import { WeekOverview } from "./week";

export const metadata: Metadata = { title: "Overview" };

const PERIODS = [
  { id: "week", label: "Last 7 days" },
  { id: "this-month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "year", label: "Last 12 months" },
] as const;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ period?: string | string[] }> }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  // Decided here on the server, before anything is loaded, so nothing reaches the wrong browser.
  if (account.role !== "owner") redirect(homeOf(account));

  const { period: asked } = await searchParams;
  const period = PERIODS.find((p) => p.id === asked) ?? PERIODS[0];
  const studio = await getStudio();
  const [from, to] = range(period.id, today(studio.timezone));
  const hour = Math.floor(minuteOfDay(new Date().toISOString(), studio.timezone) / 60);
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  // Plain dates, so they are read as UTC to keep them from shifting.
  const date = (day: string) => (from.slice(0, 4) === to.slice(0, 4) ? formatShortDay : formatDay)(`${day}T00:00:00Z`, "UTC");

  return (
    <Shell name={studio.name} account={account} here="overview">
      <div className="workspace-head">
        <div>
          <h1>{greeting}{account.staffName && `, ${account.staffName}`}</h1>
          <p className="muted">{date(from)} – {date(to)} · everything at {studio.name}</p>
        </div>
        <CustomerSearch />
        {/* A plain link: Link would fetch the file ahead of time. */}
        <a href="/reports/customers" className="button dark" title="Opens in Excel, Numbers or Google Sheets. It holds personal details, so be careful where you keep it.">Export customers</a>
      </div>
      <nav className="chips" aria-label="Period">
        {PERIODS.map((p) => (
          <Link key={p.id} href={p === PERIODS[0] ? "/reports" : `/reports?period=${p.id}`} aria-current={p === period ? "page" : undefined}>{p.label}</Link>
        ))}
      </nav>
      {period.id === "week"
        ? <WeekOverview from={from} to={to} studio={studio} />
        : <Dashboard staff={await getRevenueByStaff(from, to)} days={await getVisitsByDay(from, to)} from={from} to={to} currency={studio.currency} />}
    </Shell>
  );
}

/** First and last day, both included. */
function range(period: (typeof PERIODS)[number]["id"], now: string): [string, string] {
  const monthStart = (day: string) => `${day.slice(0, 7)}-01`;
  if (period === "week") return [addDays(now, -6), now];
  if (period === "year") return [addDays(now, -363), now]; // 52 whole weeks, so the weekly chart has no part week
  if (period === "this-month") return [monthStart(now), now];
  const end = addDays(monthStart(now), -1);
  return [monthStart(end), end];
}
