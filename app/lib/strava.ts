"use client";

import { SUPABASE_ANON_KEY, SUPABASE_URL, sportFromStrava, useStore } from "./store";
import { Activity } from "./types";
import { sbFetch } from "./supabase";

// ── Strava-hjelpere ────────────────────────────────────────────────────
// Client secret ligger KUN i Vercel-miljøvariablene (STRAVA_CLIENT_SECRET)
// og brukes av serverless-funksjonen /api/strava-exchange.

export function stravaAuthUrl(): string {
  const redirect = `${window.location.origin}/`;
  const cid = process.env.NEXT_PUBLIC_STRAVA_CLIENT_ID ?? "DIN-STRAVA-CLIENT-ID";
  return `https://www.strava.com/oauth/authorize?client_id=${cid}&response_type=code&redirect_uri=${encodeURIComponent(redirect)}&approval_prompt=auto&scope=activity:read_all`;
}

/** Veksler authorization_code mot tokens via serverless-funksjonen og lagrer i Supabase. */
export async function exchangeAndSaveCode(code: string, userId: string): Promise<boolean> {
  const res = await fetch("/api/strava-exchange", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code }),
  });
  if (!res.ok) return false;
  const tok = await res.json(); // { access_token, refresh_token, expires_at }
  const session = useStore.getState().session;
  await sbFetch(
    "strava_tokens",
    { method: "POST", body: JSON.stringify({ user_id: userId, ...tok, last_sync_at: null }) },
    session?.access_token
  );
  return true;
}

/** Fornyer access_token med refresh_token når utløpt. */
export async function ensureFreshToken(userId: string): Promise<string | null> {
  const session = useStore.getState().session;
  const res = await sbFetch(`strava_tokens?user_id=eq.${userId}&select=*`, undefined, session?.access_token);
  const rows = await res.json();
  const row = rows?.[0];
  if (!row) return null;
  if (row.expires_at > Math.floor(Date.now() / 1000) + 60) return row.access_token;

  const refresh = await fetch("/api/strava-exchange", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: row.refresh_token }),
  });
  if (!refresh.ok) return null;
  const tok = await refresh.json();
  await sbFetch(
    `strava_tokens?user_id=eq.${userId}`,
    { method: "PATCH", body: JSON.stringify(tok) },
    session?.access_token
  );
  return tok.access_token;
}

export interface SyncResult {
  imported: number;
  total: number;
  error?: string;
}

/** Inkrementell synk: henter aktiviteter etter siste synk-tid og upserter på (user_id, external_id). */
export async function syncStrava(userId: string): Promise<SyncResult> {
  try {
    const token = await ensureFreshToken(userId);
    if (!token) return { imported: 0, total: 0, error: "Ikke tilkoblet – koble til Strava først." };

    const session = useStore.getState().session;
    const lastRes = await sbFetch(`strava_tokens?user_id=eq.${userId}&select=last_sync_at`, undefined, session?.access_token);
    const lastRows = await lastRes.json();
    const after = lastRows?.[0]?.last_sync_at
      ? Math.floor(new Date(lastRows[0].last_sync_at).getTime() / 1000)
      : Math.floor(Date.now() / 1000) - 90 * 86400;

    const res = await fetch(
      `https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=100`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) return { imported: 0, total: 0, error: `Strava API-feil (${res.status})` };
    const acts: {
      id: number; start_date: string; type: string; elapsed_time: number;
      distance: number; average_heartrate?: number; max_heartrate?: number; calories?: number;
    }[] = await res.json();

    const existing = new Set(
      useStore.getState().activities.filter((a) => a.source === "strava").map((a) => a.externalId)
    );

    let imported = 0;
    for (const a of acts) {
      if (existing.has(String(a.id))) continue; // idempotens via external_id
      const act: Omit<Activity, "id"> = {
        externalId: String(a.id),
        date: a.start_date.slice(0, 10),
        sport: sportFromStrava(a.type),
        durationMin: Math.round(a.elapsed_time / 60),
        distanceKm: Math.round((a.distance / 1000) * 10) / 10,
        avgHr: a.average_heartrate ? Math.round(a.average_heartrate) : null,
        maxHr: a.max_heartrate ? Math.round(a.max_heartrate) : null,
        calories: a.calories ?? null,
        source: "strava",
      };
      useStore.getState().addActivity(act);
      imported++;
    }

    await sbFetch(
      `strava_tokens?user_id=eq.${userId}`,
      { method: "PATCH", body: JSON.stringify({ last_sync_at: new Date().toISOString() }) },
      session?.access_token
    );
    return { imported, total: acts.length };
  } catch (e) {
    return { imported: 0, total: 0, error: String(e) };
  }
}
