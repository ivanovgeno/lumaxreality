"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Reloads the page data every few seconds while a job is running. */
export function Refresh() {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(id);
  }, [router]);
  return null;
}
