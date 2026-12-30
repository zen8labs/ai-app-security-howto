import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyLink } from "@/components/copy-link";
import { Celebrate } from "@/components/celebrate";
import { Header } from "@/components/header";
import { Icon } from "@/components/icon";
import { ConfirmingPayment, PayDeposit } from "@/components/pay-deposit";
import { getBooking, getStudio } from "@/lib/data";
import { depositsEnabled, markPaid } from "@/lib/deposits";
import { firstName, formatDuration, formatPrice, formatShortDate, formatTime, minutesBetween } from "@/lib/format";

export const metadata: Metadata = { title: "Your booking", robots: { index: false }, referrer: "no-referrer" };

export default async function BookedPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ photos?: string | string[]; paid?: string | string[]; new?: string | string[] }>;
}) {
  const [{ id }, { photos, paid, new: fresh }] = await Promise.all([params, searchParams]);
  if (paid === "1") await markPaid(id); // back from Stripe
  const [booking, studio] = await Promise.all([getBooking(id), getStudio()]);
  if (!booking) notFound();
  const cancelled = booking.status === "cancelled";
  const price = (amount: number) => formatPrice(amount, studio.currency);
  const owed = !cancelled && booking.deposit && !booking.deposit_paid && new Date(booking.starts_at) > new Date() && depositsEnabled()
    ? booking.deposit : null;
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: studio.timezone }).format(new Date(booking.starts_at));
  // The name comes back only for people who may manage the booking.
  const you = booking.customer_name ? `, ${firstName(booking.customer_name)}` : "";
  const confirming = owed !== null && paid === "1"; // back from Stripe

  return (
    <>
      <Header name={studio.name} />
      <main className="booked">
        {!cancelled && !owed && <Celebrate fresh={fresh === "1" || paid === "1"} />}
        {!cancelled && <span className="burst" data-waiting={!!owed}><Icon name={owed ? "day" : "check"} /></span>}
        <h1>{cancelled ? "This booking was cancelled" : owed ? "Your time is saved" : "You're booked!"}</h1>
        {!cancelled && (
          <p className="muted">
            {owed ? `Please pay the deposit to confirm your visit. The other ${price(booking.price - owed)} is paid at the studio.`
              : `See you ${weekday}${you}. Keep the link below to find your booking again.`}
          </p>
        )}
        {photos === "missing" && !cancelled && (
          <div className="alert" role="status">
            <p>Your appointment is booked, but not all of your design photos were saved. Please bring them with you on your phone.</p>
          </div>
        )}
        <dl className="rows">
          <div><dt>Service</dt><dd>{booking.service_name} · {formatDuration(minutesBetween(booking.starts_at, booking.ends_at))}</dd></div>
          <div><dt>Artist</dt><dd>{booking.staff_name}</dd></div>
          <div><dt>When</dt><dd>{formatShortDate(booking.starts_at, studio.timezone)} · {formatTime(booking.starts_at, studio.timezone)}</dd></div>
          {studio.address && <div><dt>Where</dt><dd>{studio.address}</dd></div>}
          <div><dt>Price</dt><dd>{price(booking.price)}</dd></div>
          {booking.deposit && (
            <div><dt>Deposit</dt><dd className={booking.deposit_paid ? "paid" : undefined}>{price(booking.deposit)} {booking.deposit_paid ? "paid" : "not paid yet"}</dd></div>
          )}
        </dl>
        {cancelled && booking.deposit_paid && booking.deposit && <p className="muted">You paid a deposit of {price(booking.deposit)}. Please contact the studio about it.</p>}
        {confirming && <ConfirmingPayment />}
        {owed && !confirming && <PayDeposit id={id} amount={price(owed)} />}
        {!cancelled && <CopyLink path={`/bookings/${id}`} />}
        <div className="button-pair">
          {!cancelled && <a href={`/booked/${id}/calendar`} className="button light">Add to calendar</a>}
          <Link href="/bookings" className="button dark">My bookings</Link>
        </div>
        {!cancelled && <p className="muted">Plans changed? <Link href={`/bookings/${id}`}>Change or cancel this booking</Link>.</p>}
      </main>
    </>
  );
}
