import { ToggleButton } from "@heroui/react";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";

import type { BibleVerse } from "../../../shared/bible";
import { cn } from "../../../shared/lib/cn";
import { fontSizeClass } from "../../../shared/lib/font-size";
import { useFontSizeStore } from "../../../shared/lib/font-size-store";
import { useHighlights } from "../../highlights/hooks/use-highlights";
import { useReaderStore } from "../store/reader-store";

interface VerseListProps {
  verses: Array<BibleVerse>;
}

interface VerseRowProps {
  verse: BibleVerse;
  isSelected: boolean;
  isPermalink: boolean;
  isHighlighted: boolean;
  onToggle: (verseId: number) => void;
  registerRef: (verse: number, element: HTMLLIElement | null) => void;
}

const VerseRowView = ({
  verse,
  isSelected,
  isPermalink,
  isHighlighted,
  onToggle,
  registerRef,
}: VerseRowProps) => {
  const fontSize = useFontSizeStore((state) => state.fontSize);

  // Stable ref callback: the ref prop is a stable identifier (no inline
  // closure per row), so memo rows keep their DOM node across parent renders.
  const rowRef = useCallback(
    (element: HTMLLIElement | null) => {
      registerRef(verse.verse, element);
    },
    [registerRef, verse.verse]
  );

  const handleSelectedChange = useCallback(() => {
    onToggle(verse.id);
  }, [onToggle, verse.id]);

  return (
    <li ref={rowRef} className="verse-row relative">
      {isHighlighted && (
        <div aria-hidden="true" className="highlight-strip highlight" />
      )}
      <ToggleButton
        isSelected={isSelected}
        variant="ghost"
        onChange={handleSelectedChange}
        className={cn(
          "h-auto min-h-11 w-full justify-start rounded-md px-2 py-2 text-left font-normal whitespace-normal",
          isPermalink && "motion-safe:animate-permalink-flash"
        )}
      >
        <span className={cn(fontSizeClass(fontSize), "leading-relaxed")}>
          <sup className="text-muted text-superscript me-1">{verse.verse}</sup>
          {verse.text}
          {isHighlighted && (
            <>
              <span aria-hidden="true" className="hl-dot" />
              <span className="sr-only"> (highlighted)</span>
            </>
          )}
        </span>
      </ToggleButton>
    </li>
  );
};

const VerseRow = memo(VerseRowView);

const VerseListComponent = ({ verses }: VerseListProps) => {
  const selectedVerseIds = useReaderStore((state) => state.selectedVerseIds);

  const toggleVerseSelection = useReaderStore(
    (state) => state.toggleVerseSelection
  );

  const permalinkVerse = useReaderStore((state) => state.permalinkVerse);

  const selectedSet = useMemo(
    () => new Set(selectedVerseIds),
    [selectedVerseIds]
  );

  const { highlightedIds } = useHighlights();

  const handleToggleVerse = useCallback(
    (verseId: number) => {
      toggleVerseSelection(verseId);
    },
    [toggleVerseSelection]
  );

  const verseEls = useRef(new Map<number, HTMLLIElement>());

  const registerVerseRef = useCallback(
    (verse: number, element: HTMLLIElement | null) => {
      if (element) {
        verseEls.current.set(verse, element);
      } else {
        verseEls.current.delete(verse);
      }
    },
    []
  );

  const lastScrolledVerseRef = useRef<number | null>(null);
  const hasScrolledOnceRef = useRef(false);

  useEffect(() => {
    if (permalinkVerse === null) {
      lastScrolledVerseRef.current = null;

      return;
    }

    if (lastScrolledVerseRef.current === permalinkVerse) {
      return;
    }

    if (!verses.some((verse) => verse.verse === permalinkVerse)) {
      return;
    }

    const target = verseEls.current.get(permalinkVerse);

    if (!target) {
      return;
    }

    target.scrollIntoView({
      behavior: hasScrolledOnceRef.current ? "smooth" : "instant",
      block: "nearest",
    });
    hasScrolledOnceRef.current = true;
    lastScrolledVerseRef.current = permalinkVerse;
  }, [permalinkVerse, verses]);

  return (
    <ol className="flex flex-col gap-0">
      {verses.map((verse) => (
        <VerseRow
          key={verse.id}
          verse={verse}
          isSelected={selectedSet.has(verse.id)}
          isPermalink={verse.verse === permalinkVerse}
          isHighlighted={highlightedIds.has(verse.id)}
          onToggle={handleToggleVerse}
          registerRef={registerVerseRef}
        />
      ))}
    </ol>
  );
};

const VerseList = memo(VerseListComponent);

export default VerseList;
