import api from './apiService';
const verifierKey = 'stechad_google_pkce_verifier';
const destinationKey = 'stechad_google_destination';
function customerDestination(value: string) {
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\') || [...value].some(character => character.charCodeAt(0) < 32)) return '/workspace';
  return value;
}
export function takeGoogleDestination() {
  const value = sessionStorage.getItem(destinationKey) || '/workspace';
  sessionStorage.removeItem(destinationKey);
  return customerDestination(value);
}
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// Only /google-auth (talent sign-up) adds a new Google identity to STECHAD's talent pool.
export async function googleSignInUrl(returnTo: '/google-auth' | '/google-auth/account' | '/platform-admin.html' = '/google-auth', destination = '/workspace') {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  sessionStorage.setItem(verifierKey, verifier);
  if (returnTo !== '/platform-admin.html') sessionStorage.setItem(destinationKey, customerDestination(destination));
  const params = new URLSearchParams({ code_challenge: base64url(new Uint8Array(digest)), return_to: returnTo });
  return `${api.baseURL}/auth/google?${params}`;
}
export async function exchangeGoogleCode(code: string) {
  const verifier = sessionStorage.getItem(verifierKey);
  sessionStorage.removeItem(verifierKey);
  if (!code || !verifier) throw new Error('This Google sign-in attempt has expired. Start sign-in again in this tab.');
  return api.post('auth/oauth/exchange', { code, code_verifier: verifier });
}
export function saveIdentity(data: { token: string; refreshToken: string; user: { user_id: string } }) {
  api.setToken(data.token); api.setRefreshToken(data.refreshToken);
  localStorage.setItem('stechad_user', JSON.stringify({ user_id: data.user.user_id }));
}
