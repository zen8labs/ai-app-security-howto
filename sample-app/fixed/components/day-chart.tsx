"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";

/** `label` is the full date for the tooltip and table, `tick` the short one under the chart. */
export type Point = { key: string; label: string; tick: string; value: number; pale?: boolean };

/** Columns over time. Point, tap or use the arrow keys to read one; the same numbers are in the table underneath. */
export function DayChart({ points, name, unit, bare = false }: {
  points: Point[]; name: string; unit: "Day" | "Week";
  /** Only the columns, for when there are few enough to point at. */
  bare?: boolean;
}) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...points.map((p) => p.value));
  const step = tickStep(max);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => top - i * step);
  const peak = max > 0 ? points.findIndex((p) => p.value === max) : -1;
  const every = Math.max(1, Math.ceil(points.length / 6));
  const shown = active === null ? undefined : points[active];
  const center = (i: number) => ((i + 0.5) / points.length) * 100;

  function point(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - box.left) / box.width) * points.length);
    setActive(Math.min(points.length - 1, Math.max(0, i)));
  }

  function key(e: KeyboardEvent) {
    const last = points.length - 1;
    const now = active ?? last;
    const next = { ArrowLeft: Math.max(0, now - 1), ArrowRight: Math.min(last, now + 1), Home: 0, End: last }[e.key];
    if (e.key === "Escape") setActive(null);
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
  }

  return (
    <div className="day-chart" data-bare={bare}>
      <div className="day-chart-frame">
        <div className="day-chart-scale" aria-hidden="true">
          {ticks.map((t) => <span key={t}>{t.toLocaleString("en")}</span>)}
        </div>
        <div
          className="day-chart-plot" role="group" tabIndex={0} aria-label={`${name}. Use the arrow keys to read each ${unit.toLowerCase()}.`}
          onPointerMove={point} onPointerDown={point} onKeyDown={key}
          onPointerLeave={(e) => { if (e.pointerType === "mouse") setActive(null); }}
          onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setActive((i) => i ?? points.length - 1); }}
          onBlur={() => setActive(null)}
        >
          <div className="day-chart-grid" aria-hidden="true">{ticks.map((t) => <span key={t} />)}</div>
          <div className="day-chart-columns" aria-hidden="true">
            {points.map((p, i) => (
              <span key={p.key} data-active={i === active || undefined} data-pale={p.pale}>
                {p.value > 0 && <span style={{ height: `${(p.value / top) * 100}%` }} />}
              </span>
            ))}
          </div>
          {peak >= 0 && !shown && !bare && (
            <span className="day-chart-peak" aria-hidden="true" style={{ left: `${center(peak)}%`, bottom: `${(max / top) * 100}%` }}>
              {max.toLocaleString("en")}
            </span>
          )}
          <div className="day-chart-tip" role="status" hidden={!shown} style={shown && { left: `${center(active!)}%`, translate: `-${center(active!)}% 0` }}>
            {shown && <><strong>{countBookings(shown.value)}</strong><span>{shown.label}</span></>}
          </div>
        </div>
        <div className="day-chart-dates" aria-hidden="true">
          {points.map((p, i) => i % every === 0 && (
            <span key={p.key} style={{ left: `${center(i)}%`, translate: `-${center(i)}% 0` }}>{p.tick}</span>
          ))}
        </div>
      </div>
      {!bare && <details>
        <summary className="text-link">Show as a table</summary>
        <div className="day-chart-table">
          <table className="data-table">
            <thead><tr><th scope="col">{unit}</th><th scope="col">Bookings</th></tr></thead>
            <tbody>
              {points.map((p) => <tr key={p.key}><th scope="row">{p.label}</th><td>{p.value.toLocaleString("en")}</td></tr>)}
            </tbody>
          </table>
        </div>
      </details>}
    </div>
  );
}

const countBookings = (count: number) => `${count.toLocaleString("en")} ${count === 1 ? "booking" : "bookings"}`;

/** A round, whole step that gives at most five gridlines above zero. */
function tickStep(max: number) {
  for (let unit = 1; ; unit *= 10) {
    for (const n of [1, 2, 5]) if (n * unit * 5 >= max) return n * unit;
  }
}
