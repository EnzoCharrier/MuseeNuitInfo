import { useEffect, useState } from "react";
import { api } from "./api";

export default function Collection() {
  const [cartes, setCartes] = useState([]);
  const [erreur, setErreur] = useState("");

  const charger = () => api("/collection").then(setCartes);
  useEffect(() => { charger(); }, []);

  async function ouvrirBooster() {
    try {
      const nouvelles = await api("/booster", { method: "POST" });
      alert("Tu as obtenu : " + nouvelles.map((c) => c.nom).join(", "));
      charger();
    } catch (e) {
      setErreur(e.message);
    }
  }

  return (
    <div>
      <button data-mascotte="booster" onClick={ouvrirBooster}>Ouvrir mon booster du jour</button>
      {erreur && <p>{erreur}</p>}
      <div className="grille">
        {cartes.map((c) => (
          <div key={c.id} className={`carte rarete-${c.rarete}`}>
            <img src={c.image} alt={c.nom} />
            <h3>{c.nom}</h3>
            <span>x{c.quantite}</span>
          </div>
        ))}
      </div>
    </div>
  );
}