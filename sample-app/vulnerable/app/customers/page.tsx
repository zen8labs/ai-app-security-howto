import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CustomerSearch } from "@/components/customer-search";
import { Shell } from "@/components/shell";
import { getAccount, homeOf } from "@/lib/account";
import { findCustomers, getStudio } from "@/lib/data";
import { formatDay, telLink } from "@/lib/format";

// The address holds what was searched for, so it is kept out of other sites' logs.
export const metadata: Metadata = { title: "Customers", referrer: "no-referrer" };

const LIMIT = 50; // find_customers stops here

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (account.role !== "owner") redirect(homeOf(account));

  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const [studio, customers] = await Promise.all([getStudio(), query ? findCustomers(query) : []]);

  return (
    <>
      <Shell name={studio.name} account={account} here="customers">
        <div className="workspace-head"><h1>Customers</h1><CustomerSearch query={query} /></div>
        {!query && <p className="muted">Search for someone to see their visits and notes.</p>}
        {query && (
          <p className="muted search-count" role="status">
            {customers.length === 0 ? `Nobody found for “${query}”. Try part of the name or number.`
              : customers.length === LIMIT ? `Showing the first ${LIMIT}. Add another word to narrow it down.`
              : `${customers.length} ${customers.length === 1 ? "customer" : "customers"}`}
          </p>
        )}
        <ul className="booking-list">
          {customers.map((c) => (
            <li key={c.booking_id} className="booking-card customer-card">
              <div className="choice-text">
                <strong><Link href={`/bookings/${c.booking_id}`} className="card-link">{c.name}</Link></strong>
                {c.other_names.length > 0 && <span className="muted">Also booked as {c.other_names.join(", ")}</span>}
                <span><a href={telLink(c.phone)}>{c.phone}</a></span>
                <span className="muted">
                  {[
                    c.next_visit && `Next visit ${formatDay(c.next_visit, studio.timezone)}`,
                    c.last_visit
                      ? `${c.visits} past ${c.visits === 1 ? "visit" : "visits"}, last on ${formatDay(c.last_visit, studio.timezone)}`
                      : "No past visits",
                  ].filter(Boolean).join(". ")}
                </span>
                {c.team_notes.map((note, i) => <span key={i} className="team-note">{note}</span>)}
                {c.booking_notes.map((note, i) => <span key={i} className="muted">Wrote when booking: {note}</span>)}
              </div>
            </li>
          ))}
        </ul>
      </Shell>
    </>
  );
}
