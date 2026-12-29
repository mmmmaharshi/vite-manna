import { ChevronLeft, ChevronRight } from "@gravity-ui/icons";
import { Button, ScrollShadow, Skeleton, Typography } from "@heroui/react";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useTransition,
} from "react";

import { getContiguousChapterNumbers } from "../../shared/bible";
import type { BootStatus } from "../../shared/lib/boot-status";
import { cn } from "../../shared/lib/cn";
import { formatReference } from "../../shared/lib/reference";
import {
  BottomSpacer,
  Page,
  PageHeader,
  PageMessage,
  PageSection,
} from "../../shared/ui";
import SplashProgress from "../../shared/ui/splash-progress";
import BookSelect from "./components/book-select";
import ChapterStrip from "./components/chapter-strip";
import VerseList from "./components/verse-list";
import { useBooks } from "./hooks/use-books";
import { usePrefetchAdjacent } from "./hooks/use-prefetch-adjacent";
import { useReaderSnapshot } from "./hooks/use-reader-snapshot";
import { useSwipeAndKeyboard } from "./hooks/use-swipe-and-keyboard";
import { selectIsSelectionMode, useReaderStore } from "./store/reader-store";
import type { ReaderSnapshot } from "./types";
import { useUrlSync } from "./use-url-sync";

const VerseActionBar = lazy(() => import("./components/verse-action-bar"));

const SKELETON_LINES = [
  "w-3/4",
  "w-17/20",
  "w-13/20",
  "w-9/10",
  "w-7/10",
  "w-4/5",
  "w-3/5",
  "w-19/20",
];

interface ReaderStatusProps {
  boot: BootStatus;
  snapshot: ReaderSnapshot | null;
  loadError: string | null;
  hasLoadedBooks: boolean;
  onRetry: () => void;
}

const ReaderStatus = ({
  boot,
  snapshot,
  loadError,
  hasLoadedBooks,
  onRetry,
}: ReaderStatusProps) => {
  if (boot.kind === "error") {
    return (
      <PageMessage
        title={boot.message}
        tone="danger"
        announce="alert"
        className="items-center gap-2"
      >
        <Button variant="primary" onPress={boot.handleRetry}>
          Retry
        </Button>
      </PageMessage>
    );
  }

  if (boot.kind === "progress") {
    return (
      <PageMessage
        title="Loading Bible"
        hint={boot.message}
        announce="live"
        className="items-center gap-2"
      >
        <SplashProgress value={boot.progress} />
      </PageMessage>
    );
  }

  if (loadError !== null && snapshot === null && hasLoadedBooks) {
    return (
      <PageMessage
        title={loadError}
        tone="danger"
        announce="alert"
        className="items-center gap-2"
      >
        <Button variant="primary" onPress={onRetry}>
          Retry
        </Button>
      </PageMessage>
    );
  }

  if (snapshot === null && loadError === null) {
    return (
      <PageMessage announce="live" className="items-stretch gap-3">
        {SKELETON_LINES.map((width) => (
          <Skeleton key={width} className={cn("h-5 rounded-lg", width)} />
        ))}
      </PageMessage>
    );
  }

  if (snapshot !== null && snapshot.verses.length === 0) {
    return (
      <PageMessage
        title="No verses in this chapter"
        hint="Try another chapter."
        className="items-center gap-2"
      />
    );
  }

  return null;
};

interface ReaderScreenProps {
  boot: BootStatus;
}

