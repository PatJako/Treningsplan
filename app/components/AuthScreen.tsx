"use client";

import { useState } from "react";
import { signIn, signUp } from "@/lib/supabase";
import { useStore } from "@/lib/store";
import { PersonSimpleRun, ArrowsClockwise } from "@phosphor-icons/react";

export function AuthScreen() {
  const setSession = useStore((s) => s.setSession);
  const [mode, setMode] = useState<"inn" | "ny">("inn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const s = mode === "inn" ? await signIn(email, password) : await signUp(email, password);
      setSession(s);
      await useStore.getState().loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Noe gikk galt");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-[#14201C] p-10 text-white lg:flex">
        <span className="display text-3xl font-bold tracking-tight">Treningsplan</span>
        <div>
          <PersonSimpleRun size={64} weight="duotone" className="text-[#7FA88B]" />
          <h1 className="display mt-6 text-5xl font-bold leading-[1.05] tracking-tight">
            Planlegg. <span className="text-[#7FA88B]">Analyser.</span> Tren smartere.
          </h1>
          <p className="mt-4 max-w-[45ch] text-[#A9B8B0]">
            Ukentlig plassering av økter, intensitetsstyring i tre soner, volumanalyse og
            automatisk synkronisering med Strava.
          </p>
        </div>
        <p className="text-sm text-[#A9B8B0]">Data lagres sikkert i Supabase med radnivåsikkerhet.</p>
      </div>

      <div className="flex items-center justify-center bg-[#F2F4F1] p-6">
        <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-[#D5DDD6] bg-white p-8 shadow-sm">
          <h2 className="display text-2xl font-bold">
            {mode === "inn" ? "Logg inn" : "Opprett konto"}
          </h2>
          <p className="mt-1 text-sm text-[#4F5E57]">
            {mode === "inn" ? "Bruk e-post og passord." : "E-postbekreftelse er avslått – du kommer rett inn."}
          </p>

          <label className="mt-6 block text-[13px] font-medium text-[#4F5E57]">
            E-post
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px]"
              placeholder="deg@example.no"
            />
          </label>
          <label className="mt-3 block text-[13px] font-medium text-[#4F5E57]">
            Passord
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px]"
              placeholder="Minst 6 tegn"
            />
          </label>

          {error && <p className="mt-3 rounded-md bg-red-50 p-2.5 text-sm text-red-700">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#14201C] py-2.5 text-sm font-semibold text-white hover:bg-[#1f2f28] disabled:opacity-60"
          >
            {busy && <ArrowsClockwise size={15} className="animate-spin" />}
            {mode === "inn" ? "Logg inn" : "Opprett konto"}
          </button>

          <button
            type="button"
            onClick={() => setMode(mode === "inn" ? "ny" : "inn")}
            className="mt-3 w-full text-center text-sm text-[#4F5E57] hover:underline"
          >
            {mode === "inn" ? "Har du ikke konto? Opprett en" : "Har du konto? Logg inn"}
          </button>
        </form>
      </div>
    </div>
  );
}

/** Vises når Supabase-nøklene ikke er satt. */
export function SetupScreen() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#14201C] p-6 text-white">
      <div className="max-w-xl rounded-2xl bg-white/5 p-8 ring-1 ring-white/10">
        <h1 className="display text-3xl font-bold">Sett opp Supabase først</h1>
        <p className="mt-3 text-[#A9B8B0]">
          Appen trenger Supabase-URL og publishable (anon)-nøkkelen din. Åpne{" "}
          <code className="rounded bg-white/10 px-1.5 py-0.5 text-sm">lib/supabase.ts</code> og bytt ut
          konstantene øverst:
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-black/40 p-4 text-[13px] leading-relaxed">
{`export const SUPABASE_URL = "https://DIN-PROSJEKT-REF.supabase.co";
export const SUPABASE_ANON_KEY = "DIN-PUBLISHABLE-ANON-NØKKEL";`}
        </pre>
        <ol className="mt-4 list-decimal space-y-1.5 text-sm text-[#A9B8B0]">
          <li>Opprett et prosjekt på supabase.com.</li>
          <li>Kopier URL og anon-nøkkel fra Project Settings → API.</li>
          <li>Kjør SQL-skriptet fra «Innstillinger → Database-oppsett» i SQL Editor.</li>
          <li>Last siden på nytt – da kommer du til innlogging.</li>
        </ol>
        <p className="mt-4 text-xs text-[#7A8A82]">
          Bruk aldri service_role-nøkkelen i klientsiden – kun anon-nøkkelen, beskyttet av RLS.
        </p>
      </div>
    </div>
  );
}
