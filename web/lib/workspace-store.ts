"use client";
import { z } from "zod";
import { initialDemo, type DemoState } from "./demo";
type Snapshot = { theme: "light" | "dark"; demo: DemoState; demoReady: boolean; storageWarning: boolean };
const demoSchema = z.object({ saved: z.array(z.string()), applications: z.record(z.string(), z.enum(["Preparing", "Applied", "Interview", "Offer"])), projects: z.array(z.object({ id: z.string(), title: z.string(), description: z.string(), url: z.string() })) });
const serverSnapshot: Snapshot = { theme: "light", demo: initialDemo, demoReady: false, storageWarning: false };
let snapshot = serverSnapshot;
let initialized = false;
const listeners = new Set<() => void>();
function emit() { listeners.forEach(listener => listener()); }
export function getServerSnapshot() { return serverSnapshot; }
export function getSnapshot() {
  if (typeof window === "undefined") return serverSnapshot;
  if (!initialized) {
    initialized = true;
    let demo = initialDemo;
    let theme: Snapshot["theme"] = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    let storageWarning = false;
    try {
      const storedTheme = localStorage.getItem("merit-theme");
      if (storedTheme === "light" || storedTheme === "dark") theme = storedTheme;
      const raw = localStorage.getItem("merit-demo-v1");
      if (raw) { const parsed = demoSchema.safeParse(JSON.parse(raw)); if (parsed.success) demo = parsed.data; }
    } catch { storageWarning = true; }
    snapshot = { theme, demo, demoReady: true, storageWarning };
  }
  return snapshot;
}
export function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function toggleTheme() {
  const current = getSnapshot();
  const theme = current.theme === "light" ? "dark" : "light";
  snapshot = { ...current, theme };
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem("merit-theme", theme); } catch { snapshot = { ...snapshot, storageWarning: true }; }
  emit();
}
export function updateDemo(update: (current: DemoState) => DemoState) {
  const current = getSnapshot();
  const demo = update(current.demo);
  snapshot = { ...current, demo };
  try { localStorage.setItem("merit-demo-v1", JSON.stringify(demo)); } catch { snapshot = { ...snapshot, storageWarning: true }; }
  emit();
}
