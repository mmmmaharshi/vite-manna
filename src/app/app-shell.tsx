import { LoadingView, SplashView } from "../shared/ui";
import TabLayout from "./tab-layout";
import { useAppShell } from "./use-app-shell";

const AppShell = () => {
  const status = useAppShell();
  const params = new URLSearchParams(window.location.search);

  if (params.has("splash")) {
    return <SplashView />;
  }

  if (params.has("loading")) {
    const raw = params.get("loading");

    if (raw === "") {
      return <LoadingView />;
    }

    const parsed = Number(raw);

    return <LoadingView progress={Number.isFinite(parsed) ? parsed : null} />;
  }

  if (status.kind === "loading") {
    return <LoadingView progress={status.progress} />;
  }

  if (status.kind === "error") {
    return <SplashView error={status.message} onRetry={status.handleRetry} />;
  }

  return <TabLayout />;
};

export default AppShell;
