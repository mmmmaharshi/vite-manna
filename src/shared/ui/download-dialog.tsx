import { ArrowRotateRight, CircleExclamation } from "@gravity-ui/icons";
import { Button, ProgressCircle, Surface, Typography } from "@heroui/react";

interface DownloadDialogProps {
  error?: string | null;
  onRetry?: () => void;
  progress?: number | null;
}

const DownloadDialog = ({
  error = null,
  onRetry,
  progress = null,
}: DownloadDialogProps) => {
  const clamped =
    progress === null ? null : Math.min(Math.max(progress, 0), 100);

  if (error !== null) {
    return (
      <div className="bg-backdrop fixed inset-0 z-50 flex items-center justify-center p-6">
        <Surface
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="download-dialog-title"
          aria-describedby="download-dialog-description"
          className="border-border shadow-overlay flex w-full max-w-xs flex-col items-center gap-3 rounded-3xl border p-6 text-center"
        >
          <div
            aria-hidden="true"
            className="bg-danger-soft text-danger flex size-16 items-center justify-center rounded-full"
          >
            <CircleExclamation className="size-8" />
          </div>

          <div className="flex flex-col gap-1">
            <Typography.Heading
              id="download-dialog-title"
              level={2}
              className="text-center text-lg font-semibold"
            >
              {"Couldn't download the Bible"}
            </Typography.Heading>
            <Typography.Paragraph
              id="download-dialog-description"
              size="sm"
              color="muted"
              align="center"
              className="text-center"
            >
              Check your internet connection, then try again.
            </Typography.Paragraph>
            <Typography.Paragraph size="sm" color="muted" className="sr-only">
              {error}
            </Typography.Paragraph>
          </div>

          {onRetry && (
            <Button variant="primary" size="sm" onPress={onRetry}>
              <ArrowRotateRight aria-hidden="true" />
              Try again
            </Button>
          )}
        </Surface>
      </div>
    );
  }

  return (
    <div className="bg-backdrop fixed inset-0 z-50 flex items-center justify-center p-6">
      <Surface
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-dialog-title"
        className="border-border shadow-overlay flex w-full max-w-xs flex-col items-center gap-4 rounded-3xl border p-6 text-center"
      >
        <div className="relative flex size-20 items-center justify-center">
          <div
            aria-hidden="true"
            className="bg-accent-soft absolute inset-0 rounded-full blur-xl"
          />
          <ProgressCircle
            aria-label="Downloading Bible data"
            color="accent"
            isIndeterminate={clamped === null}
            size="lg"
            value={clamped ?? undefined}
          >
            <ProgressCircle.Track className="size-20">
              <ProgressCircle.TrackCircle strokeWidth={2.5} />
              <ProgressCircle.FillCircle strokeWidth={2.5} />
            </ProgressCircle.Track>
          </ProgressCircle>
          {clamped !== null && (
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center text-xl font-semibold tracking-tight tabular-nums"
            >
              {Math.round(clamped)}%
            </span>
          )}
        </div>

        <div className="flex flex-col gap-1">
          <Typography.Heading
            id="download-dialog-title"
            level={2}
            className="text-center text-lg font-semibold"
          >
            Getting your Bible ready
          </Typography.Heading>
          <Typography.Paragraph
            size="sm"
            color="muted"
            align="center"
            className="text-center"
          >
            One-time download · about 12 MB
          </Typography.Paragraph>
        </div>
      </Surface>
    </div>
  );
};

export default DownloadDialog;
