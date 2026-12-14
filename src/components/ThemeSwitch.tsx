"use client";

import { useEffect, useState } from "react";
import { colorScheme } from "@/lib/color-scheme";
import { useUiEvent } from "./useUiEvent";

/** Système / Clair / Sombre — ui-segmented-control. */
export function ThemeSwitch() {
  const [value, setValue] = useState<string>("system");
  useEffect(() => {
    setValue(colorScheme.get().value);
    return colorScheme.subscribe((s) => setValue(s.value));
  }, []);
  const ref = useUiEvent<{ value: string }>("valuechange", (d) => {
    colorScheme.set(d.value as "system" | "light" | "dark", { reason: "press" });
  });
  return (
    <ui-segmented-control ref={ref} className="seg" value={value} aria-label="Thème">
      <ui-segmented-control-indicator />
      <ui-segmented-control-item value="system">Auto</ui-segmented-control-item>
      <ui-segmented-control-item value="light">Clair</ui-segmented-control-item>
      <ui-segmented-control-item value="dark">Sombre</ui-segmented-control-item>
    </ui-segmented-control>
  );
}
