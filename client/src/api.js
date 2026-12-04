import { signaler } from './mascotteBus.js';

const API = import.meta.env.VITE_API_URL || "http://localhost:3000/api";

export async function api(path, options = {}) {
  const token = localStorage.getItem("token");
  let res;
  try {
    res = await fetch(API + path, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
  } catch (e) {
    signaler('erreur', { message: 'reseau' });
    throw e;
  }
  const data = await res.json();
  if (!res.ok) {
    signaler('erreur', { message: data.error });
    throw new Error(data.error);
  }
  if (options.method === 'POST') signaler('succes', { chemin: path });
  return data;
}