"use client";

import { useStore } from "@/lib/store";
import { exchangeAndSaveCode, stravaAuthUrl, syncStrava } from "@/lib/strava";
import { signOut, keysConfigured, sbFetch } from "@/lib/supabase";
import { FULL_SETUP_SQL } from "@/lib/fullSql";
import { CheckCircle, Info, ArrowsClockwise, Copy, Download, SignOut, Database } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

export const STRAVA_FUNCTION_CODE = `// Vercel serverless-funksjon: veksler Strava authorization_code mot tokens.
// Miljøvariabler på Vercel: STRAVA_CLIENT_ID, STRAVA_CLIENT_SECRET.
// Secret eksponeres ALDRI mot frontend – den brukes kun her på serveren.

const TOKEN_URL = "https://www.strava.com/oauth/token";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Kun POST er tillatt" });
  }

  const clientId = process.env.STRAVA_CLIENT_ID;
  const clientSecret = process.env.STRAVA_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return res.status(500).json({ error: "STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET er ikke satt i Vercel-miljøvariablene" });
  }

  const { code, refresh_token } = req.body ?? {};

  const body = refresh_token
    ? { client_id: clientId, client_secret: clientSecret, grant_type: "refresh_token", refresh_token }
    : { client_id: clientId, client_secret: clientSecret, grant_type: "authorization_code", code };

  if (!body.code && !body.refresh_token) {
    return res.status(400).json({ error: "Mangler code eller refresh_token" });
  }

  try {
    const r = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) {
      return res.status(r.status).json({ error: data.message ?? "Strava-token-utveksling feilet" });
    }
    // Returnerer kun token-feltene til klienten – aldri client_secret.
    return res.status(200).json({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: data.expires_at,
    });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
}
`;

function CodeBlock({ title, code, filename }: { title: string; code: string; filename: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([code], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-[#D5DDD6]">
      <div className="flex items-center gap-2 border-b border-[#D5DDD6] bg-[#F2F4F1] px-3 py-2">
        <span className="text-[13px] font-semibold">{title}</span>
        <div className="ml-auto flex gap-2">
          <button onClick={copy} className="inline-flex items-center gap-1 rounded border border-[#D5DDD6] bg-white px-2 py-1 text-xs font-medium">
            <Copy size={12} /> {copied ? "Kopiert!" : "Kopier"}
          </button>
          <button onClick={download} className="inline-flex items-center gap-1 rounded border border-[#D5DDD6] bg-white px-2 py-1 text-xs font-medium">
            <Download size={12} /> Last ned
          </button>
        </div>
      </div>
      <pre className="max-h-72 overflow-auto bg-[#14201C] p-4 text-[12px] leading-relaxed text-[#D5DDD6]">
        {code}
      </pre>
    </div>
  );
}

function StravaMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path d="M10 2 4 14h4l2-4 2 4h4L10 2Z" fill="#fff" />
      <path d="M14 12l3 6 3-6h-6Z" fill="#ffd9c2" />
    </svg>
  );
}

