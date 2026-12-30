import type { Metadata } from "next";
import { connection } from "next/server";
import { Header } from "@/components/header";
import { getAccount } from "@/lib/account";
import { getServices, getStaff, getStudio } from "@/lib/data";
import { depositsEnabled } from "@/lib/deposits";
import { BookingFlow } from "./booking-flow";

export const metadata: Metadata = { title: "Book" };

export default async function BookPage() {
  await connection();
  const [studio, services, staff, account] = await Promise.all([getStudio(), getServices(), getStaff(), getAccount()]);
  return (
    <>
      <Header name={studio.name} mode="booking" />
      <BookingFlow services={services} staff={staff} timeZone={studio.timezone} currency={studio.currency} email={account?.email} depositPercent={depositsEnabled() ? studio.deposit_percent : 0} />
    </>
  );
}
