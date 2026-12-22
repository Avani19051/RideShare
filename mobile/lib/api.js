import AsyncStorage from "@react-native-async-storage/async-storage";

// Set EXPO_PUBLIC_BACKEND_BASE to point the app at another backend.
export const BACKEND_BASE = (
  process.env.EXPO_PUBLIC_BACKEND_BASE || "https://ucs503p-202526odd-teamkhabu.onrender.com"
).replace(/\/+$/, "");

const SESSION_KEYS = ["user", "accessToken", "refreshToken"];

let onExpired = () => {};
export const setSessionExpiredHandler = (fn) => { onExpired = fn; };

export async function saveSession({ user, accessToken, refreshToken }) {
  await AsyncStorage.setItem("user", JSON.stringify(user));
  if (accessToken) await AsyncStorage.setItem("accessToken", accessToken);
  if (refreshToken) await AsyncStorage.setItem("refreshToken", refreshToken);
}
export const clearSession = () => AsyncStorage.multiRemove(SESSION_KEYS);
export async function getUser() {
  try { return JSON.parse(await AsyncStorage.getItem("user")); } catch { return null; }
}

async function send(path, { method = "GET", body, token } = {}) {
  try {
    const resp = await fetch(BACKEND_BASE + path, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await resp.json().catch(() => ({}));
    return { ok: resp.ok && data?.ok !== false, status: resp.status, data, error: data?.error };
  } catch {
    return { ok: false, status: 0, data: {}, error: "network" };
  }
}

// Access tokens last 15 minutes. On a 401, swap the refresh token for a new
// access token once and retry, so students aren't logged out mid-use.
let renewing = null;
async function renew() {
  const refreshToken = await AsyncStorage.getItem("refreshToken");
  if (!refreshToken) return { expired: true };
  const r = await send("/token/refresh", { method: "POST", body: { refreshToken } });
  if (r.ok && r.data.accessToken) {
    await AsyncStorage.setItem("accessToken", r.data.accessToken);
    return { token: r.data.accessToken };
  }
  return { expired: r.status === 401 };
}

/** Call the backend as the signed-in student. Resolves to { ok, status, data, error }. */
export async function api(path, opts = {}) {
  const token = await AsyncStorage.getItem("accessToken");
  let r = await send(path, { ...opts, token });
  if (r.status !== 401) return r;
  renewing = renewing || renew().finally(() => { renewing = null; });
  const { token: fresh, expired } = await renewing;
  if (fresh) return send(path, { ...opts, token: fresh });
  if (expired) { await clearSession(); onExpired(); return { ...r, expired: true }; }
  return { ...r, status: 0, error: "network" };
}

/** Public calls: login, register, logout. */
export const publicApi = send;

export function friendlyError(r) {
  const e = String(r?.error || "");
  if (!r?.status || e === "network") return "Can't reach the server. Check your connection and try again.";
  if (/incorrect email or password|invalid credentials/i.test(e)) return "Incorrect email or password.";
  if (/email already exists/i.test(e)) return "An account with this email already exists. Log in instead.";
  if (/group full/i.test(e)) return "This ride just filled up. Try another one.";
  if (/group not found/i.test(e)) return "This ride no longer exists.";
  if (r.status >= 500) return "The server had a problem. Try again in a minute.";
  return e ? e[0].toUpperCase() + e.slice(1) + (/[.!?]$/.test(e) ? "" : ".") : "That didn't work. Try again.";
}

let cityCache = null;
export async function getCities() {
  if (cityCache) return cityCache;
  const r = await send("/cities");
  if (r.ok && r.data.cities?.length) cityCache = r.data.cities;
  return cityCache || [];
}
