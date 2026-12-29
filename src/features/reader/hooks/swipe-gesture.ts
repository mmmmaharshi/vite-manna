export type SwipeDirection = "prev" | "next";

export interface SwipeSample {
  time: number;
  x: number;
}

export interface SwipeResolution {
  dx: number;
  velocityX: number;
  width: number;
  hasPrev: boolean;
  hasNext: boolean;
}

export interface SpringState {
  value: number;
  velocity: number;
}

const PROJECTION_MS = 180;
const MAX_BOUNDARY_PULL = 160;
const MIN_SWIPE_DISTANCE = 56;
const SWIPE_WIDTH_RATIO = 0.22;

const SPRING_STIFFNESS = 320;
const SPRING_DAMPING = 36;
const MAX_STEP_SECONDS = 1 / 30;

/**
 * Applies rubber-band resistance past the first or last chapter.
 *
 * @param offset - Raw drag offset in pixels.
 * @param limit - Asymptotic pull limit in pixels.
 * @returns The resisted offset, preserving sign.
 */
export const rubberBand = (offset: number, limit = MAX_BOUNDARY_PULL) => {
  if (!Number.isFinite(offset) || offset === 0) {
    return 0;
  }

  const magnitude = Math.abs(offset);

  return Math.sign(offset) * limit * (1 - 1 / (1 + magnitude / limit));
};

/**
 * Estimates horizontal pointer velocity from recent samples.
 *
 * @param samples - Time-ordered samples from the last 100 ms.
 * @returns Velocity in pixels per millisecond.
 */
export const velocityFromSamples = (samples: ReadonlyArray<SwipeSample>) => {
  if (samples.length < 2) {
    return 0;
  }

  const first = samples[0];
  const last = samples.at(-1);

  if (last === undefined) {
    return 0;
  }

  const elapsed = last.time - first.time;

  return elapsed <= 0 ? 0 : (last.x - first.x) / elapsed;
};

/**
 * Chooses the chapter direction from drag distance and projected momentum.
 *
 * @param input - Drag offset, velocity, width, and available directions.
 * @returns The chosen direction, or null to cancel.
 */
export const resolveSwipe = ({
  dx,
  velocityX,
  width,
  hasPrev,
  hasNext,
}: SwipeResolution) => {
  const projected = dx + velocityX * PROJECTION_MS;
  const threshold = Math.min(
    Math.max(width * SWIPE_WIDTH_RATIO, MIN_SWIPE_DISTANCE),
    MAX_BOUNDARY_PULL
  );

  if (projected >= threshold && hasPrev) {
    return "prev";
  }

  if (projected <= -threshold && hasNext) {
    return "next";
  }

  return null;
};

/**
 * Advances a damped spring by one frame.
 *
 * @param state - Current position (px) and velocity (px/s).
 * @param target - Rest position in pixels.
 * @param seconds - Frame duration in seconds.
 * @returns The next spring state.
 */
export const stepSpring = (
  { value, velocity }: SpringState,
  target: number,
  seconds: number
) => {
  const dt = Math.min(Math.max(seconds, 1 / 240), MAX_STEP_SECONDS);
  const force =
    -SPRING_STIFFNESS * (value - target) - SPRING_DAMPING * velocity;
  const nextVelocity = velocity + force * dt;

  return {
    value: value + nextVelocity * dt,
    velocity: nextVelocity,
  };
};

/**
 * Whether a spring has settled close enough to stop animating.
 *
 * @param state - Current spring state.
 * @param target - Rest position in pixels.
 * @returns True when motion is below the settle thresholds.
 */
export const isSpringSettled = (
  { value, velocity }: SpringState,
  target: number
) => Math.abs(value - target) <= 0.5 && Math.abs(velocity) <= 5;
