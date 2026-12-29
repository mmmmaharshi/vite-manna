import { BlankPage, SplashView } from "../shared/ui";
import TabLayout from "./tab-layout";
import { useAppShell } from "./use-app-shell";

const AppShell = () => {
  const status = useAppShell();

  if (status.kind === "loading") {
    return <BlankPage />;
  }

  if (status.kind === "error") {
    return <SplashView error={status.message} onRetry={status.handleRetry} />;
  }

  return <TabLayout />;
};

export default AppShell;
