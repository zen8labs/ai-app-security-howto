import { redirect } from "next/navigation";
import { getAccount, homeOf } from "@/lib/account";
import { exportCustomers, getStudio } from "@/lib/data";
import { today } from "@/lib/format";

/** All customers as a spreadsheet file (CSV), for the button on the owner page. */
export async function GET() {
  const account = await getAccount();
  if (!account) redirect("/login");
  if (account.role !== "owner") redirect(homeOf(account));

  const [studio, customers] = await Promise.all([getStudio(), exportCustomers()]);
  const day = (iso: string | null) => (iso ? today(studio.timezone, new Date(iso)) : "");

  const rows = [
    ["Name", "Also booked as", "Phone", "Email", "Visits", `Total spent (${studio.currency})`, "Last visit", "Next visit"],
    ...customers.map((c) => [
      c.name, c.other_names.join("; "), phone(c), c.email ?? "", c.visits, c.spent, day(c.last_visit), day(c.next_visit),
    ]),
  ];
  // The first character tells Excel the file is UTF-8, so Vietnamese names stay readable.
  const csv = "\uFEFF" + rows.map((row) => row.map(cell).join(",") + "\r\n").join("");

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="customers-${today(studio.timezone)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/** Spaced out, because spreadsheets drop the leading 0 from a plain row of digits. */
function phone({ phone_key, phone }: { phone_key: string; phone: string }) {
  return /^0\d{9,10}$/.test(phone_key) ? phone_key.replace(/^(\d{3})(\d{3})(\d+)$/, "$1 $2 $3") : phone;
}

/** Visitors type their own names. A ' in front keeps a spreadsheet from running text such as "=1+1" as a formula. */
function cell(value: string | number) {
  if (typeof value === "number") return String(value);
  const text = /^\s*[=+\-@]/.test(value) || /^[\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
}
