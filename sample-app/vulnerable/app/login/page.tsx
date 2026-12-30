import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Header } from "@/components/header";
import { getAccount, homeOf } from "@/lib/account";
import { getStudio, isUuid } from "@/lib/data";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ booking?: string | string[]; new?: string | string[] }> }) {
  const [studio, account, { booking, new: fresh }] = await Promise.all([getStudio(), getAccount(), searchParams]);
  const back = isUuid(booking) ? booking : undefined;
  if (account) redirect(back ? `/bookings/${back}` : homeOf(account));
  return (
    <>
      <Header name={studio.name} mode={fresh ? "signup" : "login"} />
      <main className="login"><LoginForm key={fresh ? "new" : "back"} booking={back} fresh={!!fresh} /></main>
    </>
  );
}
