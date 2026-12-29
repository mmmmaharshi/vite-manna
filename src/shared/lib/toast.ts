import { toast } from "@heroui/react";

const TOAST_DURATION_MS = 3000;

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

  setTimeout(() => {
    toast.close(id);
  }, TOAST_DURATION_MS);

  return id;
};
