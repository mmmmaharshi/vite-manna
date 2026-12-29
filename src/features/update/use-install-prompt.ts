import { useCallback, useEffect, useState } from "react";

import { recordLastCrash } from "../../shared/lib/persistence";

const DISMISS_KEY = "pwa-install-dismissed";

const readDismissed = () => {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "true";
  } catch (error) {
    recordLastCrash("Install prompt read failed", String(error));

    return false;
  }
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const isBeforeInstallPromptEvent = (
  event: Event
): event is BeforeInstallPromptEvent =>
  "prompt" in event && "userChoice" in event;

const isIosDevice = () => {
  if (typeof navigator === "undefined") {
    return false;
  }

  const { maxTouchPoints, userAgent } = navigator;

  return (
    /iPad|iPhone|iPod/u.test(userAgent) ||
    (/Macintosh/u.test(userAgent) && maxTouchPoints > 1)
  );
};

/**
 * Tracks PWA install availability and dismissal.
 *
 * @returns The install prompt state and actions.
 */
export const useInstallPrompt = () => {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  const [dismissed, setDismissed] = useState(readDismissed);

  const isStandalone =
    typeof window === "undefined"
      ? false
      : window.matchMedia("(display-mode: standalone)").matches;

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();

      if (isBeforeInstallPromptEvent(event)) {
        setDeferredPrompt(event);
      }
    };

    window.addEventListener("beforeinstallprompt", handler);

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const install = useCallback(async () => {
    if (!deferredPrompt) {
      return;
    }

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === "accepted") {
      setDeferredPrompt(null);
    }
  }, [deferredPrompt]);

  const dismiss = useCallback(() => {
    setDismissed(true);

    try {
      window.localStorage.setItem(DISMISS_KEY, "true");
    } catch (error) {
      recordLastCrash("Install prompt dismiss failed", String(error));
    }
  }, []);

  const isInstallable = !isStandalone && !dismissed && deferredPrompt !== null;
  const isIosInstallable =
    !isStandalone && !dismissed && deferredPrompt === null && isIosDevice();

  return { dismiss, install, isInstallable, isIosInstallable };
};
