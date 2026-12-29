/// <reference types="vite-plugin-pwa/client" />

interface LaunchParams {
  readonly files: ReadonlyArray<FileSystemFileHandle>;
  readonly targetURL?: string;
}

interface LaunchQueue {
  setConsumer: (consumer: (params: LaunchParams) => void) => void;
}

interface Window {
  readonly launchQueue?: LaunchQueue;
}
