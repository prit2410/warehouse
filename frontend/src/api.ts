const rawBase =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.REACT_APP_API_BASE_URL ||
  import.meta.env.API_BASE_URL ||
  (typeof process !== "undefined"
    ? process.env.VITE_API_BASE_URL || process.env.REACT_APP_API_BASE_URL || process.env.API_BASE_URL
    : "") ||
  "http://127.0.0.1:8000";

export const API_BASE_URL = rawBase.replace(/\/+$/, "");
export function getToken(): string | null { return localStorage.getItem("asrs_token"); }
export function setToken(token: string | null) {
  if (token) localStorage.setItem("asrs_token", token);
  else localStorage.removeItem("asrs_token");
}
export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Token ${token}`;
  const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const firstKey = Object.keys(data)[0];
    const msg = data.detail || (firstKey && Array.isArray(data[firstKey])
      ? `${firstKey}: ${data[firstKey][0]}`
      : firstKey ? `${firstKey}: ${data[firstKey]}` : `Request failed (${res.status})`);
    throw new Error(msg);
  }
  return data as T;
}
