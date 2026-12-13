"use client";

// ═══════════════════════════════════════════════════════════════════════
// LIM INN DINE SUPABASE-VERDIER HER
// ───────────────────────────────────────────────────────────────────────
// Finn verdiene i Supabase → Project Settings → API.
// Bruk KUN publishable (anon)-nøkkelen på klientsiden.
// BRUK ALDRI service_role-nøkkelen her – den gir full tilgang og skal
// kun brukes på serveren.
// ═══════════════════════════════════════════════════════════════════════
export const SUPABASE_URL = "https://DIN-PROSJEKT-REF.supabase.co";
export const SUPABASE_ANON_KEY = "DIN-PUBLISHABLE-ANON-NØKKEL";
// ═══════════════════════════════════════════════════════════════════════

export const keysConfigured =
  !SUPABASE_URL.includes("DIN-PROSJEKT-REF") && !SUPABASE_ANON_KEY.startsWith("DIN-");

const STORAGE_KEY = "tp_session";

export interface SbSession {
  access_token: string;
  user: { id: string; email?: string };
  expires_at?: number;
}

export function loadSession(): SbSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SbSession;
    if (s.expires_at && s.expires_at * 1000 < Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

function saveSession(s: SbSession | null) {
  if (typeof window === "undefined") return;
  if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  else localStorage.removeItem(STORAGE_KEY);
}

/** Autorisert fetch mot Supabase REST med brukerens access_token. */
export async function sbFetch(path: string, init?: RequestInit, token?: string) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token ?? SUPABASE_ANON_KEY}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
      ...(init?.headers ?? {}),
    },
  });
}

async function authFetch(endpoint: string, body: unknown): Promise<SbSession> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${endpoint}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.msg ?? data.error_description ?? data.message ?? "Auth-feil");
  const s: SbSession = {
    access_token: data.access_token,
    user: { id: data.user?.id, email: data.user?.email },
    expires_at: data.expires_at,
  };
  saveSession(s);
  return s;
}

export async function signIn(email: string, password: string) {
  return authFetch("token?grant_type=password", { email, password });
}

export async function signUp(email: string, password: string) {
  return authFetch("signup", { email, password });
}

export async function signOut() {
  saveSession(null);
}
