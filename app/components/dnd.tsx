"use client";

import { useEffect } from "react";
import { useStore } from "@/lib/store";

// Enkel dra-og-slipp: drop-meldinger sendes som CustomEvents som Calendar lytter på.
export function useDrop(_date: string): [{ isOver: boolean }, React.Ref<HTMLDivElement> | null] {
  return [{ isOver: false }, null];
}

export function DropListener() {
  const { moveSession, sessions } = useStore();
  useEffect(() => {
    const handler = (e: Event) => {
      const { id, date } = (e as CustomEvent).detail;
      const moved = sessions.find((s) => s.id === id);
      if (!moved) return;
      // Økter med starttid sorteres automatisk først; øvrige etter sort_order.
      const day = sessions
        .filter((s) => s.date === date && s.id !== id)
        .sort((a, b) => {
          const at = a.startTime || "99:99";
          const bt = b.startTime || "99:99";
          return at.localeCompare(bt) || a.sortOrder - b.sortOrder;
        });
      const movedHasTime = !!moved.startTime;
      let index: number;
      if (movedHasTime) {
        index = 0; // starttidsøkter først
      } else {
        const timedCount = day.filter((s) => s.startTime).length;
        index = timedCount + day.filter((s) => !s.startTime).length;
      }
      moveSession(id, date, index);
    };
    window.addEventListener("drop-session", handler);
    return () => window.removeEventListener("drop-session", handler);
  }, [sessions, moveSession]);
  return null;
}
