import { useEffect } from "react";

import type { NamedBook } from "../../../shared/bible";
import { prefersReducedMotion } from "../../../shared/lib/motion";
import { selectIsSelectionMode, useReaderStore } from "../store/reader-store";
import { navigateChapter } from "./navigate-chapter";
import {
  isSpringSettled,
  resolveSwipe,
  rubberBand,
  stepSpring,
  velocityFromSamples,
} from "./swipe-gesture";
import type { SwipeDirection, SwipeSample } from "./swipe-gesture";

const AXIS_LOCK_PX = 8;
const SAMPLE_WINDOW_MS = 100;
const COMMIT_DISTANCE_RATIO = 0.55;

interface UseSwipeAndKeyboardOptions {
  elementRef: React.RefObject<HTMLElement | null>;
  books: Array<NamedBook>;
}

interface ActiveGesture {
  axis: "pending" | "horizontal";
  offset: number;
  pointerId: number;
  samples: Array<SwipeSample>;
  startX: number;
  startY: number;
}

interface SpringAnimation {
  finishAt?: number;
  from: number;
  onDone: () => void;
  target: number;
  velocity: number;
}

const formatTransform = (offset: number) => `translate3d(${offset}px, 0, 0)`;

/**
 * Drives chapter navigation from touch gestures and arrow keys.
 *
 * @param options - The element to listen on and the loaded books.
 * @returns Nothing.
 */
