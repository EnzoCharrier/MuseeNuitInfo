import { signaler } from './mascotteBus.js';

// Développement : API sur le port 3000. Production : Express sert le site ET l'API, donc chemin relatif.
const API = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? "/api" : "http://localhost:3000/api");

export async function api(path, options = {}) {
  const { silencieux, ...fetchOptions } = options; // silencieux : pas de réaction de la mascotte
  const token = localStorage.getItem("token");
  let res;
  try {
    res = await fetch(API + path, {
      ...fetchOptions,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
  } catch (e) {
    if (!silencieux) signaler('erreur', { message: 'reseau' });
    throw e;
  }
  const data = await res.json();
  if (!res.ok) {
    if (!silencieux) signaler('erreur', { message: data.error });
    throw new Error(data.error);
  }
  if (options.method === 'POST' && !silencieux) signaler('succes', { chemin: path });
  return data;
}