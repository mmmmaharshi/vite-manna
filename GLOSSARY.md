# Manna - Telugu Bible

Offline Telugu Bible reader. The domain is the text itself and where the reader is in it.

## Language

**Book**: One of the 66 books of the Protestant canon, identified by a 1-based number. _Avoid_: title

**Chapter**: A numbered division of a **Book**; the unit the reader loads and displays at one time.

**Verse**: A numbered unit of a **Chapter**. Verses are immutable once seeded. _Avoid_: line, passage

**Reference**: The human-readable form of a place in the text, such as యోహాను 3:16. _Avoid_: citation

**VerseRef**: A pointer to one **Verse**, passed as a unit instead of three numbers.

**Permalink**: A shareable URL to one **Verse**, carrying its **VerseRef** as query parameters. _Avoid_: link, share link

**FocusedVerse**: The verse number the reader scrolls to and highlights, set by opening a **Permalink** or by sharing a verse. _Avoid_: permalink verse, selected verse

**Snapshot**: The chapter data loaded for one **Book**: its chapter list and **Verses**. **Chapter** is present only when the requested chapter exists. _Avoid_: ChapterData, ChapterPayload

**Location**: Where the reader is: the current **Book** and **Chapter**, plus the **LastChapter** of every visited book. _Avoid_: reader state

**LastChapter**: The chapter the reader last left in a **Book**. **Location** recalls it when the reader returns to that book; it is the app's whole notion of reading progress. _Avoid_: last read

**Seed**: Loading the Bible text into on-device storage on first run, or again when the stored text is found incomplete. _Avoid_: import, bootstrap
