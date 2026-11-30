import { Button, ScrollShadow } from "@heroui/react";
import { memo, useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";

import { useReaderStore } from "../store/reader-store";

interface ChapterStripProps {
  chapters: Array<number>;
  currentBook: number;
  isReaderTransitioning: boolean;
  onSelectChapter: (chapter: number) => void;
  visibleChapter: number;
}

interface ChapterButtonProps {
  buttonEls: RefObject<Map<number, HTMLButtonElement>>;
  chapterNumber: number;
  onSelectChapter: (chapter: number) => void;
  visibleChapter: number;
}

const ChapterButtonView = ({
  buttonEls,
  chapterNumber,
  onSelectChapter,
  visibleChapter,
}: ChapterButtonProps) => {
  const isActive = visibleChapter === chapterNumber;

  // Stable ref callback: the ref prop is a stable identifier (no inline
  // closure per button), so memo buttons keep their DOM node.
  const buttonRef = useCallback(
    (element: HTMLButtonElement | null) => {
      if (element) {
        buttonEls.current.set(chapterNumber, element);
      } else {
        buttonEls.current.delete(chapterNumber);
      }
    },
    [buttonEls, chapterNumber]
  );

  return (
    <Button
      ref={buttonRef}
      aria-label={`${chapterNumber}వ అధ్యాయం`}
      size="sm"
      variant={isActive ? "primary" : "secondary"}
      onPress={() => onSelectChapter(chapterNumber)}
    >
      {chapterNumber}
    </Button>
  );
};

const ChapterButton = memo(ChapterButtonView);

const ChapterStripComponent = ({
  chapters,
  currentBook,
  isReaderTransitioning,
  onSelectChapter,
  visibleChapter,
}: ChapterStripProps) => {
  const chapterStripRef = useRef<HTMLDivElement>(null);
  const buttonEls = useRef(new Map<number, HTMLButtonElement>());
  const scrollByBookRef = useRef(new Map<number, number>());
  const scrollRafRef = useRef(0);
  const bookRef = useRef(currentBook);
  const clearPendingBook = useReaderStore((state) => state.clearPendingBook);

  // Direct scrollLeft restore from cache: no scrollIntoView (which forces
  // sync layout) and no offset reads before writes.
  useLayoutEffect(() => {
    let frameId = 0;

    bookRef.current = currentBook;

    if (!isReaderTransitioning) {
      const chapterStrip = chapterStripRef.current;

      if (chapterStrip) {
        const savedScrollLeft = scrollByBookRef.current.get(currentBook);

        if (savedScrollLeft !== undefined) {
          chapterStrip.scrollLeft = savedScrollLeft;
        }

        if (useReaderStore.getState().pendingBook === currentBook) {
          frameId = requestAnimationFrame(() => {
            clearPendingBook();
          });
        }
      }
    }

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [clearPendingBook, currentBook, isReaderTransitioning]);

  useEffect(
    () => () => {
      cancelAnimationFrame(scrollRafRef.current);
    },
    []
  );

  const rememberChapterStripScroll = useCallback(() => {
    if (scrollRafRef.current !== 0) {
      return;
    }

    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = 0;

      const chapterStrip = chapterStripRef.current;

      if (chapterStrip) {
        scrollByBookRef.current.set(bookRef.current, chapterStrip.scrollLeft);
      }
    });
  }, []);

  if (chapters.length === 0) {
    return null;
  }

  return (
    <div className="flex items-center gap-1">
      <ScrollShadow
        ref={chapterStripRef}
        hideScrollBar
        orientation="horizontal"
        onScroll={rememberChapterStripScroll}
      >
        <div className="flex gap-2 py-1">
          {chapters.map((chapterNumber) => (
            <ChapterButton
              key={chapterNumber}
              buttonEls={buttonEls}
              chapterNumber={chapterNumber}
              onSelectChapter={onSelectChapter}
              visibleChapter={visibleChapter}
            />
          ))}
        </div>
      </ScrollShadow>
    </div>
  );
};

const ChapterStrip = memo(ChapterStripComponent);

export default ChapterStrip;
