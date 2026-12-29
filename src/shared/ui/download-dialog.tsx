import { ProgressCircle, Surface, Typography } from "@heroui/react";

interface DownloadDialogProps {
  progress?: number | null;
}

const DownloadDialog = ({ progress = null }: DownloadDialogProps) => {
  const clamped =
    progress === null ? null : Math.min(Math.max(progress, 0), 100);

  return (
    <div className="bg-backdrop fixed inset-0 z-50 flex items-center justify-center p-6">
      <Surface
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-dialog-title"
        className="border-border shadow-overlay flex w-full max-w-xs flex-col items-center gap-3 rounded-3xl border p-6 text-center"
      >
        <div className="relative flex size-16 items-center justify-center">
          <ProgressCircle
            aria-label="Downloading Bible data"
            color="accent"
            isIndeterminate={clamped === null}
            size="lg"
            value={clamped ?? undefined}
          >
            <ProgressCircle.Track className="size-16">
              <ProgressCircle.TrackCircle strokeWidth={3} />
              <ProgressCircle.FillCircle strokeWidth={3} />
            </ProgressCircle.Track>
          </ProgressCircle>
          {clamped !== null && (
            <span
              aria-hidden="true"
              className="text-base font-semibold tracking-tight tabular-nums"
            >
              {Math.round(clamped)}%
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <Typography
            id="download-dialog-title"
            className="text-base font-medium"
          >
            Downloading Bible data
          </Typography>
          <Typography.Paragraph size="sm" color="muted">
            Stay on Wi-Fi — this happens once.
          </Typography.Paragraph>
        </div>
      </Surface>
    </div>
  );
};

export default DownloadDialog;
