import { useSyncExternalStore } from "react";

/**
 * Sets the URL query string.
 */
export type SetSearchParams = (
  next: URLSearchParams,
  options?: { replace?: boolean }
) => void;

const listeners = new Set<() => void>();
let cachedSearch = typeof window === "undefined" ? "" : window.location.search;

const notify = () => {
  cachedSearch = window.location.search;

  for (const listener of listeners) {
    listener();
  }
};

if (typeof window !== "undefined") {
  window.addEventListener("popstate", notify);
}

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);

  return () => {
    listeners.delete(onChange);
  };
};

const getSearch = () => cachedSearch;

const setSearchParams: SetSearchParams = (next, options) => {
  const search = next.toString();
  const query = search === "" ? "" : `?${search}`;
  const url = `${window.location.pathname}${query}${window.location.hash}`;

  if (options?.replace === true) {
    window.history.replaceState(null, "", url);
  } else {
    window.history.pushState(null, "", url);
  }

  notify();
};

type UseSearchParams = () => [URLSearchParams, SetSearchParams];

/**
 * Reads and writes the URL query string. Covers the single-route app's only
 * routing need: `URLSearchParams` in/out with `{ replace: true }` support.
 *
 * @returns The current params and their setter.
 */
export const useSearchParams: UseSearchParams = () => {
  const search = useSyncExternalStore(subscribe, getSearch, getSearch);

  return [new URLSearchParams(search), setSearchParams];
};
