"use client";

export default function ErrorPage() {
  return (
    <main className="message">
      <h1>This page didn&apos;t load</h1>
      <p>Something went wrong on our side. Please try again in a moment.</p>
      <button type="button" className="button" onClick={() => window.location.reload()}>Reload</button>
    </main>
  );
}
