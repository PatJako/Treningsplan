"use client";

import { useStore } from "@/lib/store";
import {
  CalendarBlank, ChartBar, ListDashes, GearSix, List, X, Plus, Trash,
} from "@phosphor-icons/react";
import { useState } from "react";

const NAV = [
  { key: "kalender", label: "Kalender", icon: CalendarBlank },
  { key: "analyse", label: "Analyse", icon: ChartBar },
  { key: "aktiviteter", label: "Aktiviteter", icon: ListDashes },
  { key: "innstillinger", label: "Innstillinger", icon: GearSix },
] as const;

export function Sidebar() {
  const { view, setView, sidebarOpen, toggleSidebar, session } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);

  const nav = (
    <nav className="flex flex-col gap-1 p-3">
      {NAV.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          onClick={() => { setView(key); setMobileOpen(false); }}
          className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-[15px] transition-colors ${
            view === key
              ? "bg-white/10 text-white font-semibold"
              : "text-[#A9B8B0] hover:bg-white/5 hover:text-white"
          }`}
        >
          <Icon size={20} weight={view === key ? "fill" : "regular"} />
          <span className={sidebarOpen ? "" : "lg:hidden"}>{label}</span>
        </button>
      ))}
    </nav>
  );

  return (
    <>
      {/* Mobil bunnmeny */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#14201C] flex justify-around py-2">
        {NAV.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setView(key)}
            className={`flex flex-col items-center gap-0.5 px-3 text-[11px] ${
              view === key ? "text-white" : "text-[#A9B8B0]"
            }`}
          >
            <Icon size={22} weight={view === key ? "fill" : "regular"} />
            {label}
          </button>
        ))}
      </div>

      {/* Desktop sidemeny */}
      <aside
        className={`hidden lg:flex fixed inset-y-0 left-0 z-30 bg-[#14201C] flex-col transition-all duration-200 ${
          sidebarOpen ? "w-[240px]" : "w-[72px]"
        }`}
      >
        <div className="flex items-center justify-between px-4 h-16">
          {sidebarOpen && (
            <span className="display text-2xl font-bold text-white tracking-tight">
              Treningsplan
            </span>
          )}
          <button
            onClick={toggleSidebar}
            className="text-[#A9B8B0] hover:text-white p-1"
            aria-label="Minimer meny"
          >
            {sidebarOpen ? <X size={18} /> : <List size={18} />}
          </button>
        </div>
        <div className={sidebarOpen ? "" : "hidden"}>{nav}</div>
        <div className="mt-auto p-4 text-[13px] text-[#A9B8B0]">
          {sidebarOpen ? session?.user.email : <List size={18} />}
        </div>
      </aside>

      {/* Mobil topp */}
      <div className="lg:hidden sticky top-0 z-30 bg-[#14201C] text-white flex items-center justify-between px-4 h-14">
        <span className="display text-xl font-bold">Treningsplan</span>
        <button onClick={() => setMobileOpen(!mobileOpen)} aria-label="Meny">
          {mobileOpen ? <X size={22} /> : <List size={22} />}
        </button>
      </div>
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 top-14 z-20 bg-[#14201C]" onClick={() => setMobileOpen(false)}>
          {nav}
        </div>
      )}
    </>
  );
}

export function PlanPicker() {
  const { plans, activePlanId, setActivePlan, addPlan, updatePlan, deletePlan } = useStore();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const active = plans.find((p) => p.id === activePlanId);

  const openNew = () => {
    setEditing(true);
    setName("");
    const s = new Date();
    const e = new Date(s);
    e.setDate(e.getDate() + 84);
    setStart(s.toISOString().slice(0, 10));
    setEnd(e.toISOString().slice(0, 10));
  };

  const save = () => {
    if (!name.trim()) return;
    if (active && plans.some((p) => p.id === activePlanId && p.name.startsWith("Ny plan"))) {
      updatePlan(activePlanId, { name: name.trim(), startDate: start, endDate: end });
    } else {
      addPlan(name.trim(), start, end);
    }
    setEditing(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={activePlanId}
        onChange={(e) => setActivePlan(e.target.value)}
        className="rounded-md border border-[#D5DDD6] bg-white px-3 py-1.5 text-sm font-medium"
      >
        {plans.length === 0 && <option value="">Ingen plan</option>}
        {plans.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      <button
        onClick={openNew}
        className="inline-flex items-center gap-1 rounded-md border border-[#D5DDD6] bg-white px-2.5 py-1.5 text-sm font-medium hover:bg-[#eef1ee]"
      >
        <Plus size={14} /> Ny
      </button>
      {active && (
        <button
          onClick={() => {
            setEditing(true);
            setName(active.name);
            setStart(active.startDate);
            setEnd(active.endDate);
          }}
          className="rounded-md border border-[#D5DDD6] bg-white px-2.5 py-1.5 text-sm font-medium hover:bg-[#eef1ee]"
        >
          Rediger
        </button>
      )}
      {active && (
        <button
          onClick={() => deletePlan(activePlanId)}
          className="inline-flex items-center gap-1 rounded-md border border-[#D5DDD6] bg-white px-2.5 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50"
        >
          <Trash size={14} /> Slett
        </button>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEditing(false)}>
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="display text-xl font-bold">Administrer planer</h2>
            <label className="mt-4 block text-[13px] font-medium text-[#4F5E57]">
              Navn
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="F.eks. Maraton høst 2026"
                className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px]"
              />
            </label>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-[13px] font-medium text-[#4F5E57]">
                Startdato
                <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] tnum" />
              </label>
              <label className="text-[13px] font-medium text-[#4F5E57]">
                Sluttdato
                <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className="mt-1 w-full rounded-md border border-[#D5DDD6] px-3 py-2 text-[15px] tnum" />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button onClick={() => setEditing(false)} className="rounded-md border border-[#D5DDD6] px-4 py-2 text-sm font-medium">Avbryt</button>
              <button onClick={save} className="rounded-md bg-[#14201C] px-4 py-2 text-sm font-semibold text-white">Lagre plan</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

