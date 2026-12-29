import {
  ArrowUpFromSquare,
  Link as LinkIcon,
  Star,
  TrashBin,
} from "@gravity-ui/icons";
import { Button, Surface, Tooltip } from "@heroui/react";
import { memo, useCallback, useMemo } from "react";

import type { BibleVerse } from "../../../shared/bible";
import { canNativeShare, copyToClipboard } from "../../../shared/lib/browser";
import { cn } from "../../../shared/lib/cn";
import {
  buildPermalinkUrl,
  formatReference,
} from "../../../shared/lib/reference";
import { showToast } from "../../../shared/lib/toast";
import { useHighlights } from "../../highlights/hooks/use-highlights";
import { selectIsSelectionMode, useReaderStore } from "../store/reader-store";

interface VerseActionBarProps {
  verses: Array<BibleVerse>;
}

const buildShareText = (
  verses: Array<BibleVerse>,
  book: number,
  chapter: number
) => {
  const reference = formatReference(book, chapter);

  return verses
    .map((verse) => `${reference}:${verse.verse} ${verse.text}`)
    .join("\n");
};

const selectionGridCols = (buttonCount: number) => {
  if (buttonCount >= 4) {
    return "grid-cols-4";
  }

  if (buttonCount === 3) {
    return "grid-cols-3";
  }

  return "grid-cols-2";
};

const VerseActionBarInnerComponent = ({ verses }: VerseActionBarProps) => {
  const selectedVerseIds = useReaderStore((state) => state.selectedVerseIds);

  const clearVerseSelection = useReaderStore(
    (state) => state.clearVerseSelection
  );

  const setPermalinkVerse = useReaderStore((state) => state.setPermalinkVerse);
  const book = useReaderStore((state) => state.book);
  const chapter = useReaderStore((state) => state.chapter);

  const {
    addMany: addHighlights,
    removeMany: removeHighlights,
    highlightedIds,
  } = useHighlights();

  const selectedSet = useMemo(
    () => new Set(selectedVerseIds),
    [selectedVerseIds]
  );

  const singleSelectedId =
    selectedVerseIds.length === 1 ? selectedVerseIds[0] : null;

  const allSelectedHighlighted =
    selectedVerseIds.length > 0 &&
    selectedVerseIds.every((id) => highlightedIds.has(id));

  const getSelectedVerses = useCallback(
    () =>
      verses
        .filter((verse) => selectedSet.has(verse.id))
        .toSorted((a, b) => a.verse - b.verse),
    [selectedSet, verses]
  );

  const handleShare = async () => {
    if (selectedVerseIds.length === 0) {
      return;
    }

    if (!canNativeShare()) {
      showToast("Sharing isn't supported on this device", {
        variant: "warning",
      });

      return;
    }

    const text = buildShareText(getSelectedVerses(), book, chapter);

    try {
      await navigator.share({ text });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }

      showToast("Failed to share verses", { variant: "danger" });
    }
  };

  const handleCopyLink = async () => {
    if (singleSelectedId === null) {
      return;
    }

    const single = verses.find((verse) => verse.id === singleSelectedId);

    if (!single) {
      return;
    }

    const link = buildPermalinkUrl(book, chapter, single.verse);
    setPermalinkVerse(single.verse);

    try {
      await copyToClipboard(link);
      showToast("Verse permalink copied", { variant: "success" });
    } catch {
      showToast("Failed to copy link", { variant: "danger" });
    }
  };

  const saveHighlights = async (verseList: Array<BibleVerse>) => {
    try {
      await addHighlights(verseList);
    } catch {
      showToast("Failed to save highlight", { variant: "danger" });
    }
  };

  const handleHighlight = () => {
    const toHighlight = getSelectedVerses().filter(
      (verse) => !highlightedIds.has(verse.id)
    );

    clearVerseSelection();
    void saveHighlights(toHighlight);
  };

  const deleteHighlights = async (verseList: Array<BibleVerse>) => {
    try {
      await removeHighlights(verseList.map((verse) => verse.id));

      showToast("Highlight removed", { variant: "success" });
    } catch {
      showToast("Failed to remove highlight", { variant: "danger" });
    }
  };

  const handleRemoveHighlight = () => {
    clearVerseSelection();
    void deleteHighlights(getSelectedVerses());
  };

  const visibleButtonCount =
    (singleSelectedId === null ? 0 : 1) + 2 + (allSelectedHighlighted ? 1 : 0);

  const cols = selectionGridCols(visibleButtonCount);

  return (
    <div className="pb-bar-safe pointer-events-none fixed inset-x-0 bottom-14 z-40 overscroll-contain px-3 pt-3">
      <Surface className="bg-overlay text-overlay-foreground shadow-overlay pointer-events-auto mx-auto w-full rounded-3xl px-4 py-3">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-medium tabular-nums">
            {selectedVerseIds.length} selected
          </span>
          <Button variant="tertiary" size="sm" onPress={clearVerseSelection}>
            Clear
          </Button>
        </div>

        <div className={cn("grid", cols, "gap-2")}>
          {singleSelectedId !== null && (
            <Tooltip delay={0}>
              <Button
                variant="tertiary"
                isIconOnly
                size="lg"
                fullWidth
                aria-label="Copy link to verse"
                onPress={() => {
                  void handleCopyLink();
                }}
              >
                <LinkIcon aria-hidden="true" />
              </Button>
              <Tooltip.Content placement="top">Copy Link</Tooltip.Content>
            </Tooltip>
          )}
          <Tooltip delay={0}>
            <Button
              variant="tertiary"
              isIconOnly
              size="lg"
              fullWidth
              aria-label="Share verses"
              onPress={() => {
                void handleShare();
              }}
            >
              <ArrowUpFromSquare aria-hidden="true" />
            </Button>
            <Tooltip.Content placement="top">Share</Tooltip.Content>
          </Tooltip>
          <Tooltip delay={0}>
            <Button
              variant="tertiary"
              isIconOnly
              size="lg"
              fullWidth
              aria-label="Highlight"
              onPress={handleHighlight}
            >
              <Star aria-hidden="true" />
            </Button>
            <Tooltip.Content placement="top">Highlight</Tooltip.Content>
          </Tooltip>
          {allSelectedHighlighted && (
            <Tooltip delay={0}>
              <Button
                variant="danger-soft"
                isIconOnly
                size="lg"
                fullWidth
                aria-label="Remove highlight"
                onPress={handleRemoveHighlight}
              >
                <TrashBin aria-hidden="true" />
              </Button>
              <Tooltip.Content placement="top">
                Remove Highlight
              </Tooltip.Content>
            </Tooltip>
          )}
        </div>
      </Surface>
    </div>
  );
};

const VerseActionBarInner = memo(VerseActionBarInnerComponent);

const VerseActionBar = ({ verses }: VerseActionBarProps) => {
  const isSelectionMode = useReaderStore(selectIsSelectionMode);

  if (!isSelectionMode) {
    return null;
  }

  return <VerseActionBarInner verses={verses} />;
};

export default VerseActionBar;
