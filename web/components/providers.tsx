"use client";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";
import { initialDemo, type DemoState } from "@/lib/demo";
import { getSnapshot, getServerSnapshot, subscribe, toggleTheme, updateDemo } from "@/lib/workspace-store";

const AppContext = createContext<{
  theme: "light" | "dark"; toggleTheme: () => void;
  session: Session | null; authReady: boolean; demo: DemoState; demoReady: boolean;
  save: (id: string) => void; setApplication: (id: string, status: DemoState["applications"][string]) => void;
  removeApplication: (id: string) => void; addProject: (p: DemoState["projects"][number]) => void;
  removeProject: (id: string) => void; resetDemo: () => void; storageWarning: boolean;
} | null>(null);

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 60000, refetchOnWindowFocus: false } } }));
  const { theme, demo, demoReady, storageWarning } = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) return;
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, nextSession: Session | null) => {
      if (!active) return;
      setSession(nextSession); setAuthReady(true); queryClient.clear();
    });
    supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => { if (active) { setSession(data.session); setAuthReady(true); } }).catch(() => { if (active) setAuthReady(true); });
    return () => { active = false; subscription.unsubscribe(); };
  }, [queryClient]);
  return <QueryClientProvider client={queryClient}><AppContext.Provider value={{ theme, session, authReady, demo, demoReady, storageWarning,
    toggleTheme,
    save: id => updateDemo(d => ({ ...d, saved: d.saved.includes(id) ? d.saved.filter(s => s !== id) : [...d.saved, id] })),
    setApplication: (id, status) => updateDemo(d => ({ ...d, applications: { ...d.applications, [id]: status } })),
    removeApplication: id => updateDemo(d => ({ ...d, applications: Object.fromEntries(Object.entries(d.applications).filter(([key]) => key !== id)) })),
    addProject: project => updateDemo(d => ({ ...d, projects: [...d.projects, project] })),
    removeProject: id => updateDemo(d => ({ ...d, projects: d.projects.filter(p => p.id !== id) })),
    resetDemo: () => updateDemo(() => initialDemo),
  }}>{children}</AppContext.Provider></QueryClientProvider>;
}
export function useApp() { const context = useContext(AppContext); if (!context) throw new Error("Missing workspace provider"); return context; }