export function SettingsView() {
  const { stravaConnected, autoSync, lastSync, setStrava, session } = useStore();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showDb, setShowDb] = useState(false);

  // OAuth-callback: fang opp ?code= fra Strava-redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    if (code && session) {
      exchangeAndSaveCode(code, session.user.id).then((ok) => {
        setStrava({ connected: ok });
        window.history.replaceState({}, "", "/");
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  const runSync = async () => {
    if (!session) return;
    setBusy(true);
    setProgress(30);
    setResult(null);
    const r = await syncStrava(session.user.id);
    setProgress(100);
    setBusy(false);
    if (r.error) setResult(r.error);
    else {
      setResult(`${r.imported} aktiviteter importert`);
      setStrava({ lastSync: new Date().toISOString() });
    }
  };

  return (
    <div className="p-4 lg:p-6">
      <h1 className="display mb-4 text-3xl font-bold">Innstillinger</h1>

      {/* Strava-kort – mørk surface */}
      <div className="rounded-xl bg-[#14201C] p-5 text-white">
        <div className="flex items-center gap-3">
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
            <path d="M10 2 4 14h4l2-4 2 4h4L10 2Z" fill="#FC4C02" />
            <path d="M14 12l3 6 3-6h-6Z" fill="#e04302" />
          </svg>
          <span className="display text-2xl font-bold">Strava</span>
          <span className="ml-auto flex items-center gap-2 text-sm text-[#A9B8B0]">
            <span className={`h-2.5 w-2.5 rounded-full ${stravaConnected ? "bg-green-400" : "bg-gray-500"}`} />
            {stravaConnected ? "Koblet til Strava" : "Ikke tilkoblet"}
          </span>
        </div>

        <p className="mt-2 text-sm text-[#A9B8B0]">
          {lastSync ? `Sist synkronisert ${new Date(lastSync).toLocaleString("no-NO")}` : "Aldri synkronisert"}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {stravaConnected ? (
            <>
              <button
                onClick={runSync}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-md bg-[#FC4C02] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                <ArrowsClockwise size={16} className={busy ? "animate-spin" : ""} /> Synkroniser nå
              </button>
              <button
                onClick={async () => {
                  // Koble fra: slett lagrede tokens i Supabase og oppdater tilstanden
                  if (session) {
                    await sbFetch(`strava_tokens?user_id=eq.${session.user.id}`, { method: "DELETE" }, session.access_token);
                  }
                  setStrava({ connected: false, lastSync: null });
                }}
                className="rounded-md border border-white/20 px-4 py-2 text-sm font-medium text-[#A9B8B0]"
              >
                Koble fra
              </button>
            </>
          ) : (
            <a
              href={stravaAuthUrl()}
              className="inline-flex items-center gap-2 rounded-md bg-[#FC4C02] px-4 py-2 text-sm font-semibold text-white"
            >
              <StravaMark /> Koble til Strava
            </a>
          )}
          <label className="flex items-center gap-2 text-sm text-[#A9B8B0]">
            <input
              type="checkbox"
              checked={autoSync}
              onChange={(e) => setStrava({ autoSync: e.target.checked })}
              className="accent-[#FC4C02]"
            />
            Automatisk synk ved oppstart
          </label>
        </div>

        {busy && (
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-[#FC4C02] transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
        )}
        {result && (
          <div className="mt-4 rounded-md bg-white/5 p-3">
            <p className="text-sm font-medium">{result}</p>
          </div>
        )}
      </div>

      {/* Hjelpetekst Strava */}
      <div className="mt-4 rounded-xl border border-[#D5DDD6] bg-white">
        <button
          onClick={() => setShowHelp(!showHelp)}
          className="flex w-full items-center gap-2 px-5 py-4 text-left"
        >
          <Info size={18} className="text-[#4F5E57]" />
          <span className="font-semibold">Kom i gang med din egen Strava-API-app</span>
          <span className="ml-auto text-[#4F5E57]">{showHelp ? "−" : "+"}</span>
        </button>
        {showHelp && (
          <ol className="list-decimal space-y-2 px-9 pb-5 text-sm text-[#4F5E57]">
            <li>Logg inn på <span className="font-medium">strava.com/settings/api</span> og velg «Create &amp; Manage Your App».</li>
            <li>Fyll inn navn, nettsted og <span className="font-medium">Authorization Callback Domain</span> (domenet ditt på Vercel). Noter <span className="font-medium">Client ID</span>.</li>
            <li>På Vercel: legg til miljøvariablene <span className="font-medium">STRAVA_CLIENT_ID</span> og <span className="font-medium">STRAVA_CLIENT_SECRET</span> i prosjektinnstillingene.</li>
            <li>Last ned <span className="font-medium">strava-exchange.js</span> nedenfor og legg den i <span className="font-medium">api/</span>-mappen, slik at endepunktet <span className="font-medium">/api/strava-exchange</span> bytter authorization code mot token og returnerer tokens til appen.</li>
            <li>Kjør SQL-en for <span className="font-medium">strava_tokens</span>-tabellen i Supabase (se «Database-oppsett» nedenfor) med RLS aktivert.</li>
            <li>Trykk «Koble til Strava» her i appen, godkjenn tilgangen (scope <span className="font-medium">activity:read_all</span>), og trykk «Synkroniser nå».</li>
          </ol>
        )}
      </div>

      {/* Serverless-funksjon */}
      <div className="mt-4 rounded-xl border border-[#D5DDD6] bg-white p-5">
        <h2 className="display text-lg font-semibold">Serverless-funksjon for token-utveksling</h2>
        <p className="mt-1 text-sm text-[#4F5E57]">
          Denne funksjonen kjører på Vercel og veksler Stravas authorization code mot access/refresh-token.
          Client secret forlater aldri serveren.
        </p>
        <CodeBlock title="api/strava-exchange.js" code={STRAVA_FUNCTION_CODE} filename="strava-exchange.js" />
      </div>

      {/* Database-oppsett */}
      <div className="mt-4 rounded-xl border border-[#D5DDD6] bg-white">
        <button
          onClick={() => setShowDb(!showDb)}
          className="flex w-full items-center gap-2 px-5 py-4 text-left"
        >
          <Database size={18} className="text-[#4F5E57]" />
          <span className="font-semibold">Database-oppsett (fullstendig SQL)</span>
          <span className="ml-auto text-[#4F5E57]">{showDb ? "−" : "+"}</span>
        </button>
        {showDb && (
          <div className="px-5 pb-5">
            <p className="text-sm text-[#4F5E57]">
              Kjør dette skriptet i Supabase SQL Editor. Det oppretter alle tabellene
              (<span className="font-medium">plans</span>, <span className="font-medium">sessions</span>,{" "}
              <span className="font-medium">activities</span>, <span className="font-medium">strava_tokens</span>) med RLS aktivert.
            </p>
            <CodeBlock title="setup.sql" code={FULL_SETUP_SQL} filename="setup.sql" />
          </div>
        )}
      </div>

      {/* Konto */}
      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-[#D5DDD6] bg-white p-5 text-sm">
        <CheckCircle size={16} className="text-green-600" />
        <span className="text-[#4F5E57]">Innlogget som <span className="font-medium text-[#14201C]">{session?.user.email}</span></span>
        <button
          onClick={async () => { await signOut(); useStore.getState().setSession(null); }}
          className="ml-auto inline-flex items-center gap-1.5 rounded-md border border-[#D5DDD6] px-3 py-1.5 font-medium hover:bg-[#F2F4F1]"
        >
          <SignOut size={14} /> Logg ut
        </button>
      </div>

      {!keysConfigured && (
        <p className="mt-3 text-sm text-red-600">
          Supabase-nøklene er ikke satt – data lagres kun lokalt i demomodus.
        </p>
      )}
    </div>
  );
}
