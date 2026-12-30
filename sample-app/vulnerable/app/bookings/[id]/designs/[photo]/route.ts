import { isUuid } from "@/lib/data";
import { supabaseAsUser } from "@/lib/supabase";

/** One design photo. Storage only hands it to the customer, the staff member it is with, and the owner. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; photo: string }> }) {
  const { id, photo } = await params;
  const missing = () => new Response("Photo not found", { status: 404 });
  if (!isUuid(id) || !/^[1-3]\.jpg$/.test(photo)) return missing();
  const { data, error } = await (await supabaseAsUser()).storage.from("designs").download(`${id.toLowerCase()}/${photo}`);
  if (error) return missing();
  return new Response(data, {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
