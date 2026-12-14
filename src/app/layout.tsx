import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import Link from "next/link";
import { preferencesScript } from "@ui-sdk/core";
import { colorScheme } from "@/lib/color-scheme";
import { getDb } from "@/lib/views";
import { Header } from "@/components/Header";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { UiSdk } from "@/components/UiSdk";
import { DEFAULT_CHALLENGE } from "@/lib/data/repo";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-text", display: "swap" });
const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", weight: ["500", "700"], display: "optional" });

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const name = await getDb().then((d) => d.challenge.name).catch(() => DEFAULT_CHALLENGE.name);
  return {
    title: { default: name, template: `%s · ${name}` },
    description: "Classement en direct de notre SoloQ Challenge League of Legends entre potes.",
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0f17" },
    { media: "(prefers-color-scheme: light)", color: "#eef1f7" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const db = await getDb().catch(() => null);
  const name = db?.challenge.name ?? DEFAULT_CHALLENGE.name;
  const players = (db?.players ?? []).filter((p) => p.active).map((p) => ({ slug: p.slug, label: `${p.riotName}#${p.riotTag}`, role: p.role }));
  return (
    <html lang="fr" className={`${inter.variable} ${display.variable}`} data-color-scheme="system" suppressHydrationWarning>
      <head>
        {/* Applique le thème choisi avant le premier affichage */}
        <script dangerouslySetInnerHTML={{ __html: preferencesScript([colorScheme]) }} />
      </head>
      <body>
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        <div className="halos" aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
        <ui-preferences>
          <Header title={name} players={players} />
          <main id="contenu" className="shell">
            {children}
          </main>
          <footer className="shell">
            <div className="footer glass">
              <div className="footer-row">
                <span>
                  {name} · site privé entre amis · <Link href="/admin">Admin</Link>
                </span>
                <ThemeSwitch />
              </div>
              <p>
                {name} n&apos;est pas approuvé par Riot Games et ne reflète pas les opinions de Riot Games ni de quiconque officiellement
                impliqué dans la production ou la gestion des propriétés de Riot Games. Riot Games et toutes les propriétés associées sont
                des marques commerciales ou déposées de Riot Games, Inc.
              </p>
            </div>
          </footer>
          <ui-toast-region side="bottom" align="center">
            <template
              dangerouslySetInnerHTML={{
                __html: "<ui-toast><ui-toast-title></ui-toast-title><ui-toast-description></ui-toast-description></ui-toast>",
              }}
            />
          </ui-toast-region>
        </ui-preferences>
        <UiSdk />
      </body>
    </html>
  );
}
