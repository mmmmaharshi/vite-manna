import { DownloadDialog } from "../shared/ui";
import TabLayout from "./tab-layout";
import { useAppShell } from "./use-app-shell";

const AppShell = () => {
  const status = useAppShell();
  const booting = status.kind !== "ready";

  return (
    <>
      <div inert={booting}>
        <TabLayout booting={booting} />
      </div>
      {status.kind === "loading" && (
        <DownloadDialog progress={status.progress} />
      )}
      {status.kind === "error" && (
        <DownloadDialog error={status.message} onRetry={status.handleRetry} />
      )}
    </>
  );
};

export default AppShell;
