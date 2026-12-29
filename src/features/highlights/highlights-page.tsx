import { Copy, Star, TrashBin } from "@gravity-ui/icons";
import {
  AlertDialog,
  Button,
  ScrollShadow,
  Skeleton,
  Surface,
  Tooltip,
  Typography,
} from "@heroui/react";
import { useState } from "react";

import type { Highlight } from "../../shared/bible";
import { copyToClipboard } from "../../shared/lib/browser";
import { formatReference } from "../../shared/lib/reference";
import type { VerseRef } from "../../shared/lib/reference";
import { showToast } from "../../shared/lib/toast";
import {
  BottomSpacer,
  Page,
  PageHeader,
  PageMessage,
  PageSection,
} from "../../shared/ui";
import { useReaderStore } from "../reader/store/reader-store";
import { useHighlights } from "./hooks/use-highlights";

interface HighlightsPageProps {
  onNavigateToReader: () => void;
}

const HIGHLIGHT_CARD_CLASSES =
  "border-border bg-surface shadow-surface flex flex-col gap-3 rounded-2xl border p-3";

const HIGHLIGHTS_PAGE_SIZE = 50;

const copyHighlight = async (hl: Highlight) => {
  try {
    await copyToClipboard(
      `${formatReference(hl.book, hl.chapter, hl.verse)} ${hl.text}`
    );
    showToast("Verse copied to clipboard", { variant: "success" });
  } catch {
    showToast("Failed to copy verse", { variant: "danger" });
  }
};

const HighlightsPage = ({ onNavigateToReader }: HighlightsPageProps) => {
  const [visibleCount, setVisibleCount] = useState(HIGHLIGHTS_PAGE_SIZE);

  const { error, hasMore, highlights, loaded, remove, total } =
    useHighlights(visibleCount);

  const [pendingRemove, setPendingRemove] = useState<Highlight | null>(null);

  const navigateToVerse = (ref: VerseRef) => {
    useReaderStore.getState().goToVerse(ref);
    onNavigateToReader();
  };

  const handleRemove = async (hl: Highlight) => {
    try {
      await remove(hl.verseId);

      showToast("Highlight removed", { variant: "success" });
    } catch {
      showToast("Failed to remove highlight", { variant: "danger" });
    }
  };

  return (
    <Page>
      <PageHeader title="Highlights" />

      <ScrollShadow hideScrollBar className="flex-1">
        {error !== null && (
          <PageMessage
            title={error}
            hint="Reopen this tab to try again"
            tone="danger"
            announce="alert"
            className="items-center gap-2"
          />
        )}

        {loaded && highlights.length === 0 && (
          <PageMessage
            title="No highlights yet"
            hint="Select a verse and tap the highlight icon to highlight it"
            className="items-center gap-2"
            icon={
              <Star
                aria-hidden="true"
                className="text-muted h-10 w-10 sm:h-12 sm:w-12"
              />
            }
          />
        )}

        {loaded && highlights.length > 0 && (
          <PageSection live className="flex flex-col gap-2 py-4">
            <Typography.Paragraph size="sm" color="muted" className="px-1">
              Showing {highlights.length}
              {total === null ? "" : ` of ${total}`}
            </Typography.Paragraph>

            {highlights.map((hl) => (
              <Surface key={hl.verseId} className={HIGHLIGHT_CARD_CLASSES}>
                <div className="flex items-center gap-1">
                  <span
                    aria-hidden="true"
                    className="highlight-marker ms-1 h-4 w-1 shrink-0 rounded-full"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-w-0 flex-1 justify-start px-1 text-left"
                    onPress={() =>
                      navigateToVerse({
                        book: hl.book,
                        chapter: hl.chapter,
                        verse: hl.verse,
                      })
                    }
                  >
                    <Typography className="text-sm" weight="medium">
                      {formatReference(hl.book, hl.chapter, hl.verse)}
                    </Typography>
                  </Button>
                  <div className="flex shrink-0 gap-1">
                    <Tooltip delay={0}>
                      <Button
                        isIconOnly
                        size="sm"
                        variant="tertiary"
                        aria-label="Copy verse"
                        onPress={() => {
                          void copyHighlight(hl);
                        }}
                      >
                        <Copy aria-hidden="true" className="text-muted" />
                      </Button>
                      <Tooltip.Content placement="top">
                        Copy Verse
                      </Tooltip.Content>
                    </Tooltip>
                    <Tooltip delay={0}>
                      <Button
                        isIconOnly
                        size="sm"
                        variant="danger-soft"
                        aria-label="Remove highlight"
                        onPress={() => setPendingRemove(hl)}
                      >
                        <TrashBin aria-hidden="true" />
                      </Button>
                      <Tooltip.Content placement="top">
                        Remove Highlight
                      </Tooltip.Content>
                    </Tooltip>
                  </div>
                </div>

                <Typography.Paragraph
                  size="sm"
                  className="leading-reader line-clamp-4 px-1 break-words sm:line-clamp-3"
                >
                  {hl.text}
                </Typography.Paragraph>
              </Surface>
            ))}

            {hasMore && (
              <Button
                variant="tertiary"
                onPress={() =>
                  setVisibleCount((count) => count + HIGHLIGHTS_PAGE_SIZE)
                }
              >
                Show more
              </Button>
            )}
          </PageSection>
        )}

        {!loaded && error === null && (
          <PageMessage announce="live" className="items-center gap-3">
            <Skeleton className="h-32 w-full max-w-sm rounded-lg" />
            <Skeleton className="h-20 w-full max-w-sm rounded-lg" />
            <Skeleton className="h-20 w-full max-w-sm rounded-lg" />
          </PageMessage>
        )}

        <BottomSpacer />
      </ScrollShadow>

      <AlertDialog.Backdrop
        isOpen={pendingRemove !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingRemove(null);
          }
        }}
      >
        <AlertDialog.Container>
          <AlertDialog.Dialog className="sm:max-w-sm">
            {({ close }) => (
              <>
                <AlertDialog.CloseTrigger />
                <AlertDialog.Header>
                  <AlertDialog.Icon status="danger" />
                  <AlertDialog.Heading>Remove highlight?</AlertDialog.Heading>
                </AlertDialog.Header>
                <AlertDialog.Body>
                  <p>
                    Remove highlight for{" "}
                    <strong>
                      {pendingRemove
                        ? formatReference(
                            pendingRemove.book,
                            pendingRemove.chapter,
                            pendingRemove.verse
                          )
                        : ""}
                    </strong>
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
                      if (pendingRemove) {
                        void handleRemove(pendingRemove);
                      }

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
    </Page>
  );
};

export default HighlightsPage;
