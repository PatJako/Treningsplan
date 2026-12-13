"use client";

import { useStore } from "@/lib/store";
import { Sport, fmtDur } from "@/lib/types";
import { SPORT_ICON } from "./SessionCard";
import { Upload, Trash, LinkBreak } from "@phosphor-icons/react";
import { useMemo, useRef, useState } from "react";

export function ActivitiesView() {
  const { activities, addActivity, deleteActivity, sessions, activePlanId } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const planSessions = sessions.filter((s) => s.planId === activePlanId);

  const parseTcx = (text: string) => {
    const doc = new DOMParser().parseFromString(text, "text/xml");
    const acts = doc.getElementsByTagName("Activity");
    return Array.from(acts).map((a) => {
      const start = a.getElementsByTagName("Id")[0]?.textContent ?? new Date().toISOString();
      // Beregn dato i nettleserens tidssone
      const d = new Date(start);
      const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      const t = a.getElementsByTagName("TotalTimeSeconds")[0]?.textContent ?? "0";
      const dist = a.getElementsByTagName("DistanceMeters")[0]?.textContent ?? "0";
      const type = a.getAttribute("Sport") ?? "annet";
      const tl = type.toLowerCase();
      return {
        externalId: null,
        date: local,
        sport: (tl.includes("bik") ? "sykkel" : tl.includes("run") ? "løping" : "annet") as Sport,
        durationMin: Math.round(Number(t) / 60),
        distanceKm: Math.round((Number(dist) / 1000) * 10) / 10,
        avgHr: null, maxHr: null, calories: null,
        source: "manuell" as const,
      };
    });
  };

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    let n = 0;
    for (const f of Array.from(files)) {
      const parsed = parseTcx(await f.text());
      parsed.forEach((p) => { addActivity(p); n++; });
    }
    setMsg(`${n} aktiviteter importert fra TCX`);
  };

  // Automatiske koblingsforslag: samme dato og samme idrett
  const links = useMemo(() => {
    const rows: {
      activityId: string; date: string; sport: Sport; sessionTitle: string;
      plannedKm: number; plannedMin: number; actualKm: number; actualMin: number;
    }[] = [];
    activities.forEach((a) => {
      const s = planSessions.find((p) => p.date === a.date && p.sport === a.sport);
      if (!s) return;
      rows.push({
        activityId: a.id, date: a.date, sport: a.sport, sessionTitle: s.title,
        plannedKm: s.plannedKm, plannedMin: s.plannedMin,
        actualKm: a.distanceKm, actualMin: a.durationMin,
      });
    });
    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [activities, planSessions]);

  const linkedIds = new Set(links.map((l) => l.activityId));
  const unlinked = activities.filter((a) => !linkedIds.has(a.id));

  const statusOk = (planned: number, actual: number) => planned <= 0 || actual >= planned * 0.9;

  return (
    <div className="p-4 lg:p-6">
      <div className="mb-4 flex items-center gap-3">
        <h1 className="display text-3xl font-bold">Aktiviteter</h1>
        <input ref={fileRef} type="file" accept=".tcx" multiple hidden onChange={(e) => onFiles(e.target.files)} />
        <button
          onClick={() => fileRef.current?.click()}
          className="ml-auto inline-flex items-center gap-2 rounded-md bg-[#14201C] px-4 py-2 text-sm font-semibold text-white"
        >
          <Upload size={15} /> Importer TCX
        </button>
      </div>

      {msg && <p className="mb-4 rounded-md bg-green-50 p-3 text-sm text-green-800">{msg}</p>}

      {/* Plan mot aktiviteter */}
      <h2 className="display mb-2 text-xl font-semibold">Plan mot aktiviteter</h2>
      <div className="overflow-x-auto rounded-xl border border-[#D5DDD6] bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-[#D5DDD6] text-left text-[13px] text-[#4F5E57]">
              <th className="px-4 py-2.5 font-medium">Dato</th>
              <th className="px-4 py-2.5 font-medium">Idrett</th>
              <th className="px-4 py-2.5 font-medium">Økt</th>
              <th className="px-4 py-2.5 text-right font-medium">Planlagt</th>
              <th className="px-4 py-2.5 text-right font-medium">Registrert</th>
              <th className="px-4 py-2.5 font-medium">Mengdestatus</th>
            </tr>
          </thead>
          <tbody>
            {links.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-[#7A8A82]">Ingen koblinger funnet ennå.</td></tr>
            )}
            {links.map((l) => {
              const Icon = SPORT_ICON[l.sport];
              const okKm = statusOk(l.plannedKm, l.actualKm);
              const okMin = statusOk(l.plannedMin, l.actualMin);
              const ok = okKm || okMin;
              return (
                <tr key={l.activityId} className="border-b border-[#D5DDD6]/60 last:border-0">
                  <td className="px-4 py-2.5 tnum">{l.date}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2"><Icon size={16} weight="duotone" /> {l.sport}</span>
                  </td>
                  <td className="px-4 py-2.5">{l.sessionTitle}</td>
                  <td className="px-4 py-2.5 text-right tnum">
                    {l.plannedKm > 0 ? `${l.plannedKm} km` : ""} {l.plannedMin > 0 ? fmtDur(l.plannedMin) : ""}
                  </td>
                  <td className="px-4 py-2.5 text-right tnum">
                    {l.actualKm > 0 ? `${l.actualKm.toFixed(1)} km` : ""} {l.actualMin > 0 ? fmtDur(l.actualMin) : ""}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ok ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"}`}>
                      {ok ? "Mengde nådd" : "Under 90 %"}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Uten kobling */}
      <h2 className="display mb-2 mt-6 text-xl font-semibold">Aktiviteter uten kobling</h2>
      <div className="overflow-x-auto rounded-xl border border-[#D5DDD6] bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-[#D5DDD6] text-left text-[13px] text-[#4F5E57]">
              <th className="px-4 py-2.5 font-medium">Dato</th>
              <th className="px-4 py-2.5 font-medium">Idrett</th>
              <th className="px-4 py-2.5 text-right font-medium">Tid</th>
              <th className="px-4 py-2.5 text-right font-medium">Distanse</th>
              <th className="px-4 py-2.5 text-right font-medium">Puls sn/max</th>
              <th className="px-4 py-2.5 text-right font-medium">Kcal</th>
              <th className="px-4 py-2.5 font-medium">Kilde</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {unlinked.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-6 text-center text-[#7A8A82]">Alle aktiviteter er koblet til planlagte økter.</td></tr>
            )}
            {unlinked.map((a) => {
              const Icon = SPORT_ICON[a.sport];
              return (
                <tr key={a.id} className="border-b border-[#D5DDD6]/60 last:border-0">
                  <td className="px-4 py-2.5 tnum">{a.date}</td>
                  <td className="px-4 py-2.5">
                    <span className="inline-flex items-center gap-2"><Icon size={16} weight="duotone" /> {a.sport}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right tnum">{fmtDur(a.durationMin)}</td>
                  <td className="px-4 py-2.5 text-right tnum">{a.distanceKm.toFixed(1)} km</td>
                  <td className="px-4 py-2.5 text-right tnum">{a.avgHr ?? "–"}/{a.maxHr ?? "–"}</td>
                  <td className="px-4 py-2.5 text-right tnum">{a.calories ?? "–"}</td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${a.source === "strava" ? "bg-[#FC4C02]/10 text-[#FC4C02]" : "bg-[#D5DDD6] text-[#4F5E57]"}`}>
                      {a.source === "strava" ? "Strava" : "Manuell"}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={() => deleteActivity(a.id)} className="text-red-600 hover:underline" aria-label="Slett aktivitet">
                      <Trash size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex items-center gap-2 text-[13px] text-[#4F5E57]">
        <LinkBreak size={13} /> Koblingsforslag lages automatisk ut fra samme dato og idrett.
      </div>
    </div>
  );
}
