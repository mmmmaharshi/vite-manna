import { useSearchParams } from "../shared/lib/search-params";
import { SplashView } from "../shared/ui";
import type { SplashPreview, SplashPreviewId } from "./splash-preview";
import { readSplashPreviewId } from "./splash-preview";

const SEGMENTS: Array<{ id: SplashPreviewId | "demo"; label: string }> = [
  { id: "demo", label: "Demo" },
  { id: "worst", label: "Worst case" },
  { id: "empty", label: "Empty" },
  { id: "progress", label: "Progress" },
];

/**
 * Dev-only toggle between the live splash and each splash fixture.
 * The selection persists in the URL, so a reload keeps it.
 *
 * @returns The fixture toggle, or nothing outside dev.
 */
export const SplashPreviewBar = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  if (!import.meta.env.DEV) {
    return null;
  }

  const active = readSplashPreviewId(searchParams) ?? "demo";

  const select = (id: SplashPreviewId | "demo") => {
    const next = new URLSearchParams(searchParams);

    if (id === "demo") {
      next.delete("splash");
    } else {
      next.set("splash", id);
    }

    setSearchParams(next);
  };

  return (
    <div className="fixed inset-x-0 bottom-2 z-50 flex justify-center overflow-x-auto px-2 font-sans">
      <fieldset className="bg-surface flex gap-1 rounded-full p-1 shadow-lg">
        <legend className="sr-only">Splash preview</legend>
        {SEGMENTS.map((segment) => {
          const isActive = segment.id === active;

          return (
            <button
              key={segment.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => select(segment.id)}
              className={
                isActive
                  ? "bg-background text-foreground rounded-full px-3 py-1 text-xs font-semibold"
                  : "text-muted rounded-full px-3 py-1 text-xs"
              }
            >
              {segment.label}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
};

interface SplashPreviewViewProps {
  preview: SplashPreview;
}

/**
 * The splash with fixture data plus the dev-only toggle.
 *
 * @param preview - The SplashView props to render.
 * @returns The fixture splash and its toggle.
 */
export const SplashPreviewView = ({ preview }: SplashPreviewViewProps) => (
  <>
    <SplashView
      error={preview.error ?? null}
      message={preview.message}
      onRetry={() => window.location.reload()}
      progress={preview.progress}
    />
    <SplashPreviewBar />
  </>
);
