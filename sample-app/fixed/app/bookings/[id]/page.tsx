import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { DesignFileLink } from "@/components/design-file";
import { Header } from "@/components/header";
import { getAccount } from "@/lib/account";
import { getBooking, getCustomerNotes, getDesigns, getStaff, getStudio, isUuid } from "@/lib/data";
import { formatDate, formatDay, formatPrice, formatShortDay, formatTime, telLink as tel } from "@/lib/format";
import { PayDeposit } from "@/components/pay-deposit";
import { depositsEnabled } from "@/lib/deposits";
import { ServiceArt } from "@/components/service-art";
import { RichText } from "@/components/rich-text";
import { Manage } from "./manage";
import { CustomerNotes } from "./notes";
import { ReviewForm } from "./review";

// Whoever has the link, with its token, can open this page, so it stays out of search engines and other sites' logs.
export const metadata: Metadata = { title: "Booking", robots: { index: false }, referrer: "no-referrer" };

export default async function BookingPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ change?: string | string[]; token?: string | string[] }>;
}) {
  const [{ id }, { change, token: asked }] = await Promise.all([params, searchParams]);
  const token = isUuid(asked) ? asked : undefined;
  const [booking, studio, account, staff] = await Promise.all([getBooking(id, token), getStudio(), getAccount(), getStaff()]);
  if (!booking) {
    if (isUuid(id) && !account) redirect(`/login?booking=${id}`); // a link without its token
    notFound();
  }
  const cancelled = booking.status === "cancelled";
  const team = account && account.role !== "customer" && booking.can_manage;
  const [notes, designs] = await Promise.all([
    team ? getCustomerNotes(id) : null,
    booking.can_manage ? getDesigns(id) : [],
  ]);
  const artist = staff.findIndex((p) => p.name === booking.staff_name);
  const ended = new Date(booking.ends_at) <= new Date();
  const started = new Date(booking.starts_at) <= new Date();

  return (
    <>
      <Header name={studio.name} here={account?.role === "customer" ? "bookings" : undefined} />
      <main className="account booking-page">
        {account && (
          account.role === "customer"
            ? <Link href="/bookings" className="text-link">My bookings</Link>
            : <Link href="/schedule" className="text-link">Schedule</Link>
        )}
        {booking.can_review && (
          <section id="review" className="review-section">
            <h1>How was your visit?</h1>
            <p className="with-avatar muted"><Avatar name={booking.staff_name} index={artist} />{booking.service_name} with {booking.staff_name} · {formatShortDay(booking.starts_at, studio.timezone)}</p>
            <ReviewForm id={id} name={booking.customer_name} />
          </section>
        )}
        <div className="booking-title">
          <span className="thumb"><ServiceArt name={booking.service_name} /></span>
          {booking.can_review ? <h2>{booking.service_name}</h2> : <h1>{booking.service_name}</h1>}
        </div>
        {cancelled && <div className="alert" role="status"><p>This booking was cancelled.</p></div>}
        <dl className="rows">
          <div>
            <dt>When</dt>
            <dd>{formatDate(booking.starts_at, studio.timezone)}, {formatTime(booking.starts_at, studio.timezone)} to {formatTime(booking.ends_at, studio.timezone)}</dd>
          </div>
          <div><dt>With</dt><dd>{booking.staff_name}</dd></div>
          <div><dt>Price</dt><dd>{formatPrice(booking.price, studio.currency)}</dd></div>
          {booking.deposit && <div><dt>Deposit</dt><dd>{formatPrice(booking.deposit, studio.currency)}, {booking.deposit_paid ? "paid" : "not paid"}</dd></div>}
          {studio.address && <div><dt>Where</dt><dd>{studio.address}</dd></div>}
          {booking.customer_name && <div><dt>Booked for</dt><dd>{booking.customer_name}, <a href={tel(booking.customer_phone)}>{booking.customer_phone}</a></dd></div>}
          {booking.note && <div><dt>Note</dt><dd>{booking.note}</dd></div>}
        </dl>
        {booking.deposit && !booking.deposit_paid && !cancelled && !started && !team && depositsEnabled() && (
          <PayDeposit id={id} token={token} amount={formatPrice(booking.deposit, studio.currency)} />
        )}
        {designs.length > 0 && (
          <section className="design-section">
            <h2>{team ? "The design they want" : "The design you want"}</h2>
            <ul className="design-list">
              {designs.map((file, i) => <li key={file.path}><DesignFileLink booking={id} file={file} index={i} /></li>)}
            </ul>
          </section>
        )}
        {booking.can_change && <Manage id={id} staffName={booking.staff_name} timeZone={studio.timezone} start={change === "1"} />}
        {notes && (
          <CustomerNotes
            booking={id}
            customer={booking.customer_name}
            notes={notes.map((n) => ({ id: n.id, body: n.body, canDelete: n.can_delete, by: `${n.author_name}, ${formatDay(n.created_at, studio.timezone)}` }))}
          />
        )}
        {booking.review && (
          <section className="review-section" role="status">
            <h2>{team ? "Their review" : "Thank you for your review"}</h2>
            <RichText source={booking.review} />
          </section>
        )}
        {ended && !cancelled && !account && (
          <p className="muted">Was this your visit? <Link href={`/login?booking=${id}`}>Sign in</Link> with the email you booked with to leave a review.</p>
        )}
        {!cancelled && !started && (
          <>
            <a href={`/booked/${id}/calendar${token ? `?token=${token}` : ""}`} className="button light">Add to calendar</a>
            {!booking.can_manage && (
              <p className="muted">
                {account
                  ? "Only the person who booked and the studio can change this booking."
                  : <>Is this your booking? <Link href={`/login?booking=${id}`}>Sign in</Link> with the email you booked with to change or cancel it.</>}
                {" "}No email on it? {studio.phone ? <>Call <a href={tel(studio.phone)}>{studio.phone}</a>.</> : "Contact the studio."}
              </p>
            )}
          </>
        )}
      </main>
    </>
  );
}