export const useSwipeAndKeyboard = ({
  elementRef,
  books,
}: UseSwipeAndKeyboardOptions) => {
  const book = useReaderStore((state) => state.book);
  const chapter = useReaderStore((state) => state.chapter);
  const isSelectionMode = useReaderStore(selectIsSelectionMode);
  const isBookSelectOpen = useReaderStore((state) => state.isBookSelectOpen);
  const goToChapter = useReaderStore((state) => state.goToChapter);

  useEffect(() => {
    const el = elementRef.current;

    if (!el) {
      return;
    }

    let animationFrame = 0;
    let suppressClickUntil = 0;
    let gesture: ActiveGesture | null = null;

    const clearMotion = () => {
      if (animationFrame !== 0) {
        cancelAnimationFrame(animationFrame);
        animationFrame = 0;
      }

      el.style.transform = "";
      el.style.willChange = "";
    };

    const animateSpring = ({
      finishAt,
      from,
      onDone,
      target,
      velocity,
    }: SpringAnimation) => {
      if (animationFrame !== 0) {
        cancelAnimationFrame(animationFrame);
      }

      if (prefersReducedMotion()) {
        clearMotion();
        onDone();

        return;
      }

      let state = { value: from, velocity };
      let lastTime = performance.now();

      el.style.willChange = "transform";

      const frame = (time: number) => {
        const seconds = (time - lastTime) / 1000;

        lastTime = time;
        state = stepSpring(state, target, seconds);
        el.style.transform = formatTransform(state.value);

        const reachedTarget =
          finishAt !== undefined && Math.abs(state.value) >= Math.abs(finishAt);
        const settled =
          finishAt === undefined && isSpringSettled(state, target);

        if (reachedTarget || settled) {
          animationFrame = 0;
          el.style.transform = "";
          el.style.willChange = "";
          onDone();

          return;
        }

        animationFrame = requestAnimationFrame(frame);
      };

      el.style.transform = formatTransform(from);
      animationFrame = requestAnimationFrame(frame);
    };

    const releaseCapture = (pointerId: number) => {
      if (el.hasPointerCapture(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (
        !event.isPrimary ||
        gesture !== null ||
        isSelectionMode ||
        isBookSelectOpen ||
        (event.pointerType === "mouse" && event.button !== 0)
      ) {
        return;
      }

      clearMotion();
      gesture = {
        axis: "pending",
        offset: 0,
        pointerId: event.pointerId,
        samples: [{ time: performance.now(), x: event.clientX }],
        startX: event.clientX,
        startY: event.clientY,
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      const current = gesture;

      if (current === null || event.pointerId !== current.pointerId) {
        return;
      }

      const dx = event.clientX - current.startX;
      const dy = event.clientY - current.startY;

      if (current.axis === "pending") {
        if (Math.abs(dy) > AXIS_LOCK_PX && Math.abs(dy) >= Math.abs(dx)) {
          gesture = null;

          return;
        }

        if (Math.abs(dx) < AXIS_LOCK_PX) {
          return;
        }

        current.axis = "horizontal";
        el.setPointerCapture(event.pointerId);
        el.style.willChange = "transform";
      }

      const direction: SwipeDirection = dx < 0 ? "next" : "prev";
      const canNavigate =
        navigateChapter(books, book, chapter, direction) !== null;

      current.offset = canNavigate ? dx : rubberBand(dx);
      el.style.transform = formatTransform(current.offset);

      const time = performance.now();

      current.samples.push({ time, x: event.clientX });

      while (
        current.samples.length > 2 &&
        time - current.samples[0].time > SAMPLE_WINDOW_MS
      ) {
        current.samples.shift();
      }
    };

    const finishGesture = (event: PointerEvent, cancelled: boolean) => {
      const current = gesture;

      if (current === null || event.pointerId !== current.pointerId) {
        return;
      }

      gesture = null;

      if (current.axis !== "horizontal") {
        return;
      }

      releaseCapture(current.pointerId);
      suppressClickUntil = performance.now() + 400;

      const lastSample = current.samples.at(-1);
      const isMoving =
        lastSample !== undefined &&
        performance.now() - lastSample.time <= SAMPLE_WINDOW_MS;
      const velocityX =
        cancelled || !isMoving ? 0 : velocityFromSamples(current.samples);
      const hasNext = navigateChapter(books, book, chapter, "next") !== null;
      const hasPrev = navigateChapter(books, book, chapter, "prev") !== null;
      const width = el.getBoundingClientRect().width || 360;
      const outcome = cancelled
        ? null
        : resolveSwipe({
            dx: current.offset,
            hasNext,
            hasPrev,
            velocityX,
            width,
          });
      const destination =
        outcome === null
          ? null
          : navigateChapter(books, book, chapter, outcome);

      if (destination === null) {
        animateSpring({
          from: current.offset,
          onDone: () => undefined,
          target: 0,
          velocity: velocityX * 1000,
        });

        return;
      }

      const sign = outcome === "next" ? -1 : 1;

      animateSpring({
        finishAt: sign * width * COMMIT_DISTANCE_RATIO,
        from: current.offset,
        onDone: () => {
          goToChapter(destination.book, destination.chapter);
        },
        target: sign * width,
        velocity: velocityX * 1000,
      });
    };

    const onPointerUp = (event: PointerEvent) => {
      finishGesture(event, false);
    };

    const onPointerCancel = (event: PointerEvent) => {
      finishGesture(event, true);
    };

    const onLostPointerCapture = (event: PointerEvent) => {
      if (gesture?.pointerId === event.pointerId) {
        finishGesture(event, true);
      }
    };

    const onClickCapture = (event: MouseEvent) => {
      if (performance.now() < suppressClickUntil) {
        suppressClickUntil = 0;
        event.preventDefault();
        event.stopPropagation();
      }
    };

    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerCancel);
    el.addEventListener("lostpointercapture", onLostPointerCapture);
    el.addEventListener("click", onClickCapture, true);

    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerCancel);
      el.removeEventListener("lostpointercapture", onLostPointerCapture);
      el.removeEventListener("click", onClickCapture, true);
      clearMotion();
    };
  }, [
    elementRef,
    books,
    book,
    chapter,
    goToChapter,
    isSelectionMode,
    isBookSelectOpen,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isSelectionMode || isBookSelectOpen) {
        return;
      }

      const { target } = e;

      const tag = target !== null && "tagName" in target ? target.tagName : "";

      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = navigateChapter(books, book, chapter, "next");

        if (next) {
          goToChapter(next.book, next.chapter);
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const next = navigateChapter(books, book, chapter, "prev");

        if (next) {
          goToChapter(next.book, next.chapter);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [books, book, chapter, goToChapter, isSelectionMode, isBookSelectOpen]);
};
