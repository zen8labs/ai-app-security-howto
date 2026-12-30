import { getAccount } from "@/lib/account";
import { getDesigns, isUuid } from "@/lib/data";
import { FILE_LINK_SECONDS } from "@/lib/designs";
import { supabaseAsUser } from "@/lib/supabase";

/**
 * Opens one design file: checks who is asking, then sends them to a storage link that soon expires.
 * Storage only makes that link for the uploader, the staff member the booking is with, and the owner.
 */
export async function GET(_: Request, { params }: { params: Promise<{ id: string; photo: string }> }) {
  const { id, photo } = await params;
  const missing = () => new Response("File not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  if (!isUuid(id)) return missing();
  if (!(await getAccount())) return goTo(`/login?booking=${id}`);
  const file = (await getDesigns(id)).find((f) => f.name === photo);
  if (!file) return missing();
  const { data, error } = await (await supabaseAsUser()).storage.from("designs").createSignedUrl(file.path, FILE_LINK_SECONDS);
  if (error) {
    console.error("making a link to a design file failed:", error.message);
    return missing();
  }
  return goTo(data.signedUrl);
}

// Not kept by the browser, so access is checked every time.
const goTo = (address: string) =>
  new Response(null, { status: 302, headers: { Location: address, "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
