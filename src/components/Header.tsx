"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef } from "react";
import { IconMenu, IconSearch } from "./icons";
import { useUiEvent } from "./useUiEvent";

export const NAV = [
  { href: "/", label: "Classement" },
  { href: "/live", label: "En direct" },
  { href: "/historique", label: "Historique" },
  { href: "/stats", label: "Stats" },
  { href: "/regles", label: "Règles" },
];

type Dialogish = HTMLElement & { open: boolean };

export function Header({ title, players }: { title: string; players: { slug: string; label: string; role: string }[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const cmdDialog = useRef<Dialogish>(null);
  const drawer = useRef<Dialogish>(null);

  const cmdRef = useUiEvent<{ value: string }>("action", (d) => {
    if (cmdDialog.current) cmdDialog.current.open = false;
    router.push(d.value);
  });

  const closeDrawer = () => {
    if (drawer.current) drawer.current.open = false;
  };

  return (
    <header className="site-header">
      <div className="shell">
        <div className="bar glass">
          <Link href="/" className="brand" aria-label={`${title} — accueil`}>
            <span className="brand-mark" aria-hidden="true">SQ</span>
            <span>{title}</span>
          </Link>
          <nav className="nav" aria-label="Navigation principale">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} aria-current={isCurrent(n.href) ? "page" : undefined}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            {/* Recherche rapide (Ctrl K) — ui-dialog + ui-command */}
            <ui-dialog ref={cmdDialog as React.Ref<HTMLElement>}>
              <ui-dialog-trigger shortcut="mod+k">
                <button type="button" className="btn" aria-label="Recherche rapide">
                  <IconSearch />
                  <ui-dialog-shortcut className="kbd" />
                </button>
              </ui-dialog-trigger>
              <ui-dialog-backdrop hidden />
              <ui-dialog-content hidden className="sheet">
                <div className="sheet-head">
                  <ui-dialog-title>Aller à…</ui-dialog-title>
                  <ui-dialog-close>
                    <button type="button" className="btn btn-icon close-x" aria-label="Fermer" />
                  </ui-dialog-close>
                </div>
                <ui-command ref={cmdRef} className="cmd">
                  <ui-command-input>
                    <input aria-label="Chercher un joueur ou une page" placeholder="Un joueur, une page…" />
                  </ui-command-input>
                  <ui-command-empty>Rien trouvé.</ui-command-empty>
                  <ui-command-list>
                    <ui-command-group>
                      <ui-command-group-label>Joueurs</ui-command-group-label>
                      {players.map((p) => (
                        <ui-command-item key={p.slug} value={`/joueur/${p.slug}`} keywords={p.role}>
                          {p.label}
                        </ui-command-item>
                      ))}
                    </ui-command-group>
                    <ui-command-separator />
                    <ui-command-group>
                      <ui-command-group-label>Pages</ui-command-group-label>
                      {NAV.map((n) => (
                        <ui-command-item key={n.href} value={n.href}>
                          {n.label}
                        </ui-command-item>
                      ))}
                    </ui-command-group>
                  </ui-command-list>
                </ui-command>
              </ui-dialog-content>
            </ui-dialog>

            {/* Menu mobile — ui-drawer */}
            <ui-drawer ref={drawer as React.Ref<HTMLElement>} className="menu-button">
              <ui-drawer-trigger>
                <button type="button" className="btn btn-icon" aria-label="Ouvrir le menu">
                  <IconMenu />
                </button>
              </ui-drawer-trigger>
              <ui-drawer-backdrop hidden />
              <ui-drawer-content hidden className="drawer-sheet">
                <div className="grab" aria-hidden="true" />
                <ui-drawer-title className="sr-only">Menu</ui-drawer-title>
                <nav aria-label="Menu mobile">
                  {NAV.map((n) => (
                    <Link key={n.href} href={n.href} aria-current={isCurrent(n.href) ? "page" : undefined} onClick={closeDrawer}>
                      {n.label}
                    </Link>
                  ))}
                  <Link href="/admin" onClick={closeDrawer} aria-current={isCurrent("/admin") ? "page" : undefined}>
                    Admin
                  </Link>
                </nav>
              </ui-drawer-content>
            </ui-drawer>
          </div>
        </div>
      </div>
    </header>
  );
}
