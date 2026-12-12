"use client";
// The "My savings" log in this browser's localStorage (lib/savingsLog.ts),
// read with useSyncExternalStore so the deal page button and /savings stay in
// step, including across tabs. Storage can be missing or blocked (private
// windows, previews): reads then return "" and writes are dropped quietly.

import { useMemo, useSyncExternalStore } from "react";
import { SAVINGS_KEY, parseLog, type SavingsEntry } from "../../lib/savingsLog";

const EVT = "pp-savings";

function read(): string {
  try {
    return localStorage.getItem(SAVINGS_KEY) || "";
  } catch {
    return "";
  }
}

function subscribe(cb: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === SAVINGS_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVT, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVT, cb);
  };
}

/** Save the whole log; false when the browser won't let us. */
export function writeSavingsLog(log: SavingsEntry[]): boolean {
  try {
    if (log.length) localStorage.setItem(SAVINGS_KEY, JSON.stringify(log));
    else localStorage.removeItem(SAVINGS_KEY);
    window.dispatchEvent(new Event(EVT));
    return true;
  } catch {
    return false;
  }
}

/** The log, or null during server render / before hydration. */
export function useSavingsLog(): SavingsEntry[] | null {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => (raw == null ? null : parseLog(raw)), [raw]);
}
