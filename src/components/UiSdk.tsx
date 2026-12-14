"use client";

import { useEffect } from "react";
import "@ui-sdk/core/web.css";
import { colorScheme } from "@/lib/color-scheme";

/**
 * Enregistre les web components UI SDK côté navigateur, après l'hydratation de React
 * (ils ajoutent leurs attributs ARIA/data-* en s'initialisant).
 * Branche aussi le thème et le reflet des cartes de verre qui suit la souris.
 */
export function UiSdk() {
  useEffect(() => {
    void Promise.all([
      import("@ui-sdk/web/avatar"),
      import("@ui-sdk/web/command"),
      import("@ui-sdk/web/dialog"),
      import("@ui-sdk/web/drawer"),
      import("@ui-sdk/web/hover-card"),
      import("@ui-sdk/web/meter"),
      import("@ui-sdk/web/pagination"),
      import("@ui-sdk/web/preferences"),
      import("@ui-sdk/web/progress"),
      import("@ui-sdk/web/segmented-control"),
      import("@ui-sdk/web/select"),
      import("@ui-sdk/web/tabs"),
      import("@ui-sdk/web/timeline"),
      import("@ui-sdk/web/toast"),
      import("@ui-sdk/web/tooltip"),
    ]).then(async () => {
      await customElements.whenDefined("ui-preferences");
      const prefs = document.querySelector("ui-preferences") as (HTMLElement & { preferences: unknown[] }) | null;
      if (prefs) prefs.preferences = [colorScheme];
      document.documentElement.dataset.uiReady = "";
    });

    // Reflet discret à la position du pointeur sur la carte survolée
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    let frame = 0;
    const onMove = (e: PointerEvent) => {
      if (!fine.matches) return;
      const card = (e.target as Element | null)?.closest?.<HTMLElement>(".glass");
      if (!card) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);
  return null;
}
