import type { Metadata } from "next";
import { getDb } from "@/lib/views";

export const metadata: Metadata = { title: "Règles" };

export default async function RulesPage() {
  const db = await getDb();
  return (
    <>
      <section className="page-head glass">
        <h1>Règles</h1>
        <p className="muted">{db.challenge.prize}</p>
      </section>
      <section className="glass card-pad">
        <p className="prose" style={{ fontSize: 16 }}>{db.challenge.rules || "Les règles arrivent bientôt."}</p>
      </section>
    </>
  );
}
