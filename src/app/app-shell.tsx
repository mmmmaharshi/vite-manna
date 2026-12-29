import { DownloadDialog } from "../shared/ui";
import TabLayout from "./tab-layout";
import { useAppShell } from "./use-app-shell";

const AppShell = () => {
  const status = useAppShell();

  if (status.kind === "loading") {
    return (
      <>
        <TabLayout booting />
        <DownloadDialog progress={status.progress} />
      </>
    );
  }

  if (status.kind === "error") {
    return (
      <>
        <TabLayout booting />
        <DownloadDialog error={status.message} onRetry={status.handleRetry} />
      </>
    );
  }

  return <TabLayout />;
};

export default AppShell;
