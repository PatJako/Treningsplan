"use client";

import { useStore } from "@/lib/store";
import { Sport, fmtDur, iso, mondayOf, weekNumber } from "@/lib/types";
import { IntensityBar } from "./SessionCard";
import { useEffect, useMemo, useRef, useState } from "react";

const SPORT_COLORS: Record<Sport, string> = {
  løping: "#7FA88B",
  sykkel: "#5B84A8",
  ski: "#C9A05C",
  styrke: "#8B7FA8",
  svømming: "#A8C0D5",
  annet: "#B0B8B4",
};

const ALL_SPORTS = Object.keys(SPORT_COLORS) as Sport[];

export function AnalyseView() {
  const { sessions, activities, plans, activePlanId, setView, setWeekOffset } = useStore();
  const [metric, setMetric] = useState<"tid" | "distanse">("tid");
  const [scope, setScope] = useState<"plan" | "kalender">("plan");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sportFilter, setSportFilter] = useState<Set<Sport>>(new Set(ALL_SPORTS));
  const [hover, setHover] = useState<{ x: number; label: string; rows: { sport: Sport; v: number }[]; weekStart: Date } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const activePlan = plans.find((p) => p.id === activePlanId);

  // Standard datofilter: hele planen (eller siste 12 uker)
  useEffect(() => {
    if (from || to) return;
    if (scope === "plan" && activePlan) {
      setFrom(activePlan.startDate);
      setTo(activePlan.endDate);
    } else {
      const t = new Date();
      const f = new Date(t);
      f.setDate(f.getDate() - 84);
      setFrom(iso(f));
      setTo(iso(t));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, activePlan?.id]);

  const weeks = useMemo(() => {
    const out: { start: Date; dates: string[] }[] = [];
    if (!from || !to) return out;
    const start = mondayOf(new Date(from));
    const end = new Date(to);
    let cur = start;
    let guard = 0;
    while (cur <= end && guard++ < 200) {
      const dates = Array.from({ length: 7 }, (_, j) => {
        const x = new Date(cur);
        x.setDate(x.getDate() + j);
        return iso(x);
      });
      out.push({ start: new Date(cur), dates });
      cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 7);
    }
    return out;
  }, [from, to]);

  const bars = weeks.map((w) => {
    const per = new Map<Sport, { min: number; km: number }>();
    sessions.filter((s) => w.dates.includes(s.date)).forEach((s) => {
      const cur = per.get(s.sport) ?? { min: 0, km: 0 };
      per.set(s.sport, { min: cur.min + s.plannedMin, km: cur.km + s.plannedKm });
    });
    activities.filter((a) => w.dates.includes(a.date)).forEach((a) => {
      const cur = per.get(a.sport) ?? { min: 0, km: 0 };
      per.set(a.sport, { min: cur.min + a.durationMin, km: cur.km + a.distanceKm });
    });
    return { w, per };
  });

  const filtered = (sport: Sport) => sportFilter.has(sport);

  const maxVal = Math.max(
    1,
    ...bars.map(({ per }) =>
      [...per.entries()].filter(([s]) => filtered(s)).reduce((a, [, v]) => a + (metric === "tid" ? v.min : v.km), 0)
    )
  );

  // Tegn stablet søylediagram på canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const padL = 44, padR = 8, padT = 8, padB = 24;
    const chartW = w - padL - padR;
    const chartH = h - padT - padB;
    const n = bars.length || 1;
    const slot = chartW / n;
    const barW = Math.min(40, slot * 0.6);

    // Rutenett + aksetiketter
    ctx.font = "11px sans-serif";
    ctx.fillStyle = "#A9B8B0";
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    for (let i = 0; i <= 4; i++) {
      const y = padT + (chartH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      const val = maxVal * (1 - i / 4);
      const label = metric === "tid" ? (val / 60).toFixed(1) + "t" : val.toFixed(0) + "km";
      ctx.textAlign = "right";
      ctx.fillText(label, padL - 6, y + 4);
    }

    bars.forEach(({ w: wk, per }, i) => {
      const x = padL + slot * i + (slot - barW) / 2;
      let y = padT + chartH;
      const entries = [...per.entries()].filter(([s]) => filtered(s));
      entries.forEach(([sport, v]) => {
        const val = metric === "tid" ? v.min : v.km;
        if (val <= 0) return;
        const bh = (val / maxVal) * chartH;
        ctx.fillStyle = SPORT_COLORS[sport];
        ctx.fillRect(x, y - bh, barW, bh);
        y -= bh;
      });
      ctx.fillStyle = "#A9B8B0";
      ctx.textAlign = "center";
      ctx.fillText(String(weekNumber(wk.start)), padL + slot * i + slot / 2, h - 8);
    });
  }, [bars, metric, maxVal, sportFilter]);

  const zoneTotals = sessions
    .filter((s) => (!from || s.date >= from) && (!to || s.date <= to))
    .reduce(
      (a, s) => ({ low: a.low + s.zoneLow, med: a.med + s.zoneMedium, high: a.high + s.zoneHigh }),
      { low: 0, med: 0, high: 0 }
    );

  const openWeekInCalendar = (weekStart: Date) => {
    const now = mondayOf(new Date());
    const diff = Math.round((weekStart.getTime() - now.getTime()) / (7 * 86400000));
    setWeekOffset(diff);
    setView("kalender");
  };

  return (
    <div className="p-4 lg:p-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="display text-3xl font-bold">Analyse</h1>
        <div className="ml-auto flex flex-wrap gap-2">
          {(["tid", "distanse"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMetric(m)}
              className={`rounded-md border px-3 py-1.5 text-sm font-medium capitalize ${
                metric === m ? "border-[#14201C] bg-[#14201C] text-white" : "border-[#D5DDD6] bg-white"
              }`}
            >
              {m === "tid" ? "Tid (timer)" : "Distanse (km)"}
            </button>
          ))}
          <select
            value={scope}
            onChange={(e) => { setFrom(""); setTo(""); setScope(e.target.value as "plan" | "kalender"); }}
            className="rounded-md border border-[#D5DDD6] bg-white px-3 py-1.5 text-sm"
          >
            <option value="plan">Hele planen</option>
            <option value="kalender">Kalenderperioden</option>
          </select>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-md border border-[#D5DDD6] bg-white px-3 py-1.5 text-sm tnum" />
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="rounded-md border border-[#D5DDD6] bg-white px-3 py-1.5 text-sm tnum" />
        </div>
      </div>

      {/* Idrettsfiltre */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {ALL_SPORTS.map((s) => (
          <button
            key={s}
            onClick={() => {
              const next = new Set(sportFilter);
              if (next.has(s)) next.delete(s); else next.add(s);
              setSportFilter(next);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[13px] font-medium ${
              sportFilter.has(s) ? "border-[#14201C] bg-[#14201C] text-white" : "border-[#D5DDD6] bg-white text-[#7A8A82]"
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SPORT_COLORS[s] }} /> {s}
          </button>
        ))}
        <button onClick={() => setSportFilter(new Set(ALL_SPORTS))} className="text-[13px] text-[#4F5E57] underline">Velg alle</button>
        <button onClick={() => setSportFilter(new Set())} className="text-[13px] text-[#4F5E57] underline">Fjern alle</button>
      </div>

      {/* Mørkt diagrampanel (canvas) */}
      <div className="relative rounded-xl bg-[#14201C] p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="display text-lg font-semibold text-white">Ukevolum per idrett</span>
          <span className="text-xs text-[#A9B8B0] tnum">
            maks {metric === "tid" ? fmtDur(maxVal) : `${maxVal.toFixed(0)} km`}
          </span>
        </div>
        <canvas
          ref={canvasRef}
          className="h-64 w-full"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const padL = 44;
            const slot = (rect.width - padL - 8) / (bars.length || 1);
            const i = Math.floor((e.clientX - rect.left - padL) / slot);
            const bar = bars[i];
            if (!bar) return setHover(null);
            const entries = [...bar.per.entries()].filter(([s]) => filtered(s));
            setHover({
              x: e.clientX - rect.left,
              label: `Uke ${weekNumber(bar.w.start)}`,
              rows: entries.map(([s, v]) => ({ sport: s, v: metric === "tid" ? v.min : v.km })),
              weekStart: bar.w.start,
            });
          }}
          onMouseLeave={() => setHover(null)}
          onClick={() => hover && openWeekInCalendar(hover.weekStart)}
        />
        {hover && (
          <div
            className="pointer-events-none absolute top-4 z-10 rounded-md bg-[#0d1512] px-3 py-2 text-xs text-white shadow-lg"
            style={{ left: Math.min(hover.x + 12, 400) }}
          >
            <p className="mb-1 font-semibold">{hover.label}</p>
            {hover.rows.map((r) => (
              <p key={r.sport} className="tnum">
                {r.sport}: {metric === "tid" ? fmtDur(r.v) : `${r.v.toFixed(1)} km`}
              </p>
            ))}
            {hover.rows.length === 0 && <p>Ingen økter</p>}
            <p className="mt-1 text-[#A9B8B0]">Klikk for å åpne uken i kalenderen</p>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-4">
          {ALL_SPORTS.map((s) => (
            <span key={s} className="flex items-center gap-1.5 text-xs text-[#A9B8B0]">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: SPORT_COLORS[s] }} /> {s}
            </span>
          ))}
        </div>
      </div>

      <p className="mt-3 rounded-md bg-amber-50 p-3 text-[13px] text-amber-900">
        ⚠ Merk: kilometer fra ulike idretter er ikke sammenlignbare – 10 km løping og 10 km sykling er svært ulikt arbeid. Sammenlign helst tid innenfor hver idrett.
      </p>

      {/* Tabellvisning av uketall */}
      <div className="mt-4 overflow-x-auto rounded-xl border border-[#D5DDD6] bg-white">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-[#D5DDD6] text-left text-[13px] text-[#4F5E57]">
              <th className="px-4 py-2.5 font-medium">Uke</th>
              {ALL_SPORTS.filter(filtered).map((s) => (
                <th key={s} className="px-4 py-2.5 text-right font-medium">{s}</th>
              ))}
              <th className="px-4 py-2.5 text-right font-medium">Sum</th>
            </tr>
          </thead>
          <tbody>
            {bars.map(({ w, per }, i) => {
              const entries = ALL_SPORTS.filter(filtered).map((s) => {
                const v = per.get(s);
                return metric === "tid" ? v?.min ?? 0 : v?.km ?? 0;
              });
              const sum = entries.reduce((a, b) => a + b, 0);
              return (
                <tr key={i} className="cursor-pointer border-b border-[#D5DDD6]/60 last:border-0 hover:bg-[#F2F4F1]" onClick={() => openWeekInCalendar(w.start)}>
                  <td className="px-4 py-2.5 font-medium tnum">Uke {weekNumber(w.start)}</td>
                  {entries.map((v, j) => (
                    <td key={j} className="px-4 py-2.5 text-right tnum">{metric === "tid" ? fmtDur(v) : `${v.toFixed(1)} km`}</td>
                  ))}
                  <td className="px-4 py-2.5 text-right font-semibold tnum">{metric === "tid" ? fmtDur(sum) : `${sum.toFixed(1)} km`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Intensitetsfordeling */}
      <div className="mt-4 rounded-xl border border-[#D5DDD6] bg-white p-5">
        <h2 className="display mb-3 text-lg font-semibold">Intensitetsfordeling (planlagt)</h2>
        <IntensityBar low={zoneTotals.low} med={zoneTotals.med} high={zoneTotals.high} animate />
        <div className="mt-2 flex gap-6 text-sm text-[#4F5E57] tnum">
          <span>Lav {fmtDur(zoneTotals.low)}</span>
          <span>Middels {fmtDur(zoneTotals.med)}</span>
          <span>Høy {fmtDur(zoneTotals.high)}</span>
        </div>
      </div>
    </div>
  );
}
