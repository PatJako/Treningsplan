"use client";

import { useStore } from "@/lib/store";
import { Session, fmtDur, iso, mondayOf, weekNumber } from "@/lib/types";
import { DayColumn, IntensityBar, SPORT_ICON } from "./SessionCard";
import { SessionDialog } from "./SessionDialog";
import { DropListener } from "./dnd";
import { PlanPicker } from "./Sidebar";
import { CaretLeft, CaretRight, Info, Copy, Trash, Plus, ArrowsOutSimple, X } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";

const DAY_LABELS = ["Man", "Tir", "Ons", "Tor", "Fre", "Lør", "Søn"];

const HELP_TEXT = `Kalenderen kan vises som uke eller måned. Naviger med Forrige / I dag / Neste.

Dra og slipp (mus på PC): Klikk og hold på et øktkort og dra det til en annen dag for å flytte det. En oransje innsettingslinje viser hvor økten havner. Du kan også dra innenfor samme dag for å endre rekkefølgen – økter med starttid sorteres alltid automatisk først.

Flytt (mobil eller alternativ): Trykk på ⋮-menyen på øktkortet og velg «Flytt». Trykk deretter på måldagen, så flyttes økten dit.

Kopier enkeltøkt: Trykk på ⋮-menyen på øktkortet og velg «Kopier». Trykk deretter på måldagen, så opprettes en kopi av økten der.

Kopier uke: Trykk på «Kopier uke»-knappen. Velg kildeuke og målukes startdato i dialogen, så kopieres alle økter fra kildeuken til måluken.

Tøm uke: «Tøm uke» sletter alle økter i den viste uken.

Ukeboksen nederst viser ukenummer, totalt ukesvolum og intensitetsfordelingen (lav/middels/høy).

Klikk på et øktkort for å åpne detaljvisningen, der du kan redigere tittel, idrett, dato, starttid, distanse, varighet, beskrivelse og intensitetssoner. Summen av sonene kan aldri overstige varigheten.`;

