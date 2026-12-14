"use client";

import { useEffect } from "react";
import "@ui-sdk/core/web.css";
import { colorScheme } from "@/lib/color-scheme";

/** Chaque composant UI SDK n'est chargé que si sa balise apparaît dans la page. */
const LOADERS: Record<string, () => Promise<unknown>> = {
  "ui-avatar": () => import("@ui-sdk/web/avatar"),
  "ui-command": () => import("@ui-sdk/web/command"),
  "ui-dialog": () => import("@ui-sdk/web/dialog"),
  "ui-drawer": () => import("@ui-sdk/web/drawer"),
  "ui-hover-card": () => import("@ui-sdk/web/hover-card"),
  "ui-meter": () => import("@ui-sdk/web/meter"),
  "ui-pagination": () => import("@ui-sdk/web/pagination"),
  "ui-preferences": () => import("@ui-sdk/web/preferences"),
  "ui-progress": () => import("@ui-sdk/web/progress"),
  "ui-segmented-control": () => import("@ui-sdk/web/segmented-control"),
  "ui-select": () => import("@ui-sdk/web/select"),
  "ui-tabs": () => import("@ui-sdk/web/tabs"),
  "ui-timeline": () => import("@ui-sdk/web/timeline"),
  "ui-toast-region": () => import("@ui-sdk/web/toast"),
  "ui-tooltip": () => import("@ui-sdk/web/tooltip"),
};
const loaded = new Set<string>();

function loadPresent(root: ParentNode = document) {
  const jobs: Promise<unknown>[] = [];
  for (const [tag, load] of Object.entries(LOADERS)) {
    if (loaded.has(tag) || !root.querySelector(tag)) continue;
    loaded.add(tag);
    jobs.push(load());
  }
  return Promise.all(jobs);
}

/**
 * Enregistre les web components UI SDK côté navigateur, après l'hydratation de React
 * (ils ajoutent leurs attributs ARIA/data-* en s'initialisant).
 * Branche aussi le thème et le reflet des cartes de verre qui suit la souris.
 */
export function UiSdk() {
  useEffect(() => {
    // Laisse d'abord le navigateur afficher et hydrater la page (moins de temps bloqué au chargement)
    const idle = (cb: () => void) =>
      typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(cb, { timeout: 1200 }) : setTimeout(cb, 200);
    idle(() => void loadPresent().then(async () => {
      await customElements.whenDefined("ui-preferences");
      const prefs = document.querySelector("ui-preferences") as (HTMLElement & { preferences: unknown[] }) | null;
      if (prefs) prefs.preferences = [colorScheme];
    }));
    // Navigation côté client : de nouvelles balises peuvent apparaître
    let pending = 0;
    const mo = new MutationObserver(() => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => void loadPresent());
    });
    mo.observe(document.body, { childList: true, subtree: true });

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
    return () => {
      mo.disconnect();
      document.removeEventListener("pointermove", onMove);
    };
  }, []);
  return null;
}
