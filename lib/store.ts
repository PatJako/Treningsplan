"use client";

import { create } from "zustand";
import { Activity, Plan, Session, Sport, iso } from "./types";
import { SbSession, loadSession, sbFetch, keysConfigured } from "./supabase";

// Strava OAuth – client id kan være offentlig; secret ligger KUN i Vercel-miljøvariablene
// STRAVA_CLIENT_ID / STRAVA_CLIENT_SECRET og brukes av /api/strava-exchange.
export const STRAVA_CLIENT_ID = process.env.NEXT_PUBLIC_STRAVA_CLIENT_ID ?? "DIN-STRAVA-CLIENT-ID";

export const SUPABASE_URL = "https://obikhaucttsrwabarnrs.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_IQusKxWHRkzHiK9MIsm7kQ_GP4KTszS";

interface State {
  session: SbSession | null;
  plans: Plan[];
  activePlanId: string;
  sessions: Session[];
  activities: Activity[];
  view: "kalender" | "analyse" | "aktiviteter" | "innstillinger";
  weekOffset: number;
  viewMode: "uke" | "måned";
  sidebarOpen: boolean;
  stravaConnected: boolean;
  autoSync: boolean;
  lastSync: string | null;
  loaded: boolean;
  setSession: (s: SbSession | null) => void;
  setView: (v: State["view"]) => void;
  setWeekOffset: (n: number) => void;
  setViewMode: (m: State["viewMode"]) => void;
  toggleSidebar: () => void;
  setActivePlan: (id: string) => void;
  addPlan: (name: string, start: string, end: string) => void;
  updatePlan: (id: string, patch: Partial<Plan>) => void;
  deletePlan: (id: string) => void;
  addSession: (s: Omit<Session, "id">) => void;
  updateSession: (id: string, patch: Partial<Session>) => void;
  deleteSession: (id: string) => void;
  moveSession: (id: string, date: string, sortOrder: number) => void;
  clearWeek: (dates: string[]) => void;
  copyWeek: (from: string[], to: string[]) => void;
  addActivity: (a: Omit<Activity, "id">) => void;
  deleteActivity: (id: string) => void;
  setStrava: (p: { connected?: boolean; lastSync?: string | null; autoSync?: boolean }) => void;
  loadAll: () => Promise<void>;
}

const today = new Date();
const mon = new Date(today);
mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
const d = (i: number) => iso(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i));

const demoPlan: Plan = { id: "p1", name: "Vinterforberedelser 2025", startDate: d(-21), endDate: d(63) };

const demoSessions: Session[] = [
  { id: "s1", planId: "p1", date: d(0), sport: "løping", title: "Rolig langtur", description: "Snakk-test underveis", plannedKm: 12, plannedMin: 70, zoneLow: 60, zoneMedium: 10, zoneHigh: 0, startTime: "08:00", sortOrder: 0 },
  { id: "s2", planId: "p1", date: d(0), sport: "styrke", title: "Basal styrke", description: "Ben og kjerne", plannedKm: 0, plannedMin: 45, zoneLow: 45, zoneMedium: 0, zoneHigh: 0, startTime: "17:00", sortOrder: 1 },
  { id: "s3", planId: "p1", date: d(1), sport: "sykkel", title: "Intervall 4x8", description: "På ruller, 3 min pause", plannedKm: 32, plannedMin: 75, zoneLow: 20, zoneMedium: 20, zoneHigh: 35, startTime: "18:30", sortOrder: 0 },
  { id: "s4", planId: "p1", date: d(2), sport: "løping", title: "Tempo 3x10 min", description: "Terrengløp-terreng", plannedKm: 14, plannedMin: 65, zoneLow: 25, zoneMedium: 30, zoneHigh: 10, startTime: "07:30", sortOrder: 0 },
  { id: "s5", planId: "p1", date: d(3), sport: "ski", title: "Rulleski doble pole", description: "Teknikkfokus", plannedKm: 18, plannedMin: 80, zoneLow: 70, zoneMedium: 10, zoneHigh: 0, startTime: "16:00", sortOrder: 0 },
  { id: "s6", planId: "p1", date: d(5), sport: "sykkel", title: "Langtur 3t", description: "Rolig i skogen", plannedKm: 68, plannedMin: 180, zoneLow: 160, zoneMedium: 20, zoneHigh: 0, startTime: "09:00", sortOrder: 0 },
  { id: "s7", planId: "p1", date: d(6), sport: "løping", title: "Hurtig 6x2 min", description: "Bane, kort pause", plannedKm: 11, plannedMin: 55, zoneLow: 20, zoneMedium: 15, zoneHigh: 20, startTime: "10:00", sortOrder: 0 },
];

