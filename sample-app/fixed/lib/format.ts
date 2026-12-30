export function formatPrice(price: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    trailingZeroDisplay: "stripIfInteger",
  }).format(price);
}

/** The deposit on a price, rounded to an amount that exists in the currency. */
export function depositFor(price: number, percent: number, currency: string) {
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const unit = 10 ** Math.min(digits, 2); // the database keeps two decimals
  return Math.round((price * percent * unit) / 100) / unit;
}

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h && `${h} hr`, m && `${m} min`].filter(Boolean).join(" ");
}

export function formatTime(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date(iso));
}

export function formatDate(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "long", day: "numeric", month: "long", timeZone }).format(
    new Date(iso),
  );
}

/** With the year, for dates that may be long past. */
export function formatDay(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric", timeZone }).format(new Date(iso));
}

export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** As in "Dec 22". */
export function formatShortDay(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", timeZone }).format(new Date(iso));
}

/** As in "Tue, Dec 22". */
export function formatShortDate(iso: string, timeZone: string) {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric", month: "short", timeZone }).format(new Date(iso));
}

/** Minutes since midnight at the studio. */
export function minuteOfDay(iso: string, timeZone: string) {
  const [hours, minutes] = formatTime(iso, timeZone).split(":").map(Number);
  return hours * 60 + minutes;
}

export const minutesBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 60_000);

export const firstName = (name: string) => name.trim().split(/\s+/)[0];

/** The studio's calendar date, as 2026-12-31. */
export function today(timeZone: string, at = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }).format(at);
}

export function addDays(day: string, count: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export function isDay(value: unknown): value is string {
  return typeof value === "string" && /^20\d\d-\d\d-\d\d$/.test(value)
    && !Number.isNaN(Date.parse(value)) && addDays(value, 0) === value;
}
