import { BACKEND_API_URL, request } from "./http.js";

// type: "authenticate" (sign in), "signup" or "google".
export const authenticate = async (inputFields, type) => {
  const result = await request(`${BACKEND_API_URL}/${type}`, { method: "POST", json: { data: inputFields } });
  if (result.error) { console.error("Authentication error:", result.error); return { data: null, message: "Something went wrong" }; }
  if (!result.ok) return { data: null, message: type === "google" ? (result.status === 409 ? "This email already has a password. Use it to sign in." : "Google sign in did not work. Try again.") : result.status === 401 ? "Invalid credentials" : "Something went wrong" };
  return { data: result.body?.response || null, message: null };
};

// Google sign in by full page redirect. The scanner's page headers block Google's popup button.
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const GOOGLE_KEY = "googleSignIn";
export const googleReady = Boolean(GOOGLE_CLIENT_ID);

export const startGoogle = (next) => {
  const state = crypto.randomUUID(), nonce = crypto.randomUUID();
  localStorage.setItem(GOOGLE_KEY, JSON.stringify({ state, nonce, next, at: Date.now() }));
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID, redirect_uri: `${window.location.origin}/sign-in`, response_type: "id_token",
    scope: "openid email profile", prompt: "select_account", state, nonce,
  })}`);
};

// Back from Google: returns { id_token, nonce, next } once, or null when this is a normal visit.
export const readGoogleReturn = () => {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  if (!hash.has("state")) return null;
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(GOOGLE_KEY)); } catch { /* treated as missing */ }
  localStorage.removeItem(GOOGLE_KEY);
  if (!saved || saved.state !== hash.get("state") || Date.now() - saved.at > 600000 || !hash.get("id_token")) return { error: hash.get("error") === "access_denied" ? "" : "Google sign in did not work. Try again." };
  return { id_token: hash.get("id_token"), nonce: saved.nonce, next: saved.next };
};
