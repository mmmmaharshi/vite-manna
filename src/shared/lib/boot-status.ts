/**
 * The application boot and initial data-loading state.
 */
export type BootStatus =
  | { kind: "loading"; progress: number | null }
  | { kind: "error"; message: string; handleRetry: () => void }
  | { kind: "ready" };
