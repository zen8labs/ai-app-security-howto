import { getAccount } from "@/lib/account";
import { isUuid } from "@/lib/data";
import { supabaseAsUser } from "@/lib/supabase";

/** The times this booking can move to, for the people who may move it. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAccount())) return Response.json({ error: "Please log in" }, { status: 401 });
  const { id } = await params;
  if (!isUuid(id)) return Response.json({ error: "Booking not found" }, { status: 404 });
  const { data, error } = await (await supabaseAsUser()).rpc("move_times", { p_id: id });
  if (error) {
    console.error("move_times failed:", error.message);
    return Response.json({ error: "Could not load times" }, { status: 502 });
  }
  if (data.length === 0) return Response.json({ error: "This booking can't be changed" }, { status: 404 });
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}
