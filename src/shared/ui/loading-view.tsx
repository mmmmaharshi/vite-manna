import { ProgressCircle } from "@heroui/react";

import { MAIN_CONTENT_ID } from "./page";

interface LoadingViewProps {
  progress?: number | null;
}

const LoadingView = ({ progress = null }: LoadingViewProps) => {
  const clamped =
    progress === null ? null : Math.min(Math.max(progress, 0), 100);

  return (
    <main
      id={MAIN_CONTENT_ID}
      className="bg-background flex h-dvh items-center justify-center"
      aria-busy="true"
    >
      <div className="relative flex size-16 items-center justify-center">
        <ProgressCircle
          aria-label="Downloading Bible data"
          color="accent"
          isIndeterminate={clamped === null}
          size="lg"
          value={clamped ?? undefined}
        >
          <ProgressCircle.Track className="size-16">
            <ProgressCircle.TrackCircle />
            <ProgressCircle.FillCircle />
          </ProgressCircle.Track>
        </ProgressCircle>
        {clamped !== null && (
          <span className="text-sm font-medium tabular-nums">
            {Math.round(clamped)}%
          </span>
        )}
      </div>
    </main>
  );
};

export default LoadingView;
