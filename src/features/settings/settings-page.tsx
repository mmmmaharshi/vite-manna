import { ArrowRotateLeft } from "@gravity-ui/icons";
import {
  Button,
  Link,
  ScrollShadow,
  Surface,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from "@heroui/react";
import { useState } from "react";

import { cn } from "../../shared/lib/cn";
import {
  fontSizeClass,
  FONT_SIZES,
  isFontSize,
} from "../../shared/lib/font-size";
import type { FontSize } from "../../shared/lib/font-size";
import { useFontSizeStore } from "../../shared/lib/font-size-store";
import {
  clearLastCrash,
  loadTheme,
  readLastCrash,
  setStoredTheme,
} from "../../shared/lib/persistence";
import { applyTheme, isTheme, THEMES } from "../../shared/lib/theme";
import type { Theme } from "../../shared/lib/theme";
import { showToast } from "../../shared/lib/toast";
import { isWakeLockSupported } from "../../shared/lib/use-wake-lock";
import { useWakeLockStore } from "../../shared/lib/wake-lock-store";
import { BottomSpacer, Page, PageHeader, PageSection } from "../../shared/ui";

const FONT_SIZE_LABELS: Record<FontSize, string> = {
  "2xl": "2XL",
  base: "M",
  lg: "L",
  sm: "S",
  xl: "XL",
};

const FONT_SIZE_NAMES: Record<FontSize, string> = {
  "2xl": "Double extra large",
  base: "Medium",
  lg: "Large",
  sm: "Small",
  xl: "Extra large",
};

const THEME_LABELS: Record<Theme, string> = {
  dark: "Dark",
  light: "Light",
  system: "System",
};

const CRASH_TIME_FORMAT = new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
});

const PREVIEW_TEXT =
  "ఆదియందు దేవుడు ఆకాశమును భూమిని సృష్టించెను. భూమి నిరాకారముగా నిర్జనముగా ఉండెను. అగాధజలముల మీదను అంధకారము కమ్ముకొని యుండెను. దేవుని ఆత్మ జలముల మీద కదలాడుచుండెను. అప్పుడు దేవుడు వెలుగు కలుగునని చెప్పగా వెలుగు కలిగెను.";

const SettingsPage = () => {
  const fontSize = useFontSizeStore((state) => state.fontSize);
  const setFontSize = useFontSizeStore((state) => state.setFontSize);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const keepScreenOn = useWakeLockStore((state) => state.keepScreenOn);
  const setKeepScreenOn = useWakeLockStore((state) => state.setKeepScreenOn);
  const canKeepScreenOn = isWakeLockSupported();
  const [lastCrash, setLastCrash] = useState(readLastCrash);

  const handleThemeChange = (nextTheme: Theme) => {
    setTheme(nextTheme);
    setStoredTheme(nextTheme);
    applyTheme(nextTheme);
  };

  const handleResetSize = () => {
    const previous = fontSize;

    if (previous === "sm") {
      return;
    }

    setFontSize("sm");
    showToast("Font size reset", {
      actionProps: {
        children: "Undo",
        onPress: () => {
          setFontSize(previous);
        },
      },
    });
  };

  return (
    <Page>
      <PageHeader title="Settings" />

      <ScrollShadow hideScrollBar className="flex-1 overscroll-contain">
        <PageSection className="flex flex-col gap-3 py-4">
          <Surface className="border-border rounded-2xl border p-3">
            <div className="mb-2 flex items-center justify-between">
              <Typography className="text-sm font-medium">Font Size</Typography>
              <Tooltip>
                <Button variant="tertiary" size="sm" onPress={handleResetSize}>
                  <ArrowRotateLeft aria-hidden="true" className="h-3 w-3" />
                  Reset size
                </Button>
                <Tooltip.Content showArrow placement="top">
                  <Tooltip.Arrow />
                  Reset to default (S)
                </Tooltip.Content>
              </Tooltip>
            </div>
            <ToggleButtonGroup
              fullWidth
              aria-label="Font size"
              selectionMode="single"
              className="mb-3"
              selectedKeys={new Set([fontSize])}
              onSelectionChange={(keys) => {
                const [value] = [...keys];

                if (value !== undefined && isFontSize(value)) {
                  setFontSize(value);
                }
              }}
            >
              {FONT_SIZES.map((value) => (
                <ToggleButton
                  key={value}
                  id={value}
                  aria-label={FONT_SIZE_NAMES[value]}
                >
                  {FONT_SIZE_LABELS[value]}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <div className="bg-background border-border rounded-xl border p-3">
              <span className={cn(fontSizeClass(fontSize), "leading-reader")}>
                <sup className="text-muted text-superscript me-1">1</sup>
                {PREVIEW_TEXT}
              </span>
            </div>
          </Surface>

          <Surface className="border-border rounded-2xl border p-3">
            <Typography className="mb-2 text-sm font-medium">Theme</Typography>
            <ToggleButtonGroup
              fullWidth
              aria-label="Theme"
              selectionMode="single"
              selectedKeys={new Set([theme])}
              onSelectionChange={(keys) => {
                const [value] = [...keys];

                if (value !== undefined && isTheme(value)) {
                  handleThemeChange(value);
                }
              }}
            >
              {THEMES.map((value) => (
                <ToggleButton key={value} id={value}>
                  {THEME_LABELS[value]}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Surface>

          <Surface className="border-border rounded-2xl border p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Typography className="text-sm font-medium">
                  Keep screen on
                </Typography>
                <Typography.Paragraph
                  size="sm"
                  color="muted"
                  className="text-xs"
                >
                  {canKeepScreenOn
                    ? "Prevent sleep while reading"
                    : "Not supported in this browser"}
                </Typography.Paragraph>
              </div>
              <Button
                variant={keepScreenOn ? "primary" : "secondary"}
                size="sm"
                aria-pressed={keepScreenOn}
                isDisabled={!canKeepScreenOn}
                onPress={() => setKeepScreenOn(!keepScreenOn)}
              >
                {keepScreenOn ? "On" : "Off"}
              </Button>
            </div>
          </Surface>

          <Surface className="border-border rounded-2xl border p-3">
            <Typography className="mb-2 text-sm font-medium">About</Typography>
            <Typography className="text-muted text-xs">
              మన్నా · Manna - Telugu Bible
            </Typography>
            <Typography className="text-muted mt-1 text-xs">
              Offline Telugu Bible reader
            </Typography>
            <Link
              href="https://github.com/mmmmaharshi/vite-manna"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 gap-1 text-xs"
            >
              <svg
                aria-hidden="true"
                className="h-4 w-4"
                viewBox="0 0 16 16"
                fill="currentColor"
              >
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8" />
              </svg>
              GitHub
            </Link>
          </Surface>

          {lastCrash !== null && (
            <Surface className="border-border rounded-2xl border p-3">
              <div className="mb-2 flex items-center justify-between">
                <Typography className="text-sm font-medium">
                  Diagnostics
                </Typography>
                <Button
                  variant="tertiary"
                  size="sm"
                  onPress={() => {
                    clearLastCrash();
                    setLastCrash(null);
                  }}
                >
                  Clear
                </Button>
              </div>
              <Typography className="text-muted break-anywhere text-xs">
                Last crash: {lastCrash.message} ·{" "}
                {CRASH_TIME_FORMAT.format(lastCrash.time)}
              </Typography>
            </Surface>
          )}
        </PageSection>
        <BottomSpacer />
      </ScrollShadow>
    </Page>
  );
};

export default SettingsPage;
