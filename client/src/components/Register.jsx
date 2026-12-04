import React, { useState } from "react";
import { api } from "../api.js";

export default function Register({ onSwitch }) {
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [erreur, setErreur] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErreur("");
    setMessage("");
    try {
      await api("/register", {
        method: "POST",
        body: JSON.stringify({ nom, email, mdp }),
      });
      setMessage("Compte créé, tu peux te connecter !");
    } catch (err) {
      setErreur(err.message);
    }
  };

  return (
    <form className="form-register" onSubmit={handleSubmit}>
      <label>
        Pseudo
        <input
          value={nom}
          onChange={(e) => setNom(e.target.value)}
          autoComplete="username"
          required
        />
      </label>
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
          data-mascotte-min="8"
          onChange={(e) => setMdp(e.target.value)}
          autoComplete="new-password"
          required
        />
      </label>
      {erreur && <p className="form-register__erreur" role="alert">{erreur}</p>}
      {message && <p className="form-register__message" role="status">{message}</p>}
      <button className="btn" type="submit">S'inscrire</button>
      <p className="form-register__bascule">
        Déjà un compte ?{" "}
        <button type="button" className="lien-bouton" onClick={onSwitch}>
          Se connecter
        </button>
      </p>
    </form>
  );
}