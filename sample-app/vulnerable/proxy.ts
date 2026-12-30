import { NextResponse, type NextRequest } from "next/server";
import { isSessionCookie, supabaseWithCookies } from "@/lib/supabase";

// Keeps people signed in: renews the session when it has expired. It decides nothing
// about access. The pages and the database functions do that.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!request.cookies.getAll().some(isSessionCookie)) return response;

  const client = supabaseWithCookies({
    getAll: () => request.cookies.getAll(),
    setAll: (list, headers) => {
      for (const { name, value } of list) request.cookies.set(name, value);
      response = NextResponse.next({ request });
      for (const { name, value, options } of list) response.cookies.set(name, value, options);
      for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
    },
  });
  await client.auth.getSession();
  return response;
}

export const config = {
  matcher: ["/((?!_next/|photos/|api/|icon.svg|favicon.ico).*)"],
};
