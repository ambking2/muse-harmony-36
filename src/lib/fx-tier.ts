import { useSyncExternalStore } from "react";

export type FxTier = "full" | "mid" | "lite";

const EVENT_NAME = "muis:fx-tier-change";

function readTier(): FxTier {
  if (typeof document === "undefined") return "lite";
  const value = document.documentElement.dataset.fx;
  return value === "full" || value === "mid" ? value : "lite";
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener(EVENT_NAME, onStoreChange);
  return () => window.removeEventListener(EVENT_NAME, onStoreChange);
}

export function getFxTier(): FxTier {
  return readTier();
}

export function setFxTier(tier: FxTier) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.fx = tier;
  window.dispatchEvent(new Event(EVENT_NAME));
}

export function useFxTier(): FxTier {
  return useSyncExternalStore(subscribe, readTier, () => "lite");
}
