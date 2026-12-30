"use server";

import { revalidatePath } from "next/cache";
import { getAccount } from "@/lib/account";
import { isUuid } from "@/lib/data";
import { closeCheckout, depositsEnabled } from "@/lib/deposits";
import { parseRichText } from "@/lib/rich-text";
import { supabaseAsUser } from "@/lib/supabase";

// Anyone can call these actions, with or without the page, so each one checks who is asking.
const SIGNED_OUT = "You're not logged in any more. Please log in and try again.";

export type CancelState = { error?: string };

export async function cancelBooking(_: CancelState, form: FormData): Promise<CancelState> {
  if (!(await getAccount())) return { error: SIGNED_OUT };
  const id = form.get("id");
  if (!isUuid(id)) return { error: "We couldn't find that booking." };
  // The database only cancels it for the customer, the staff member it is with, or the owner.
  const { data: cancelled, error } = await (await supabaseAsUser()).rpc("cancel_my_booking", { p_id: id });
  if (error) {
    console.error("cancel_my_booking failed:", error.message);
    return { error: "We couldn't cancel it. Your booking still stands. Please try again." };
  }
  if (cancelled) await closePaymentPage(id);
  refreshBooking(id);
  return cancelled ? {} : { error: "This booking can no longer be cancelled here. Please contact the studio." };
}

export type MoveState = { error?: string; moved?: boolean };

export async function moveBooking(id: string, startsAt: string): Promise<MoveState> {
  if (!(await getAccount())) return { error: SIGNED_OUT };
  if (!isUuid(id) || typeof startsAt !== "string" || Number.isNaN(Date.parse(startsAt))) {
    return { error: "We couldn't find that booking or time." };
  }
  // The database checks who is asking, and that the time is still free.
  const { error } = await (await supabaseAsUser()).rpc("move_booking", { p_id: id, p_starts_at: new Date(startsAt).toISOString() });
  if (error) {
    if (error.message === "slot_taken") return { error: "That time was just taken. Your booking hasn't moved. Please pick another one." };
    if (error.message === "not_changeable") return { error: "This booking can no longer be changed here. Please contact the studio." };
    console.error("move_booking failed:", error.message);
    return { error: "We couldn't change the time. Your booking hasn't moved. Please try again." };
  }
  await closePaymentPage(id);
  refreshBooking(id);
  return { moved: true };
}

export type ReviewState = { error?: string; field?: "body" | "name"; name?: string };

export async function leaveReview(_: ReviewState, form: FormData): Promise<ReviewState> {
  const id = form.get("id");
  const name = String(form.get("name") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  if (!(await getAccount())) return { error: SIGNED_OUT, name };
  if (!isUuid(id)) return { error: "We couldn't find that booking.", name };
  if (!parseRichText(body).some((run) => run.text.trim())) return { error: "Please write a few words first.", field: "body", name };
  if (body.length > 1000) return { error: "That's a little too long. Please shorten it.", field: "body", name };
  if (!name || name.length > 100) return { error: "Please enter a name to show.", field: "name", name };

  // The database only accepts it from the customer, after the visit, once.
  const { data: saved, error } = await (await supabaseAsUser()).rpc("leave_review", { p_id: id, p_name: name, p_body: body });
  if (error) {
    console.error("leave_review failed:", error.message);
    return { error: "We couldn't post your review. Please try again.", name };
  }
  if (!saved) return { error: "This visit can't be reviewed, or already has a review.", name };
  refreshBooking(id);
  revalidatePath("/");
  return {};
}

export type NoteState = { error?: string; body?: string };

export async function addNote(_: NoteState, form: FormData): Promise<NoteState> {
  const booking = form.get("booking");
  const body = String(form.get("body") ?? "").replace(/\r\n/g, "\n").trim();
  const account = await getAccount();
  if (!account) return { error: SIGNED_OUT, body };
  if (account.role === "customer") return { error: "Only the team can add notes.", body };
  if (!isUuid(booking)) return { error: "We couldn't find that booking.", body };
  if (!body) return { error: "Please write a note first." };
  if (body.length > 500) return { error: "Please keep it under 500 characters.", body };

  // The database only accepts it from the owner and the staff member the booking is with.
  const { data: saved, error } = await (await supabaseAsUser()).rpc("add_customer_note", { p_booking: booking, p_body: body });
  if (error) console.error("add_customer_note failed:", error.message);
  if (error || !saved) return { error: "The note was not saved. Please try again.", body };
  refreshBooking(booking);
  return {};
}

export async function deleteNote(_: NoteState, form: FormData): Promise<NoteState> {
  const account = await getAccount();
  if (!account) return { error: SIGNED_OUT };
  if (account.role === "customer") return { error: "Only the team can delete notes." };
  const [booking, id] = [form.get("booking"), form.get("id")];
  if (!isUuid(booking) || !isUuid(id)) return { error: "We couldn't find that note." };
  const { data: deleted, error } = await (await supabaseAsUser()).rpc("delete_customer_note", { p_id: id });
  if (error) console.error("delete_customer_note failed:", error.message);
  if (error || !deleted) return { error: "The note was not deleted. Please try again." };
  refreshBooking(booking);
  return {};
}

/** It shows the old time, or takes money for a cancelled booking. The deposit button opens a new one. */
async function closePaymentPage(id: string) {
  if (!depositsEnabled()) return;
  await closeCheckout(id).catch((error) => console.error("closing the payment page failed:", error));
}

function refreshBooking(id: string) {
  revalidatePath("/bookings");
  revalidatePath(`/bookings/${id}`);
  revalidatePath("/schedule");
}
