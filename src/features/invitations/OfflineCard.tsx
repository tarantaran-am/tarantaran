"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { cn } from "cn";
import {
  isStandalone,
  persistsSilently,
  requestPersistentStorage,
  useOfflineSaveState,
} from "@/shared/lib/offline-state";
import { logOfflineEvent } from "@/shared/lib/offline-telemetry";

export type OfflineCardLabels = {
  saving: string;
  saved: string;
  addToHomeScreen: string;
  iosHint: string;
};

// Under the public invitation: tells the guest the invitation is on their phone now and opens at the
// venue without signal, and offers to put it on the home screen, where browsers keep it for good.
export function OfflineCard({ labels, buttonClassName }: { labels: OfflineCardLabels; buttonClassName: string }) {
  const saveState = useOfflineSaveState();
  const installPrompt = useInstallPrompt();
  // The server knows nothing of the device: it renders as if there were nothing to install.
  const standalone = useSyncExternalStore(noSubscription, isStandalone, () => true);
  const ios = useSyncExternalStore(noSubscription, isIos, () => false);
  const [showIosHint, setShowIosHint] = useState(false);

  useEffect(() => {
    // Opened from the home screen, or in a browser that decides without asking: keep it for good.
    if (saveState === "saved" && (isStandalone() || persistsSilently())) void requestPersistentStorage();
  }, [saveState]);

  if (saveState === "unknown" || saveState === "unsupported") return null;

  const canInstall = !standalone && (installPrompt !== null || ios);

  async function install() {
    if (installPrompt) {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      // A prompt can be shown only once.
      forgetInstallPrompt();
      logOfflineEvent("install_prompt", { outcome });
      if (outcome === "accepted") void requestPersistentStorage();
    } else {
      setShowIosHint(true);
      logOfflineEvent("install_prompt", { outcome: "ios_hint" });
      void requestPersistentStorage();
    }
  }

  return (
    <div className="mx-auto mb-6 flex max-w-xs flex-col items-center gap-3">
      <p role="status" data-state={saveState} className="flex items-start gap-2 text-left leading-relaxed">
        {saveState === "saved" ? (
          <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        ) : (
          <LoaderCircle className="mt-0.5 size-3.5 shrink-0 animate-spin" aria-hidden="true" />
        )}
        {saveState === "saved" ? labels.saved : labels.saving}
      </p>
      {canInstall && !showIosHint && (
        <button
          type="button"
          onClick={install}
          className={cn("h-9 rounded-full px-4 text-xs font-medium transition-colors", buttonClassName)}
        >
          {labels.addToHomeScreen}
        </button>
      )}
      {showIosHint && <p className="leading-relaxed">{labels.iosHint}</p>}
    </div>
  );
}

const noSubscription = () => () => {};

function isIos(): boolean {
  // iPadOS reports itself as a Mac: a touch screen gives it away.
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  );
}

// Chromium's install prompt (Android, desktop). It fires once, possibly before React hydrates, so it
// is caught when this module loads. Kept off the rest of the site: there the browser's own install
// hint stays as it was.
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", forgetInstallPrompt);
}

function forgetInstallPrompt() {
  deferredPrompt = null;
  emit();
}

function useInstallPrompt(): InstallPromptEvent | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => deferredPrompt,
    () => null,
  );
}
