"use client";

import { useEffect, useState } from "react";

/** Days, hours and minutes left. `now` is the server's clock, so the first picture matches the page it sent. */
export function Countdown({ to, now: start }: { to: string; now: number }) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, Math.floor((Date.parse(to) - now) / 60_000));
  const parts = [
    [Math.floor(left / 1440), "Days"], [Math.floor(left / 60) % 24, "Hours"], [left % 60, "Min"],
  ] as const;
  return (
    <div className="countdown">
      {parts.map(([value, unit], i) => <span key={unit}><strong>{i ? String(value).padStart(2, "0") : value}</strong>{unit}</span>)}
    </div>
  );
}
