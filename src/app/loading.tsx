/** Squelettes aux dimensions des vraies cartes : rien ne saute quand les données arrivent. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Chargement" style={{ display: "grid", gap: 18 }}>
      <div className="glass" style={{ padding: 20, display: "grid", gap: 14 }}>
        <div className="skeleton" style={{ height: 40, width: "70%" }} />
        <div className="skeleton" style={{ height: 18, width: "50%" }} />
        <div className="hero-stats">
          {[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 72, borderRadius: 16 }} />)}
        </div>
      </div>
      <div className="glass" style={{ padding: 18, display: "grid", gap: 10 }}>
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton" style={{ height: 58 }} />)}
      </div>
    </div>
  );
}
