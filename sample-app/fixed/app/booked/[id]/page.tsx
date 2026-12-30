import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CopyLink } from "@/components/copy-link";
import { Celebrate } from "@/components/celebrate";
import { Header } from "@/components/header";
import { Icon } from "@/components/icon";
import { ConfirmingPayment, PayDeposit } from "@/components/pay-deposit";
import { getAccount } from "@/lib/account";
import { getBooking, getStudio, isUuid } from "@/lib/data";
import { confirmReturn, depositsEnabled } from "@/lib/deposits";
import { firstName, formatDuration, formatPrice, formatShortDate, formatTime, minutesBetween } from "@/lib/format";

export const metadata: Metadata = { title: "Your booking", robots: { index: false }, referrer: "no-referrer" };

export default async function BookedPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ photos?: string | string[]; session_id?: string | string[]; new?: string | string[]; token?: string | string[] }>;
}) {
  const [{ id }, { photos, session_id: session, new: fresh, token: asked }] = await Promise.all([params, searchParams]);
  const token = isUuid(asked) ? asked : undefined;
  const [booking, studio] = await Promise.all([getBooking(id, token), getStudio()]);
  if (!booking) {
    if (isUuid(id) && !(await getAccount())) redirect(`/login?booking=${id}`); // a link without its token
    notFound();
  }
  const link = token ? `?token=${token}` : "";
  const cancelled = booking.status === "cancelled";
  const price = (amount: number) => formatPrice(amount, studio.currency);
  // Back from Stripe. The address proves nothing, so this asks Stripe, and records the payment if it is paid.
  const payment = typeof session === "string" && booking.deposit && !booking.deposit_paid && depositsEnabled()
    ? await confirmReturn(id, session) : null;
  const depositPaid = booking.deposit_paid || payment === "paid";
  const owed = !cancelled && booking.deposit && !depositPaid && new Date(booking.starts_at) > new Date() && depositsEnabled()
    ? booking.deposit : null;
  const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: studio.timezone }).format(new Date(booking.starts_at));
  // The name comes back only for people who may manage the booking.
  const you = booking.customer_name ? `, ${firstName(booking.customer_name)}` : "";

  return (
    <>
      <Header name={studio.name} />
      <main className="booked">
        {!cancelled && !owed && <Celebrate fresh={fresh === "1" || session !== undefined} />}
        {!cancelled && <span className="burst" data-waiting={!!owed}><Icon name={owed ? "day" : "check"} /></span>}
        <h1>{cancelled ? "This booking was cancelled" : owed ? "Your time is saved" : "You're booked!"}</h1>
        {!cancelled && (
          <p className="muted">
            {owed && payment ? "Your visit is confirmed once the deposit has gone through."
              : owed ? `Please pay the deposit to confirm your visit. The other ${price(booking.price - owed)} is paid at the studio.`
              : `See you ${weekday}${you}. Keep the link below to find your booking again.`}
          </p>
        )}
        {photos === "missing" && !cancelled && (
          <div className="alert" role="status">
            <p>Your appointment is booked, but not all of your design files were saved. Please bring them with you on your phone.</p>
          </div>
        )}
        <dl className="rows">
          <div><dt>Service</dt><dd>{booking.service_name} · {formatDuration(minutesBetween(booking.starts_at, booking.ends_at))}</dd></div>
          <div><dt>Artist</dt><dd>{booking.staff_name}</dd></div>
          <div><dt>When</dt><dd>{formatShortDate(booking.starts_at, studio.timezone)} · {formatTime(booking.starts_at, studio.timezone)}</dd></div>
          {studio.address && <div><dt>Where</dt><dd>{studio.address}</dd></div>}
          <div><dt>Price</dt><dd>{price(booking.price)}</dd></div>
          {booking.deposit && (
            <div><dt>Deposit</dt><dd className={depositPaid ? "paid" : undefined}>{price(booking.deposit)} {depositPaid ? "paid" : "not paid yet"}</dd></div>
          )}
        </dl>
        {cancelled && depositPaid && booking.deposit && <p className="muted">You paid a deposit of {price(booking.deposit)}. Please contact the studio about it.</p>}
        {owed && payment === "processing" && <ConfirmingPayment />}
        {payment === "mismatch" && (
          <div className="alert" role="alert"><p>We couldn&apos;t match your payment to this deposit. Please contact the studio, and don&apos;t pay again.</p></div>
        )}
        {owed && !payment && <PayDeposit id={id} token={token} amount={price(owed)} />}
        {!cancelled && <CopyLink path={`/bookings/${id}${link}`} />}
        <div className="button-pair">
          {!cancelled && <a href={`/booked/${id}/calendar${link}`} className="button light">Add to calendar</a>}
          <Link href="/bookings" className="button dark">My bookings</Link>
        </div>
        {!cancelled && <p className="muted">Plans changed? <Link href={`/bookings/${id}${link}`}>Change or cancel this booking</Link>.</p>}
      </main>
    </>
  );
}
