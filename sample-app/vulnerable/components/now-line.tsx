"use client";

import { useEffect, useState } from "react";
import { formatTime, minuteOfDay } from "@/lib/format";

/** Where we are in the day. `now` is the server's clock, so the first picture matches the page it sent. */
export function NowLine({ now: start, opens, closes, timeZone }: { now: string; opens: number; closes: number; timeZone: string }) {
  const [now, setNow] = useState(start);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date().toISOString()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const minute = minuteOfDay(now, timeZone);
  if (minute < opens || minute > closes) return null;
  return <div className="now-line" style={{ "--at": minute - opens } as React.CSSProperties}><span>Now {formatTime(now, timeZone)}</span></div>;
}
