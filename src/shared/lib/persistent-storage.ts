import { recordLastCrash } from "./persistence";

/**
 * Asks the browser to protect offline data from storage eviction.
 *
 * @returns True when persistent storage is granted.
 */
export const requestPersistentStorage = async () => {
  if (
    typeof navigator === "undefined" ||
    navigator.storage === undefined ||
    typeof navigator.storage.persisted !== "function" ||
    typeof navigator.storage.persist !== "function"
  ) {
    return false;
  }

  try {
    if (await navigator.storage.persisted()) {
      return true;
    }

    return await navigator.storage.persist();
  } catch (error) {
    recordLastCrash("Persistent storage request failed", String(error));

    return false;
  }
};
