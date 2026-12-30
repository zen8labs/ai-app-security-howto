"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Sends everyone but the owner back to their own page. */
export function OwnerOnly({ role, home, children }: { role: string; home: string; children: React.ReactNode }) {
  const router = useRouter();
  const allowed = role === "owner";
  useEffect(() => {
    if (!allowed) router.replace(home);
  }, [allowed, home, router]);
  return allowed ? children : null;
}
