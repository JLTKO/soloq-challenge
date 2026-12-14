"use client";

import { useEffect, useState } from "react";
import { formatDuration } from "@/lib/domain/time";

/** « depuis 12 min », mis à jour en continu. */
export function Since({ iso, initialNow }: { iso: string; initialNow: number }) {
  const [now, setNow] = useState(initialNow);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    setNow(Date.now());
    return () => clearInterval(id);
  }, []);
  return <span suppressHydrationWarning>{formatDuration(now - Date.parse(iso))}</span>;
}
