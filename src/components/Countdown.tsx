"use client";

import { useEffect, useState } from "react";
import { challengePhase, formatDuration } from "@/lib/domain/time";

/** Compte à rebours + barre de temps écoulé (ui-progress). */
export function Countdown({ startAt, endAt, initialNow }: { startAt: string | null; endAt: string | null; initialNow: number }) {
  const [now, setNow] = useState(initialNow);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = setInterval(() => setNow(Date.now()), reduce ? 60_000 : 1000);
    setNow(Date.now());
    return () => clearInterval(id);
  }, []);
  const phase = challengePhase(startAt, endAt, now);
  if (phase === "unset") return <span className="v">Bientôt</span>;
  const start = Date.parse(startAt!);
  const end = endAt ? Date.parse(endAt) : start;
  const pct = phase === "running" ? Math.round(((now - start) / (end - start)) * 100) : phase === "ended" ? 100 : 0;
  return (
    <>
      <span className="v num" suppressHydrationWarning>
        {phase === "before" ? formatDuration(start - now) : phase === "running" ? formatDuration(end - now) : "Terminé"}
      </span>
      <ui-progress className="time-progress" value={pct} min={0} max={100} aria-label="Temps écoulé du challenge" style={{ marginTop: 8, display: "block" }}>
        <ui-progress-track>
          <ui-progress-indicator style={{ width: `${pct}%` }} />
        </ui-progress-track>
      </ui-progress>
    </>
  );
}
