"use server";

import { redirect } from "next/navigation";
import { isUuid } from "@/lib/data";
import { supabaseAsUser } from "@/lib/supabase";

export type LoginState = { step: "email" | "code"; email?: string; error?: string };

export async function signIn(previous: LoginState, form: FormData): Promise<LoginState> {
  const intent = form.get("intent");
  if (intent === "restart") return { step: "email", email: previous.email };

  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200) {
    return { step: "email", email, error: "Please enter your email address." };
  }
  const { auth } = await supabaseAsUser();

  if (intent !== "verify") {
    const { error } = await auth.signInWithOtp({ email });
    if (!error) return { step: "code", email };
    console.error("signInWithOtp failed:", error.code, error.message);
    const wait = error.status === 429;
    return {
      step: previous.step,
      email,
      error: wait ? "Please wait a minute before asking for another code." : "We couldn't send the code. Please try again.",
    };
  }

  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!/^\d{6,10}$/.test(token)) return { step: "code", email, error: "Please enter the code from the email." };
  const { error } = await auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    if (error.status === 429) return { step: "code", email, error: "Too many tries. Please wait a few minutes." };
    if (error.code !== "otp_expired") console.error("verifyOtp failed:", error.code, error.message);
    return { step: "code", email, error: "That code is wrong or has expired. Check it, or ask for a new one." };
  }
  const booking = form.get("booking");
  if (isUuid(booking)) redirect(`/bookings/${booking}`); // the booking they came from
  const next = String(form.get("next") ?? "");
  if (next.startsWith("/book?")) redirect(next); // the booking they were making
  redirect("/login"); // sends each person on to their own page
}

export async function signOut() {
  const { auth } = await supabaseAsUser();
  await auth.signOut({ scope: "local" });
  redirect("/");
}
