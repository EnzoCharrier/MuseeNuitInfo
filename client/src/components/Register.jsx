import React from "react";
import { useState } from "react";
import { api } from "../api.js";

export default function Register() {
  const [email, setEmail] = useState("");
  const [motdepasse, setMotdepasse] = useState("");
  const [erreur, setErreur] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await api("/register", {
        method: "POST",
        body: JSON.stringify({ email, motdepasse }),
      });
      // Rediriger vers la page de connexion ou l'accueil
    } catch (e) {
      setErreur(e.message);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <input
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        type="password"
        placeholder="Mot de passe"
        value={motdepasse}
        onChange={(e) => setMotdepasse(e.target.value)}
      />
      {erreur && <p>{erreur}</p>}
      <button type="submit">S'inscrire</button>
    </form>
  );
}