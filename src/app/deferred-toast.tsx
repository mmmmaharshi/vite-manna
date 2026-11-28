import { lazy, Suspense, useEffect, useState } from "react";

const ToastHost = lazy(() => import("./toast-host"));

/**
 * Mounts the toast provider on the first user interaction instead of at
 * boot. All toast calls follow taps or keys, so the provider is always
 * mounted before a toast can fire.
 *
 * @returns Nothing until the first interaction, then the toast host.
 */
export const DeferredToast = () => {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    const arm = () => {
      setArmed(true);
    };

    window.addEventListener("pointerdown", arm, { capture: true, once: true });
    window.addEventListener("keydown", arm, { capture: true, once: true });
    window.addEventListener("click", arm, { capture: true, once: true });

    return () => {
      window.removeEventListener("pointerdown", arm, { capture: true });
      window.removeEventListener("keydown", arm, { capture: true });
      window.removeEventListener("click", arm, { capture: true });
    };
  }, []);

  if (!armed) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <ToastHost />
    </Suspense>
  );
};
