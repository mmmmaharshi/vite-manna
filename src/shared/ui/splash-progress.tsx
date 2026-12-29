import { memo } from "react";
import type { CSSProperties } from "react";

import { cn } from "../lib/cn";
import { SPLASH_TRACK } from "./splash-geometry";

const getInitialAnimationDelay = () => {
  if (typeof performance === "undefined") {
    return "0ms";
  }

  return `-${performance.now() % SPLASH_TRACK.durationMs}ms`;
};

const INITIAL_ANIMATION_DELAY = getInitialAnimationDelay();

const INDETERMINATE_STYLE: CSSProperties & { "--splash-delay": string } = {
  "--splash-delay": INITIAL_ANIMATION_DELAY,
};

interface SplashProgressProps {
  value?: number | null;
}

const SplashProgress = ({ value }: SplashProgressProps) => {
  const normalizedValue =
    value === null || value === undefined
      ? null
      : Math.min(Math.max(value, 0), 100);

  const isDeterminate = normalizedValue !== null;

  return (
    <>
      <progress
        className="sr-only"
        max={100}
        value={normalizedValue ?? undefined}
        aria-label="Loading Bible"
      />
      <svg
        className="splash-progress text-accent mt-5"
        width={SPLASH_TRACK.width}
        height={SPLASH_TRACK.height}
        viewBox={`0 0 ${SPLASH_TRACK.width} ${SPLASH_TRACK.height}`}
        aria-hidden="true"
      >
        <rect
          width={SPLASH_TRACK.width}
          height={SPLASH_TRACK.height}
          rx={3}
          fill="currentColor"
          opacity={0.16}
        />
        <rect
          className={cn(
            "splash-progress__bar",
            isDeterminate && "splash-progress__bar--determinate"
          )}
          style={
            isDeterminate
              ? {
                  transform: `scaleX(${(normalizedValue ?? 0) / 100})`,
                  transformOrigin: "left center",
                }
              : INDETERMINATE_STYLE
          }
          x={0}
          width={isDeterminate ? SPLASH_TRACK.width : SPLASH_TRACK.barWidth}
          height={SPLASH_TRACK.height}
          rx={3}
          fill="currentColor"
        />
      </svg>
    </>
  );
};

export default memo(SplashProgress);
