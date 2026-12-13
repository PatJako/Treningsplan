"use client";

import { Session, Sport, fmtDur } from "@/lib/types";
import {
  PersonSimpleRun, Bicycle, PersonSimpleSki, Barbell,
  PersonSimpleSwim, Heartbeat, Clock, Plus, Copy, Trash, DotsThree, ArrowsOutSimple,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

export const SPORT_ICON: Record<Sport, typeof PersonSimpleRun> = {
  løping: PersonSimpleRun,
  sykkel: Bicycle,
  ski: PersonSimpleSki,
  styrke: Barbell,
  svømming: PersonSimpleSwim,
  annet: Heartbeat,
};

export function IntensityBar({ low, med, high, animate }: { low: number; med: number; high: number; animate?: boolean }) {
  const total = low + med + high || 1;
  const seg = (v: number) => `${(v / total) * 100}%`;
  return (
    <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#D5DDD6]">
      {[
        { v: low, c: "#7FA88B" },
        { v: med, c: "#5B84A8" },
        { v: high, c: "#C9A05C" },
      ].map((s, i) => (
        <div
          key={i}
          className={animate ? "transition-all duration-700" : ""}
          style={{ width: seg(s.v), background: s.c }}
        />
      ))}
    </div>
  );
}

export function SessionCard({
  session, onOpen, onMove, onCopy, onDelete,
}: {
  session: Session;
  onOpen: () => void;
  onMove: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const Icon = SPORT_ICON[session.sport];

  return (
    <div
      className={`group relative rounded-lg border border-[#D5DDD6] bg-white p-2.5 shadow-sm cursor-grab active:cursor-grabbing ${
        dropIndex !== null ? "ring-2 ring-[#FC4C02]" : ""
      }`}
      draggable
      onDragStart={(e) => e.dataTransfer.setData("text/plain", session.id)}
      onDragOver={(e) => {
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        setDropIndex(e.clientY - rect.top > rect.height / 2 ? 1 : 0);
      }}
      onDragLeave={() => setDropIndex(null)}
      onDrop={(e) => {
        e.preventDefault();
        const id = e.dataTransfer.getData("text/plain");
        setDropIndex(null);
        if (id && id !== session.id) {
          window.dispatchEvent(new CustomEvent("drop-session", { detail: { id, date: session.date, index: session.sortOrder + dropIndex! } }));
        }
      }}
      onClick={onOpen}
    >
      {dropIndex === 0 && <div className="absolute inset-x-1 top-0 h-0.5 bg-[#FC4C02]" />}
      {dropIndex === 1 && <div className="absolute inset-x-1 bottom-0 h-0.5 bg-[#FC4C02]" />}
      <div className="flex items-start gap-2">
        <Icon size={18} weight="duotone" className="mt-px shrink-0 text-[#4F5E57]" />
        <span className="line-clamp-2 text-[13px] font-semibold leading-tight">{session.title}</span>
        <div ref={menuRef} className="relative ml-auto shrink-0">
          <button
            onClick={(e) => { e.stopPropagation(); setMenuOpen(!menuOpen); }}
            className="rounded p-0.5 text-[#7A8A82] hover:bg-[#F2F4F1] hover:text-[#14201C]"
            aria-label="Øktmeny"
          >
            <DotsThree size={16} weight="bold" />
          </button>
          {menuOpen && (
            <div
              className="absolute right-0 top-6 z-20 w-36 rounded-md border border-[#D5DDD6] bg-white py-1 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => { setMenuOpen(false); onMove(); }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-[#F2F4F1]"
              >
                <ArrowsOutSimple size={13} /> Flytt
              </button>
              <button
                onClick={() => { setMenuOpen(false); onCopy(); }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-[#F2F4F1]"
              >
                <Copy size={13} /> Kopier
              </button>
              <button
                onClick={() => { setMenuOpen(false); onDelete(); }}
                className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] text-red-600 hover:bg-red-50"
              >
                <Trash size={13} /> Slett
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-[12px] text-[#4F5E57] tnum">
        <Clock size={12} className="shrink-0" />
        <span className="whitespace-nowrap">
          {fmtDur(session.plannedMin)}
          {session.plannedKm > 0 && ` · ${session.plannedKm} km`}
        </span>
      </div>
      <div className="mt-0.5 text-[11px] text-[#7A8A82] tnum">{session.startTime}</div>
      <div className="mt-2" title="Intensitetsfordeling: lav / middels / høy">
        <IntensityBar low={session.zoneLow} med={session.zoneMedium} high={session.zoneHigh} />
      </div>
    </div>
  );
}

export function DayColumn({
  date, label, sessions, onAdd, onOpen, onMove, onCopy, onDelete,
}: {
  date: string;
  label: string;
  sessions: Session[];
  onAdd: () => void;
  onOpen: (s: Session) => void;
  onMove: (s: Session) => void;
  onCopy: (s: Session) => void;
  onDelete: (s: Session) => void;
}) {
  const [isOver, setIsOver] = useState(false);
  return (
    <div
      className={`flex min-h-[240px] flex-col gap-2 rounded-lg border border-[#D5DDD6] bg-[#F2F4F1] p-2 ${
        isOver ? "ring-2 ring-[#FC4C02]" : ""
      }`}
      onDragOver={(e) => { e.preventDefault(); setIsOver(true); }}
      onDragLeave={() => setIsOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsOver(false);
        const id = e.dataTransfer.getData("text/plain");
        if (id) window.dispatchEvent(new CustomEvent("drop-session", { detail: { id, date } }));
      }}
      onClick={() => {
        // Klikk på dag i flytt/kopier-modus
        window.dispatchEvent(new CustomEvent("pick-day", { detail: { date } }));
      }}
    >
      <div className="flex items-center justify-between px-1">
        <span className="display text-[13px] font-semibold uppercase tracking-wide text-[#2A3A33]">{label}</span>
        <button onClick={(e) => { e.stopPropagation(); onAdd(); }} className="rounded p-1 text-[#4F5E57] hover:bg-white" aria-label="Ny økt">
          <Plus size={14} />
        </button>
      </div>
      {sessions.map((s) => (
        <SessionCard key={s.id} session={s} onOpen={() => onOpen(s)} onMove={() => onMove(s)} onCopy={() => onCopy(s)} onDelete={() => onDelete(s)} />
      ))}
    </div>
  );
}
