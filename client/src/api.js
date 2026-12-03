// api.js
const API = "http://localhost:3000/api";
 
export async function api(path, options = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(API + path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}