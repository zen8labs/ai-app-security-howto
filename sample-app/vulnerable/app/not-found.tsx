import Link from "next/link";

export default function NotFound() {
  return (
    <main className="message">
      <h1>We can&apos;t find that page</h1>
      <Link href="/" className="button">Go to the homepage</Link>
    </main>
  );
}
