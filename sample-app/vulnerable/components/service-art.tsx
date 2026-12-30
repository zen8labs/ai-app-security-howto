import { serviceTone } from "@/lib/swatch";

/** A service's picture: its colour, with painted fingertips for hand services. Fills the box it is in. */
export function ServiceArt({ name }: { name: string }) {
  const hand = /manicure|nail/i.test(name);
  return (
    <span className="art" data-tone={serviceTone(name)} aria-hidden="true">
      {hand && (
        <svg viewBox="0 0 44 36">
          {[[1, 9], [16, 1], [31, 6]].map(([x, y], i) => (
            <g key={x}>
              <rect x={x} y={y} width="12" height="40" rx="5" fill="#fff" fillOpacity="0.88" />
              <rect className={i === 1 ? "art-accent" : "art-polish"} x={x + 1.5} y={y + 1.5} width="9" height="14" rx="4" />
            </g>
          ))}
        </svg>
      )}
    </span>
  );
}
