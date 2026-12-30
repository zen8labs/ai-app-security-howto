import "server-only";
import { cache } from "react";
import { supabase, supabaseAsUser } from "./supabase";

function must<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error || data == null) throw new Error(error?.message ?? "No data returned");
  return data;
}

export const getStudio = cache(async () =>
  must(await supabase().from("studio_settings").select("*").single()),
);

export const getServices = cache(async () =>
  must(
    await supabase()
      .from("services")
      .select("id, slug, name, category, description, price, duration_minutes, photo_url")
      .order("sort_order"),
  ),
);

export const getStaff = cache(async () => {
  const rows = must(
    await supabase()
      .from("staff")
      .select("id, slug, name, role, photo_url, staff_services(service_id)")
      .order("sort_order"),
  );
  return rows.map(({ staff_services, ...person }) => ({
    ...person,
    serviceIds: staff_services.map((s) => s.service_id),
  }));
});

/** Opening hours per weekday (0 = Sunday), taken from when staff are working. */
export const getOpeningHours = cache(async () => {
  const rows = must(await supabase().from("staff_hours").select("weekday, starts, ends"));
  return Array.from({ length: 7 }, (_, weekday) => {
    const day = rows.filter((r) => r.weekday === weekday);
    if (day.length === 0) return null;
    return {
      opens: day.map((r) => r.starts).sort()[0].slice(0, 5),
      closes: day.map((r) => r.ends).sort().at(-1)!.slice(0, 5),
    };
  });
});

/** One booking, for people who may manage it or who have the token from its link. Null for everyone else. */
export const getBooking = cache(async (id: string, token?: unknown) => {
  if (!isUuid(id)) return null;
  return must(await (await supabaseAsUser()).rpc("get_booking", { p_id: id, ...(isUuid(token) && { p_token: token }) }))[0] ?? null;
});

/** The design files of a booking. Empty for anyone the database doesn't show them to. */
export const getDesigns = async (booking: string) =>
  must(await (await supabaseAsUser()).rpc("booking_files", { p_booking: booking }));
export type DesignFile = Awaited<ReturnType<typeof getDesigns>>[number];

/** The signed-in customer's own bookings, latest first. */
export const getMyBookings = async () => must(await (await supabaseAsUser()).rpc("my_bookings"));

/** Some days (31 at most) from the given one. The database returns everyone's for the owner, and only their own for staff. */
export const getSchedule = async (from: string, days: number) =>
  must(await (await supabaseAsUser()).rpc("schedule", { p_from: from, p_days: days }));

/** The newest reviews, for the homepage. */
export const getReviews = async () => must(await supabase().rpc("latest_reviews"));

/** The team's notes about the customer of this booking. Empty for anyone the database doesn't show them to. */
export const getCustomerNotes = async (booking: string) =>
  must(await (await supabaseAsUser()).rpc("customer_notes_for", { p_booking: booking }));

/** Customers whose name, phone or notes contain every word, one entry per phone number. The database returns nothing to anyone but the owner. */
export const findCustomers = async (query: string) =>
  must(await (await supabaseAsUser()).rpc("find_customers", { p_query: query }));

/** The owner's reports. Days are the studio's calendar dates, both included. The database returns nothing to anyone else. */
export const getRevenueByStaff = async (from: string, to: string) =>
  must(await (await supabaseAsUser()).rpc("revenue_by_staff", { p_from: from, p_to: to }));
export const getVisitsByDay = async (from: string, to: string) =>
  must(await (await supabaseAsUser()).rpc("visits_by_day", { p_from: from, p_to: to }));

type ExportedCustomer = {
  phone_key: string; name: string; other_names: string[]; phone: string; email: string | null;
  visits: number; spent: number; last_visit: string | null; next_visit: string | null;
};

/** Every customer, for the owner's export. */
export const exportCustomers = async () =>
  must(await (await supabaseAsUser()).rpc("export_customers")) as ExportedCustomer[];

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

export type Studio = Awaited<ReturnType<typeof getStudio>>;
export type Service = Awaited<ReturnType<typeof getServices>>[number];
export type MyBooking = Awaited<ReturnType<typeof getMyBookings>>[number];
export type Person = Awaited<ReturnType<typeof getStaff>>[number];
export type ScheduleEntry = Awaited<ReturnType<typeof getSchedule>>[number];
