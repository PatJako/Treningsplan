export type Sport = "løping" | "sykkel" | "ski" | "styrke" | "svømming" | "annet";

export interface Session {
  id: string;
  planId: string;
  date: string; // yyyy-mm-dd
  sport: Sport;
  title: string;
  description: string;
  plannedKm: number;
  plannedMin: number;
  zoneLow: number;
  zoneMedium: number;
  zoneHigh: number;
  startTime: string; // HH:mm
  sortOrder: number;
}

export interface Plan {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
}

export interface Activity {
  id: string;
  externalId: string | null;
  date: string;
  sport: Sport;
  durationMin: number;
  distanceKm: number;
  avgHr: number | null;
  maxHr: number | null;
  calories: number | null;
  source: "manuell" | "strava";
}

export const SPORT_ICONS: Record<Sport, string> = {
  løping: "PersonSimpleRun",
  sykkel: "Bicycle",
  ski: "PersonSimpleSki",
  styrke: "Barbell",
  svømming: "PersonSimpleSwim",
  annet: "Heartbeat",
};

export const SPORTS: Sport[] = ["løping", "sykkel", "ski", "styrke", "svømming", "annet"];

export function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function mondayOf(d: Date): Date {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function fmtDur(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (h === 0) return `${m}m`;
  return `${h}t ${m}m`;
}

export function weekNumber(d: Date): number {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}
