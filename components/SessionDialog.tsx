"use client";

import { Session, Sport, SPORTS } from "@/lib/types";
import { SPORT_ICON } from "./SessionCard";
import { X } from "@phosphor-icons/react";
import { useState } from "react";

export function SessionDialog({
  session, date, onClose, onSave, onDelete,
}: {
  session: Session | null;
  date: string;
  onClose: () => void;
  onSave: (s: Omit<Session, "id"> & { id?: string }) => void;
  onDelete?: () => void;
}) {
  const [form, setForm] = useState<Partial<Session>>(
    session ?? {
      date, sport: "løping", title: "", description: "",
      plannedKm: 0, plannedMin: 60, zoneLow: 60, zoneMedium: 0, zoneHigh: 0,
      startTime: "08:00", sortOrder: 0,
    }
  );
  const set = (p: Partial<Session>) => setForm((f) => ({ ...f, ...p }));
  const Icon = SPORT_ICON[(form.sport ?? "løping") as Sport];

  const plannedMin = form.plannedMin ?? 0;
  const zoneSum = (form.zoneLow ?? 0) + (form.zoneMedium ?? 0) + (form.zoneHigh ?? 0);
  const zoneOverflow = zoneSum > plannedMin;

  // Soner kan ikke overstige varigheten – klem verdien ned
  const setZone = (key: "zoneLow" | "zoneMedium" | "zoneHigh", v: number) => {
    const others = (form.zoneLow ?? 0) + (form.zoneMedium ?? 0) + (form.zoneHigh ?? 0) - (form[key] ?? 0);
    const max = Math.max(0, plannedMin - others);
    set({ [key]: Math.min(v, max) } as Partial<Session>);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fast toppbånd i skogsnatt */}
        <div className="flex items-center justify-between bg-[#14201C] px-5 py-4">
          <div className="flex items-center gap-3">
            <Icon size={22} weight="duotone" className="text-[#A9B8B0]" />
            <h2 className="display text-xl font-bold text-white">
              {session ? "Rediger økt" : "Ny økt"}
            </h2>
          </div>
          <button onClick={onClose} className="text-[#A9B8B0] hover:text-white" aria-label="Lukk">
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-5">
          <label className="col-span-2 text-[13px] font-medium text-[#4F5E57]">
            Tittel
            <input
              value={form.title ?? ""}
              onChange={(e) => set({ title: e.target.value })}
              className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] text-[#14201C]"
              placeholder="F.eks. Rolig langtur"
            />
          </label>

          <label className="text-[13px] font-medium text-[#4F5E57]">
            Idrett
            <select
              value={form.sport}
              onChange={(e) => set({ sport: e.target.value as Sport })}
              className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] text-[#14201C]"
            >
              {SPORTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>

          <label className="text-[13px] font-medium text-[#4F5E57]">
            Starttid
            <input
              type="time"
              value={form.startTime ?? ""}
              onChange={(e) => set({ startTime: e.target.value })}
              className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] text-[#14201C] tnum"
            />
          </label>

          <label className="text-[13px] font-medium text-[#4F5E57]">
            Planlagt km
            <input
              type="number"
              min={0}
              value={form.plannedKm ?? 0}
              onChange={(e) => set({ plannedKm: Number(e.target.value) })}
              className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] text-[#14201C] tnum"
            />
          </label>

          <label className="text-[13px] font-medium text-[#4F5E57]">
            Planlagt minutter
            <input
              type="number"
              min={0}
              value={form.plannedMin ?? 0}
              onChange={(e) => set({ plannedMin: Number(e.target.value) })}
              className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] text-[#14201C] tnum"
            />
          </label>

          <div className="col-span-2">
            <p className="text-[13px] font-medium text-[#4F5E57]">Intensitetssoner (minutter)</p>
            <div className="mt-1 grid grid-cols-3 gap-3">
              {([
                ["zoneLow", "Lav", "#7FA88B"],
                ["zoneMedium", "Middels", "#5B84A8"],
                ["zoneHigh", "Høy", "#C9A05C"],
              ] as const).map(([key, label, color]) => (
                <label key={key} className="text-[12px] font-medium" style={{ color }}>
                  {label}
                  <input
                    type="number"
                    min={0}
                    value={form[key] ?? 0}
                    onChange={(e) => setZone(key, Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#D5DDD6] px-2 py-1.5 text-[15px] text-[#14201C] tnum"
                  />
                </label>
              ))}
            </div>
            <p className={`mt-1.5 text-[12px] tnum ${zoneOverflow ? "font-semibold text-red-600" : "text-[#7A8A82]"}`}>
              Sum: {zoneSum} min av {plannedMin} min
              {zoneOverflow && " – kan ikke overstige varigheten"}
            </p>
          </div>

          <label className="col-span-2 text-[13px] font-medium text-[#4F5E57]">
            Beskrivelse
            <textarea
              value={form.description ?? ""}
              onChange={(e) => set({ description: e.target.value })}
              rows={2}
              className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] text-[#14201C]"
            />
          </label>
        </div>

        <div className="flex items-center justify-between border-t border-[#D5DDD6] px-5 py-4">
          {session && onDelete ? (
            <button onClick={onDelete} className="text-sm text-red-600 hover:underline">Slett økt</button>
          ) : <span />}
          <div className="flex gap-2">
            <button onClick={onClose} className="rounded-md border border-[#D5DDD6] px-4 py-2 text-sm font-medium">
              Avbryt
            </button>
            <button
              onClick={() => {
                if (zoneOverflow) return;
                onSave({
                  ...form,
                  planId: form.planId ?? "",
                  date: form.date ?? date,
                } as Omit<Session, "id"> & { id?: string });
              }}
              disabled={zoneOverflow}
              className="rounded-md bg-[#14201C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1f2f28] disabled:opacity-50"
            >
              Lagre økt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
