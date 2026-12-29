import { toast } from "@heroui/react";

const TOAST_DURATION_MS = 3000;
const TOAST_ACTION_DURATION_MS = 6000;

/**
 * Shows a toast that always auto-dismisses.
 *
 * @param message - The toast message.
 * @param options - HeroUI toast options.
 * @returns The toast key.
 */
export const showToast = (
  message: string,
  options?: Parameters<typeof toast>[1]
) => {
  const id = toast(message, options);
  const duration =
    options?.actionProps === undefined
      ? TOAST_DURATION_MS
      : TOAST_ACTION_DURATION_MS;

  setTimeout(() => {
    toast.close(id);
  }, duration);

  return id;
};
