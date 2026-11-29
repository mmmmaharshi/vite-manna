import { Button, ScrollShadow } from "@heroui/react";
import { memo, useEffect, useRef } from "react";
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

  return (
    <Button
      ref={(element) => {
        if (element) {
          buttonEls.current.set(chapterNumber, element);
        } else {
          buttonEls.current.delete(chapterNumber);
        }
      }}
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
  const hasCenteredRef = useRef(false);
  const lastBookRef = useRef(currentBook);
  const clearPendingBook = useReaderStore((state) => state.clearPendingBook);

  useEffect(() => {
    let frameId = 0;

    if (lastBookRef.current !== currentBook) {
      lastBookRef.current = currentBook;
      hasCenteredRef.current = false;
    }

    if (!isReaderTransitioning) {
      const chapterStrip = chapterStripRef.current;

      if (chapterStrip) {
        const restoreStripScroll = () => {
          const savedScrollLeft = scrollByBookRef.current.get(currentBook);

          if (savedScrollLeft === undefined) {
            return false;
          }

          chapterStrip.scrollLeft = savedScrollLeft;

          return true;
        };

        const centerActiveChapter = () => {
          const activeChapter = buttonEls.current.get(visibleChapter);

          if (!activeChapter) {
            return;
          }

          activeChapter.scrollIntoView({
            behavior: hasCenteredRef.current ? "smooth" : "instant",
            block: "nearest",
            inline: "center",
          });
        };

        if (!restoreStripScroll()) {
          centerActiveChapter();
        }

        hasCenteredRef.current = true;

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
  }, [clearPendingBook, currentBook, isReaderTransitioning, visibleChapter]);

  const rememberChapterStripScroll = () => {
    const chapterStrip = chapterStripRef.current;

    if (!chapterStrip) {
      return;
    }

    scrollByBookRef.current.set(currentBook, chapterStrip.scrollLeft);
  };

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
