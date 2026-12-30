import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/data";
import { supabase } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const service = request.nextUrl.searchParams.get("service");
  const staff = request.nextUrl.searchParams.get("staff");
  if (!isUuid(service) || (staff !== null && !isUuid(staff))) {
    return Response.json({ error: "Unknown service or staff member" }, { status: 400 });
  }
  const { data, error } = await supabase().rpc("available_days", {
    p_service_id: service,
    ...(staff && { p_staff_id: staff }),
  });
  if (error) {
    console.error("available_days failed:", error.message);
    return Response.json({ error: "Could not load times" }, { status: 502 });
  }
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
