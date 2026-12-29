import { Button, Typography } from "@heroui/react";
import { memo } from "react";

import IconSVG from "../../assets/icon";
import SplashProgress from "./splash-progress";

interface SplashViewProps {
  error?: string | null;
  message?: string;
  onRetry?: () => void;
  progress?: number | null;
}

/** The loading message shown before the app boots, mirrored in index.html. */
export const SPLASH_DEFAULT_MESSAGE = "Preparing Manna - Telugu Bible…";

const SplashView = ({
  error,
  message = SPLASH_DEFAULT_MESSAGE,
  onRetry,
  progress,
}: SplashViewProps) => (
  <main className="bg-background flex h-svh w-full items-center justify-center overflow-hidden px-6">
    <div className="flex w-full max-w-sm flex-col items-center text-center">
      <IconSVG
        className="splash-logo"
        width={96}
        height={96}
        aria-hidden="true"
      />

      <Typography.Heading
        level={1}
        className="mt-4 text-3xl leading-tight font-semibold tracking-tight text-balance"
      >
        Manna - Telugu Bible
      </Typography.Heading>
      <Typography.Paragraph size="sm" color="muted" className="mt-1 text-xs">
        Offline Telugu Bible
      </Typography.Paragraph>

      {error ? (
        <div role="alert" className="mt-5 flex flex-col items-center gap-2">
          <Typography.Paragraph size="sm" color="muted">
            Setup paused
          </Typography.Paragraph>
          <Typography.Paragraph
            size="sm"
            align="center"
            className="text-danger break-anywhere"
          >
            {error}
          </Typography.Paragraph>
          {onRetry ? (
            <Button variant="primary" size="sm" onPress={onRetry}>
              Retry
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          <SplashProgress value={progress} />
          <Typography.Paragraph
            size="sm"
            color="muted"
            align="center"
            className="break-anywhere mt-3 min-h-5"
          >
            {message}
          </Typography.Paragraph>
        </>
      )}
    </div>
  </main>
);

export default memo(SplashView);
