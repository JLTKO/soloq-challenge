import Link from "next/link";

export default function NotFound() {
  return (
    <section className="glass empty">
      <span className="big">Page introuvable</span>
      <span>Ce joueur n&apos;existe pas (ou plus) dans le challenge.</span>
      <Link className="btn" href="/">Retour au classement</Link>
    </section>
  );
}
