import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { isSessionCookie, supabaseAsUser } from "./supabase";

export type Account = { email: string; role: "owner" | "staff" | "customer"; staffName: string | null };

/** Who is signed in, or null. The database checks the session; nothing here is taken from the cookie. */
export const getAccount = cache(async (): Promise<Account | null> => {
  if (!(await cookies()).getAll().some(isSessionCookie)) return null;
  const client = await supabaseAsUser();
  if (!(await client.auth.getSession()).data.session) return null;
  const { data, error, status } = await client.rpc("my_account");
  if (status === 401) return null;
  if (error) throw new Error(error.message);
  const row = data[0];
  return row ? { email: row.email, role: row.role as Account["role"], staffName: row.staff_name } : null;
});

export const homeOf = (account: Account) => (account.role === "customer" ? "/bookings" : "/schedule");
