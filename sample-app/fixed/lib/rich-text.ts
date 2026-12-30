// Review text: *italic*, **bold**, ***both*** and [text](https://link).

export type Run = { text: string; bold?: boolean; italic?: boolean; href?: string };

const TEXT = String.raw`(?:\\.|[^\\*\[\]])+`;
const PATTERN = new RegExp(
  String.raw`\[(?<linkMarks>\*{0,3})(?<link>${TEXT})\k<linkMarks>\]\((?<href>[^\s()]+)\)|(?<marks>\*{1,3})(?<marked>${TEXT})\k<marks>|(?<plain>${TEXT}|.)`,
  "gs",
);

const escape = (text: string) => text.replace(/[\\*[\]]/g, "\\$&");
const unescape = (text: string) => text.replace(/\\(.)/gs, "$1");

export function parseRichText(source: string): Run[] {
  return [...source.matchAll(PATTERN)].map(({ groups = {} }) => {
    const { link, marked, plain } = groups;
    const marks = (groups.linkMarks ?? groups.marks ?? "").length;
    const href = groups.href && webAddress(groups.href);
    return {
      text: unescape(link ?? marked ?? plain),
      ...(marks >= 2 && { bold: true }),
      ...(marks % 2 === 1 && { italic: true }),
      ...(href && { href }),
    };
  });
}

export function writeRichText(runs: Run[]): string {
  const merged: Run[] = [];
  for (const run of runs) {
    const last = merged.at(-1);
    if (last && !last.bold === !run.bold && !last.italic === !run.italic && last.href === run.href) last.text += run.text;
    else if (run.text) merged.push({ ...run });
  }
  return merged
    .map(({ text, bold, italic, href }) => {
      const marks = "*".repeat((bold ? 2 : 0) + (italic ? 1 : 0));
      const words = `${marks}${escape(text)}${marks}`;
      return href ? `[${words}](${href})` : words;
    })
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** A full http(s) address, or null. "instagram.com/me" is fine; "javascript:" and the like are not. */
export function webAddress(input: string): string | null {
  const typed = input.trim();
  if (!typed || /\s/.test(typed)) return null;
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:(?!\d)/i.test(typed) ? typed : `https://${typed}`);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".") || url.username) return null;
    return url.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  } catch {
    return null;
  }
}
