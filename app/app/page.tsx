"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { loadSession, keysConfigured } from "@/lib/supabase";
import { syncStrava } from "@/lib/strava";
import { Sidebar } from "@/components/Sidebar";
import { CalendarView } from "@/components/CalendarView";
import { AnalyseView } from "@/components/AnalyseView";
import { ActivitiesView } from "@/components/ActivitiesView";
import { SettingsView } from "@/components/SettingsView";
import { AuthScreen, SetupScreen } from "@/components/AuthScreen";
import { ArrowsClockwise } from "@phosphor-icons/react";

export default function Home() {
  const { view, sidebarOpen, stravaConnected, autoSync, session, setSession, loadAll } = useStore();
  const [ready, setReady] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Les autosynk-innstilling fra localStorage ved oppstart
  useEffect(() => {
    useStore.getState().setStrava({ autoSync: localStorage.getItem("tp_autosync") === "1" });
  }, []);

  // Gjenopprett sesjon og last data ved oppstart
  useEffect(() => {
    const s = loadSession();
    if (s) {
      setSession(s);
      loadAll().finally(() => setReady(true));
    } else {
      setReady(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Valgfri automatisk Strava-synk ved oppstart
  useEffect(() => {
    if (ready && autoSync && stravaConnected && session && keysConfigured && !syncing) {
      setSyncing(true);
      syncStrava(session.user.id).then(() => {
        useStore.getState().setStrava({ lastSync: new Date().toISOString() });
        setSyncing(false);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!keysConfigured) return <SetupScreen />;
  if (!ready) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#F2F4F1]">
        <ArrowsClockwise size={28} className="animate-spin text-[#4F5E57]" />
      </div>
    );
  }
  if (!session) return <AuthScreen />;

  return (
    <div className="min-h-[100dvh] bg-[#F2F4F1]">
      <Sidebar />
      <main className={`pb-20 transition-all lg:pb-0 ${sidebarOpen ? "lg:ml-[240px]" : "lg:ml-[72px]"}`}>
        {view === "kalender" && (
          <div className="flex items-center gap-3 border-b border-[#D5DDD6] bg-white px-4 py-3 lg:px-6">
            <span className="display text-lg font-semibold">Uketavlen</span>
            {stravaConnected && (
              <button
                onClick={() => {
                  setSyncing(true);
                  syncStrava(session.user.id).then((r) => {
                    useStore.getState().setStrava({ lastSync: new Date().toISOString() });
                    setSyncing(false);
                  });
                }}
                className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-[#FC4C02] px-3.5 py-2 text-sm font-semibold text-white"
              >
                <ArrowsClockwise size={14} className={syncing ? "animate-spin" : ""} />
                Synkroniser nå
              </button>
            )}
          </div>
        )}
        {view === "kalender" && <CalendarView />}
        {view === "analyse" && <AnalyseView />}
        {view === "aktiviteter" && <ActivitiesView />}
        {view === "innstillinger" && <SettingsView />}
      </main>
    </div>
  );
}
