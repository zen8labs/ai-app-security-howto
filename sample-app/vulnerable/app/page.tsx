import Link from "next/link";
import { connection } from "next/server";
import { Avatar } from "@/components/avatar";
import { Header } from "@/components/header";
import { Icon } from "@/components/icon";
import { Reveal } from "@/components/reveal";
import { ReviewCard } from "@/components/review-card";
import { ServiceArt } from "@/components/service-art";
import { StudioChat } from "@/components/studio-chat";
import { getOpeningHours, getReviews, getServices, getStaff, getStudio } from "@/lib/data";
import { depositsEnabled } from "@/lib/deposits";
import { formatDuration, formatPrice, today } from "@/lib/format";
import { serviceTone } from "@/lib/swatch";

const WEEK = [
  [1, "Monday"], [2, "Tuesday"], [3, "Wednesday"], [4, "Thursday"], [5, "Friday"], [6, "Saturday"], [0, "Sunday"],
] as const;

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

/** "09:00" as "9", "19:30" as it is. */
const shortTime = (time: string) => time.replace(/^0/, "").replace(/:00$/, "");

export default async function Home() {
  await connection();
  const [studio, services, staff, hours, reviews] = await Promise.all([
    getStudio(), getServices(), getStaff(), getOpeningHours(), getReviews(),
  ]);
  const weekday = new Date(`${today(studio.timezone)}T00:00:00Z`).getUTCDay();
  const open = hours[weekday];
  // Four to start with, of different colours where possible.
  const fresh = services.filter((s, i) => services.findIndex((other) => serviceTone(other.name) === serviceTone(s.name)) === i);
  const featured = [...new Set([...fresh, ...services])].slice(0, 4);

  return (
    <>
      <Header name={studio.name} />
      <main>
        <section className="hero">
          <div>
            <h1>Nails that <br />feel like you.</h1>
            <p>
              A small studio with {COUNT[staff.length] ?? staff.length} {staff.length === 1 ? "artist" : "artists"}. Book in 30 seconds,{" "}
              {depositsEnabled() && studio.deposit_percent > 0 && "pay a small deposit, "}show us the design you love.
            </p>
            <div className="hero-actions">
              <Link href="/book" className="button">Book a visit <Icon name="arrow" /></Link>
              <a href="#services" className="button light">See prices</a>
            </div>
            <p className="hero-open">{open ? `Open today ${shortTime(open.opens)}\u2013${shortTime(open.closes)}` : "Closed today"}</p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <svg viewBox="0 0 54 106">
              <rect x="17" width="20" height="40" rx="5" fill="#453530" />
              <rect y="35" width="54" height="71" rx="17" fill="#fff" fillOpacity="0.42" />
              <rect x="6" y="48" width="42" height="52" rx="13" fill="#bd5d4a" />
              <ellipse cx="18" cy="62" rx="5" ry="9" fill="#fff" fillOpacity="0.45" />
            </svg>
          </div>
        </section>

        <section id="services" className="section">
          <div className="section-head"><h2>Services</h2><Link href="/book">See all {services.length}</Link></div>
          <ul className="menu">
            {featured.map((s) => (
              <li key={s.id} data-reveal>
                <Link href={`/book?service=${s.slug}`} className="service-card">
                  <ServiceArt name={s.name} />
                  <h3>{s.name}</h3>
                  <span>{formatDuration(s.duration_minutes)} · {formatPrice(s.price, studio.currency)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {reviews.length > 0 && (
          <section id="reviews" className="section">
            <div className="section-head"><h2>What clients say</h2></div>
            <ul className="reviews">
              {reviews.map((r, i) => (
                <li key={r.id} data-reveal>
                  <ReviewCard body={r.body} name={r.author_name} detail={`${r.service_name} with ${r.staff_name}`} index={i + 2} />
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="artists" className="section">
          <div className="section-head"><h2>Artists</h2></div>
          <ul className="team">
            {staff.map((person, i) => (
              <li key={person.id} data-reveal>
                <Link href={`/book?staff=${person.slug}`} className="person">
                  <Avatar name={person.name} photo={person.photo_url} index={i} />
                  <h3>{person.name}</h3>
                  <span className="muted">{person.role}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="visit" className="section" data-reveal>
          <div className="visit">
            <h2>Come by</h2>
            <Link href="/book" className="button dark">Book a visit</Link>
            <dl className="hours">
              {WEEK.map(([n, day]) => (
                <div key={day}>
                  <dt>{day}</dt>
                  <dd>{hours[n] ? `${hours[n].opens} to ${hours[n].closes}` : "Closed"}</dd>
                </div>
              ))}
            </dl>
            <address>
              {studio.address && <p>{studio.address}</p>}
              {studio.phone && <p><a href={`tel:${studio.phone.replace(/[^\d+]/g, "")}`}>{studio.phone}</a></p>}
              {studio.email && <p><a href={`mailto:${studio.email}`}>{studio.email}</a></p>}
              {studio.instagram && <p><a href={`https://instagram.com/${studio.instagram.replace(/^@/, "")}`}>@{studio.instagram.replace(/^@/, "")}</a></p>}
            </address>
          </div>
        </section>
      </main>
      <footer className="footer">{studio.name}</footer>
      <Reveal />
      <StudioChat />
    </>
  );
}
