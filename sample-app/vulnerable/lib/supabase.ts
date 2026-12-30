import "server-only";
import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "./database.types";

// API_URL and PUBLISHABLE_KEY are the names the local Supabase CLI writes to .env.local.
function config() {
  const url = process.env.SUPABASE_URL ?? process.env.API_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (see .env.example).");
  }
  return { url, key };
}

/** For public content: the menu, the team, free times. */
export function supabase() {
  const { url, key } = config();
  return createClient<Database>(url, key, { auth: { persistSession: false } });
}

const secretKey = () => process.env.SUPABASE_SECRET_KEY || process.env.SECRET_KEY;
export const hasSecretKey = () => Boolean(secretKey());

/** Can read and change everything. Only for recording deposits (lib/deposits.ts), never for showing data to visitors. */
export function supabaseAsServer() {
  const key = secretKey();
  if (!key) throw new Error("Set SUPABASE_SECRET_KEY (see .env.example).");
  return createClient<Database>(config().url, key, { auth: { persistSession: false } });
}

/** Acts as whoever these cookies belong to. */
export function supabaseWithCookies(methods: CookieMethodsServer) {
  const { url, key } = config();
  return createServerClient<Database>(url, key, {
    cookies: methods,
    // Only the server reads the session, so scripts in the page can't.
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" },
  });
}

/** Acts as the person making this request, or as a visitor when nobody is signed in. */
export async function supabaseAsUser() {
  const store = await cookies();
  return supabaseWithCookies({
    getAll: () => store.getAll(),
    setAll: (list) => {
      try {
        for (const { name, value, options } of list) store.set(name, value, options);
      } catch {
        // Pages can't set cookies. proxy.ts has already renewed the session by then.
      }
    },
  });
}

export const isSessionCookie = ({ name }: { name: string }) => /^sb-.+-auth-token(\.\d+)?$/.test(name);
