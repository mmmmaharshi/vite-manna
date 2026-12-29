import { DownloadDialog, SplashView } from "../shared/ui";
import TabLayout from "./tab-layout";
import { useAppShell } from "./use-app-shell";

const parseLoadingPreview = (raw: string) => {
  if (raw === "") {
    return null;
  }

  const parsed = Number(raw);

  return Number.isFinite(parsed) ? parsed : null;
};

const AppShell = () => {
  const status = useAppShell();
  const params = new URLSearchParams(window.location.search);

  if (params.has("splash")) {
    return <SplashView />;
  }

  if (params.has("loading")) {
    return (
      <>
        <TabLayout booting />
        <DownloadDialog
          progress={parseLoadingPreview(params.get("loading") ?? "")}
        />
      </>
    );
  }

  if (status.kind === "loading") {
    return (
      <>
        <TabLayout booting />
        <DownloadDialog progress={status.progress} />
      </>
    );
  }

  if (status.kind === "error") {
    return <SplashView error={status.message} onRetry={status.handleRetry} />;
  }

  return <TabLayout />;
};

export default AppShell;
