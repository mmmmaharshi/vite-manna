/**
 * The background boot data-loading state.
 */
export type BootStatus =
  | {
      kind: "progress";
      message: string;
      progress: number | null;
    }
  | { kind: "error"; message: string; handleRetry: () => void }
  | { kind: "ready" };
