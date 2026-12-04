import { useEffect, useMemo, useState } from "react";

// Pluie de jetons plein écran (décorative, disparaît toute seule).
// L'animation « pluie-jetons » vient de la charte.
export default function PluieJetons({ nombre = 32, duree = 4500 }) {
  const [visible, setVisible] = useState(true);
  const pieces = useMemo(
    () => Array.from({ length: nombre }, () => ({
      gauche: Math.random() * 100,
      delai: Math.random() * 1.2,
      taille: 18 + Math.random() * 16,
      duree: 2.2 + Math.random() * 1.8,
    })),
    [nombre]
  );

  useEffect(() => {
    const t = setTimeout(() => setVisible(false), duree);
    return () => clearTimeout(t);
  }, [duree]);

  if (!visible) return null;
  return (
    <div className="pluie-jetons" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="pluie-jetons__piece"
          style={{ left: `${p.gauche}%`, width: p.taille, height: p.taille, animationDelay: `${p.delai}s`, animationDuration: `${p.duree}s` }}
        />
      ))}
    </div>
  );
}
