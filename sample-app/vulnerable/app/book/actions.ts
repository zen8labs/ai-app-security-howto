"use server";

import { redirect, RedirectType } from "next/navigation";
import { isUuid } from "@/lib/data";
import { MAX_DESIGNS } from "@/lib/designs";
import { depositsEnabled, openCheckout, requestDeposit } from "@/lib/deposits";
import { supabaseAsUser } from "@/lib/supabase";

export type BookingState = {
  error?: string;
  field?: "name" | "phone" | "email";
  slotTaken?: boolean;
  values?: { name: string; phone: string; email: string; note: string };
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
  const { data: id, error } = await client.rpc("book_appointment", {
    p_service_id: service,
    p_starts_at: startsAt.toISOString(),
    p_name: values.name,
    p_phone: values.phone,
    p_email: values.email,
    p_note: values.note,
    ...(staff && { p_staff_id: staff }),
  });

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

  // The appointment is made by now, so a photo that fails must not look like a failed booking.
  const photos = form.getAll("designs").slice(0, MAX_DESIGNS);
  const saved = await Promise.all(photos.map((photo, i) => saveDesign(client, `${id}/${i + 1}.jpg`, photo)));
  const photosMissing = saved.includes(false);

  // The same goes for the deposit: if Stripe can't be reached, the next page has a button to pay it.
  let checkout: string | null = null;
  try {
    // With photos missing, they first see the page that says so.
    if (depositsEnabled() && (await requestDeposit(id)) && !photosMissing) checkout = await openCheckout(id);
  } catch (error) {
    console.error("asking for the deposit failed:", error);
  }
  // Replaces the form, so the back button doesn't lead to booking the same time twice.
  if (checkout) redirect(checkout, RedirectType.replace);
  redirect(`/booked/${id}?new=1${photosMissing ? "&photos=missing" : ""}`);
}

async function saveDesign(client: Awaited<ReturnType<typeof supabaseAsUser>>, path: string, photo: FormDataEntryValue) {
  try {
    if (typeof photo === "string") return false;
    const bytes = new Uint8Array(await photo.arrayBuffer());
    const { error } = await client.storage.from("designs").upload(path, bytes, { contentType: photo.type });
    if (error) console.error("saving a design photo failed:", error.message);
    return !error;
  } catch (error) {
    console.error("saving a design photo failed:", error);
    return false;
  }
}
