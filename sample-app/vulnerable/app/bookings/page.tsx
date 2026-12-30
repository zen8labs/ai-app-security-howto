import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Countdown } from "@/components/countdown";
import { Header } from "@/components/header";
import { StudioChat } from "@/components/studio-chat";
import { getAccount } from "@/lib/account";
import { getBooking, getDesigns, getMyBookings, getStaff, getStudio, type MyBooking } from "@/lib/data";
import { firstName, formatDuration, formatShortDate, formatShortDay, formatTime, minutesBetween } from "@/lib/format";
import { CancelButton } from "./cancel-button";

export const metadata: Metadata = { title: "My bookings" };

export default async function BookingsPage() {
  const account = await getAccount();
  if (!account) redirect("/login");
  const [studio, bookings, staff] = await Promise.all([getStudio(), getMyBookings(), getStaff()]);
  const [next, ...later] = bookings.filter((b) => b.can_cancel).reverse();
  const earlier = bookings.filter((b) => !b.can_cancel);
  const [details, designs] = next ? await Promise.all([getBooking(next.id), getDesigns(next.id)]) : [null, []];

  const when = (b: MyBooking) => `${formatShortDate(b.starts_at, studio.timezone)}, ${formatTime(b.starts_at, studio.timezone)}`;

  return (
    <>
      <Header name={studio.name} here="bookings" />
      <main className="visits">
        <h1 className="sr-only">My bookings</h1>
        <section>
          {next ? (
            <>
              <p className="muted">{details?.customer_name ? `Hi ${firstName(details.customer_name)}, your next visit` : "Your next visit"}</p>
              <div className="next-visit">
                <div className="next-visit-top">
                  <h2><Link href={`/bookings/${next.id}`}>{formatShortDate(next.starts_at, studio.timezone)}<br />{formatTime(next.starts_at, studio.timezone)}</Link></h2>
                  {details?.deposit && <span className="pill" data-kind={details.deposit_paid ? "good" : "wait"}>{details.deposit_paid ? "Deposit paid" : "Deposit pending"}</span>}
                </div>
                <Countdown key={next.id} to={next.starts_at} now={requestTime()} />
                <p className="with-avatar">
                  <Avatar name={next.staff_name} index={staff.findIndex((p) => p.name === next.staff_name)} />
                  <span>{next.service_name} with <strong>{next.staff_name}</strong> · {formatDuration(minutesBetween(next.starts_at, next.ends_at))}</span>
                </p>
                {designs.length > 0 && (
                  <div className="design-row">
                    {designs.map((name, i) => (
                      <a key={name} className="design-tile" href={`/bookings/${next.id}/designs/${name}`} target="_blank">
                        {/* Private, so not for the image optimizer. */}
                        <img src={`/bookings/${next.id}/designs/${name}`} alt={`Design photo ${i + 1}, open full size`} />
                      </a>
                    ))}
                  </div>
                )}
                <div className="button-pair">
                  <Link href={`/bookings/${next.id}?change=1`} className="button light">Change time</Link>
                  <CancelButton key={next.id} id={next.id} what={`${next.service_name}, ${when(next)}`} />
                </div>
              </div>
            </>
          ) : (
            <div className="next-visit">
              <h2>Nothing coming up</h2>
              <p className="muted">Booked without logging in? It shows here if you gave this email address. Otherwise please contact the studio.</p>
              <Link href="/book" className="button">Book a visit</Link>
            </div>
          )}
        </section>

        <section>
          {later.length > 0 && (
            <>
              <h2 className="label">Also coming up</h2>
              <ul className="visit-list">
                {later.map((b) => (
                  <li key={b.id}>
                    <Link href={`/bookings/${b.id}`}>{b.service_name} · {when(b)}</Link>
                    <span className="muted">With {b.staff_name}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {earlier.length > 0 && (
            <>
              <h2 className="label">{earlier.some((b) => b.status === "cancelled") ? "Past and cancelled" : "Past visits"}</h2>
              <ul className="visit-list">
                {earlier.map((b) => (
                  <li key={b.id} data-off={b.status === "cancelled"}>
                    <Link href={`/bookings/${b.id}`}>{b.service_name} · {formatShortDay(b.starts_at, studio.timezone)}</Link>
                    {b.can_review
                      ? <Link href={`/bookings/${b.id}#review`} className="text-link" aria-label={`Write a review for ${b.service_name}, ${when(b)}`}>Write a review</Link>
                      : <span className="muted">{b.status === "cancelled" ? "Cancelled" : new Date(b.ends_at) <= new Date() ? "Reviewed" : "Now"}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </main>
      <StudioChat />
    </>
  );
}

const requestTime = () => Date.now();
