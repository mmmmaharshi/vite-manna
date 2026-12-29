import {
  ArrowUpFromSquare,
  Link as LinkIcon,
  Star,
  TrashBin,
} from "@gravity-ui/icons";
import { AlertDialog, Button, Surface } from "@heroui/react";
import { memo, useCallback, useMemo, useState } from "react";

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
  const [isRemoveDialogOpen, setIsRemoveDialogOpen] = useState(false);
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
      showToast("Sharing isn’t supported on this device", {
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

      showToast("Failed to share verses. Try again.", { variant: "danger" });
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
      showToast("Failed to copy link. Try again.", { variant: "danger" });
    }
  };

  const saveHighlights = async (verseList: Array<BibleVerse>) => {
    try {
      await addHighlights(verseList);
    } catch {
      showToast("Failed to save highlight. Try again.", { variant: "danger" });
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
      showToast("Failed to remove highlight. Try again.", {
        variant: "danger",
      });
    }
  };

  const handleRemoveHighlight = () => {
    const toRemove = getSelectedVerses();

    setIsRemoveDialogOpen(false);
    clearVerseSelection();
    void deleteHighlights(toRemove);
  };

  const visibleButtonCount =
    (singleSelectedId === null ? 0 : 1) + 2 + (allSelectedHighlighted ? 1 : 0);

  const cols = selectionGridCols(visibleButtonCount);

  return (
    <>
      <div className="bottom-bottom-spacer pointer-events-none fixed inset-x-3 z-40 mx-auto max-w-md">
        <Surface className="bg-overlay text-overlay-foreground border-border shadow-overlay pointer-events-auto rounded-3xl border p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span
              aria-live="polite"
              className="px-1 text-sm font-medium tabular-nums"
            >
              {selectedVerseIds.length}{" "}
              {selectedVerseIds.length === 1 ? "verse" : "verses"} selected
            </span>
            <Button variant="ghost" size="sm" onPress={clearVerseSelection}>
              Clear
            </Button>
          </div>

          <div className={cn("grid", cols, "gap-2")}>
            {singleSelectedId !== null && (
              <Button
                variant="secondary"
                className="h-auto min-h-12 w-full flex-col gap-1 px-2 py-2"
                aria-label="Copy link to verse"
                onPress={() => {
                  void handleCopyLink();
                }}
              >
                <LinkIcon aria-hidden="true" />
                <span className="text-xs leading-none">Copy link</span>
              </Button>
            )}
            <Button
              variant="secondary"
              className="h-auto min-h-12 w-full flex-col gap-1 px-2 py-2"
              aria-label="Share verses"
              onPress={() => {
                void handleShare();
              }}
            >
              <ArrowUpFromSquare aria-hidden="true" />
              <span className="text-xs leading-none">Share</span>
            </Button>
            <Button
              variant="secondary"
              className="h-auto min-h-12 w-full flex-col gap-1 px-2 py-2"
              aria-label="Highlight"
              onPress={handleHighlight}
            >
              <Star aria-hidden="true" />
              <span className="text-xs leading-none">Highlight</span>
            </Button>
            {allSelectedHighlighted && (
              <Button
                variant="danger-soft"
                className="h-auto min-h-12 w-full flex-col gap-1 px-2 py-2"
                aria-label="Remove highlight"
                onPress={() => {
                  setIsRemoveDialogOpen(true);
                }}
              >
                <TrashBin aria-hidden="true" />
                <span className="text-xs leading-none">Remove</span>
              </Button>
            )}
          </div>
        </Surface>
      </div>

      <AlertDialog.Backdrop
        isOpen={isRemoveDialogOpen}
        onOpenChange={setIsRemoveDialogOpen}
      >
        <AlertDialog.Container>
          <AlertDialog.Dialog className="sm:max-w-sm">
            {({ close }) => (
              <>
                <AlertDialog.CloseTrigger />
                <AlertDialog.Header>
                  <AlertDialog.Icon status="danger" />
                  <AlertDialog.Heading className="leading-tight tracking-tight text-balance">
                    Remove highlight?
                  </AlertDialog.Heading>
                </AlertDialog.Header>
                <AlertDialog.Body>
                  <p>
                    Remove highlight from{" "}
                    {selectedVerseIds.length === 1
                      ? "this verse"
                      : `${selectedVerseIds.length} verses`}
                    ?
                  </p>
                </AlertDialog.Body>
                <AlertDialog.Footer>
                  <Button slot="close" variant="tertiary">
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    onPress={() => {
                      handleRemoveHighlight();
                      close();
                    }}
                  >
                    <TrashBin aria-hidden="true" className="h-4 w-4" />
                    Remove
                  </Button>
                </AlertDialog.Footer>
              </>
            )}
          </AlertDialog.Dialog>
        </AlertDialog.Container>
      </AlertDialog.Backdrop>
    </>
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