function MonthGrid({ monday, sessions, onOpen, onAdd, onDropDay }: {
  monday: Date;
  sessions: Session[];
  onOpen: (s: Session) => void;
  onAdd: (date: string) => void;
  onDropDay: (id: string, date: string) => void;
}) {
  const cells: { date: string; inMonth: boolean }[] = [];
  const monthStart = new Date(monday.getFullYear(), monday.getMonth(), 1);
  const gridStart = mondayOf(monthStart);
  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    cells.push({ date: iso(d), inMonth: d.getMonth() === monday.getMonth() });
  }
  return (
    <div className="overflow-hidden rounded-lg border border-[#D5DDD6] bg-white">
      <div className="grid grid-cols-7 border-b border-[#D5DDD6] bg-[#F2F4F1]">
        {DAY_LABELS.map((d) => (
          <span key={d} className="px-2 py-1.5 text-center text-[12px] font-semibold uppercase tracking-wide text-[#4F5E57]">{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map(({ date, inMonth }) => {
          const day = sessions.filter((s) => s.date === date);
          const min = day.reduce((a, s) => a + s.plannedMin, 0);
          return (
            <div
              key={date}
              className={`min-h-[92px] border-b border-r border-[#D5DDD6]/60 p-1.5 ${inMonth ? "" : "bg-[#F2F4F1]/60"}`}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain");
                if (id) onDropDay(id, date);
              }}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[12px] font-semibold tnum ${inMonth ? "text-[#14201C]" : "text-[#A9B8B0]"}`}>
                  {date.slice(8)}
                </span>
                <button onClick={() => onAdd(date)} className="rounded p-0.5 text-[#4F5E57] hover:bg-[#F2F4F1]" aria-label="Ny økt">
                  <Plus size={12} />
                </button>
              </div>
              {day.slice(0, 3).map((s) => {
                const Icon = SPORT_ICON[s.sport];
                return (
                  <button
                    key={s.id}
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", s.id)}
                    onClick={() => onOpen(s)}
                    className="mt-0.5 flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-[11px] hover:bg-[#F2F4F1]"
                  >
                    <Icon size={11} weight="duotone" className="shrink-0 text-[#4F5E57]" />
                    <span className="truncate">{s.title}</span>
                    <span className="ml-auto shrink-0 text-[#7A8A82] tnum">{fmtDur(s.plannedMin)}</span>
                  </button>
                );
              })}
              {day.length > 3 && <span className="mt-0.5 block px-1 text-[10px] text-[#7A8A82]">+{day.length - 3} flere</span>}
              {day.length > 0 && min > 0 && (
                <div className="mt-1 px-1"><IntensityBar low={day.reduce((a, s) => a + s.zoneLow, 0)} med={day.reduce((a, s) => a + s.zoneMedium, 0)} high={day.reduce((a, s) => a + s.zoneHigh, 0)} /></div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function CalendarView() {
  const { sessions, plans, activePlanId, weekOffset, setWeekOffset, viewMode, setViewMode, addSession, updateSession, deleteSession, moveSession, clearWeek, copyWeek } = useStore();
  const [dialog, setDialog] = useState<{ session: Session | null; date: string } | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [movePick, setMovePick] = useState<Session | null>(null);
  const [copyPick, setCopyPick] = useState<Session | null>(null);
  const [copyWeekOpen, setCopyWeekOpen] = useState(false);
  const [copyFrom, setCopyFrom] = useState("");
  const [copyTo, setCopyTo] = useState("");
  const touchStart = useRef<number | null>(null);

  const monday = useMemo(() => {
    const d = mondayOf(new Date());
    d.setDate(d.getDate() + weekOffset * 7);
    return d;
  }, [weekOffset]);

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => iso(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i))),
    [monday]
  );

  // Sveip i månedsvisning (mobil)
  const onTouchStart = (e: React.TouchEvent) => { touchStart.current = e.touches[0].clientX; };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStart.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStart.current;
    if (Math.abs(dx) > 60) setWeekOffset(weekOffset + (dx < 0 ? 1 : -1));
    touchStart.current = null;
  };

  const planSessions = sessions.filter((s) => s.planId === activePlanId);
  const weekSessions = planSessions.filter((s) => weekDates.includes(s.date));
  const totalMin = weekSessions.reduce((a, s) => a + s.plannedMin, 0);
  const totalLow = weekSessions.reduce((a, s) => a + s.zoneLow, 0);
  const totalMed = weekSessions.reduce((a, s) => a + s.zoneMedium, 0);
  const totalHigh = weekSessions.reduce((a, s) => a + s.zoneHigh, 0);

  const handleSave = (s: Omit<Session, "id"> & { id?: string }) => {
    if (s.id) updateSession(s.id, s);
    else addSession({ ...(s as Omit<Session, "id">), planId: activePlanId });
    setDialog(null);
  };

  const handleDrop = (id: string, date: string, index?: number) => {
    const moved = sessions.find((s) => s.id === id);
    if (!moved) return;
    const day = sessions
      .filter((s) => s.date === date && s.id !== id)
      .sort((a, b) => (a.startTime || "99:99").localeCompare(b.startTime || "99:99") || a.sortOrder - b.sortOrder);
    const timedCount = day.filter((s) => s.startTime).length;
    const idx = moved.startTime ? 0 : index !== undefined && index >= timedCount ? index : timedCount + day.filter((s) => !s.startTime).length;
    moveSession(id, date, idx);
  };

  const doCopyWeek = () => {
    const fromDates = Array.from({ length: 7 }, (_, i) => {
      const x = new Date(copyFrom);
      x.setDate(x.getDate() + i);
      return iso(x);
    });
    const toDates = Array.from({ length: 7 }, (_, i) => {
      const x = new Date(copyTo);
      x.setDate(x.getDate() + i);
      return iso(x);
    });
    copyWeek(fromDates, toDates);
    setCopyWeekOpen(false);
  };

  return (
    <div className="p-4 lg:p-6" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <DropListener />
      {/* Toppfelt */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <PlanPicker />
        <div className="flex items-center gap-1 rounded-md border border-[#D5DDD6] bg-white">
          <button onClick={() => setWeekOffset(weekOffset - 1)} className="p-2" aria-label="Forrige uke">
            <CaretLeft size={16} />
          </button>
          <button onClick={() => setWeekOffset(0)} className="px-2 text-sm font-semibold tnum">
            {viewMode === "uke"
              ? `Uke ${weekNumber(monday)}`
              : monday.toLocaleDateString("no-NO", { month: "long", year: "numeric" })}
          </button>
          <button onClick={() => setWeekOffset(weekOffset + 1)} className="p-2" aria-label="Neste">
            <CaretRight size={16} />
          </button>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-[#D5DDD6] bg-white">
          {(["uke", "måned"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setViewMode(m)}
              className={`px-3 py-1.5 text-sm font-medium capitalize ${viewMode === m ? "bg-[#14201C] text-white" : "text-[#4F5E57]"}`}
            >
              {m}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShowInfo(!showInfo)}
          className="rounded-md border border-[#D5DDD6] bg-white p-2"
          aria-label="Hjelp"
        >
          <Info size={16} />
        </button>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={() => {
              setCopyFrom(weekDates[0]);
              setCopyTo(weekDates.map((d) => { const x = new Date(d); x.setDate(x.getDate() + 7); return iso(x); })[0]);
              setCopyWeekOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D5DDD6] bg-white px-3 py-1.5 text-sm font-medium"
          >
            <Copy size={14} /> Kopier uke
          </button>
          <button
            onClick={() => clearWeek(weekDates)}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D5DDD6] bg-white px-3 py-1.5 text-sm font-medium"
          >
            <Trash size={14} /> Tøm uke
          </button>
        </div>
      </div>

      {showInfo && (
        <div className="mb-4 whitespace-pre-line rounded-lg border border-[#D5DDD6] bg-white p-4 text-sm leading-relaxed text-[#4F5E57]">
          {HELP_TEXT}
        </div>
      )}

      {/* Uketavle / månedsvisning */}
      {viewMode === "uke" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {weekDates.map((date, i) => (
            <DayColumn
              key={date}
              date={date}
              label={`${DAY_LABELS[i]} ${date.slice(8)}`}
              sessions={planSessions.filter((s) => s.date === date).sort((a, b) => (a.startTime || "99:99").localeCompare(b.startTime || "99:99") || a.sortOrder - b.sortOrder)}
              onAdd={() => setDialog({ session: null, date })}
              onOpen={(s) => setDialog({ session: s, date: s.date })}
              onMove={(s) => setMovePick(s)}
              onCopy={(s) => setCopyPick(s)}
              onDelete={(s) => deleteSession(s.id)}
            />
          ))}
        </div>
      ) : (
        <MonthGrid
          monday={monday}
          sessions={planSessions}
          onOpen={(s) => setDialog({ session: s, date: s.date })}
          onAdd={(date) => setDialog({ session: null, date })}
          onDropDay={(id, date) => handleDrop(id, date)}
        />
      )}

      {/* Ukeboks */}
      <div className="mt-4 flex flex-wrap items-center gap-4 rounded-lg bg-[#14201C] px-5 py-4 text-white">
        <span className="display text-2xl font-bold">Uke {weekNumber(monday)} · {fmtDur(totalMin)}</span>
        <div className="min-w-[200px] flex-1">
          <IntensityBar low={totalLow} med={totalMed} high={totalHigh} animate />
          <div className="mt-1 flex gap-4 text-[12px] text-[#A9B8B0] tnum">
            <span>Lav {fmtDur(totalLow)}</span>
            <span>Middels {fmtDur(totalMed)}</span>
            <span>Høy {fmtDur(totalHigh)}</span>
          </div>
        </div>
        <span className="text-sm text-[#A9B8B0] tnum">{weekSessions.length} økter</span>
      </div>

      {/* Flytt-/kopier-måldag-banner */}
      {(movePick || copyPick) && (
        <div className="fixed inset-x-0 bottom-20 z-40 mx-auto flex w-fit items-center gap-3 rounded-full bg-[#FC4C02] px-5 py-3 text-sm font-semibold text-white shadow-xl lg:bottom-8">
          <ArrowsOutSimple size={16} />
          {movePick ? `Velg måldag for «${movePick.title}»` : `Velg måldag for kopi av «${copyPick?.title}»`}
          <button onClick={() => { setMovePick(null); setCopyPick(null); }} className="rounded-full bg-white/20 p-1" aria-label="Avbryt">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Kopier uke-dialog */}
      {copyWeekOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setCopyWeekOpen(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="display text-xl font-bold">Kopier uke</h2>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <label className="text-[13px] font-medium text-[#4F5E57]">
                Kildeuke (mandag)
                <input type="date" value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)} className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] tnum" />
              </label>
              <label className="text-[13px] font-medium text-[#4F5E57]">
                Målukes startdato
                <input type="date" value={copyTo} onChange={(e) => setCopyTo(e.target.value)} className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] tnum" />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setCopyWeekOpen(false)} className="rounded-md border border-[#D5DDD6] px-4 py-2 text-sm font-medium">Avbryt</button>
              <button onClick={doCopyWeek} disabled={!copyFrom || !copyTo} className="rounded-md bg-[#14201C] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Kopier</button>
            </div>
          </div>
        </div>
      )}

      {dialog && (
        <SessionDialog
          session={dialog.session}
          date={dialog.date}
          onClose={() => setDialog(null)}
          onSave={handleSave}
          onDelete={
            dialog.session
              ? () => { deleteSession(dialog.session!.id); setDialog(null); }
              : undefined
          }
        />
      )}

      {/* Klikk på dag i flytt/kopier-modus */}
      <DayClickCatcher
        active={!!movePick || !!copyPick}
        onPick={(date) => {
          if (movePick) {
            moveSession(movePick.id, date, 0);
            setMovePick(null);
          } else if (copyPick) {
            addSession({ ...copyPick, planId: activePlanId, date, sortOrder: 99 });
            setCopyPick(null);
          }
        }}
      />
    </div>
  );
}

function DayClickCatcher({ active, onPick }: { active: boolean; onPick: (date: string) => void }) {
  useEffect(() => {
    if (!active) return;
    const handler = (e: Event) => {
      const { date } = (e as CustomEvent).detail;
      onPick(date);
    };
    window.addEventListener("pick-day", handler);
    return () => window.removeEventListener("pick-day", handler);
  }, [active, onPick]);
  return null;
}
