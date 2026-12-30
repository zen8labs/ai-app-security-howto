export const TONES = ["rose", "lavender", "sage", "honey", "mint", "pink"] as const;
export type Tone = (typeof TONES)[number];

const KNOWN: [RegExp, Tone][] = [
  [/nail art|design/i, "lavender"],
  [/pedicure|feet|foot/i, "sage"],
  [/lash|brow|stone/i, "honey"],
  [/massage/i, "mint"],
  [/facial|chrome|extension/i, "pink"],
  [/manicure|gel/i, "rose"],
];

/** The colour a service has everywhere on the site, picked from its name. */
export function serviceTone(name: string): Tone {
  const known = KNOWN.find(([words]) => words.test(name));
  if (known) return known[1];
  const sum = [...name].reduce((total, letter) => total + letter.codePointAt(0)!, 0);
  return TONES[sum % TONES.length];
}
