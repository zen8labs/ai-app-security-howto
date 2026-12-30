import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { Avatar } from "@/components/avatar";
import { Icon, type IconName } from "@/components/icon";
import { Wordmark } from "@/components/wordmark";
import type { Account } from "@/lib/account";

type Page = "overview" | "day" | "week" | "customers";
type Item = { href: string; label: string; icon: IconName; page?: Page };

const OWNER: Item[] = [
  { href: "/reports", label: "Overview", icon: "overview", page: "overview" },
  { href: "/schedule", label: "Bookings", icon: "day", page: "day" },
  { href: "/schedule?view=week", label: "Week", icon: "week", page: "week" },
  { href: "/reports#staff", label: "Staff", icon: "person" },
  { href: "/customers", label: "Customers", icon: "people", page: "customers" },
  { href: "/#reviews", label: "Reviews", icon: "star" },
  { href: "/#services", label: "Services", icon: "tag" },
];
const STAFF: Item[] = [
  { href: "/schedule", label: "My day", icon: "day", page: "day" },
  { href: "/schedule?view=week", label: "My week", icon: "week", page: "week" },
  { href: "/bookings", label: "My own bookings", icon: "person" },
];

/** The team's pages: a menu on the left, or along the top on small screens. */
export function Shell({ name, account, here, children }: { name: string; account: Account; here: Page; children: React.ReactNode }) {
  const owner = account.role === "owner";
  const who = account.staffName ?? account.email;
  return (
    <div className="shell">
      <aside className="sidebar">
        <Wordmark name={name} />
        <nav aria-label="Main">
          {(owner ? OWNER : STAFF).map((item) => (
            <Link key={item.label} href={item.href} aria-current={item.page === here ? "page" : undefined}><Icon name={item.icon} />{item.label}</Link>
          ))}
        </nav>
        <div className="sidebar-foot">
          <Avatar name={who} index={0} />
          <div><strong title={who}>{who}</strong><span className="muted">{owner ? "Owner" : "Staff"}</span></div>
          <form action={signOut}><button className="text-link">Log out</button></form>
        </div>
      </aside>
      <main className="workspace">{children}</main>
    </div>
  );
}
