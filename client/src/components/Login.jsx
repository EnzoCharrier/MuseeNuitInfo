import React, { useState } from "react";
import { api } from "../api.js";

export default function Login({ onSuccess, onSwitch }) {
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [erreur, setErreur] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErreur("");
    try {
      const data = await api("/login", {
        method: "POST",
        body: JSON.stringify({ email, mdp }),
      });
      onSuccess?.(data); // data = ce que renvoie ton API (token, utilisateur…)
    } catch (err) {
      setErreur(err.message);
    }
  };

  return (
    <form className="form-register" onSubmit={handleSubmit}>
      <label>
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
      </label>
      <label>
        Mot de passe
        <input
          type="password"
          value={mdp}
          onChange={(e) => setMdp(e.target.value)}
          autoComplete="current-password"
          required
        />
      </label>
      {erreur && <p className="form-register__erreur" role="alert">{erreur}</p>}
      <button className="btn" type="submit">Se connecter</button>
      <p className="form-register__bascule">
        Pas encore de compte ?{" "}
        <button type="button" className="lien-bouton" onClick={onSwitch}>
          S'inscrire
        </button>
      </p>
    </form>
  );
}