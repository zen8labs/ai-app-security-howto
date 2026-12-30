import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { Wordmark } from "@/components/wordmark";
import { getAccount, homeOf } from "@/lib/account";

type Props = {
  name: string;
  /** "booking" while someone is choosing, so nothing leads away but the cross. "login" and "signup" lead to each other. */
  mode?: "full" | "booking" | "login" | "signup";
  here?: "bookings";
};

export async function Header({ name, mode = "full", here }: Props) {
  if (mode === "booking") {
    return (
      <header className="header">
        <Wordmark name={name} />
        <div className="header-end">
          <span className="muted">Book a visit</span>
          <Link href="/" className="square-button" aria-label="Close"><Icon name="close" /></Link>
        </div>
      </header>
    );
  }
  if (mode !== "full") {
    return (
      <header className="header">
        <Wordmark name={name} />
        <div className="header-end">
          <span className="muted">{mode === "login" ? "New here?" : "Been here before?"}</span>
          <Link href={mode === "login" ? "/login?new=1" : "/login"} className="button light small">{mode === "login" ? "Create account" : "Log in"}</Link>
        </div>
      </header>
    );
  }

  const account = await getAccount();
  return (
    <header className="header">
      <Wordmark name={name} />
      <nav aria-label="Main">
        <Link href="/#services">Services</Link>
        {here ? <Link href="/bookings" aria-current="page">My bookings</Link> : (
          <>
            <Link href="/#artists">Artists</Link>
            <Link href="/#reviews">Reviews</Link>
          </>
        )}
      </nav>
      <div className="header-end">
        {!account && <Link href="/login" className="log-in">Log in</Link>}
        {!here && <Link href="/book" className="button dark small">Book a visit</Link>}
        {account && (
          <details className="account-menu">
            <summary aria-label="Your account"><Avatar name={account.staffName ?? account.email} /></summary>
            <div>
              <span className="muted">{account.email}</span>
              {account.role !== "customer" && <Link href={homeOf(account)}>Schedule</Link>}
              {account.role === "owner" && <Link href="/reports">Overview</Link>}
              <Link href="/bookings">My bookings</Link>
              <Link href="/book">Book a visit</Link>
              <form action={signOut}><button>Log out</button></form>
            </div>
          </details>
        )}
      </div>
    </header>
  );
}
