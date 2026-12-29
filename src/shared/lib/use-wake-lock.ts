import { useEffect } from "react";

import { useWakeLockStore } from "./wake-lock-store";

/**
 * Whether this browser exposes the Screen Wake Lock API.
 *
 * @returns True when wake locks are available.
 */
export const isWakeLockSupported = () =>
  typeof navigator !== "undefined" && "wakeLock" in navigator;

/**
 * Holds a screen wake lock while enabled and active.
 *
 * @param active - Whether the reading screen is active.
 * @returns Nothing.
 */
export const useWakeLock = (active: boolean) => {
  const keepScreenOn = useWakeLockStore((state) => state.keepScreenOn);

  useEffect(() => {
    if (!active || !keepScreenOn || !isWakeLockSupported()) {
      return;
    }

    let disposed = false;
    let sentinel: WakeLockSentinel | null = null;

    const acquire = async () => {
      if (
        disposed ||
        sentinel !== null ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      try {
        const next = await navigator.wakeLock.request("screen");

        if (disposed) {
          void next.release();

          return;
        }

        sentinel = next;
        next.addEventListener("release", () => {
          if (sentinel === next) {
            sentinel = null;
          }
        });
      } catch {
        return;
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void acquire();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    void acquire();

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      const current = sentinel;

      sentinel = null;

      if (current !== null) {
        void current.release();
      }
    };
  }, [active, keepScreenOn]);
};
