import { Header, Label, ListBox, Select, Separator } from "@heroui/react";
import { memo, useEffect } from "react";

import {
  OLD_TESTAMENT_BOOK_COUNT,
  getBibleBookName,
} from "../../../shared/bible";
import type { NamedBook } from "../../../shared/bible";
import { cn } from "../../../shared/lib/cn";
import { useReaderStore } from "../store/reader-store";

interface BookSelectProps {
  books: Array<NamedBook>;
  value: number;
  className?: string;
}

const renderBookItem = (book: NamedBook) => (
  <ListBox.Item
    id={book.id}
    key={book.id}
    textValue={book.name}
    className="min-h-11 px-3 py-2"
  >
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <Label className="truncate text-sm font-medium">{book.name}</Label>
      <span className="text-muted text-xs leading-tight">
        {book.chapterCount} అధ్యాయాలు
      </span>
    </div>
    <ListBox.ItemIndicator />
  </ListBox.Item>
);

const BookSelectComponent = ({ books, value, className }: BookSelectProps) => {
  const isBookSelectOpen = useReaderStore((state) => state.isBookSelectOpen);
  const openBookSelect = useReaderStore((state) => state.openBookSelect);
  const closeBookSelect = useReaderStore((state) => state.closeBookSelect);
  const selectBook = useReaderStore((state) => state.selectBook);

  useEffect(() => {
    let frameId = 0;

    if (isBookSelectOpen) {
      frameId = requestAnimationFrame(() => {
        document
          .querySelector(
            '[role="listbox"] [role="option"][aria-selected="true"]'
          )
          ?.scrollIntoView({ block: "nearest" });
      });
    }

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [isBookSelectOpen]);

  const otBooks = books.filter((b) => b.id <= OLD_TESTAMENT_BOOK_COUNT);
  const ntBooks = books.filter((b) => b.id > OLD_TESTAMENT_BOOK_COUNT);

  return (
    <Select
      aria-label="Select book"
      className={cn("overflow-auto overscroll-contain", className)}
      isDisabled={books.length === 0}
      isOpen={isBookSelectOpen}
      value={value}
      variant="secondary"
      onOpenChange={(open) => {
        if (open) {
          openBookSelect();
        } else {
          closeBookSelect();
        }
      }}
      onChange={(bookId) => {
        if (bookId === null) {
          return;
        }

        openBookSelect();
        selectBook(Number(bookId));
      }}
    >
      <Select.Trigger className="h-11 items-center">
        <Select.Value>
          {({ isPlaceholder }) => {
            if (isPlaceholder) {
              return null;
            }

            return <span className="truncate">{getBibleBookName(value)}</span>;
          }}
        </Select.Value>
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover className="overscroll-contain">
        <ListBox>
          <ListBox.Section>
            <Header>Old Testament</Header>
            {otBooks.map(renderBookItem)}
          </ListBox.Section>
          <Separator />
          <ListBox.Section>
            <Header>New Testament</Header>
            {ntBooks.map(renderBookItem)}
          </ListBox.Section>
        </ListBox>
      </Select.Popover>
    </Select>
  );
};

const BookSelect = memo(BookSelectComponent);

export default BookSelect;
