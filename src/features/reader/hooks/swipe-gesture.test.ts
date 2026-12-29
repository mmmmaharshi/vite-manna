import { describe, expect, it } from "vite-plus/test";

import {
  isSpringSettled,
  rubberBand,
  resolveSwipe,
  stepSpring,
  velocityFromSamples,
} from "./swipe-gesture";

describe("swipe gesture physics", () => {
  it("resists past-boundary drags while preserving direction", () => {
    expect(rubberBand(0)).toBe(0);
    expect(rubberBand(120)).toBeGreaterThan(0);
    expect(rubberBand(120)).toBeLessThan(120);
    expect(rubberBand(-120)).toBe(-rubberBand(120));
    expect(Math.abs(rubberBand(10_000))).toBeLessThan(160);
  });

  it("estimates velocity from the sample window", () => {
    expect(velocityFromSamples([])).toBe(0);
    expect(velocityFromSamples([{ time: 0, x: 10 }])).toBe(0);
    expect(
      velocityFromSamples([
        { time: 0, x: 100 },
        { time: 50, x: 130 },
      ])
    ).toBeCloseTo(0.6);
  });

  it("uses momentum projection to commit a flick", () => {
    expect(
      resolveSwipe({
        dx: -34,
        velocityX: -0.9,
        width: 390,
        hasPrev: true,
        hasNext: true,
      })
    ).toBe("next");
    expect(
      resolveSwipe({
        dx: 34,
        velocityX: 0.9,
        width: 390,
        hasPrev: true,
        hasNext: true,
      })
    ).toBe("prev");
  });

  it("cancels short slow drags and blocked directions", () => {
    expect(
      resolveSwipe({
        dx: -30,
        velocityX: -0.05,
        width: 390,
        hasPrev: true,
        hasNext: true,
      })
    ).toBeNull();
    expect(
      resolveSwipe({
        dx: -140,
        velocityX: -0.5,
        width: 390,
        hasPrev: true,
        hasNext: false,
      })
    ).toBeNull();
  });

  it("springs to rest with the release velocity and settles", () => {
    let state = { value: 20, velocity: 300 };
    const afterFirstFrame = stepSpring(state, 0, 1 / 60);

    expect(afterFirstFrame.value).toBeGreaterThan(state.value);

    state = afterFirstFrame;

    let frames = 1;

    while (!isSpringSettled(state, 0) && frames < 240) {
      state = stepSpring(state, 0, 1 / 60);
      frames += 1;
    }

    expect(isSpringSettled(state, 0)).toBe(true);
    expect(frames).toBeLessThan(120);
  });
});
