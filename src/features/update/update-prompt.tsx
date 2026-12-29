import { Button, CloseButton, Surface } from "@heroui/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

const UPDATE_THROTTLE_MS = 5 * 60 * 1000;

const UpdatePrompt = () => {
  const [registration, setRegistration] =
    useState<ServiceWorkerRegistration | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, nextRegistration) {
      setRegistration(nextRegistration ?? null);
    },
  });

  const lastUpdateRef = useRef(0);

  useEffect(() => {
    const checkForUpdate = () => {
      if (
        registration !== null &&
        document.visibilityState === "visible" &&
        Date.now() - lastUpdateRef.current >= UPDATE_THROTTLE_MS
      ) {
        lastUpdateRef.current = Date.now();
        void registration.update();
      }
    };

    checkForUpdate();
    document.addEventListener("visibilitychange", checkForUpdate);

    return () =>
      document.removeEventListener("visibilitychange", checkForUpdate);
  }, [registration]);

  const handleUpdate = useCallback(() => {
    void updateServiceWorker();
  }, [updateServiceWorker]);

  const handleDismiss = useCallback(() => {
    setNeedRefresh(false);
  }, [setNeedRefresh]);

  if (!needRefresh) {
    return null;
  }

  return (
    <Surface className="border-border shadow-overlay mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border p-4">
      <p className="text-sm">New version available</p>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="primary" onPress={handleUpdate}>
          Update
        </Button>
        <CloseButton aria-label="Dismiss" onPress={handleDismiss} />
      </div>
    </Surface>
  );
};

export default UpdatePrompt;
