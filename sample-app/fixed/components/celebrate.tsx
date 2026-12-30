"use client";

import { useEffect } from "react";

const COLORS = ["#c8644f", "#e8c37b", "#bda3d6", "#9baf94"];
// Percent across, pixels down, and a turn. Every third one is a dot.
const PIECES = [
  [18, 44, 20], [28, 20, -30], [35, 92, 0], [46, 30, 0], [57, 12, 10], [66, 32, 35], [74, 84, 0], [89, 62, -15],
  [21, 160, 0], [79, 166, -20], [11, 224, 40], [88, 226, 0],
];

/** The burst of confetti behind the tick. It falls in once, right after booking, unless someone prefers less motion. */
export function Celebrate({ fresh }: { fresh: boolean }) {
  // Taken out of the address, so reloading or sharing the page doesn't celebrate again.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.delete("new");
    url.searchParams.delete("session_id");
    window.history.replaceState(null, "", url);
  }, []);

  return (
    <span className="confetti" data-fresh={fresh} aria-hidden="true">
      {PIECES.map(([x, y, turn], i) => (
        <i
          key={i}
          data-dot={turn === 0}
          style={{ left: `${x}%`, top: y, rotate: `${turn}deg`, background: COLORS[i % COLORS.length], animationDelay: `${300 + (i % 5) * 70}ms` }}
        />
      ))}
    </span>
  );
}