const demoActivities: Activity[] = [
  { id: "a1", externalId: "982311", date: d(-1), sport: "løping", durationMin: 68, distanceKm: 11.6, avgHr: 138, maxHr: 156, calories: 720, source: "strava" },
  { id: "a2", externalId: "982044", date: d(-2), sport: "sykkel", durationMin: 92, distanceKm: 41.2, avgHr: 129, maxHr: 161, calories: 890, source: "strava" },
  { id: "a3", externalId: null, date: d(-3), sport: "styrke", durationMin: 50, distanceKm: 0, avgHr: 112, maxHr: 140, calories: 310, source: "manuell" },
  { id: "a4", externalId: "981120", date: d(-4), sport: "løping", durationMin: 62, distanceKm: 13.1, avgHr: 144, maxHr: 158, calories: 780, source: "strava" },
  { id: "a5", externalId: "980913", date: d(-6), sport: "ski", durationMin: 85, distanceKm: 19.4, avgHr: 133, maxHr: 152, calories: 810, source: "strava" },
];

const uid = (p: string) => `${p}${Date.now()}${Math.floor(Math.random() * 1000)}`;

export const useStore = create<State>((set, get) => ({
  session: null,
  plans: [demoPlan],
  activePlanId: "p1",
  sessions: demoSessions,
  activities: demoActivities,
  view: "kalender",
  weekOffset: 0,
  viewMode: "uke",
  sidebarOpen: true,
  stravaConnected: true,
  autoSync: false,
  lastSync: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
  loaded: false,
  setSession: (session) => set({ session }),
  setView: (view) => set({ view }),
  setWeekOffset: (weekOffset) => set({ weekOffset }),
  setViewMode: (viewMode) => set({ viewMode }),
  toggleSidebar: () => set({ sidebarOpen: !get().sidebarOpen }),
  setActivePlan: (activePlanId) => set({ activePlanId }),
  addPlan: (name, startDate, endDate) => {
    const id = uid("p");
    set({ plans: [...get().plans, { id, name, startDate, endDate }], activePlanId: id });
    void persist("plans", "POST", { id, name, start_date: startDate, end_date: endDate }, get());
  },
  updatePlan: (id, patch) => {
    set({ plans: get().plans.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
    const p = get().plans.find((x) => x.id === id);
    if (p) void persist("plans?id=eq." + id, "PATCH", { name: p.name, start_date: p.startDate, end_date: p.endDate }, get());
  },
  deletePlan: (id) => {
    const plans = get().plans.filter((p) => p.id !== id);
    set({ plans, activePlanId: plans[0]?.id ?? "", sessions: get().sessions.filter((s) => s.planId !== id) });
    void persist(`plans?id=eq.${id}`, "DELETE", null, get());
  },
  addSession: (s) => {
    const id = uid("s");
    set({ sessions: [...get().sessions, { ...s, id }] });
    void persist("sessions", "POST", sessionRow(id, s), get());
  },
  updateSession: (id, patch) => {
    set({ sessions: get().sessions.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
    const s = get().sessions.find((x) => x.id === id);
    if (s) void persist(`sessions?id=eq.${id}`, "PATCH", sessionRow(id, s), get());
  },
  deleteSession: (id) => {
    set({ sessions: get().sessions.filter((x) => x.id !== id) });
    void persist(`sessions?id=eq.${id}`, "DELETE", null, get());
  },
  moveSession: (id, date, sortOrder) => get().updateSession(id, { date, sortOrder }),
  clearWeek: (dates) => {
    const ids = get().sessions.filter((s) => dates.includes(s.date)).map((s) => s.id);
    set({ sessions: get().sessions.filter((s) => !dates.includes(s.date)) });
    ids.forEach((id) => void persist(`sessions?id=eq.${id}`, "DELETE", null, get()));
  },
  copyWeek: (from, to) => {
    const src = get().sessions.filter((s) => from.includes(s.date));
    const copies: Session[] = src.map((s, i) => ({
      ...s,
      id: uid("s"),
      date: to[from.indexOf(s.date)] ?? to[0],
    }));
    set({ sessions: [...get().sessions, ...copies] });
    copies.forEach((c) => void persist("sessions", "POST", sessionRow(c.id, c), get()));
  },
  addActivity: (a) => {
    const id = uid("a");
    set({ activities: [{ ...a, id }, ...get().activities] });
    void persist("activities", "POST", activityRow(id, a, get()), get());
  },
  deleteActivity: (id) => {
    set({ activities: get().activities.filter((a) => a.id !== id) });
    void persist(`activities?id=eq.${id}`, "DELETE", null, get());
  },
  setStrava: (p) => {
    if (p.autoSync !== undefined && typeof window !== "undefined") {
      localStorage.setItem("tp_autosync", p.autoSync ? "1" : "0");
    }
    set({
      stravaConnected: p.connected ?? get().stravaConnected,
      autoSync: p.autoSync ?? get().autoSync,
      lastSync: p.lastSync !== undefined ? p.lastSync : get().lastSync,
    });
  },
  loadAll: async () => {
    const session = get().session;
    if (!session || !keysConfigured) {
      set({ loaded: true });
      return;
    }
    try {
      const [plansRes, sessRes, actRes, tokRes] = await Promise.all([
        sbFetch("plans?select=*&order=start_date", undefined, session.access_token),
        sbFetch("sessions?select=*&order=date", undefined, session.access_token),
        sbFetch("activities?select=*&order=date.desc&limit=200", undefined, session.access_token),
        sbFetch("strava_tokens?select=user_id,last_sync_at", undefined, session.access_token),
      ]);
      if (!plansRes.ok) throw new Error("plans");
      const plans: Plan[] = (await plansRes.json()).map((r: any) => ({ id: r.id, name: r.name, startDate: r.start_date, endDate: r.end_date }));
      const sessions: Session[] = (await sessRes.json()).map((r: any) => ({
        id: r.id, planId: r.plan_id, date: r.date, sport: r.sport, title: r.title ?? "",
        description: r.description ?? "", plannedKm: r.planned_km ?? 0, plannedMin: r.planned_min ?? 0,
        zoneLow: r.zone_low_min ?? 0, zoneMedium: r.zone_medium_min ?? 0, zoneHigh: r.zone_high_min ?? 0,
        startTime: r.start_time ?? "08:00", sortOrder: r.sort_order ?? 0,
      }));
      const activities: Activity[] = (await actRes.json()).map((r: any) => ({
        id: r.id, externalId: r.external_id ?? null, date: r.date, sport: r.sport,
        durationMin: r.duration_min ?? 0, distanceKm: r.distance_km ?? 0,
        avgHr: r.avg_hr ?? null, maxHr: r.max_hr ?? null, calories: r.calories ?? null,
        source: r.source ?? "manuell",
      }));
      const tokens = await tokRes.json();
      set({
        plans, sessions, activities, loaded: true,
        activePlanId: plans[0]?.id ?? "",
        stravaConnected: Array.isArray(tokens) && tokens.length > 0,
        lastSync: tokens?.[0]?.last_sync_at ?? null,
      });
    } catch {
      set({ loaded: true });
    }
  },
}));

function sessionRow(id: string, s: Omit<Session, "id">) {
  return {
    id, plan_id: s.planId, user_id: useStore.getState().session?.user.id, date: s.date,
    sport: s.sport, title: s.title, description: s.description,
    planned_km: s.plannedKm, planned_min: s.plannedMin,
    zone_low_min: s.zoneLow, zone_medium_min: s.zoneMedium, zone_high_min: s.zoneHigh,
    start_time: s.startTime, sort_order: s.sortOrder,
  };
}

function activityRow(id: string, a: Omit<Activity, "id">, _g: State) {
  return {
    id, user_id: useStore.getState().session?.user.id, external_id: a.externalId,
    started_at: `${a.date}T12:00:00Z`, date: a.date, sport: a.sport,
    duration_min: a.durationMin, distance_km: a.distanceKm,
    avg_hr: a.avgHr, max_hr: a.maxHr, calories: a.calories, source: a.source,
  };
}

async function persist(path: string, method: string, body: unknown, _g: State) {
  const session = useStore.getState().session;
  if (!session || !keysConfigured) return;
  try {
    await sbFetch(path, { method, body: body ? JSON.stringify(body) : undefined }, session.access_token);
  } catch {
    /* offline: behold lokalt */
  }
}

export function sportFromStrava(type: string): Sport {
  const t = type.toLowerCase();
  if (t.includes("run")) return "løping";
  if (t.includes("ride") || t.includes("bike")) return "sykkel";
  if (t.includes("ski")) return "ski";
  if (t.includes("swim")) return "svømming";
  if (t.includes("strength") || t.includes("workout")) return "styrke";
  return "annet";
}
