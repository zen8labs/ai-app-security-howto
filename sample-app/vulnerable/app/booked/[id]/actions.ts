"use server";

import { redirect } from "next/navigation";
import { isUuid } from "@/lib/data";
import { depositsEnabled, openCheckout } from "@/lib/deposits";

export type PayState = { error?: string };

export async function payDeposit(_: PayState, form: FormData): Promise<PayState> {
  const id = form.get("id");
  if (!isUuid(id) || !depositsEnabled()) return { error: "This deposit can't be paid online right now. Please contact the studio." };
  let url: string | null;
  try {
    url = await openCheckout(id);
  } catch (error) {
    console.error("opening the payment page failed:", error);
    return { error: "We couldn't open the payment page. You haven't been charged. Please try again." };
  }
  redirect(url ?? `/booked/${id}`);
}
