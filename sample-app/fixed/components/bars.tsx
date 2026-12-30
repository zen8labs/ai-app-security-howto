type Row = { key: string; label: string; value: number; text: string; detail?: string };

/** A bar chart as a list. Every bar has its number next to it, so nothing depends on seeing the bar. */
export function Bars({ rows }: { rows: Row[] }) {
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <ul className="bars">
      {rows.map((r) => (
        <li key={r.key}>
          <span className="bars-label">{r.label}</span>
          <span className="bars-value"><strong>{r.text}</strong>{r.detail && <span className="muted">{r.detail}</span>}</span>
          <span className="bars-track" aria-hidden="true">
            {r.value > 0 && <span style={{ width: `${(r.value / max) * 100}%` }} />}
          </span>
        </li>
      ))}
    </ul>
  );
}
