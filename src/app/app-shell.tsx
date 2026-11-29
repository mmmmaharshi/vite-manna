import { SplashView } from "../shared/ui";
import { useSplashPreview } from "./splash-preview";
import { SplashPreviewView } from "./splash-preview-bar";
import TabLayout from "./tab-layout";
import { useAppShell } from "./use-app-shell";

const AppShell = () => {
  const preview = useSplashPreview();
  const status = useAppShell();

  if (preview !== null) {
    return <SplashPreviewView preview={preview} />;
  }

  if (status.kind === "progress" || status.kind === "error") {
    return (
      <SplashView
        error={status.kind === "error" ? status.message : null}
        message={status.kind === "progress" ? status.message : undefined}
        onRetry={status.handleRetry}
        progress={status.kind === "progress" ? status.progress : null}
      />
    );
  }

  if (status.kind === "splash") {
    return <SplashView />;
  }

  return <TabLayout />;
};

export default AppShell;
