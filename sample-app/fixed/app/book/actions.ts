"use server";

import { redirect, RedirectType } from "next/navigation";
import { getAccount } from "@/lib/account";
import { isUuid } from "@/lib/data";
import { DESIGN_TYPES, MAX_DESIGNS } from "@/lib/designs";
import { depositsEnabled, openCheckout, requestDeposit } from "@/lib/deposits";
import { supabaseAsUser } from "@/lib/supabase";

export type BookingState = {
  error?: string;
  field?: "name" | "phone" | "email";
  slotTaken?: boolean;
  values?: { name: string; phone: string; email: string; note: string };
  /** Booked. The browser now sends its files to these links (null: no link for that file), then goes to the next page. */
  uploads?: { links: (string | null)[]; next: string; nextIfMissing: string };
};

export async function bookAppointment(_: BookingState, form: FormData): Promise<BookingState> {
  const text = (key: string) => String(form.get(key) ?? "").trim();
  const values = { name: text("name"), phone: text("phone"), email: text("email"), note: text("note").slice(0, 500) };
  const service = text("service");
  const staff = text("staff");
  const startsAt = new Date(text("startsAt"));

  if (!isUuid(service) || (staff && !isUuid(staff)) || Number.isNaN(startsAt.getTime())) {
    return { error: "Something is missing from this booking. Please choose your service and time again.", values };
  }
  if (!values.name || values.name.length > 100) {
    return { error: "Please enter your name.", field: "name", values };
  }
  const digits = values.phone.replace(/\D/g, "").length;
  if (digits < 8 || digits > 15 || values.phone.length > 30) {
    return { error: "Please enter a full phone number, 8 to 15 digits.", field: "phone", values };
  }
  if (values.email && (!/^\S+@\S+\.\S+$/.test(values.email) || values.email.length > 200)) {
    return { error: "That email doesn't look right. You can also leave it empty.", field: "email", values };
  }

  const client = await supabaseAsUser();
  const { data: booked, error } = await client.rpc("book_appointment", {
    p_service_id: service,
    p_starts_at: startsAt.toISOString(),
    p_name: values.name,
    p_phone: values.phone,
    p_email: values.email,
    p_note: values.note,
    ...(staff && { p_staff_id: staff }),
  }).single();

  if (error) {
    if (error.message === "slot_taken") {
      return { error: "Someone just booked that time. Please pick another one.", slotTaken: true, values };
    }
    if (error.message === "too_many_bookings") {
      return { error: "This phone number already has 5 upcoming bookings. Please contact the studio to add more.", values };
    }
    console.error("book_appointment failed:", error.message);
    return { error: "We couldn't save your booking. Nothing was booked. Please try again.", values };
  }

  const { booking_id: id, booking_token: token } = booked;

  // The browser sends the files to storage itself. The form only says what kind each one is.
  const types = form.getAll("designs").slice(0, MAX_DESIGNS).map(String);
  const links = await uploadLinks(client, id, types);

  // The appointment is made by now, so if Stripe can't be reached, the next page has a button to pay the deposit.
  let checkout: string | null = null;
  try {
    if (depositsEnabled() && (await requestDeposit(id))) checkout = await openCheckout(id);
  } catch (error) {
    console.error("asking for the deposit failed:", error);
  }
  const page = `/booked/${id}?token=${token}&new=1`;
  // With files missing, they first see the page that says so.
  if (links.length > 0) return { uploads: { links, next: checkout ?? page, nextIfMissing: `${page}&photos=missing` } };
  // Replaces the form, so the back button doesn't lead to booking the same time twice.
  redirect(checkout ?? page, RedirectType.replace);
}

/** A signed link per file, into the folder of whoever is signed in. Null for a file that can't be added. */
async function uploadLinks(client: Awaited<ReturnType<typeof supabaseAsUser>>, booking: string, types: string[]): Promise<(string | null)[]> {
  if (types.length === 0) return [];
  try {
    const user = (await getAccount()) && (await client.auth.getClaims()).data?.claims.sub;
    return await Promise.all(types.map(async (type, i) => {
      if (!user || !DESIGN_TYPES.includes(type)) return null;
      const { data, error } = await client.storage.from("designs").createSignedUploadUrl(`${user}/${booking}/${i + 1}`);
      if (error) console.error("making an upload link failed:", error.message);
      return data?.signedUrl ?? null;
    }));
  } catch (error) {
    console.error("making upload links failed:", error);
    return types.map(() => null);
  }
}
