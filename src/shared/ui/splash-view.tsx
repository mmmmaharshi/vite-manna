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
export const SPLASH_DEFAULT_MESSAGE = "Preparing Manna...";

const SplashView = ({
  error,
  message = SPLASH_DEFAULT_MESSAGE,
  onRetry,
  progress,
}: SplashViewProps) => (
  <main className="container mx-auto flex h-svh w-full max-w-md items-center justify-center px-6 sm:max-w-lg md:max-w-xl">
    <div className="flex w-full flex-col items-center justify-center">
      <IconSVG width={120} height={120} aria-hidden="true" />

      <Typography.Heading level={1}>Manna</Typography.Heading>

      <SplashProgress value={progress} />

      <Typography.Paragraph
        size="sm"
        color="muted"
        align="center"
        className="break-anywhere mt-3 min-h-5"
      >
        {error ? "Setup paused" : message}
      </Typography.Paragraph>

      {error ? (
        <div className="mt-2 flex flex-col items-center gap-2">
          <Typography.Paragraph
            size="sm"
            align="center"
            className="text-danger break-anywhere"
          >
            {error}
          </Typography.Paragraph>

          {onRetry && (
            <Button variant="primary" size="sm" onPress={onRetry}>
              Retry
            </Button>
          )}
        </div>
      ) : null}
    </div>
  </main>
);

export default memo(SplashView);