const ReaderScreen = ({ boot }: ReaderScreenProps) => {
  useUrlSync();
  const isBootReady = boot.kind === "ready";
  const { books, hasLoadedBooks } = useBooks(isBootReady);
  const book = useReaderStore((state) => state.book);
  const chapter = useReaderStore((state) => state.chapter);
  const pendingBook = useReaderStore((state) => state.pendingBook);
  const isSelectionMode = useReaderStore(selectIsSelectionMode);
  const setBook = useReaderStore((state) => state.setBook);
  const setChapter = useReaderStore((state) => state.setChapter);
  const selectBook = useReaderStore((state) => state.selectBook);
  const [isChapterPending, startChapterTransition] = useTransition();

  const handleSelectChapter = useCallback(
    (nextChapter: number) => {
      startChapterTransition(() => {
        setChapter(nextChapter);
      });
    },
    [setChapter]
  );

  useEffect(() => {
    if (books.length > 0 && !books.some((candidate) => candidate.id === book)) {
      setBook(books[0].id);
    }
  }, [book, books, setBook]);

  const scrollRef = useRef<HTMLDivElement>(null);

  const prevBookChapter = useRef({ book, chapter });
  useEffect(() => {
    const prev = prevBookChapter.current;

    if (prev.book !== book || prev.chapter !== chapter) {
      scrollRef.current?.scrollTo(0, 0);
      prevBookChapter.current = { book, chapter };
    }
  }, [book, chapter]);

  const verseSectionRef = useRef<HTMLElement>(null);

  useSwipeAndKeyboard({ books, elementRef: verseSectionRef });

  const selectedBookSummary = books.find((candidate) => candidate.id === book);

  useEffect(() => {
    document.title = selectedBookSummary
      ? `మన్నా - ${formatReference(selectedBookSummary.id, chapter)}`
      : "మన్నా - తెలుగు బైబిల్";
  }, [selectedBookSummary, chapter]);

  const { snapshot, loadError, retrySnapshot } = useReaderSnapshot(
    book,
    chapter,
    selectedBookSummary?.chapterCount,
    isBootReady && hasLoadedBooks
  );

  usePrefetchAdjacent(book, chapter, selectedBookSummary);

  const visibleBook = pendingBook ?? snapshot?.book ?? book;

  const visibleBookSummary = books.find(
    (candidate) => candidate.id === visibleBook
  );

  const isReaderTransitioning =
    isChapterPending || (snapshot !== null && snapshot.book !== book);

  const chapterCount = visibleBookSummary?.chapterCount ?? 0;

  const fallbackChapters = useMemo(
    () => getContiguousChapterNumbers(chapterCount),
    [chapterCount]
  );

  const visibleChapters = useMemo(() => {
    if (!visibleBookSummary) {
      return snapshot?.chapters ?? [];
    }

    if (isReaderTransitioning) {
      return fallbackChapters;
    }

    return snapshot?.chapters ?? fallbackChapters;
  }, [fallbackChapters, isReaderTransitioning, snapshot, visibleBookSummary]);

  const visibleChapter = isReaderTransitioning ? 1 : chapter;

  const bookIndex = books.findIndex((candidate) => candidate.id === book);
  const isFirstBook = bookIndex <= 0;
  const isLastBook = bookIndex >= books.length - 1;

  const handlePrevBook = () => {
    const next = books[bookIndex - 1];

    if (next) {
      startChapterTransition(() => {
        selectBook(next.id);
      });
    }
  };

  const handleNextBook = () => {
    const next = books[bookIndex + 1];

    if (next) {
      startChapterTransition(() => {
        selectBook(next.id);
      });
    }
  };

  if (hasLoadedBooks && books.length === 0) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 pb-16">
        <Typography role="alert" className="text-center">
          Unable to load Bible books. Please try again.
        </Typography>
        <Button variant="primary" onPress={() => window.location.reload()}>
          Retry
        </Button>
      </main>
    );
  }

  return (
    <Page>
      <PageHeader className="py-3" innerClassName="flex flex-col gap-2">
        <div className="flex items-stretch gap-1">
          <Button
            variant="tertiary"
            isIconOnly
            aria-label="Previous book"
            isDisabled={isFirstBook}
            onPress={handlePrevBook}
            className="h-auto self-stretch"
          >
            <ChevronLeft />
          </Button>
          <BookSelect
            books={books}
            value={visibleBook}
            visibleBookSummary={visibleBookSummary}
            className="flex-1"
          />
          <Button
            variant="tertiary"
            isIconOnly
            aria-label="Next book"
            isDisabled={isLastBook}
            onPress={handleNextBook}
            className="h-auto self-stretch"
          >
            <ChevronRight />
          </Button>
        </div>
        <ChapterStrip
          chapters={visibleChapters}
          currentBook={visibleBook}
          isReaderTransitioning={isReaderTransitioning}
          onSelectChapter={handleSelectChapter}
          visibleChapter={visibleChapter}
        />
      </PageHeader>

      <ScrollShadow ref={scrollRef} hideScrollBar className="flex-1">
        <Typography.Heading level={1} className="sr-only">
          {selectedBookSummary
            ? formatReference(selectedBookSummary.id, chapter)
            : "Bible Reader"}
        </Typography.Heading>
        <PageSection
          ref={verseSectionRef}
          className={isSelectionMode ? "pt-4 pb-24" : "py-4"}
          aria-label={
            selectedBookSummary
              ? formatReference(selectedBookSummary.id, chapter)
              : "Bible reader"
          }
        >
          {snapshot && <VerseList verses={snapshot.verses} />}
          <ReaderStatus
            boot={boot}
            snapshot={snapshot}
            loadError={loadError}
            hasLoadedBooks={hasLoadedBooks}
            onRetry={retrySnapshot}
          />
        </PageSection>

        {snapshot && (
          <Suspense fallback={null}>
            <VerseActionBar verses={snapshot.verses} />
          </Suspense>
        )}
        <BottomSpacer />
      </ScrollShadow>
    </Page>
  );
};

export default ReaderScreen;
